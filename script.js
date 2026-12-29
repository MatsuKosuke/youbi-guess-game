"use strict";

// 日付はUTCの整数日として扱い、端末のタイムゾーンや夏時間によるずれを防ぐ。
const DAY_MS = 86400000;
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const MIN_YEAR = 1900;
const MAX_YEAR = 2099;
const SPANS = [0, 1, 1, 5, 10, 28, 200];

function dayNumber(year, month, day) {
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

function dateParts(number) {
  const date = new Date(number * DAY_MS);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function weekday(number) {
  // 1970年1月1日は木曜日。日曜を0、土曜を6とする。
  return ((number + 4) % 7 + 7) % 7;
}

function weekdayDistance(a, b) {
  const diff = Math.abs(a - b);
  return Math.min(diff, 7 - diff);
}

function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pick(array) {
  return array[randomInt(0, array.length - 1)];
}

function daysInMonth(year, month) {
  return dayNumber(year, month + 1, 1) - dayNumber(year, month, 1);
}

// 月ごとの区間を用意し、日付・月・年の制約を独立して判定する。
function makeGroups(config) {
  const { level, count, year, month } = config;
  if (![1, 2, 3, 4, 5, 6].includes(level) || ![2, 10].includes(count)) {
    throw new Error("問題数またはレベルが正しくありません。");
  }
  const end = level === 6 ? MAX_YEAR : year;
  const start = end - SPANS[level] + 1;
  if (!Number.isInteger(end) || end > MAX_YEAR || start < MIN_YEAR) {
    throw new Error("出題年が範囲外です。");
  }
  if (level === 1 && (!Number.isInteger(month) || month < 1 || month > 12)) {
    throw new Error("月が正しくありません。");
  }
  const groups = [];
  for (let y = start; y <= end; y++) {
    for (let m = 1; m <= 12; m++) {
      if (level === 1 && m !== month) continue;
      groups.push({ year: y, month: m, start: dayNumber(y, m, 1), end: dayNumber(y, m + 1, 1) - 1 });
    }
  }
  return groups;
}

// ランダムに選んだ月の候補日すべてを確認する。
// 行き詰まり時は全問を再生成し、途中で出題条件を緩めない。
function generateQuestions(config) {
  const groups = makeGroups(config);
  const { level, count } = config;
  const gap = [0, 5, 0, 366, 366, 1000, 1000][level];
  const yearLimit = level === 3 && count === 10 ? 2 : 1;
  for (let attempt = 0; attempt < 1000; attempt++) {
    const dates = [], usedDays = new Set(), usedMonths = new Set(), yearCounts = new Map();
    while (dates.length < count) {
      const previous = dates.at(-1);
      const priorMonth = previous === undefined ? null : dateParts(previous).month;
      const candidates = groups.filter(g =>
        (level === 1 || !usedMonths.has(g.month)) &&
        (level !== 2 || priorMonth === null || Math.abs(g.month - priorMonth) >= 2) &&
        (level < 3 || (yearCounts.get(g.year) || 0) < yearLimit)
      );
      let selected = null;
      while (candidates.length) {
        const i = randomInt(0, candidates.length - 1);
        const group = candidates[i];
        candidates[i] = candidates.at(-1);
        candidates.pop();
        const valid = [];
        for (let n = group.start; n <= group.end; n++) {
          if (usedDays.has(n)) continue;
          if (level === 6 ? dates.some(d => Math.abs(n - d) < gap) :
              previous !== undefined && Math.abs(n - previous) < gap) continue;
          valid.push(n);
        }
        if (valid.length) {
          selected = pick(valid);
          usedMonths.add(group.month);
          yearCounts.set(group.year, (yearCounts.get(group.year) || 0) + 1);
          break;
        }
      }
      if (selected === null) break;
      dates.push(selected);
      usedDays.add(selected);
    }
    if (dates.length === count) return dates;
  }
  throw new Error("出題条件を満たす問題を生成できませんでした。もう一度お試しください。");
}

function dateLabel(number) {
  const { year, month, day } = dateParts(number);
  return `${year}年${month}月${day}日`;
}

function matchingDate(year, month, day, target) {
  if (day > daysInMonth(year, month)) return null;
  const n = dayNumber(year, month, day);
  return weekday(n) === target ? n : null;
}

// ヒントの日付だけを返す。答えの曜日を直接表示するのはレベル1〜4のみ。
function hintDates(level, number, currentYear = new Date().getFullYear()) {
  const { year, month, day } = dateParts(number);
  const correct = weekday(number);
  if (level === 1) {
    if (day <= 2) return [dayNumber(year, month, day + 2)];
    return [dayNumber(year, month, randomInt(Math.max(1, day - 4), day - 2))];
  }
  if (level >= 2 && level <= 4) {
    const offset = level - 2;
    const years = offset ? [year - offset, year + offset] : [year];
    const candidates = [];
    for (const y of years) {
      for (let d = 1; d <= daysInMonth(y, month); d++) {
        if (Math.abs(d - day) >= 13) candidates.push(dayNumber(y, month, d));
      }
    }
    return [pick(candidates)];
  }
  const leapDay = month === 2 && day === 29;
  if (level === 5) {
    let first = null, second = null;
    for (let y = year - 1; first === null; y--) first = matchingDate(y, month, day, correct);
    if (leapDay) {
      // 2月29日を1つ確保し、もう1つは過去の別年の2月28日も許容する。
      for (let y = year - 1; second === null; y--) {
        if (y === dateParts(first).year) continue;
        second = matchingDate(y, 2, 29, correct) ?? matchingDate(y, 2, 28, correct);
      }
    } else {
      for (let y = year + 1; second === null; y++) second = matchingDate(y, month, day, correct);
    }
    return [first, second].sort((a, b) => a - b);
  }
  // レベル6：56年前から1年前まで。候補が足りなければ1年ずつ延長する。
  const exact = [], extra = [];
  for (let y = currentYear - 1; ; y--) {
    if (y !== year) {
      const n = matchingDate(y, month, day, correct);
      if (n !== null) exact.push(n);
      if (leapDay) {
        const other = matchingDate(y, 2, 28, correct);
        if (other !== null) extra.push(other);
      }
    }
    if (y > currentYear - 56) continue;
    if (!leapDay && exact.length >= 2) {
      const a = pick(exact);
      return [a, pick(exact.filter(n => n !== a))].sort((a, b) => a - b);
    }
    if (leapDay) {
      const possibleFirst = exact.filter(a => [...exact, ...extra].some(b => dateParts(b).year !== dateParts(a).year));
      if (possibleFirst.length) {
        const a = pick(possibleFirst);
        return [a, pick([...exact, ...extra].filter(b => dateParts(b).year !== dateParts(a).year))].sort((x, z) => x - z);
      }
    }
  }
}

function newQuestion(number) {
  return { number, correct: weekday(number), answers: [], hint: null, score: 0, finished: false, startedAt: null, elapsed: null };
}
function startQuestion(question, now) { question.startedAt = now; }
function useHint(question, level, currentYear) {
  if (question.finished || question.hint !== null) return false;
  question.hint = hintDates(level, question.number, currentYear);
  return true;
}

// 同じ曜日への再回答と、終了済みの問題への回答を拒否する。
function submitAnswer(question, answer, now = performance.now()) {
  if (question.finished || !Number.isInteger(answer) || answer < 0 || answer > 6 ||
      question.answers.some(item => item.day === answer)) return null;
  const distance = weekdayDistance(answer, question.correct);
  question.answers.push({ day: answer, distance });
  if (distance === 0 || question.answers.length === 3) {
    question.finished = true;
    question.score = 10 - Number(question.hint !== null) - question.answers.reduce((sum, item) => sum + item.distance, 0);
    if (question.startedAt !== null) question.elapsed = Math.max(0, (now - question.startedAt) / 1000);
  }
  return { distance, finished: question.finished, score: question.score };
}

function totalScore(questions) {
  return questions.reduce((sum, question) => sum + (question.finished ? question.score : 0), 0);
}

// 完了した問題の回答時間だけを集計する。
function timeStats(questions) {
  const times = questions.filter(q => q.finished && q.elapsed !== null).map(q => q.elapsed);
  if (!times.length) return { total: 0, average: null, max: null, min: null };
  const total = times.reduce((a, b) => a + b, 0);
  return { total, average: total / times.length, max: Math.max(...times), min: Math.min(...times) };
}
function formatTime(seconds) {
  return seconds === null ? "—" : seconds < 10 ? seconds.toFixed(1) : seconds.toFixed(1);
}

// 日曜始まりの月間カレンダーを作成する。
function calendarWeeks(year, month) {
  const first = weekday(dayNumber(year, month, 1));
  const days = daysInMonth(year, month);
  const cells = Array(first).fill(null);
  for (let d = 1; d <= days; d++) cells.push(d);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { dayNumber, dateParts, weekday, weekdayDistance, daysInMonth, makeGroups, generateQuestions, hintDates, newQuestion, startQuestion, useHint, submitAnswer, totalScore, timeStats, formatTime, calendarWeeks };
}

// ブラウザ上での画面表示と操作を担当する。
if (typeof document !== "undefined") initializeGame();

function initializeGame() {
  const $ = id => document.getElementById(id);
  const screens = ["mode-screen", "range-screen", "game-screen", "result-screen", "rules-screen", "conditions-screen"];
  const buttons = [...document.querySelectorAll("#weekday-buttons button")];
  const state = { screen: "mode-screen", config: null, questions: [], index: 0, endedEarly: false, calendar: null };

  function showScreen(id) {
    state.screen = id;
    screens.forEach(name => { $(name).hidden = name !== id; });
    $("global-error").textContent = "";
    window.scrollTo(0, 0);
  }

  function modeName(count) { return count === 10 ? "通常モード" : "お試しモード"; }

  function summary(config) {
    return `レベル${config.level}・${modeName(config.count)}`;
  }

  function rangeText(config) {
    const { level, year, month } = config;
    if (level === 1) return `${year}年${month}月`;
    if (level === 2) return `${year}年`;
    if (level === 6) return "1900〜2099年";
    return `${year - SPANS[level] + 1}〜${year}年`;
  }

  function fillRange() {
    const { level } = state.config;
    const now = new Date();
    const span = SPANS[level];
    $("range-inputs").hidden = level === 6;
    $("range-prompt").textContent = level === 6 ? "1900〜2099年が出題範囲です。" : "出題期間を選んでください。";
    const firstYear = MIN_YEAR + span - 1;
    const yearSelect = $("year-select");
    yearSelect.replaceChildren();
    for (let year = firstYear; year <= MAX_YEAR; year++) {
      const label = span === 1 ? `${year}年` : `${year - span + 1}〜${year}年`;
      yearSelect.add(new Option(label, String(year)));
    }
    yearSelect.value = String(Math.max(firstYear, Math.min(MAX_YEAR, now.getFullYear())));
    $("month-select").replaceChildren();
    for (let month = 1; month <= 12; month++) $("month-select").add(new Option(`${month}月`, String(month)));
    $("month-select").value = String(now.getMonth() + 1);
    $("month-label").hidden = level !== 1;
    $("year-label").firstChild.textContent = span === 1 ? "年" : "期間";
    $("range-summary").textContent = summary(state.config);
    $("range-error").textContent = "";
    syncRange();
    showScreen("range-screen");
  }

  function syncRange() {
    state.config.year = Number($("year-select").value);
    state.config.month = Number($("month-select").value);

  }

  function startGame(config) {
    try {
      state.questions = generateQuestions(config).map(newQuestion);
    } catch (error) {
      $(state.screen === "range-screen" ? "range-error" : "global-error").textContent = error.message;
      return;
    }
    state.config = { ...config };
    state.index = 0;
    state.endedEarly = false;
    $("game-summary").textContent = summary(config);
    $("progress").max = config.count;
    showScreen("game-screen");
    renderQuestion();
  }

  function renderQuestion() {
    const q = state.questions[state.index];
    const { year, month, day } = dateParts(q.number);
    $("question-number").textContent = `第${state.index + 1}問 / ${state.config.count}問`;
    $("date-year").textContent = year;
    $("date-month").textContent = month;
    $("date-day").textContent = day;
    $("feedback").textContent = "曜日を選択してください";
    $("feedback").className = "feedback";
    $("answer-detail").textContent = "";
    $("next-button").hidden = true;
    $("keyboard-hint").textContent = "キーボード：0〜6で回答";
    $("hint-text").hidden = true;
    $("hint-text").textContent = "";
    refreshQuestion();
    startQuestion(q, performance.now());
  }

  function refreshQuestion() {
    const q = state.questions[state.index];
    $("remaining").textContent = q.finished ? 0 : 3 - q.answers.length;
    $("total-score").textContent = totalScore(state.questions);
    $("progress").value = state.index + 1;
    $("hint-count").textContent = state.questions.filter(item => item.hint !== null).length;
    $("hint-button").disabled = q.finished || q.hint !== null;
    buttons.forEach((button, day) => {
      const used = q.answers.some(item => item.day === day);
      button.disabled = q.finished || used;
      button.classList.toggle("used", used && day !== q.correct);
      button.classList.toggle("correct", q.finished && day === q.correct);
    });
  }

  function answer(day) {
    if (state.screen !== "game-screen") return;
    const q = state.questions[state.index];
    const result = submitAnswer(q, day);
    if (result === null) return;
    const feedback = $("feedback");
    feedback.textContent = result.distance === 0 ? "正解！" : result.distance === 1 ? "惜しい" : "残念";
    feedback.className = "feedback " + (result.distance === 0 ? "good" : result.distance === 1 ? "close" : "miss");
    if (result.finished) {
      $("answer-detail").textContent = `正解：${WEEKDAYS[q.correct]}曜日　獲得点：${q.score}点`;
      $("next-button").textContent = state.index === state.config.count - 1 ? "結果を見る →" : "次の問題 →";
      $("next-button").hidden = false;
      $("keyboard-hint").textContent = "Enterキーで進む";
      $("next-button").focus({ preventScroll: true });
    }
    refreshQuestion();
  }

  function revealHint() {
    if (state.screen !== "game-screen") return;
    const q = state.questions[state.index];
    if (!useHint(q, state.config.level)) return;
    const hints = q.hint;
    $("hint-text").textContent = state.config.level <= 4
      ? `${dateLabel(hints[0])}は${WEEKDAYS[weekday(hints[0])]}曜日`
      : `${dateLabel(hints[0])}、${dateLabel(hints[1])}が同じ曜日です。`;
    $("hint-text").hidden = false;
    refreshQuestion();
  }

  function nextQuestion() {
    if (state.screen !== "game-screen" || !state.questions[state.index].finished) return;
    if (state.index + 1 >= state.config.count) {
      finish(false);
    } else {
      state.index++;
      renderQuestion();
      // 前問のボタンにフォーカスが残らないようにする。
      $("next-button").blur();
    }
  }

  function finish(early) {
    state.endedEarly = early;
    $("result-summary").textContent = `${summary(state.config)}　${rangeText(state.config)}`;
    $("final-score").textContent = totalScore(state.questions);
    $("max-score").textContent = ` / ${state.config.count * 10}点`;
    const completed = state.questions.filter(q => q.finished).length;
    $("result-note").textContent = early ? `途中終了（${completed}問完了）` : "全問終了しました。";
    const hintCount = state.questions.filter(q => q.hint !== null).length;
    const deducted = state.questions.filter(q => q.finished && q.hint !== null).length;
    $("result-hints").textContent = `ヒント使用：${hintCount}回（-${deducted}点）`;
    const stats = timeStats(state.questions);
    for (const key of ["total", "average", "max", "min"]) {
      $("time-" + key).textContent = stats[key] === null ? "—" : formatTime(stats[key]) + "秒";
    }
    state.calendar = null;
    $("calendar-panel").hidden = true;
    $("result-rows").replaceChildren();
    state.questions.forEach((q, i) => {
      const { year, month, day } = dateParts(q.number);
      const history = q.answers.map(item => WEEKDAYS[item.day] + (item.distance === 0 ? "○" : `(-${item.distance})`)).join(" → ");
      let shownHistory = history || "回答なし";
      if (early && i > state.index) shownHistory = "未出題";
      else if (early && !q.finished) shownHistory += "（途中終了）";
      const row = document.createElement("tr");
      if (!q.finished) row.className = "unfinished";
      [i + 1, `${year}/${month}/${day}`, WEEKDAYS[q.correct], shownHistory, `${q.finished ? q.score : 0}点`, formatTime(q.elapsed)].forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      });
      if (q.hint !== null) {
        const label = document.createElement("span");
        label.className = "hint-used-label";
        label.textContent = "ヒント使用";
        row.cells[3].append(label);
      }
      const calendarCell = row.insertCell();
      const calendarButton = document.createElement("button");
      calendarButton.type = "button";
      calendarButton.className = "calendar-open";
      calendarButton.setAttribute("aria-label", `第${i + 1}問のカレンダーを表示`);
      calendarButton.setAttribute("aria-pressed", "false");
      calendarButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M7 14h2m3 0h2m3 0h2M7 17h2m3 0h2"/></svg>';
      calendarButton.addEventListener("click", () => openCalendar(q, calendarButton));
      calendarCell.append(calendarButton);
      $("result-rows").append(row);
    });
    showScreen("result-screen");
  }

  function openCalendar(q, button) {
    const { year, month } = dateParts(q.number);
    state.calendar = { year, month, selected: q.number };
    document.querySelectorAll(".calendar-open").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
    $("calendar-panel").hidden = false;
    renderCalendar();
    $("calendar-panel").scrollIntoView({ block: "start", behavior: "auto" });
  }

  function moveCalendar(months) {
    if (!state.calendar) return;
    const { year, month } = state.calendar;
    const number = dayNumber(year, month + months, 1);
    const next = dateParts(number);
    if (next.year < MIN_YEAR || next.year > MAX_YEAR) return;
    state.calendar.year = next.year;
    state.calendar.month = next.month;
    renderCalendar();
  }

  function renderCalendar() {
    const { year, month, selected } = state.calendar;
    $("calendar-month").textContent = `${year}年${month}月`;
    $("year-prev").disabled = year <= MIN_YEAR;
    $("year-next").disabled = year >= MAX_YEAR;
    $("month-prev").disabled = year === MIN_YEAR && month === 1;
    $("month-next").disabled = year === MAX_YEAR && month === 12;
    const body = $("calendar-body");
    body.replaceChildren();
    for (const week of calendarWeeks(year, month)) {
      const row = body.insertRow();
      for (const day of week) {
        const cell = row.insertCell();
        if (day === null) continue;
        cell.textContent = day;
        if (dayNumber(year, month, day) === selected) {
          cell.className = "selected-date";
          cell.setAttribute("aria-label", `${day}日、出題日`);
        }
      }
    }
  }

  $("rules-button").addEventListener("click", () => showScreen("rules-screen"));
  $("conditions-button").addEventListener("click", () => showScreen("conditions-screen"));
  document.querySelectorAll(".help-back").forEach(b => b.addEventListener("click", () => showScreen("mode-screen")));
  $("hint-button").addEventListener("click", revealHint);
  $("year-prev").addEventListener("click", () => moveCalendar(-12));
  $("year-next").addEventListener("click", () => moveCalendar(12));
  $("month-prev").addEventListener("click", () => moveCalendar(-1));
  $("month-next").addEventListener("click", () => moveCalendar(1));
  $("mode-form").addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    state.config = { count: Number(data.get("mode")), level: Number(data.get("level")), year: null, month: null };
    fillRange();
  });
  $("year-select").addEventListener("change", syncRange);
  $("month-select").addEventListener("change", syncRange);
  $("range-form").addEventListener("submit", event => {
    event.preventDefault();
    syncRange();
    startGame(state.config);
  });
  $("back-button").addEventListener("click", () => showScreen("mode-screen"));
  buttons.forEach(button => button.addEventListener("click", () => answer(Number(button.dataset.day))));
  $("next-button").addEventListener("click", nextQuestion);
  $("quit-button").addEventListener("click", () => {
    if (window.confirm("途中で終了しますか？未完了の問題は0点になります。")) finish(true);
  });
  $("replay-button").addEventListener("click", () => startGame(state.config));
  $("settings-button").addEventListener("click", () => showScreen("mode-screen"));
  document.addEventListener("keydown", event => {
    if (state.screen !== "game-screen" || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (/^[0-7]$/.test(event.key)) {
      event.preventDefault();
      if (!event.repeat) answer(Number(event.key) % 7);
    } else if (event.key === "Enter" && state.questions[state.index].finished) {
      event.preventDefault();
      if (!event.repeat) nextQuestion();
    } else if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
    }
  });
}

"use strict";

// 日付はUTCの整数日として扱い，端末のタイムゾーンや夏時間によるずれを防ぐ．
const DAY_MS = 86400000;
const WEEKDAYS = ["月", "火", "水", "木", "金", "土", "日"];
const MIN_YEAR = 1900;
const MAX_YEAR = 2099;

function dayNumber(year, month, day) {
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

function dateParts(number) {
  const date = new Date(number * DAY_MS);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function weekday(number) {
  // 1970年1月1日は木曜日．月曜を0，日曜を6とする．
  return ((number + 3) % 7 + 7) % 7;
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

function makeGroup(year, month, limit) {
  const start = month === null ? dayNumber(year, 1, 1) : dayNumber(year, month, 1);
  const end = month === null ? dayNumber(year + 1, 1, 1) - 1 : dayNumber(year, month + 1, 1) - 1;
  return { year, month, start, end, limit, used: 0 };
}

// 各レベルの出題範囲を，出題可能な日付の区間と回数上限として表現する．
function makeGroups(config) {
  const { level, count, year, month } = config;
  if (![1, 2, 3, 4, 5].includes(level) || ![2, 10].includes(count)) {
    throw new Error("問題数またはレベルが正しくありません．");
  }
  if (level !== 5) {
    const earliest = year - (level === 3 ? 4 : level === 4 ? 9 : 0);
    if (!Number.isInteger(year) || year > MAX_YEAR || earliest < MIN_YEAR) {
      throw new Error("出題年が範囲外です．");
    }
  }
  if (level === 1) {
    if (!Number.isInteger(month) || month < 1 || month > 12) throw new Error("月が正しくありません．");
    return [makeGroup(year, month, count)];
  }
  if (level === 2) {
    return Array.from({ length: 12 }, (_, i) => makeGroup(year, i + 1, 1));
  }
  if (level === 3 || level === 4) {
    const span = level === 3 ? 5 : 10;
    const limit = level === 3 && count === 10 ? 2 : 1;
    return Array.from({ length: span }, (_, i) => makeGroup(year - span + 1 + i, null, limit));
  }
  return Array.from({ length: 69 }, (_, i) => {
    const group = makeGroup(1970 + i, null, 1);
    group.end = Math.min(group.end, dayNumber(2038, 1, 19));
    return group;
  });
}

// 前問との間隔を満たす日付の区間を求める．
function availableRanges(group, previous, gap) {
  if (previous === null || gap === 0) return [[group.start, group.end]];
  return [
    [group.start, Math.min(group.end, previous - gap)],
    [Math.max(group.start, previous + gap), group.end]
  ].filter(([lo, hi]) => lo <= hi);
}

function availableCount(ranges, used) {
  let count = 0;
  for (const [lo, hi] of ranges) {
    count += hi - lo + 1;
    for (const n of used) if (n >= lo && n <= hi) count--;
  }
  return count;
}

// 区間内から既出の日付を除いた候補を等確率で1つ選ぶ．
function pickDay(ranges, used, count) {
  let index = randomInt(0, count - 1);
  for (const [lo, hi] of ranges) {
    for (let n = lo; n <= hi; n++) {
      if (used.has(n)) continue;
      if (index === 0) return n;
      index--;
    }
  }
  throw new Error("日付の選択に失敗しました．");
}

// 全問を先に生成する．行き詰まった場合は最初から再生成する．
function generateQuestions(config) {
  for (let attempt = 0; attempt < 1000; attempt++) {
    const groups = makeGroups(config);
    const used = new Set();
    const questions = [];
    const gap = [0, 5, 0, 366, 366, 1000][config.level];

    while (questions.length < config.count) {
      const previous = questions.length ? questions[questions.length - 1] : null;
      const previousMonth = previous === null ? null : dateParts(previous).month;
      const candidates = [];

      for (const group of groups) {
        if (group.used >= group.limit) continue;
        // レベル2は経過日数ではなく，月の番号の差を判定する．
        if (config.level === 2 && previousMonth !== null && Math.abs(group.month - previousMonth) < 2) continue;
        const ranges = availableRanges(group, previous, gap);
        const count = availableCount(ranges, used);
        if (count > 0) candidates.push({ group, ranges, count });
      }
      if (!candidates.length) break;

      // まず年（月）をランダムに選び，次にその範囲の日付を選ぶ．
      const { group, ranges, count } = pick(candidates);
      const number = pickDay(ranges, used, count);
      used.add(number);
      group.used++;
      questions.push(number);
    }
    if (questions.length === config.count) return questions;
  }
  throw new Error("出題条件を満たす問題を生成できませんでした．もう一度お試しください．");
}

function newQuestion(number) {
  return { number, correct: weekday(number), answers: [], score: 0, finished: false };
}

// 同じ曜日への再回答と，終了済みの問題への回答を拒否する．
function submitAnswer(question, answer) {
  if (question.finished || !Number.isInteger(answer) || answer < 0 || answer > 6 ||
      question.answers.some(item => item.day === answer)) return null;
  const distance = weekdayDistance(answer, question.correct);
  question.answers.push({ day: answer, distance });
  if (distance === 0 || question.answers.length === 3) {
    question.finished = true;
    question.score = 10 - question.answers.reduce((sum, item) => sum + item.distance, 0);
  }
  return { distance, finished: question.finished, score: question.score };
}

function totalScore(questions) {
  return questions.reduce((sum, question) => sum + (question.finished ? question.score : 0), 0);
}

// Node.jsでゲームの計算・出題処理を検証できるようにする．
if (typeof module !== "undefined" && module.exports) {
  module.exports = { dayNumber, dateParts, weekday, weekdayDistance, makeGroups, generateQuestions, newQuestion, submitAnswer, totalScore };
}

// ブラウザ上での画面表示と操作を担当する．
if (typeof document !== "undefined") initializeGame();

function initializeGame() {
  const $ = id => document.getElementById(id);
  const screens = ["mode-screen", "range-screen", "game-screen", "result-screen"];
  const buttons = [...document.querySelectorAll("#weekday-buttons button")];
  const state = { screen: "mode-screen", config: null, questions: [], index: 0, endedEarly: false };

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
    if (level === 3) return `${year - 4}〜${year}年`;
    if (level === 4) return `${year - 9}〜${year}年`;
    return "1970年1月1日〜2038年1月19日";
  }

  function updateModeButton() {
    const level = Number(new FormData($("mode-form")).get("level"));
    $("mode-form").querySelector("button[type=submit]").textContent = level === 5 ? "ゲームを始める" : "次へ →";
  }

  function fillRange() {
    const { level } = state.config;
    const now = new Date();
    const span = level === 3 ? 5 : level === 4 ? 10 : 1;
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
    const constraints = [
      "", "同じ日付は出題せず，隣り合う問題は5日以上離れます．",
      "すべて異なる月から出題され，隣り合う問題は2か月以上離れます．",
      state.config.count === 10 ? "各年から2問ずつ出題し，隣り合う問題は366日以上離れます．" : "異なる年から2問出題し，366日以上離れます．",
      "異なる年から出題され，隣り合う問題は366日以上離れます．"
    ];
    $("range-description").textContent = constraints[state.config.level];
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
    $("keyboard-hint").textContent = "キーボード：1〜7で回答";
    refreshQuestion();
  }

  function refreshQuestion() {
    const q = state.questions[state.index];
    $("remaining").textContent = q.finished ? 0 : 3 - q.answers.length;
    $("total-score").textContent = totalScore(state.questions);
    $("progress").value = state.questions.filter(item => item.finished).length;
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

  function nextQuestion() {
    if (state.screen !== "game-screen" || !state.questions[state.index].finished) return;
    if (state.index + 1 >= state.config.count) {
      finish(false);
    } else {
      state.index++;
      renderQuestion();
      // 前問のボタンにフォーカスが残らないようにする．
      $("next-button").blur();
    }
  }

  function finish(early) {
    state.endedEarly = early;
    $("result-summary").textContent = `${summary(state.config)}　${rangeText(state.config)}`;
    $("final-score").textContent = totalScore(state.questions);
    $("max-score").textContent = ` / ${state.config.count * 10}点`;
    const completed = state.questions.filter(q => q.finished).length;
    $("result-note").textContent = early ? `途中終了（${completed}問完了）` : "全問終了しました．";
    $("result-rows").replaceChildren();
    state.questions.forEach((q, i) => {
      const { year, month, day } = dateParts(q.number);
      const history = q.answers.map(item => WEEKDAYS[item.day] + (item.distance === 0 ? "○" : `(-${item.distance})`)).join(" → ");
      let shownHistory = history || "回答なし";
      if (early && i > state.index) shownHistory = "未出題";
      else if (early && !q.finished) shownHistory += "（途中終了）";
      const row = document.createElement("tr");
      if (!q.finished) row.className = "unfinished";
      [i + 1, `${year}/${month}/${day}`, WEEKDAYS[q.correct], shownHistory, `${q.finished ? q.score : 0}点`].forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      });
      $("result-rows").append(row);
    });
    showScreen("result-screen");
  }

  $("mode-form").addEventListener("change", updateModeButton);
  $("mode-form").addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    state.config = { count: Number(data.get("mode")), level: Number(data.get("level")), year: null, month: null };
    if (state.config.level === 5) startGame(state.config);
    else fillRange();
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
    if (window.confirm("途中で終了しますか？未完了の問題は0点になります．")) finish(true);
  });
  $("replay-button").addEventListener("click", () => startGame(state.config));
  $("settings-button").addEventListener("click", () => showScreen("mode-screen"));
  document.addEventListener("keydown", event => {
    if (state.screen !== "game-screen" || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (/^[1-7]$/.test(event.key)) {
      event.preventDefault();
      if (!event.repeat) answer(Number(event.key) - 1);
    } else if (event.key === "Enter" && state.questions[state.index].finished) {
      event.preventDefault();
      if (!event.repeat) nextQuestion();
    } else if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
    }
  });
  updateModeButton();
}

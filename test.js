"use strict";

// 外部ライブラリ不要。node test.js で実行する。
const assert = require("node:assert/strict");
const { dayNumber, dateParts, weekday, weekdayDistance, daysInMonth, generateQuestions, hintDates, newQuestion, startQuestion, useHint, submitAnswer, totalScore, timeStats, formatTime, resultRows, hintSummary, formatScreenshotDate, drawResultImage, calendarWeeks } = require("./script.js");

assert.equal(weekday(dayNumber(1970, 1, 1)), 4);
assert.equal(weekday(dayNumber(2026, 12, 18)), 5);
assert.equal(weekday(dayNumber(1900, 1, 1)), 1);
assert.equal(weekday(dayNumber(2000, 1, 1)), 6);
assert.equal(daysInMonth(1900, 2), 28);
assert.equal(daysInMonth(2100, 2), 28);
assert.equal(daysInMonth(2000, 2), 29);
for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) {
  assert.equal(weekdayDistance(a, b), Math.min((a - b + 7) % 7, (b - a + 7) % 7));
}

let generated = 0;
function check(config) {
  const qs = generateQuestions(config);
  const ds = qs.map(dateParts);
  const { level, count, year, month } = config;
  assert.equal(qs.length, count);
  assert.equal(new Set(qs).size, count);
  if (level === 1) assert(ds.every(d => d.year === year && d.month === month));
  else assert.equal(new Set(ds.map(d => d.month)).size, count);
  if (level === 2) assert(ds.every(d => d.year === year));
  if (level >= 3) {
    const span = [0, 0, 0, 5, 10, 28, 200][level];
    const end = level === 6 ? 2099 : year;
    assert(ds.every(d => d.year >= end - span + 1 && d.year <= end));
    if (level === 3 && count === 10) {
      for (let y = end - 4; y <= end; y++) assert.equal(ds.filter(d => d.year === y).length, 2);
    } else assert.equal(new Set(ds.map(d => d.year)).size, count);
  }
  for (let i = 1; i < count; i++) {
    const gap = Math.abs(qs[i] - qs[i - 1]);
    if (level === 1) assert(gap >= 5);
    if (level === 2) assert(Math.abs(ds[i].month - ds[i - 1].month) >= 2);
    if (level === 3 || level === 4) assert(gap >= 366);
    if (level === 5) assert(gap >= 1000);
    if (level === 6) for (let j = 0; j < i; j++) assert(Math.abs(qs[i] - qs[j]) >= 1000);
  }
  generated++;
}
for (const count of [2, 10]) for (let i = 0; i < 100; i++) {
  for (const year of [1900, 2000, 2024, 2026, 2099]) {
    for (const month of [1, 2, 4, 12]) check({ level: 1, count, year, month });
    check({ level: 2, count, year });
  }
  for (const year of [1904, 2000, 2026, 2099]) check({ level: 3, count, year });
  for (const year of [1909, 2000, 2026, 2099]) check({ level: 4, count, year });
  for (const year of [1927, 2000, 2026, 2099]) check({ level: 5, count, year });
  check({ level: 6, count });
}
assert.throws(() => generateQuestions({ level: 5, count: 10, year: 1926 }));

// 全レベルのヒントを平年・閏年・世紀境界の日付で検証する。
let hints = 0;
function checkHint(level, n, currentYear) {
  const { year, month, day } = dateParts(n);
  const results = hintDates(level, n, currentYear);
  const ds = results.map(dateParts);
  if (level <= 4) {
    assert.equal(results.length, 1);
    const d = ds[0];
    assert.equal(d.month, month);
    if (level === 1) {
      assert.equal(d.year, year);
      assert(day <= 2 ? d.day === day + 2 : day - d.day >= 2 && day - d.day <= 4);
    } else {
      assert.equal(Math.abs(d.year - year), level - 2);
      assert(Math.abs(d.day - day) >= 13);
    }
  } else {
    assert.equal(results.length, 2);
    assert.equal(new Set(ds.map(d => d.year)).size, 2);
    assert(results.every(d => weekday(d) === weekday(n)));
    assert(ds.every(d => d.year !== year && d.month === month));
    if (month === 2 && day === 29) {
      assert(ds.some(d => d.day === 29));
      assert(ds.every(d => d.day === 28 || d.day === 29));
    } else assert(ds.every(d => d.day === day));
    if (level === 5) {
      assert(ds[0].year < year);
      if (month === 2 && day === 29) {
        assert(ds[1].year < year);
        const exact = ds.find(d => d.day === 29);
        for (let y = exact.year + 1; y < year; y++) {
          assert(daysInMonth(y, 2) !== 29 || weekday(dayNumber(y, 2, 29)) !== weekday(n));
        }
      } else {
        assert(ds[1].year > year);
        for (let y = ds[0].year + 1; y < year; y++) assert.notEqual(weekday(dayNumber(y, month, day)), weekday(n));
        for (let y = year + 1; y < ds[1].year; y++) assert.notEqual(weekday(dayNumber(y, month, day)), weekday(n));
      }
    } else assert(ds.every(d => d.year < currentYear));
  }
  hints++;
}
for (const year of [1900, 1904, 1928, 1968, 1996, 2000, 2024, 2026, 2096, 2100, 2104]) {
  for (let month = 1; month <= 12; month++) for (let day = 1; day <= daysInMonth(year, month); day++) {
    for (let level = 1; level <= 6; level++) checkHint(level, dayNumber(year, month, day), 2026);
  }
}
// 56年間では不足する可能性がある将来の年にも対応する。
for (let year = 1900; year <= 2104; year++) {
  if (daysInMonth(year, 2) === 29) {
    for (const current of [2026, 2099, 2100, 2104, 2120, 2130, 2150, 2200]) checkHint(6, dayNumber(year, 2, 29), current);
  }
}
assert.deepEqual(hintDates(5, dayNumber(2024, 2, 29)).map(dateParts), [{year:1996,month:2,day:29},{year:2019,month:2,day:28}]);
assert.deepEqual(hintDates(5, dayNumber(2020, 11, 22)).map(dateParts), [{year:2015,month:11,day:22},{year:2026,month:11,day:22}]);

// すべての回答順とヒント有無で得点の範囲・計算を検証する。
let cases = 0;
for (const hint of [false, true]) for (let correct = 0; correct < 7; correct++) {
  for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) for (let c = 0; c < 7; c++) {
    if (new Set([a,b,c]).size !== 3) continue;
    const q = newQuestion(dayNumber(2026, 12, 13) + correct);
    startQuestion(q, 1000);
    if (hint) {
      assert(useHint(q, 1, 2026));
      assert(!useHint(q, 1, 2026));
    }
    for (const r of [a,b,c]) if (!q.finished) submitAnswer(q,r,2500);
    assert(q.finished);
    assert.equal(q.elapsed, 1.5);
    assert.equal(q.score, 10 - Number(hint) - q.answers.reduce((s,r) => s + weekdayDistance(r.day,correct),0));
    assert(q.score >= (hint ? 1 : 2) && q.score <= (hint ? 9 : 10));
    assert.equal(submitAnswer(q, correct, 9000), null);
    assert(!useHint(q, 1, 2026));
    assert.equal(q.elapsed, 1.5);
    cases++;
  }
}
const q1 = newQuestion(dayNumber(2026, 12, 18));
startQuestion(q1, 1000);
assert.equal(submitAnswer(q1, 4, 3000).finished, false);
assert.equal(submitAnswer(q1, 4, 3500), null);
assert(useHint(q1, 1, 2026));
assert.equal(submitAnswer(q1, 5, 5000).score, 8);
const q2 = newQuestion(dayNumber(2026, 12, 19));
startQuestion(q2, 20000);
submitAnswer(q2, 6, 32500);
const q3 = newQuestion(dayNumber(2026, 12, 20));
startQuestion(q3, 40000);
useHint(q3, 1, 2026);
assert.equal(totalScore([q1,q2,q3]), 18);
assert.deepEqual(timeStats([q1,q2,q3]), {total:16.5, average:8.25, max:12.5, min:4});
assert.equal(formatTime(4), "4.0");
assert.equal(formatTime(12.5), "12.5");
assert.equal(formatTime(10), "10.0");
assert.equal(formatTime(123.456), "123.5");
assert.equal(formatTime(null), "—");
assert.deepEqual(calendarWeeks(2024,2)[0], [null,null,null,null,1,2,3]);
assert.equal(calendarWeeks(2024,2).flat().filter(Boolean).length,29);
assert.equal(calendarWeeks(1900,2).flat().filter(Boolean).length,28);
console.log(`OK: 出題 ${generated} セット、ヒント ${hints} ケース、得点 ${cases} ケース、時間・カレンダー・閏年`);

// 通常画面と撮影用画像のデータを検証する。
const screenshotRows = resultRows([q1, q2, q3, newQuestion(dayNumber(2026, 12, 21))], true, 2);
assert.equal(screenshotRows.length, 4);
assert.equal(screenshotRows[0].hint, true);
assert.equal(screenshotRows[0].score, 8);
assert.equal(screenshotRows[2].status, "途中終了");
assert.equal(screenshotRows[3].history, "未出題");
assert.equal(hintSummary([q1,q2,q3]), "ヒント使用：2回（-1点）");

// Canvasへの描画命令を模擬し、全10問・全情報が画像内に配置されることを検証する。
const generatedAt = new Date(2026, 11, 30, 11, 40);
assert.equal(formatScreenshotDate(generatedAt), "2026/12/30 (水) 11:40");
assert.equal(formatScreenshotDate(new Date(2027, 0, 1, 0, 5)), "2027/01/01 (金) 00:05");
const drawn = [];
const ctx = {
  scale() {}, fillRect() {}, beginPath() {}, moveTo() {}, arcTo() {}, closePath() {}, fill() {}, lineTo() {}, stroke() {},
  measureText(value) { return { width: String(value).length * 16 }; },
  fillText(value, x, y) { drawn.push({value, x, y, align: this.textAlign, font: this.font}); }
};
const canvas = { getContext: () => ctx };
const ten = Array.from({ length: 10 }, (_, i) => ({ ...screenshotRows[0], number: i + 1, date: "2026/12/" + (i + 1) }));
drawResultImage(canvas, { generatedAt, summary:"レベル1・通常モード", score:80, maxScore:100, note:"", hints:"ヒント使用：10回（-10点）", rows:ten, times:{total:125.5, average:12.55, max:15, min:8} });
assert.equal(canvas.width, 1520);
assert(canvas.height > 2000);
assert(ten.every(row => drawn.some(t => t.value === row.date)));
assert(drawn.some(t => t.value === "125.5秒"));
assert(!drawn.some(t => t.value.includes("全問終了しました")));
assert(drawn.some(t => t.value === "秒"));
assert(!drawn.some(t => t.value === "時間（秒）"));
assert(drawn.some(t => t.value === "8" && t.font.startsWith("700 ")));
assert(!drawn.some(t => t.value === "8点"));
assert(ten.every(row => drawn.some(t => t.value === row.date && t.align === "left")));
assert(drawn.some(t => t.value === "回答履歴" && t.align === "left"));
assert(drawn.some(t => t.value === "ヒント使用" && t.align === "left"));
assert.equal(canvas.height, 2238);
const footer = drawn.at(-1);
assert.equal(footer.value, "2026/12/30 (水) 11:40");
assert.equal(footer.align, "right");
assert.equal(footer.x, canvas.width / 2 - 30);
assert(footer.font.startsWith("500 17px"));
assert(footer.y > Math.max(...drawn.slice(0, -1).map(t => t.y)));
assert(footer.y + 17 / 2 < canvas.height / 2 - 12);
const completedHeight = canvas.height;
drawResultImage(canvas, { generatedAt, summary:"レベル1・通常モード", score:8, maxScore:100, note:"途中終了（1問完了）", hints:"ヒント使用：1回（-1点）", rows:ten, times:{total:4, average:4, max:4, min:4} });
assert(canvas.height > completedHeight);
assert(drawn.some(t => t.value === "途中終了（1問完了）"));
assert(drawn.every(t => t.x >= 0 && t.x <= canvas.width / 2 && t.y >= 0 && t.y <= canvas.height / 2));
drawn.length = 0;
drawResultImage(canvas, { generatedAt, summary:"レベル1・お試しモード", score:16, maxScore:20, note:"", hints:"ヒント使用：0回（-0点）", rows:ten.slice(0, 2), times:{total:4, average:2, max:3, min:1} });
assert.equal(drawn.at(-1).value, "2026/12/30 (水) 11:40");
assert.equal(drawn.at(-1).align, "right");
assert(drawn.at(-1).y + 17 / 2 < canvas.height / 2 - 12);
console.log("OK: 結果画像・小数第一位・ヒント表記・日時表示");

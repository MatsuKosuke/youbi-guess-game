"use strict";

// 外部ライブラリ不要．node test.js で実行する．
const assert = require("node:assert/strict");
const { dayNumber, dateParts, weekday, weekdayDistance, generateQuestions, newQuestion, submitAnswer, totalScore } = require("./script.js");

assert.equal(weekday(dayNumber(1970, 1, 1)), 3);
assert.equal(weekday(dayNumber(2026, 12, 18)), 4);
assert.equal(weekday(dayNumber(1900, 1, 1)), 0);
assert.equal(weekday(dayNumber(2000, 1, 1)), 5);
assert.equal(dayNumber(1900, 3, 1) - dayNumber(1900, 2, 1), 28);
assert.equal(dayNumber(2000, 3, 1) - dayNumber(2000, 2, 1), 29);
assert.equal(dayNumber(2024, 3, 1) - dayNumber(2024, 2, 1), 29);
for (let a = 0; a < 7; a++) {
  for (let b = 0; b < 7; b++) {
    assert.equal(weekdayDistance(a, b), Math.min((a - b + 7) % 7, (b - a + 7) % 7));
  }
}

let tested = 0;
function check(config) {
  const questions = generateQuestions(config);
  const dates = questions.map(dateParts);
  assert.equal(questions.length, config.count);
  assert.equal(new Set(questions).size, config.count);
  const { level, year, month, count } = config;
  if (level === 1) assert(dates.every(d => d.year === year && d.month === month));
  if (level === 2) {
    assert(dates.every(d => d.year === year));
    assert.equal(new Set(dates.map(d => d.month)).size, count);
  }
  if (level === 3 || level === 4) {
    const span = level === 3 ? 5 : 10;
    assert(dates.every(d => d.year >= year - span + 1 && d.year <= year));
    if (level === 3 && count === 10) {
      for (let y = year - 4; y <= year; y++) assert.equal(dates.filter(d => d.year === y).length, 2);
    } else assert.equal(new Set(dates.map(d => d.year)).size, count);
  }
  if (level === 5) {
    assert(questions.every(n => n >= dayNumber(1970, 1, 1) && n <= dayNumber(2038, 1, 19)));
    assert.equal(new Set(dates.map(d => d.year)).size, count);
  }
  for (let i = 1; i < count; i++) {
    const gap = Math.abs(questions[i] - questions[i - 1]);
    if (level === 1) assert(gap >= 5);
    if (level === 2) assert(Math.abs(dates[i].month - dates[i - 1].month) >= 2);
    if (level === 3 || level === 4) assert(gap >= 366);
    if (level === 5) assert(gap >= 1000);
  }
  tested++;
}

// 境界年・閏年・通常年と各モードで繰り返し検証する．
for (const count of [2, 10]) {
  for (let i = 0; i < 100; i++) {
    for (const year of [1900, 2000, 2024, 2026, 2099]) {
      for (const month of [1, 2, 4, 12]) check({ level: 1, count, year, month });
      check({ level: 2, count, year });
    }
    for (const year of [1904, 2000, 2026, 2099]) check({ level: 3, count, year });
    for (const year of [1909, 2000, 2026, 2099]) check({ level: 4, count, year });
    check({ level: 5, count });
  }
}

const friday = dayNumber(2026, 12, 18);
let q = newQuestion(friday);
assert.equal(submitAnswer(q, 0).distance, 3);
assert.equal(submitAnswer(q, 0), null);
assert.equal(submitAnswer(q, 1).distance, 3);
assert.equal(submitAnswer(q, 2).score, 2);
assert.equal(submitAnswer(q, 4), null);
q = newQuestion(friday);
assert.equal(submitAnswer(q, 3).distance, 1);
assert.equal(submitAnswer(q, 4).score, 9);
assert.equal(submitAnswer(newQuestion(friday), 4).score, 10);
const unfinished = newQuestion(friday);
submitAnswer(unfinished, 3);
assert.equal(totalScore([q, unfinished, newQuestion(friday)]), 9);

// 全曜日・全回答順で，得点範囲と終了条件を検証する．
let scoreCases = 0;
for (let correct = 0; correct < 7; correct++) {
  for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) for (let c = 0; c < 7; c++) {
    if (new Set([a, b, c]).size !== 3) continue;
    const question = newQuestion(dayNumber(2026, 12, 14) + correct);
    for (const answer of [a, b, c]) {
      if (!question.finished) submitAnswer(question, answer);
    }
    assert(question.finished);
    assert(question.score >= 1 && question.score <= 10);
    assert.equal(question.score, 10 - question.answers.reduce((s, r) => s + weekdayDistance(r.day, correct), 0));
    scoreCases++;
  }
}
assert.throws(() => generateQuestions({ level: 3, count: 10, year: 1903 }));
assert.throws(() => generateQuestions({ level: 4, count: 10, year: 2100 }));
console.log(`OK: ランダム出題 ${tested} セット，得点計算 ${scoreCases} ケース，暦・途中終了・入力制約`);

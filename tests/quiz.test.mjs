import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choiceOrder, isCorrect, pickExam, gradeExam, sectionStats } from '../js/quiz.js';
import { emptyState, parseState, loadState, saveState, recordAnswer, toggleBookmark } from '../js/storage.js';

const make = (section, n) => Array.from({ length: n }, (_, i) => ({
  id: `${section}-${i}`, section, choices: ['a', 'b', 'c', 'd'], answer: 0,
}));
const pool = ['a', 'b', 'c', 'd', 'e', 'f'].flatMap((s) => make(s, 25));

test('보기를 섞어도 모든 보기가 남고 정답은 원본 인덱스로 판정한다', () => {
  const q = { choices: ['a', 'b', 'c', 'd'], answer: 2 };
  for (let i = 0; i < 100; i++) {
    const order = choiceOrder(q);
    assert.deepEqual([...order].sort(), [0, 1, 2, 3]);
    assert.equal(order.filter((orig) => isCorrect(q, orig)).length, 1);
  }
});

test('모의고사는 중복 없이 섹션별로 고르게 뽑는다', () => {
  for (const count of [10, 40]) {
    const picked = pickExam(pool, count);
    assert.equal(picked.length, count);
    assert.equal(new Set(picked.map((q) => q.id)).size, count);
    const perSection = Object.values(Object.groupBy(picked, (q) => q.section)).map((g) => g.length);
    assert.equal(perSection.length, 6);
    assert.ok(Math.max(...perSection) - Math.min(...perSection) <= 1);
  }
  assert.equal(pickExam(make('a', 3), 10).length, 3);
});

test('채점: 안 푼 문제는 오답이다', () => {
  const list = make('a', 4);
  const result = gradeExam(list, { 'a-0': 0, 'a-1': 1 });
  assert.equal(result.correct, 1);
  assert.equal(result.score, 25);
  assert.deepEqual(result.wrong, ['a-1', 'a-2', 'a-3']);
  assert.deepEqual(result.bySection.a, { correct: 1, total: 4 });
});

test('틀리면 오답노트에 들어가고 맞히면 빠진다', () => {
  const state = emptyState();
  recordAnswer(state, 'x', false, 1);
  assert.equal(state.wrong.x, 1);
  recordAnswer(state, 'x', true, 2);
  assert.equal('x' in state.wrong, false);
  assert.deepEqual(state.records.x, { attempts: 2, correct: 1, last: true });
});

test('진도율과 정답률', () => {
  const stats = sectionStats(make('a', 4), { 'a-0': { last: true }, 'a-1': { last: false } });
  assert.deepEqual(stats, { total: 4, solved: 2, correct: 1, progress: 50, accuracy: 50 });
});

test('북마크 토글', () => {
  const state = emptyState();
  assert.equal(toggleBookmark(state, 'x'), true);
  assert.equal(toggleBookmark(state, 'x'), false);
});

test('저장한 기록과 백업을 그대로 복원한다', () => {
  const memory = new Map();
  const store = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) };
  const state = emptyState();
  recordAnswer(state, 'x', false, 1);
  toggleBookmark(state, 'y', 2);
  assert.equal(saveState(store, state), true);
  assert.deepEqual(loadState(store), state);
  assert.deepEqual(parseState(JSON.stringify(state)), state);
});

test('잘못된 백업은 거부하고, 저장 실패는 알린다', () => {
  for (const text of ['', 'abc', 'null', '{}', '{"version":2,"records":{}}']) {
    assert.throws(() => parseState(text));
  }
  assert.deepEqual(loadState({ getItem: () => 'broken' }), emptyState());
  assert.equal(saveState({ setItem: () => { throw new Error('full'); } }, emptyState()), false);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choiceOrder, isCorrect, pickExam, gradeExam, sectionStats, pickVariant, onePerConcept, spreadByConcept, conceptStatus, recommendSection } from '../js/quiz.js';
import { emptyState, parseState, loadState, saveState, recordAnswer, toggleBookmark } from '../js/storage.js';

const make = (section, n) => Array.from({ length: n }, (_, i) => ({
  id: `${section}-${i}`, section, concept: `${section}-c${i}`, choices: ['a', 'b', 'c', 'd'], answer: 0,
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

// 개념마다 문제가 3개인 묶음
const variants = (concept, section = 's') => [0, 1, 2].map((i) => ({ id: `${concept}-${i}`, section, concept }));

test('모의고사는 한 개념을 한 번만 낸다', () => {
  const list = ['a', 'b', 'c', 'd'].flatMap((c, i) => variants(c, i % 2 ? 'x' : 'y'));
  for (let i = 0; i < 50; i++) {
    const picked = pickExam(list, 10);
    assert.equal(picked.length, 4);
    assert.equal(new Set(picked.map((q) => q.concept)).size, 4);
  }
});

test('같은 개념에서는 안 푼 문제, 틀린 문제, 적게 푼 문제 순으로 고른다', () => {
  const list = variants('a');
  const records = { 'a-0': { last: true, attempts: 1 }, 'a-1': { last: false, attempts: 3 } };
  assert.equal(pickVariant(list, records).id, 'a-2');
  records['a-2'] = { last: true, attempts: 5 };
  assert.equal(pickVariant(list, records).id, 'a-1');
  records['a-1'].last = true;
  assert.equal(pickVariant(list, records).id, 'a-0');
});

test('개념 한 바퀴와 전체 문제 배치', () => {
  const list = [...variants('a'), ...variants('b'), ...variants('c').slice(0, 1)];
  assert.deepEqual(onePerConcept(list).map((q) => q.concept), ['a', 'b', 'c']);
  const spread = spreadByConcept(list);
  assert.deepEqual(spread.map((q) => q.concept), ['a', 'b', 'c', 'a', 'b', 'a', 'b']);
  assert.equal(new Set(spread.map((q) => q.id)).size, list.length);
});

test('개념 숙련도: 서로 다른 문제 2개를 맞혀야 익힘', () => {
  const list = variants('a');
  const ok = { last: true, attempts: 1 };
  assert.equal(conceptStatus(list, {}), 'new');
  assert.equal(conceptStatus(list, { 'a-0': { last: true, attempts: 9 } }), 'learning');
  assert.equal(conceptStatus(list, { 'a-0': ok, 'a-1': ok }), 'mastered');
  assert.equal(conceptStatus(list, { 'a-0': ok, 'a-1': ok, 'a-2': { last: false, attempts: 1 } }), 'weak');
  assert.equal(conceptStatus(list.slice(0, 1), { 'a-0': ok }), 'mastered');
});

test('진단 추천: 정답 비율이 가장 낮은 섹션, 같으면 앞 단계, 모두 맞히면 없음', () => {
  const order = ['a', 'b', 'c'];
  const s = (correct, total) => ({ correct, total });
  assert.equal(recommendSection({ a: s(2, 2), b: s(1, 2), c: s(0, 1) }, order), 'c');
  assert.equal(recommendSection({ c: s(0, 2), b: s(0, 1), a: s(1, 1) }, order), 'b');
  assert.equal(recommendSection({ a: s(2, 2), b: s(1, 1) }, order), null);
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

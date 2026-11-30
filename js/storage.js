// 학습 기록 저장과 백업. 기록은 이 기기의 localStorage에만 남는다.

export const STORAGE_KEY = 'ds-quiz-state-v1';

export function emptyState() {
  return {
    version: 1,
    records: {},   // { id: { attempts, correct, last } }
    wrong: {},     // { id: 틀린 시각 }
    bookmarks: {}, // { id: 저장 시각 }
    study: null,   // 이어서 풀기
    exam: null,    // 진행 중인 모의고사
    history: [],   // 모의고사 결과
  };
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** 저장된 값이나 백업을 검사해서 상태 객체로 바꾼다. 형식이 다르면 예외. */
export function parseState(text) {
  const data = JSON.parse(text);
  if (!isPlainObject(data) || data.version !== 1 || !isPlainObject(data.records)) {
    throw new Error('이 앱의 백업 형식이 아닙니다.');
  }
  const state = emptyState();
  for (const key of ['records', 'wrong', 'bookmarks']) {
    if (isPlainObject(data[key])) state[key] = data[key];
  }
  if (isPlainObject(data.study)) state.study = data.study;
  if (isPlainObject(data.exam)) state.exam = data.exam;
  if (Array.isArray(data.history)) state.history = data.history;
  return state;
}

export function loadState(store) {
  try {
    const text = store.getItem(STORAGE_KEY);
    return text ? parseState(text) : emptyState();
  } catch {
    return emptyState();
  }
}

/** 저장에 실패하면 false. */
export function saveState(store, state) {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** 틀리면 오답노트에 넣고, 맞히면 오답노트에서 뺀다. */
export function recordAnswer(state, id, correct, now = Date.now()) {
  const r = (state.records[id] ??= { attempts: 0, correct: 0, last: false });
  r.attempts++;
  if (correct) {
    r.correct++;
    delete state.wrong[id];
  } else {
    state.wrong[id] = now;
  }
  r.last = correct;
}

export function toggleBookmark(state, id, now = Date.now()) {
  if (state.bookmarks[id]) delete state.bookmarks[id];
  else state.bookmarks[id] = now;
  return Boolean(state.bookmarks[id]);
}

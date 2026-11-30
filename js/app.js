import { shuffle, choiceOrder, isCorrect, pickExam, gradeExam, sectionStats } from './quiz.js';
import { emptyState, parseState, loadState, saveState, recordAnswer, toggleBookmark } from './storage.js';

const EXAMS = {
  mini: { name: '미니 모의고사', count: 10, minutes: 10 },
  full: { name: '실전 모의고사', count: 40, minutes: 40 },
};
const LABELS = ['A', 'B', 'C', 'D'];

const view = document.getElementById('view');
let sections = [];
let questions = [];
let byId = new Map();
let state = loadState(window.localStorage);
let timerId = null;
let examResult = null; // 방금 끝낸 모의고사

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function save() {
  if (!saveState(window.localStorage, state)) {
    alert('기록을 저장하지 못했습니다. 저장 공간이나 개인정보 보호 모드를 확인하세요.');
  }
}

const go = (hash) => {
  if (location.hash === hash) render();
  else location.hash = hash;
};

function draw(html, { keepScroll = false } = {}) {
  view.innerHTML = html;
  if (!keepScroll) window.scrollTo(0, 0);
}

function on(selector, handler) {
  view.querySelectorAll(selector).forEach((el) => el.addEventListener('click', () => handler(el)));
}

const header = (title, back = '#/') => `
  <header class="bar">
    <a class="back" href="${back}" aria-label="뒤로">‹</a>
    <h1>${esc(title)}</h1>
  </header>`;

const sectionName = (id) => sections.find((s) => s.id === id)?.title ?? id;
const inSection = (id) => questions.filter((q) => q.section === id);
const known = (ids) => ids.filter((id) => byId.has(id));

/* ---------- 홈 ---------- */

function home() {
  const all = sectionStats(questions, state.records);
  const wrongCount = known(Object.keys(state.wrong)).length;
  const markCount = known(Object.keys(state.bookmarks)).length;
  const study = state.study;
  draw(`
    <header class="hero">
      <p>데이터 사이언스 필기</p>
      <h1>${all.solved} / ${all.total}<small>문제 풀이</small></h1>
      <div class="meter"><i style="width:${all.progress}%"></i></div>
      <p>최근 풀이 기준 정답률 ${all.accuracy}%</p>
    </header>

    ${state.exam ? `<a class="card resume" href="#/exam"><b>진행 중인 모의고사</b><span>이어서 풀기 ›</span></a>` : ''}
    ${study ? `<a class="card resume" href="#/study"><b>이어서 풀기</b><span>${esc(study.title)} · ${study.index + 1}/${study.ids.length} ›</span></a>` : ''}

    <div class="grid">
      <button class="tile" data-exam="mini"><b>미니 모의고사</b><span>10문제 · 10분</span></button>
      <button class="tile" data-exam="full"><b>실전 모의고사</b><span>40문제 · 40분</span></button>
      <a class="tile" href="#/list/wrong"><b>오답노트</b><span>${wrongCount}문제</span></a>
      <a class="tile" href="#/list/bookmarks"><b>북마크</b><span>${markCount}문제</span></a>
    </div>

    <h2>단계별 학습</h2>
    ${sections.map((s, i) => {
      const st = sectionStats(inSection(s.id), state.records);
      return `
      <a class="card section" href="#/section/${s.id}">
        <em>${i + 1}</em>
        <div>
          <b>${esc(s.title)}</b>
          <span>${esc(s.description)}</span>
          <div class="meter"><i style="width:${st.progress}%"></i></div>
          <span>${st.solved}/${st.total} 풀이${st.solved ? ` · 정답률 ${st.accuracy}%` : ''}</span>
        </div>
      </a>`;
    }).join('')}

    <a class="textlink" href="#/settings">기록 백업·초기화</a>
  `);
  on('[data-exam]', (el) => startExam(el.dataset.exam));
}

/* ---------- 섹션 ---------- */

function sectionPage(id) {
  const section = sections.find((s) => s.id === id);
  if (!section) return go('#/');
  const list = inSection(id);
  const unsolved = list.filter((q) => !state.records[q.id]);
  const topics = [...new Set(list.map((q) => q.topic))];
  const sets = [
    { label: '처음부터 순서대로', items: list },
    { label: '안 푼 문제만', items: unsolved },
    { label: '무작위로 섞어서', items: list, random: true },
    { label: '초급만', items: list.filter((q) => q.level === '초급') },
    { label: '중급만', items: list.filter((q) => q.level === '중급') },
  ];
  const topicSets = topics.map((t) => ({ label: t, items: list.filter((q) => q.topic === t) }));
  const every = [...sets, ...topicSets];
  const row = (set, i) => `
    <button class="card row" data-set="${i}" ${set.items.length ? '' : 'disabled'}>
      <b>${esc(set.label)}</b><span>${set.items.length}문제 ›</span>
    </button>`;
  draw(`
    ${header(section.title)}
    <p class="lead">${esc(section.description)}</p>
    ${sets.map(row).join('')}
    <h2>주제별</h2>
    ${topicSets.map((s, i) => row(s, i + sets.length)).join('')}
  `);
  on('[data-set]', (el) => {
    const set = every[Number(el.dataset.set)];
    const items = set.random ? shuffle(set.items) : set.items;
    startStudy(`${section.title} · ${set.label}`, items.map((q) => q.id));
  });
}

/* ---------- 학습 모드 ---------- */

function startStudy(title, ids) {
  if (!ids.length) return;
  state.study = { title, ids, index: 0, order: null, picked: null, correct: 0 };
  save();
  go('#/study');
}

function questionHead(q) {
  const marked = Boolean(state.bookmarks[q.id]);
  return `
    <div class="meta">
      <span class="chip">${esc(sectionName(q.section))}</span>
      <span class="chip">${esc(q.topic)}</span>
      <span class="chip">${esc(q.level)}</span>
      <button class="mark ${marked ? 'active' : ''}" data-mark="${q.id}" aria-pressed="${marked}">${marked ? '★' : '☆'} 북마크</button>
    </div>
    <p class="question">${esc(q.question)}</p>`;
}

function bindMark() {
  on('[data-mark]', (el) => {
    const marked = toggleBookmark(state, el.dataset.mark);
    save();
    el.classList.toggle('active', marked);
    el.setAttribute('aria-pressed', marked);
    el.textContent = `${marked ? '★' : '☆'} 북마크`;
  });
}

/** 채점 후의 보기 목록. 정답과 내가 고른 답을 표시하고 보기별 설명을 붙인다. */
function reviewChoices(q, order, picked) {
  return order.map((orig, i) => {
    const cls = orig === q.answer ? 'right' : orig === picked ? 'wrong' : 'dim';
    const tag = orig === q.answer ? '정답' : orig === picked ? '내가 고른 답' : '';
    const note = q.choiceNotes?.[orig];
    return `
      <div class="choice ${cls}">
        <em>${LABELS[i]}</em>
        <div>
          ${tag ? `<strong>${tag}</strong>` : ''}
          <span>${esc(q.choices[orig])}</span>
          ${note ? `<small>${esc(note)}</small>` : ''}
        </div>
      </div>`;
  }).join('');
}

const answerChoices = (q, order, selected) => order.map((orig, i) => `
  <button class="choice ${selected === orig ? 'selected' : ''}" data-choice="${orig}">
    <em>${LABELS[i]}</em><div><span>${esc(q.choices[orig])}</span></div>
  </button>`).join('');

function studyPage({ keepScroll = false } = {}) {
  const s = state.study;
  if (!s) return go('#/');
  // 문제 파일이 바뀌어 사라진 ID는 건너뛴다.
  while (s.index < s.ids.length && !byId.has(s.ids[s.index])) s.index++;
  if (s.index >= s.ids.length) return studyDone();

  const q = byId.get(s.ids[s.index]);
  if (!s.order || s.order.length !== q.choices.length) {
    s.order = choiceOrder(q);
    s.picked = null;
    save();
  }
  const answered = s.picked !== null;
  const ok = answered && isCorrect(q, s.picked);
  const answerLabel = LABELS[s.order.indexOf(q.answer)];

  draw(`
    ${header(s.title)}
    <div class="count">${s.index + 1} / ${s.ids.length}</div>
    <div class="meter"><i style="width:${((s.index + 1) / s.ids.length) * 100}%"></i></div>
    ${questionHead(q)}
    <div class="choices">
      ${answered ? reviewChoices(q, s.order, s.picked) : answerChoices(q, s.order, null)}
    </div>
    ${answered ? `
      <section class="result ${ok ? 'ok' : 'no'}" aria-live="polite">
        <h3>${ok ? '정답입니다' : `오답입니다 · 정답은 ${answerLabel}`}</h3>
        <p>${esc(q.explanation)}</p>
      </section>
      <button class="primary" data-next>${s.index + 1 < s.ids.length ? '다음 문제' : '결과 보기'}</button>
    ` : ''}
    ${s.index > 0 ? '<button class="ghost" data-prev>이전 문제</button>' : ''}
  `, { keepScroll });

  bindMark();
  on('[data-choice]', (el) => {
    s.picked = Number(el.dataset.choice);
    const correct = isCorrect(q, s.picked);
    if (correct) s.correct++;
    recordAnswer(state, q.id, correct);
    save();
    studyPage({ keepScroll: true });
    view.querySelector('.result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  const move = (step) => {
    s.index += step;
    s.order = null;
    s.picked = null;
    save();
    studyPage();
  };
  on('[data-next]', () => move(1));
  on('[data-prev]', () => move(-1));
}

function studyDone() {
  const { title, ids, correct } = state.study;
  state.study = null;
  save();
  const wrongIds = ids.filter((id) => state.wrong[id] && byId.has(id));
  draw(`
    ${header('풀이 완료')}
    <div class="scorebox">
      <p>${esc(title)}</p>
      <h2>이번에 맞힌 답 ${correct}개</h2>
      <p>전체 ${ids.length}문제</p>
    </div>
    ${wrongIds.length ? `<button class="primary" data-retry>틀린 ${wrongIds.length}문제 다시 풀기</button>` : ''}
    <a class="ghost" href="#/">홈으로</a>
  `);
  on('[data-retry]', () => startStudy('틀린 문제 다시 풀기', wrongIds));
}

/* ---------- 오답노트 · 북마크 ---------- */

function listPage(kind) {
  const isWrong = kind === 'wrong';
  const title = isWrong ? '오답노트' : '북마크';
  const source = isWrong ? state.wrong : state.bookmarks;
  const ids = known(Object.keys(source)).sort((a, b) => source[b] - source[a]);
  draw(`
    ${header(title)}
    <p class="lead">${isWrong ? '틀린 문제가 모입니다. 다시 풀어 맞히면 목록에서 빠집니다.' : '다시 보고 싶어 저장한 문제입니다.'}</p>
    ${ids.length ? `
      <button class="primary" data-all>${ids.length}문제 모두 풀기</button>
      ${ids.map((id, i) => `
        <button class="card item" data-one="${i}">
          <span>${esc(sectionName(byId.get(id).section))} · ${esc(byId.get(id).topic)}</span>
          <b>${esc(byId.get(id).question)}</b>
        </button>`).join('')}
    ` : '<p class="empty">아직 문제가 없습니다.</p>'}
  `);
  on('[data-all]', () => startStudy(title, shuffle(ids)));
  on('[data-one]', (el) => startStudy(title, ids.slice(Number(el.dataset.one))));
}

/* ---------- 모의고사 ---------- */

function startExam(type) {
  if (state.exam && !confirm('진행 중인 모의고사를 버리고 새로 시작할까요?')) return;
  const cfg = EXAMS[type];
  const picked = pickExam(questions, cfg.count);
  state.exam = {
    type,
    ids: picked.map((q) => q.id),
    orders: Object.fromEntries(picked.map((q) => [q.id, choiceOrder(q)])),
    answers: {},
    index: 0,
    deadline: Date.now() + cfg.minutes * 60_000,
  };
  examResult = null;
  save();
  go('#/exam');
}

const clock = (ms) => {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
};

function examPage({ keepScroll = false } = {}) {
  clearInterval(timerId);
  const exam = state.exam;
  if (!exam) return go(examResult ? '#/result' : '#/');
  const stale = exam.ids.some((id) => !byId.has(id) || exam.orders[id].length !== byId.get(id).choices.length);
  if (stale) {
    state.exam = null;
    save();
    return go('#/');
  }
  if (Date.now() >= exam.deadline) return finishExam();

  const q = byId.get(exam.ids[exam.index]);
  const last = exam.index === exam.ids.length - 1;
  draw(`
    ${header(EXAMS[exam.type].name)}
    <div class="count">${exam.index + 1} / ${exam.ids.length}<b id="clock">${clock(exam.deadline - Date.now())}</b></div>
    <div class="dots">
      ${exam.ids.map((id, i) => `<button data-jump="${i}" class="${id in exam.answers ? 'done' : ''} ${i === exam.index ? 'now' : ''}" aria-label="${i + 1}번 문제">${i + 1}</button>`).join('')}
    </div>
    ${questionHead(q)}
    <div class="choices">${answerChoices(q, exam.orders[q.id], exam.answers[q.id])}</div>
    <div class="pair">
      <button class="ghost" data-move="-1" ${exam.index === 0 ? 'disabled' : ''}>이전</button>
      <button class="ghost" data-move="1" ${last ? 'disabled' : ''}>다음</button>
    </div>
    <button class="primary" data-submit>채점하기</button>
  `, { keepScroll });

  // 번호 줄을 현재 문제가 가운데 오도록 맞춘다.
  const dots = view.querySelector('.dots');
  const now = dots.querySelector('.now');
  dots.scrollLeft += now.getBoundingClientRect().left - dots.getBoundingClientRect().left - (dots.clientWidth - now.offsetWidth) / 2;

  timerId = setInterval(() => {
    const left = exam.deadline - Date.now();
    if (left <= 0) finishExam();
    else document.getElementById('clock').textContent = clock(left);
  }, 500);

  bindMark();
  const jump = (i) => {
    exam.index = i;
    save();
    examPage();
  };
  on('[data-choice]', (el) => {
    exam.answers[q.id] = Number(el.dataset.choice);
    save();
    examPage({ keepScroll: true });
  });
  on('[data-move]', (el) => jump(exam.index + Number(el.dataset.move)));
  on('[data-jump]', (el) => jump(Number(el.dataset.jump)));
  on('[data-submit]', () => {
    const left = exam.ids.length - Object.keys(exam.answers).length;
    if (confirm(left ? `안 푼 문제가 ${left}개 있습니다. 채점할까요?` : '채점할까요?')) finishExam();
  });
}

function finishExam() {
  clearInterval(timerId);
  const exam = state.exam;
  if (!exam) return;
  const list = exam.ids.map((id) => byId.get(id));
  const result = gradeExam(list, exam.answers);
  // 답을 고른 문제만 학습 기록에 남긴다. 안 푼 문제는 점수에서만 오답이다.
  for (const q of list) {
    if (q.id in exam.answers) recordAnswer(state, q.id, isCorrect(q, exam.answers[q.id]));
  }
  state.history = [{ at: Date.now(), type: exam.type, score: result.score }, ...state.history].slice(0, 30);
  examResult = { ...result, exam };
  state.exam = null;
  save();
  go('#/result');
}

function resultPage() {
  if (!examResult) return go('#/');
  const { score, correct, total, bySection, wrong, exam } = examResult;
  draw(`
    ${header('채점 결과')}
    <div class="scorebox">
      <p>${EXAMS[exam.type].name}</p>
      <h2>${score}점</h2>
      <p>${total}문제 중 ${correct}문제 정답</p>
    </div>
    <h2>섹션별 점수</h2>
    ${sections.filter((s) => bySection[s.id]).map((s) => `
      <div class="card row"><b>${esc(s.title)}</b><span>${bySection[s.id].correct}/${bySection[s.id].total}</span></div>`).join('')}
    <h2>틀린 문제 ${wrong.length}개</h2>
    ${wrong.map((id) => {
      const q = byId.get(id);
      return `
      <details class="card">
        <summary>${esc(q.question)}</summary>
        ${id in exam.answers ? '' : '<p class="lead">답을 고르지 않았습니다.</p>'}
        <div class="choices">${reviewChoices(q, exam.orders[id], exam.answers[id])}</div>
        <p>${esc(q.explanation)}</p>
        <button class="mark ${state.bookmarks[id] ? 'active' : ''}" data-mark="${id}" aria-pressed="${Boolean(state.bookmarks[id])}">${state.bookmarks[id] ? '★' : '☆'} 북마크</button>
      </details>`;
    }).join('')}
    <a class="primary" href="#/">홈으로</a>
  `);
  bindMark();
}

/* ---------- 설정 ---------- */

function settingsPage() {
  const recent = state.history.slice(0, 5);
  draw(`
    ${header('기록 백업·초기화')}
    <p class="lead">학습 기록은 이 기기에만 저장됩니다. Safari 데이터를 지우거나 앱을 삭제하면 사라질 수 있으니 가끔 백업하세요.</p>
    ${recent.length ? `<h2>최근 모의고사</h2>${recent.map((h) => `
      <div class="card row"><b>${EXAMS[h.type]?.name ?? ''}</b><span>${new Date(h.at).toLocaleDateString('ko-KR')} · ${h.score}점</span></div>`).join('')}` : ''}
    <h2>백업</h2>
    <button class="primary" data-copy>백업 내용 복사</button>
    <p class="lead">복사한 내용을 메모 앱 등에 붙여 넣어 보관하세요.</p>
    <textarea id="backup" rows="5" placeholder="복원하려면 백업 내용을 여기에 붙여 넣으세요" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea>
    <button class="ghost" data-restore>붙여 넣은 내용으로 복원</button>
    <h2>초기화</h2>
    <button class="ghost danger" data-reset>모든 기록 삭제</button>
  `);
  const box = document.getElementById('backup');
  on('[data-copy]', async (el) => {
    const text = JSON.stringify(state);
    try {
      await navigator.clipboard.writeText(text);
      el.textContent = '복사했습니다';
    } catch {
      box.value = text;
      box.select();
      el.textContent = '아래 내용을 직접 복사하세요';
    }
  });
  on('[data-restore]', () => {
    try {
      const restored = parseState(box.value.trim());
      if (!confirm('현재 기록을 백업 내용으로 바꿀까요?')) return;
      state = restored;
      save();
      go('#/');
    } catch {
      alert('복원할 수 없습니다. 백업 내용 전체를 붙여 넣었는지 확인하세요.');
    }
  });
  on('[data-reset]', () => {
    if (!confirm('풀이 기록, 오답노트, 북마크를 모두 삭제합니다. 되돌릴 수 없습니다.')) return;
    state = emptyState();
    examResult = null;
    save();
    go('#/');
  });
}

/* ---------- 라우터 · 시작 ---------- */

function render() {
  clearInterval(timerId);
  const [, page = '', arg] = location.hash.split('/');
  if (page === 'section') sectionPage(arg);
  else if (page === 'study') studyPage();
  else if (page === 'list') listPage(arg);
  else if (page === 'exam') examPage();
  else if (page === 'result') resultPage();
  else if (page === 'settings') settingsPage();
  else home();
}

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

async function start() {
  try {
    sections = await loadJson('data/sections.json');
    const lists = await Promise.all(sections.map((s) => loadJson(`data/${s.file}`)));
    questions = lists.flatMap((list, i) => list.map((q) => ({ ...q, section: sections[i].id })));
    byId = new Map(questions.map((q) => [q.id, q]));
  } catch (err) {
    console.error(err);
    draw('<p class="empty">문제를 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 열어 주세요.</p>');
    return;
  }
  window.addEventListener('hashchange', render);
  render();
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('오프라인 기능을 켜지 못했습니다.', err));
}
start();

import { shuffle, choiceOrder, isCorrect, pickExam, gradeExam, sectionStats, byConcept, pickVariant, onePerConcept, spreadByConcept, conceptStatus, recommendSection } from './quiz.js';
import { emptyState, parseState, loadState, saveState, recordAnswer, toggleBookmark } from './storage.js';

const EXAMS = {
  diag: { name: '실력 진단', count: 10, minutes: 5 },
  mini: { name: '미니 모의고사', count: 10, minutes: 10 },
  full: { name: '실전 모의고사', count: 40, minutes: 40 },
};
const STATUS = { new: '안 풀어 봄', weak: '복습 필요', learning: '익히는 중', mastered: '익힘' };
const BLANK = '___';

const ICONS = {
  back: '<path d="M20 12H5M11 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  book: '<path d="M12 6c-2-1.6-4.8-2-8-1.6v14c3.200-.4 6 0 8 1.6 2-1.600 4.800-2 8-1.600v-14c-3.200-.4-6 0-8 1.600zM12 6v14"/>',
  note: '<path d="M6 3h12v18H6zM9.500 8.500l5 5M14.500 8.500l-5 5"/>',
  timer: '<path d="M12 8v5l3 2M9 2h6M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16z"/>',
  exam: '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3"/>',
  star: '<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200-5.600-3.100L6.400 20l1.200-6.200L3 9.500l6.300-.8z"/>',
  save: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

const view = document.getElementById('view');
let sections = [];
let concepts = {}; // { 개념 이름: 핵심 설명 }
let questions = [];
let byId = new Map();
let state = loadState(window.localStorage);
let timerId = null;
let examResult = null; // 방금 끝낸 시험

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

const header = (title, back = '#/', right = '') => `
  <header class="bar">
    <a class="back" href="${back}" aria-label="뒤로">${icon('back')}</a>
    <h1>${esc(title)}</h1>
    <div class="bar-right">${right}</div>
  </header>`;

const sectionName = (id) => sections.find((s) => s.id === id)?.title ?? id;
const inSection = (id) => questions.filter((q) => q.section === id);
const known = (ids) => ids.filter((id) => byId.has(id));
const isBlank = (q) => q.type === 'blank';
const variantsOf = (q) => questions.filter((x) => x.concept === q.concept);
const plain = (q) => q.question.replace(BLANK, '(　　)');
/** 문제를 무작위 순서로. 같은 개념의 문제는 서로 떨어뜨린다. */
const randomIds = (items) => spreadByConcept(shuffle(items)).map((q) => q.id);

function conceptCount(list) {
  const groups = [...byConcept(list).values()];
  return {
    total: groups.length,
    mastered: groups.filter((v) => conceptStatus(v, state.records) === 'mastered').length,
  };
}

/* ---------- 홈 ---------- */

function banner() {
  const wrongCount = known(Object.keys(state.wrong)).length;
  const study = state.study;
  if (state.exam) return { href: '#/exam', text: `진행 중인 ${EXAMS[state.exam.type]?.name ?? '시험'}이 있어요`, button: '이어서' };
  if (study) return { href: '#/study', text: `풀던 문제가 있어요 (${study.index + 1}/${study.ids.length})`, button: '이어서' };
  if (wrongCount) return { href: '#/list/wrong', text: `틀린 문제 ${wrongCount}개를 복습해 보세요`, button: '복습' };
  return null;
}

function home() {
  const note = banner();
  const wrongCount = known(Object.keys(state.wrong)).length;
  const markCount = known(Object.keys(state.bookmarks)).length;
  const c = conceptCount(questions);
  const row = (attrs, tag, color, name, pills) => `
    <${tag} class="card list-row" ${attrs}>
      <i class="square ${color}">${icon(color === 'red' ? 'timer' : color === 'blue' ? 'exam' : color === 'yellow' ? 'star' : 'save')}</i>
      <b>${name}</b>${pills}${icon('next')}
    </${tag}>`;
  const pills = (count, time) => `<span class="pill">${count}</span><span class="pill accent">${time}</span>`;
  draw(`
    <section class="card diag">
      <span class="tag">10문제 · 5분</span>
      <h1>내 실력 진단받기</h1>
      <p>어디서부터 공부할지 추천해드려요</p>
      <button class="primary" data-exam="diag">시작하기</button>
    </section>

    ${note ? `
      <a class="card banner" href="${note.href}"><b>${esc(note.text)}</b><span>${note.button}</span></a>
    ` : `
      <div class="card banner"><b>틀린 문제는 오답노트에 자동으로 모여요</b></div>
    `}

    <div class="grid">
      <a class="card tile" href="#/learn">
        <b>개념 골라서<br>학습하기</b>
        <span>익힌 개념 ${c.mastered}/${c.total}</span>
        <i>${icon('book')}</i>
      </a>
      <a class="card tile" href="#/list/wrong">
        <b>틀린 문제<br>오답노트</b>
        <span>${wrongCount}문제</span>
        <i class="red">${icon('note')}</i>
      </a>
    </div>

    ${row('data-exam="mini"', 'button', 'red', '미니 모의고사', pills('10문제', '10분'))}
    ${row('data-exam="full"', 'button', 'blue', '실전 모의고사', pills('40문제', '40분'))}
    ${row('href="#/list/bookmarks"', 'a', 'yellow', '북마크', `<span class="pill">${markCount}문제</span>`)}
    ${row('href="#/settings"', 'a', 'gray', '기록 백업·초기화', '')}
  `);
  on('[data-exam]', (el) => startExam(el.dataset.exam));
}

/* ---------- 개념학습 ---------- */

function learnPage() {
  const all = sectionStats(questions, state.records);
  const c = conceptCount(questions);
  draw(`
    ${header('개념학습')}
    <p class="lead">익힌 개념 ${c.mastered}/${c.total} · 푼 문제 ${all.solved}/${all.total} · 최근 풀이 정답률 ${all.accuracy}%</p>
    <button class="primary" data-all>전체에서 랜덤으로 풀기</button>
    ${sections.map((s, i) => {
      const st = sectionStats(inSection(s.id), state.records);
      const count = conceptCount(inSection(s.id));
      return `
      <a class="card section" href="#/section/${s.id}">
        <em>${i + 1}</em>
        <div>
          <b>${esc(s.title)}</b>
          <span>${esc(s.description)}</span>
          <div class="meter"><i style="width:${count.total ? (count.mastered / count.total) * 100 : 0}%"></i></div>
          <span>개념 ${count.mastered}/${count.total} 익힘 · 문제 ${st.solved}/${st.total}</span>
        </div>
      </a>`;
    }).join('')}
  `);
  on('[data-all]', () => startStudy('전체 랜덤', randomIds(questions)));
}

function sectionPage(id) {
  const section = sections.find((s) => s.id === id);
  if (!section) return go('#/learn');
  const list = inSection(id);
  const groups = [...byConcept(list)];
  const weak = groups.filter(([, v]) => conceptStatus(v, state.records) === 'weak').flatMap(([, v]) => v);
  const set = (label, items) => ({ label, count: items.length, make: () => randomIds(items) });
  const sets = [
    set('전체 랜덤', list),
    { label: '개념 한 바퀴 (개념마다 1문제)', count: groups.length, make: () => shuffle(onePerConcept(list, state.records)).map((q) => q.id) },
    set('빈칸 채우기', list.filter(isBlank)),
    set('객관식 문제', list.filter((q) => !isBlank(q))),
    set('안 푼 문제만', list.filter((q) => !state.records[q.id])),
    set('복습이 필요한 개념', weak),
    set('초급만', list.filter((q) => q.level === '초급')),
    set('중급만', list.filter((q) => q.level === '중급')),
  ];
  const topics = [...new Set(list.map((q) => q.topic))];
  draw(`
    ${header(section.title, '#/learn')}
    <p class="lead">모든 문제는 무작위 순서로 나옵니다.</p>
    ${sets.map((s, i) => `
      <button class="card row" data-set="${i}" ${s.count ? '' : 'disabled'}>
        <b>${esc(s.label)}</b><span>${s.count}문제 ›</span>
      </button>`).join('')}
    <h2>개념 골라 풀기 (${groups.length}개)</h2>
    <p class="lead">서로 다른 문제 2개 이상을 맞히고, 최근에 틀린 문제가 없으면 '익힘'이 됩니다.</p>
    ${topics.map((topic) => `
      <h3>${esc(topic)}</h3>
      ${groups.map(([name, v], i) => {
        if (v[0].topic !== topic) return '';
        const status = conceptStatus(v, state.records);
        return `
        <button class="card row concept" data-concept="${i}">
          <b>${esc(name)}</b><span><em class="badge ${status}">${STATUS[status]}</em> ${v.length}문제 ›</span>
        </button>`;
      }).join('')}`).join('')}
  `);
  on('[data-set]', (el) => {
    const s = sets[Number(el.dataset.set)];
    startStudy(s.label, s.make());
  });
  on('[data-concept]', (el) => {
    const [name, v] = groups[Number(el.dataset.concept)];
    startStudy(name, shuffle(v).map((q) => q.id));
  });
}

/* ---------- 문제 화면 공통 ---------- */

const markButton = (id) => {
  const marked = Boolean(state.bookmarks[id]);
  return `<button class="mark ${marked ? 'active' : ''}" data-mark="${id}" aria-pressed="${marked}" aria-label="북마크">${icon('star')}</button>`;
};

function bindMark() {
  on('[data-mark]', (el) => {
    const marked = toggleBookmark(state, el.dataset.mark);
    save();
    el.classList.toggle('active', marked);
    el.setAttribute('aria-pressed', marked);
  });
}

/** 문제 카드. 빈칸 문제는 고른 답이 빈칸에 들어간다. */
function questionCard(q, picked, graded) {
  let body = esc(q.question);
  if (isBlank(q)) {
    const filled = picked === null || picked === undefined ? '' : esc(q.choices[picked]);
    const cls = !filled ? '' : !graded ? 'selected' : isCorrect(q, picked) ? 'right' : 'wrong';
    body = body.replace(BLANK, `<span class="slot ${cls}">${filled || '&nbsp;'}</span>`);
  }
  return `
    <section class="qcard ${isBlank(q) ? 'blank' : ''}">
      <p class="qlabel">${isBlank(q) ? '빈칸을 채우세요' : '알맞은 답을 고르세요'}</p>
      <p class="question">${body}</p>
    </section>
    ${isBlank(q) && !graded ? '<p class="hint">아래에서 골라 넣으세요</p>' : ''}`;
}

/** 보기 목록. 짧은 보기는 가로 칸으로, 긴 보기는 세로로 놓는다. */
function choiceList(q, order, picked, graded) {
  const longest = Math.max(...q.choices.map((c) => c.length));
  const layout = longest <= 6 ? 'chips four' : longest <= 14 ? 'chips two' : 'stack';
  return `<div class="choices ${layout}">${order.map((orig) => {
    let cls = picked === orig ? 'selected' : '';
    let mark = '';
    if (graded) {
      cls = orig === q.answer ? 'right' : orig === picked ? 'wrong' : 'dim';
      if (orig === q.answer) mark = '<span class="sr">정답</span>';
      else if (orig === picked) mark = '<span class="sr">내가 고른 오답</span>';
    }
    return `<button class="choice ${cls}" ${graded ? 'disabled' : `data-choice="${orig}"`}>${mark}${esc(q.choices[orig])}</button>`;
  }).join('')}</div>`;
}

/**
 * 틀리면 12살도 이해할 수 있는 쉬운 해설을, 맞히면 핵심 개념과 한 줄 해설을 보여 준다.
 * 어느 쪽이든 200자를 넘지 않는다(tools/validate.mjs에서 검사).
 */
const explainBox = (q, ok) => (ok ? `
  <div class="concept-box">
    <strong>핵심 개념 · ${esc(q.concept)}</strong>
    <p>${esc(concepts[q.concept] ?? '')}</p>
  </div>
  <p class="tip">💡 ${esc(q.explanation)}</p>` : `
  <div class="concept-box">
    <strong>쉽게 알아보기 · ${esc(q.concept)}</strong>
    <p>${esc(q.easy ?? q.explanation)}</p>
  </div>`);

/* ---------- 학습 모드 ---------- */

function startStudy(title, ids) {
  if (!ids.length) return;
  state.study = { title, ids, index: 0, order: null, picked: null, correct: 0 };
  save();
  go('#/study');
}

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
  // 이번 풀이에서 아직 보지 않은, 같은 개념의 다른 문제
  const seen = new Set(s.ids.slice(0, s.index + 1));
  const siblings = variantsOf(q).filter((x) => !seen.has(x.id));

  draw(`
    ${header(s.title, '#/', markButton(q.id))}
    <div class="count"><span><b>${s.index + 1}</b>/${s.ids.length}</span><span>${esc(q.topic)}</span></div>
    ${questionCard(q, s.picked, answered)}
    ${choiceList(q, s.order, s.picked, answered)}
    ${answered ? `
      <section class="result ${ok ? 'ok' : 'no'}" aria-live="polite">
        <h2><i>${ok ? '✓' : '✕'}</i>${ok ? '정답' : '오답'}</h2>
        ${explainBox(q, ok)}
      </section>
      ${siblings.length ? '<button class="textlink" data-sibling>같은 개념, 다른 문제 풀기</button>' : ''}
      <div class="dock"><button class="next" data-next>${s.index + 1 < s.ids.length ? '다음' : '결과 보기'}</button></div>
    ` : ''}
  `, { keepScroll });

  bindMark();
  on('[data-choice]', (el) => {
    s.picked = Number(el.dataset.choice);
    const correct = isCorrect(q, s.picked);
    if (correct) s.correct++;
    recordAnswer(state, q.id, correct); // 틀리면 오답노트에 자동으로 들어간다.
    save();
    studyPage({ keepScroll: true });
    view.querySelector('.result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  const advance = () => {
    s.index++;
    s.order = null;
    s.picked = null;
    save();
    studyPage();
  };
  on('[data-sibling]', () => {
    const next = pickVariant(siblings, state.records);
    // 뒤에 이미 있으면 앞으로 당기고, 없으면 바로 다음에 끼워 넣는다.
    const rest = s.ids.slice(s.index + 1).filter((id) => id !== next.id);
    s.ids = [...s.ids.slice(0, s.index + 1), next.id, ...rest];
    advance();
  });
  on('[data-next]', advance);
}

function studyDone() {
  const { title, ids, correct } = state.study;
  state.study = null;
  save();
  const wrongIds = ids.filter((id) => state.wrong[id] && byId.has(id));
  draw(`
    ${header('풀이 완료')}
    <div class="card scorebox">
      <p>${esc(title)}</p>
      <h2>${ids.length}문제 중 ${correct}문제 정답</h2>
    </div>
    ${wrongIds.length ? `<button class="primary" data-retry>틀린 ${wrongIds.length}문제 다시 풀기</button>` : ''}
    <a class="ghost" href="#/">홈으로</a>
  `);
  on('[data-retry]', () => startStudy('틀린 문제 다시 풀기', shuffle(wrongIds)));
}

/* ---------- 오답노트 · 북마크 ---------- */

function listPage(kind) {
  const isWrong = kind === 'wrong';
  const title = isWrong ? '오답노트' : '북마크';
  const source = isWrong ? state.wrong : state.bookmarks;
  const ids = known(Object.keys(source)).sort((a, b) => source[b] - source[a]);
  draw(`
    ${header(title)}
    <p class="lead">${isWrong ? '틀린 문제가 자동으로 모입니다. 그 문제를 다시 맞히면 목록에서 빠집니다.' : '다시 보고 싶어 저장한 문제입니다.'}</p>
    ${ids.length ? `
      <button class="primary" data-all>${ids.length}문제 랜덤으로 풀기</button>
      <button class="ghost" data-variants>같은 개념, 다른 문제로 풀기</button>
      ${ids.map((id, i) => `
        <button class="card item" data-one="${i}">
          <span>${esc(sectionName(byId.get(id).section))} · ${esc(byId.get(id).topic)}</span>
          <b>${esc(plain(byId.get(id)))}</b>
        </button>`).join('')}
    ` : '<p class="empty">아직 문제가 없습니다.</p>'}
  `);
  on('[data-all]', () => startStudy(title, shuffle(ids)));
  on('[data-variants]', () => {
    // 목록에 있는 문제는 빼고, 개념마다 다른 문제를 하나씩 고른다.
    const listed = new Set(ids);
    const wanted = new Set(ids.map((id) => byId.get(id).concept));
    const others = questions.filter((q) => wanted.has(q.concept) && !listed.has(q.id));
    if (!others.length) return alert('풀 수 있는 다른 문제가 없습니다.');
    startStudy(`${title} · 다른 문제`, shuffle(onePerConcept(others, state.records)).map((q) => q.id));
  });
  // 고른 문제를 먼저, 나머지는 무작위로
  on('[data-one]', (el) => {
    const first = ids[Number(el.dataset.one)];
    startStudy(title, [first, ...shuffle(ids.filter((id) => id !== first))]);
  });
}

/* ---------- 진단 · 모의고사 ---------- */

function startExam(type) {
  if (state.exam && !confirm('진행 중인 시험을 버리고 새로 시작할까요?')) return;
  const cfg = EXAMS[type];
  const picked = pickExam(questions.filter((q) => !isBlank(q)), cfg.count, Math.random, state.records);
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
  const stale = !EXAMS[exam.type] || exam.ids.some((id) => !byId.has(id) || exam.orders[id].length !== byId.get(id).choices.length);
  if (stale) {
    state.exam = null;
    save();
    return go('#/');
  }
  if (Date.now() >= exam.deadline) return finishExam();

  const q = byId.get(exam.ids[exam.index]);
  const last = exam.index === exam.ids.length - 1;
  const picked = exam.answers[q.id] ?? null;
  draw(`
    ${header(EXAMS[exam.type].name, '#/', markButton(q.id))}
    <div class="count"><span><b>${exam.index + 1}</b>/${exam.ids.length}</span><span id="clock">${clock(exam.deadline - Date.now())}</span></div>
    <div class="dots">
      ${exam.ids.map((id, i) => `<button data-jump="${i}" class="${id in exam.answers ? 'done' : ''} ${i === exam.index ? 'now' : ''}" aria-label="${i + 1}번 문제">${i + 1}</button>`).join('')}
    </div>
    ${questionCard(q, picked, false)}
    ${choiceList(q, exam.orders[q.id], picked, false)}
    ${last ? '' : '<button class="textlink" data-submit>지금 채점하기</button>'}
    <div class="dock two">
      <button class="sub" data-move="-1" ${exam.index === 0 ? 'disabled' : ''}>이전</button>
      ${last ? '<button class="next" data-submit>채점하기</button>' : '<button class="next" data-move="1">다음</button>'}
    </div>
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
  // 답을 고른 문제만 기록한다. 틀리면 오답노트에 자동으로 들어간다.
  for (const q of list) {
    if (q.id in exam.answers) recordAnswer(state, q.id, isCorrect(q, exam.answers[q.id]));
  }
  state.history = [{ at: Date.now(), type: exam.type, score: result.score }, ...state.history].slice(0, 30);
  examResult = { ...result, exam };
  state.exam = null;
  save();
  go('#/result');
}

function recommendation(bySection) {
  const id = recommendSection(bySection, sections.map((s) => s.id));
  return `
    <section class="card diag">
      <span class="tag">추천 학습</span>
      <h1>${id ? esc(sectionName(id)) : '모두 맞혔어요'}</h1>
      <p>${id ? '이번 진단에서 정답 비율이 가장 낮은 단계예요.' : '실전 모의고사로 더 넓게 확인해 보세요.'} 섹션마다 1~2문제라 대략적인 참고용입니다.</p>
      <a class="primary" href="${id ? `#/section/${id}` : '#/'}">${id ? '이 단계 공부하기' : '홈으로'}</a>
    </section>`;
}

function resultPage() {
  if (!examResult) return go('#/');
  const { score, correct, total, bySection, wrong, exam } = examResult;
  draw(`
    ${header(exam.type === 'diag' ? '진단 결과' : '채점 결과')}
    <div class="card scorebox">
      <p>${EXAMS[exam.type].name}</p>
      <h2>${score}점</h2>
      <p>${total}문제 중 ${correct}문제 정답</p>
    </div>
    ${exam.type === 'diag' ? recommendation(bySection) : ''}
    <h2>섹션별 점수</h2>
    ${sections.filter((s) => bySection[s.id]).map((s) => `
      <a class="card row" href="#/section/${s.id}"><b>${esc(s.title)}</b><span>${bySection[s.id].correct}/${bySection[s.id].total} ›</span></a>`).join('')}
    <h2>틀린 문제 ${wrong.length}개</h2>
    ${wrong.map((id) => {
      const q = byId.get(id);
      return `
      <details class="card">
        <summary>${esc(plain(q))}</summary>
        ${id in exam.answers ? '' : '<p class="lead">답을 고르지 않았습니다.</p>'}
        ${choiceList(q, exam.orders[id], exam.answers[id] ?? null, true)}
        <section class="result no">${explainBox(q, false)}</section>
        <div class="detail-foot">북마크 ${markButton(id)}</div>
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
    ${recent.length ? `<h2>최근 시험</h2>${recent.map((h) => `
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
  if (page === 'learn') learnPage();
  else if (page === 'section') sectionPage(arg);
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
    [sections, concepts] = await Promise.all([loadJson('data/sections.json'), loadJson('data/concepts.json')]);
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

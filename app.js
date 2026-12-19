'use strict';

// ---------- Müfredat (masaüstü sürümüyle aynı) ----------
// [kod, ad, kredi, ects, tip]  tip: 'n' = non-credit, 'e' = seçmeli
const RAW = [
  ["Güz", [["CHEM121","General Chemistry I",3,5],["CHEM141","General Chemistry Laboratory I",1,2],["ENG101","Development of Reading and Writing Skills I",3,3],["MATH101","Precalculus",0,2,"n"],["MATH141","Basic Calculus I",4,5],["ME101","Introduction to Mech Engineering",2,5],["ME113","Computer Aided Engineering Drawing I",3,3],["PHYS101","General Physics I (PHYS121 olarak alındı)",4,7]]],
  ["Bahar", [["CS106","Basic Computer Science and Programming",3,5],["ENG102","Development of Reading and Writing Skills II",3,3],["GCC101","Career Planning and Development",0,2,"n"],["MATH142","Basic Calculus II",4,6],["ME114","Computer Aided Engineering Drawing II",3,4],["ME150","Materials Science and Engineering I",3,4],["PHYS102","General Physics II (PHYS122 olarak alındı)",4,8]]],
  ["Güz", [["HIST201","Principles of Ataturk I",0,2,"n"],["TURK201","Turkish Language I",0,2,"n"],["ECON205","Principles of Economics",3,4],["MATH255","Differential Equations",4,6],["ME207","Thermodynamics I",3,6],["ME221","Statics (CE122 olarak alındı)",3,6],["ME251","Materials Science and Engineering II",3,5]]],
  ["Bahar", [["HIST202","Principles of Ataturk II",0,2,"n"],["TURK202","Turkish Language II",0,2,"n"],["EE210","Fundamentals of Electrical and Electronic Circuits",3,4],["ME208","Thermodynamics II",3,6],["ME222","Dynamics",3,5],["ME224","Strength of Materials",3,5],["ME242","Applied Mathematics for Engineers",4,6]]],
  ["Güz", [["ENG301","Technical Writing and Communication",3,3],["ME300","Machining Internship",0,7,"n"],["ME301","Fluid Mechanics I",3,5],["ME311","Machine Elements I",3,4],["ME323","Manufacturing Processes",3,4],["ME331","Theory of Machines I",3,4],["ME343","Numerical Methods in Engineering",3,3]]],
  ["Bahar", [["ME302","Fluid Mechanics II",3,6],["ME312","Machine Elements II",3,6],["ME328","Manufacturing Engineering",3,5],["ME332","Theory of Machines II",3,5],["ME340","Heat Transfer",4,5],["ME352","System Analysis and Control",4,5]]],
  ["Güz", [["ME400","Industrial Organisation Internship",0,9,"n"],["ME401","Engineering Economics and Design",4,6],["ME409","Mechanical Engineering Laboratory",3,4],["NTE-1","Non-Technical Elective",3,5,"e"],["TE-1","Technical Elective",3,5,"e"],["TE-2","Technical Elective",3,5,"e"]]],
  ["Bahar", [["ME402","Engineering Design Course (402/404/406)",4,12],["NTE-2","Non-Technical Elective",3,3,"e"],["TE-3","Technical Elective",3,5,"e"],["TE-4","Technical Elective",3,5,"e"],["TE-5","Technical Elective",3,5,"e"]]]
];
const SEMESTERS = RAW.map(([season, list], i) => ({
  no: i + 1, season,
  courses: list.map(([code, name, credit, ects, type]) => ({ code, name, credit, ects, sem: i + 1, nonCredit: type === 'n', elective: type === 'e' }))
}));
const ALL = SEMESTERS.flatMap(s => s.courses);
const BY_CODE = Object.assign(Object.create(null), Object.fromEntries(ALL.map(c => [c.code, c])));
const TOTAL_CREDIT = ALL.reduce((a, c) => a + c.credit, 0);
const TOTAL_ECTS = ALL.reduce((a, c) => a + c.ects, 0);

const POINTS = { AA:4, BA:3.5, BB:3, CB:2.5, CC:2, DC:1.5, DD:1, FD:.5, FF:0, NA:0 };
const LETTERS = Object.keys(POINTS);
const PASS = new Set(["AA","BA","BB","CB","CC","DC","DD","S"]);
const FAIL = new Set(["FD","FF","NA","U"]);
const VALID = new Set([...LETTERS, "S", "U"]);
const RECORD = new Set([...VALID, "W"]);   // W (çekilme): yalnızca dönem kaydında; ortalamaya girmez
const TERMS = ['guz','bahar','yaz'];
const TERM_NAME = { guz:'Güz', bahar:'Bahar', yaz:'Yaz' };
const KEY = "iyte-me-grade-tracker-v1";   // masaüstüyle aynı anahtar; yeni alanlar: history, current
const native = window.Android || null;

// ---------- Durum ----------
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isCode = v => typeof v === 'string' && /^[A-Za-z0-9ÇĞİÖŞÜçğıöşü ._\-]{1,20}$/.test(v) && !(v in Object.prototype);
const isYear = v => typeof v === 'string' && /^\d{4}-\d{4}$/.test(v);

function defaultTerm(date = new Date()) {
  const y = date.getFullYear(), m = date.getMonth() + 1;
  const start = m >= 9 ? y : y - 1;
  const term = (m >= 9 || m === 1) ? 'guz' : m <= 6 ? 'bahar' : 'yaz';
  return { year: `${start}-${start + 1}`, term };
}
const blank = () => ({ grades:{}, electiveNames:{}, locked:{}, collapsed:{}, target:3, history:[], current:Object.assign(defaultTerm(), { courses:[], draft:{} }) });
const termRank = t => Number(t.year.slice(0, 4)) * 10 + TERMS.indexOf(t.term);

function cleanEntry(e) {
  if (!isObj(e) || !isCode(e.code)) return null;
  const out = { code: e.code, grade: RECORD.has(e.grade) ? e.grade : '' };
  if (typeof e.as === 'string' && e.as) out.as = e.as.slice(0, 20);
  if (typeof e.name === 'string' && e.name) out.name = e.name.slice(0, 120);
  for (const k of ['credit','ects']) { const n = Number(e[k]); if (e[k] !== undefined && Number.isFinite(n) && n >= 0 && n <= 60) out[k] = n; }
  return out;
}

function normalize(data) {
  const s = blank();
  if (isObj(data.grades)) for (const [k, v] of Object.entries(data.grades)) if (isCode(k) && VALID.has(v)) s.grades[k] = v;
  if (isObj(data.electiveNames)) for (const [k, v] of Object.entries(data.electiveNames)) if (isCode(k) && typeof v === 'string') s.electiveNames[k] = v.slice(0, 120);
  if (isObj(data.collapsed)) s.collapsed = Object.assign({}, data.collapsed);
  const t = Number(data.target);
  if (Number.isFinite(t)) s.target = clamp(t, 0, 4);

  if (Array.isArray(data.history)) {
    const terms = new Map();
    for (const h of data.history) {
      if (!isObj(h) || !isYear(h.year) || !TERMS.includes(h.term) || !Array.isArray(h.courses)) continue;
      const id = h.year + h.term;
      if (!terms.has(id)) terms.set(id, { year: h.year, term: h.term, courses: [] });
      const list = terms.get(id).courses;
      for (const e of h.courses.map(cleanEntry).filter(Boolean)) {
        const i = list.findIndex(x => x.code === e.code);
        if (i >= 0) list[i] = e; else list.push(e);
      }
    }
    s.history = [...terms.values()].filter(h => h.courses.length).sort((a, b) => termRank(a) - termRank(b));
  }

  const c = data.current;
  if (isObj(c)) {
    if (isYear(c.year)) s.current.year = c.year;
    if (TERMS.includes(c.term)) s.current.term = c.term;
    if (Array.isArray(c.courses)) s.current.courses = [...new Set(c.courses.filter(x => isCode(x) && BY_CODE[x]))];
    if (isObj(c.draft)) for (const [k, v] of Object.entries(c.draft)) if (s.current.courses.includes(k) && RECORD.has(v)) s.current.draft[k] = v;
  }
  return s;
}

// seçmeli yuvasının adı yoksa dönem kayıtlarındaki (transkriptten gelen) addan al
function withNames(s) {
  const found = {};
  for (const h of s.history) for (const e of h.courses)   // history eskiden yeniye: en son kayıt kalır
    if (e.name && BY_CODE[e.code] && BY_CODE[e.code].elective) found[e.code] = e.name;
  for (const [code, name] of Object.entries(found)) if (!(s.electiveNames[code] || '').trim()) s.electiveNames[code] = name;
  return s;
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blank();
    const s = withNames(normalize(JSON.parse(raw)));
    if (!s.current.courses.length) Object.assign(s.current, defaultTerm());   // boşsa bugünün dönemi
    return s;
  } catch (e) { return blank(); }
}
function save() {
  relock();
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { toast("Kayıt başarısız: " + e.message); }
}
let state = load();
relock();
let tab = 'home';
let homeOpen = false;      // ana ekrandaki "Bu dönem" paneli
let sem = clamp(Number(localStorage.getItem('ui-sem')) || 1, 1, 8);
let mode = 'sem';          // Dersler görünümü: sem | grade | fail
let gradeAsc = false;
let dataView = 'history';  // Veri görünümü: history | io
let openCode = null;       // not girişinde açık kart

// ---------- Otomatik kilit ----------
// Kayıtlı not = dönem geçmişindeki son harf notu. Kullanıcıya kilit düğmesi yok:
// not kayıtla aynıysa ve ders şu an alınmıyorsa kilitli sayılır; "locked" alanı yedekte bundan türetilir.
function baseline(code) {
  const last = attempts(code).filter(a => VALID.has(a.grade)).pop();
  return last ? last.grade : '';
}
function changed(code) { const b = baseline(code); return !!b && state.grades[code] !== b; }
function relock() {
  state.locked = {};
  for (const code of Object.keys(state.grades))
    if (BY_CODE[code] && baseline(code) && !changed(code) && !state.current.courses.includes(code)) state.locked[code] = true;
}

// ---------- Hesaplar ----------
function calcItems(items) {   // items: {grade, credit, ects}
  let weighted = 0, credit = 0, ects = 0, active = 0;
  for (const { grade, credit: cr, ects: ec } of items) {
    if (!grade || !VALID.has(grade)) continue;
    if (cr > 0 && Object.prototype.hasOwnProperty.call(POINTS, grade)) { weighted += POINTS[grade] * cr; credit += cr; }
    active++;
    if (PASS.has(grade)) ects += ec;
  }
  return { gpa: credit ? weighted / credit : 0, weighted, credit, ects, active };
}
const itemsOf = (courses, grades) => courses.map(c => ({ grade: grades[c.code], credit: c.credit, ects: c.ects }));
const calc = (courses, grades = state.grades) => calcItems(itemsOf(courses, grades));
// geçer/kalır notu yok ve son kaydı W
const withdrawn = code => { if (state.grades[code]) return false; const last = attempts(code).pop(); return !!last && last.grade === 'W'; };
const isFailed = code => FAIL.has(state.grades[code]) || withdrawn(code);
const shownGrade = code => state.grades[code] || (withdrawn(code) ? 'W' : '');
const failedCourses = () => ALL.filter(c => isFailed(c.code));

function info(entry) {   // geçmiş kaydının ders bilgisi
  const c = BY_CODE[entry.code];
  if (c) return { name: c.elective ? (entry.name || state.electiveNames[c.code] || electiveKind(c)) : c.name, credit: c.credit, ects: c.ects, extra: false };
  return { name: entry.name || entry.code, credit: entry.credit || 0, ects: entry.ects || 0, extra: true };
}
function attempts(code) {
  const out = [];
  for (const h of state.history) for (const e of h.courses) if (e.code === code) out.push({ year: h.year, term: h.term, grade: e.grade });
  return out;
}
const shortTerm = t => `${t.year.slice(0, 4)}-${t.year.slice(7)} ${TERM_NAME[t.term]}`;

function upsertHistory(year, term, entry) {
  let h = state.history.find(x => x.year === year && x.term === term);
  if (!h) { h = { year, term, courses: [] }; state.history.push(h); state.history.sort((a, b) => termRank(a) - termRank(b)); }
  const i = h.courses.findIndex(x => x.code === entry.code);
  if (i >= 0) Object.assign(h.courses[i], entry); else h.courses.push(entry);
}
// dönem kaydını yaz; harf notu eklendiyse veya kaldırıldıysa geçerli notu güncelle
function setRecord(year, term, entry) {
  const h = state.history.find(x => x.year === year && x.term === term);
  const old = h && h.courses.find(x => x.code === entry.code);
  const had = !!old && VALID.has(old.grade);
  upsertHistory(year, term, entry);
  if (had || VALID.has(entry.grade)) syncGrade(entry.code);
}
// geçmiş değişince dersin geçerli notu = en son deneme
function syncGrade(code) {
  if (!BY_CODE[code]) return;
  const last = attempts(code).filter(a => VALID.has(a.grade)).pop();
  if (last) state.grades[code] = last.grade; else delete state.grades[code];
}

// akademik yıl -> müfredat yılı (o yıl güz/baharda en çok alınan derslerin yılı)
function curriculumYearOf(year) {
  const pick = terms => {
    const n = [0, 0, 0, 0];
    for (const h of state.history) if (h.year === year && terms.includes(h.term))
      for (const e of h.courses) if (BY_CODE[e.code]) n[Math.ceil(BY_CODE[e.code].sem / 2) - 1]++;
    const max = Math.max(...n);
    return max ? n.indexOf(max) + 1 : 0;
  };
  return pick(['guz','bahar']) || pick(['yaz']) || 1;
}

// ---------- Yardımcılar ----------
function $(id) { return document.getElementById(id); }
function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function esc(s) { return String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m])); }
const CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const badge = (g, extra = '') => `<span class="grade ${g ? 'has g-' + g : ''} ${extra}">${g || '+'}</span>`;

let toastTimer;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2400);
}

const tweens = new WeakMap();
function tween(el, to, digits) {
  const from = parseFloat(el.textContent) || 0;
  cancelAnimationFrame(tweens.get(el));
  if (from === to) { el.textContent = to.toFixed(digits); return; }
  const t0 = performance.now();
  const step = now => {
    const p = clamp((now - t0) / 700, 0, 1), k = 1 - Math.pow(1 - p, 3);
    el.textContent = (from + (to - from) * k).toFixed(digits);
    if (p < 1) tweens.set(el, requestAnimationFrame(step));
  };
  tweens.set(el, requestAnimationFrame(step));
}
function replayEnter(el) { el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter'); }
function segmented(id, value) {
  const el = $(id), buttons = [...el.querySelectorAll('button')];
  const i = buttons.findIndex(b => b.dataset.v === value);
  buttons.forEach((b, j) => b.classList.toggle('on', i === j));
  el.querySelector('.thumb').style.transform = `translateX(${i * 100}%)`;
}

// ---------- Özet ----------
(function drawRing() {
  let d = '';
  for (let a = 0; a <= 360; a += 2) {
    const rad = (a - 90) * Math.PI / 180, r = 106 + 4.5 * Math.sin(a * Math.PI / 180 * 14);
    d += (a ? 'L' : 'M') + (120 + r * Math.cos(rad)).toFixed(2) + ' ' + (120 + r * Math.sin(rad)).toFixed(2);
  }
  $('ringTrack').setAttribute('d', d);
  $('ringFill').setAttribute('d', d);
})();

function renderHome() {
  const o = calc(ALL);
  tween($('cgpa'), o.gpa, 2);
  const fill = $('ringFill');
  fill.style.strokeDashoffset = 100 - o.gpa / 4 * 100;
  fill.style.opacity = o.gpa > 0 ? 1 : 0;

  const tb = $('targetBadge'), diff = o.gpa - state.target;
  if (!o.credit) { tb.className = 'badge'; tb.textContent = 'Henüz not girilmedi'; }
  else {
    const ok = diff >= -0.00001;
    tb.className = 'badge ' + (ok ? 'good' : 'bad');
    tb.textContent = `Hedef ${state.target.toFixed(2)} · ${Math.abs(diff).toFixed(2)} ${ok ? 'üzerinde' : 'altında'}`;
  }
  tween($('sCredit'), o.credit, 0); $('sCreditT').textContent = '/ ' + TOTAL_CREDIT;
  tween($('sEcts'), o.ects, 0);
  tween($('sActive'), o.active, 0); $('sActiveT').textContent = '/ ' + ALL.length;
  tween($('sFail'), failedCourses().length, 0);

  renderHomeNow();

  const pct = o.ects / TOTAL_ECTS * 100;
  $('progText').textContent = `${o.ects} / ${TOTAL_ECTS} ECTS · %${pct.toFixed(0)}`;
  $('progFill').style.width = pct + '%';

  $('chart').innerHTML = [0, 1, 2, 3].map(y => `<div class="yeargroup"><div class="bars">${[0, 1].map(k => {
    const s = SEMESTERS[y * 2 + k], r = calc(s.courses);
    return `<button data-sem="${s.no}" aria-label="${s.no}. yarıyıl">
      <span class="val">${r.credit ? r.gpa.toFixed(2) : '–'}</span>
      <span class="col"><i style="--h:${r.gpa / 4 * 100}%;--i:${s.no - 1}"></i></span></button>`;
  }).join('')}</div><span>${y + 1}. dönem</span></div>`).join('');
}

// ---------- Dersler ----------
(function buildYearPicker() {
  $('years').innerHTML = [1, 2, 3, 4].map(y => `
    <div class="yg" data-year="${y}"><button class="yr" data-year="${y}" aria-label="${y}. dönem">${y}</button>
    <span class="yy">${[y * 2 - 1, y * 2].map(n => `<button data-sem="${n}">${n}. Yarıyıl</button>`).join('')}</span></div>`).join('');
})();

function courseCard(c, i, popCode) {
  const g = shownGrade(c.code);
  const custom = c.elective ? (state.electiveNames[c.code] || '') : '';
  const name = courseName(c);
  const last = attempts(c.code).pop();
  return `<button class="course rise" style="--i:${Math.min(i, 10)}" data-code="${c.code}">
    <span class="info">
      <span class="code">${c.code}${state.current.courses.includes(c.code) ? `<em class="tag drop" data-drop="${c.code}" aria-label="Bu dönemden çıkar">Bu dönem ✕</em>` : ''}${changed(c.code) ? '<em class="tag warn">Değiştirildi</em>' : ''}</span>
      <div class="name ${c.elective && !custom ? 'empty' : ''}">${esc(name)}</div>
      <div class="meta">${c.elective && custom ? electiveKind(c) + ' · ' : ''}${c.nonCredit ? 'Non-credit' : c.credit + ' kredi'} · ${c.ects} ECTS${last ? ' · ' + shortTerm(last) : ''}</div>
      ${c.elective ? `<em class="tag addname">✎ Ders adı ${custom ? 'düzenle' : 'ekle'}</em>` : ''}
    </span>
    ${badge(g, popCode === c.code ? 'pop' : '')}
  </button>`;
}

// yarıyıl listesinin altında: o okul yılının yaz dönemi dersleri
function summerBlock(curYear, offset) {
  const terms = state.history.filter(h => h.term === 'yaz' && curriculumYearOf(h.year) === curYear);
  return terms.map(h => `<div class="summer rise" style="--i:${offset}">
    <div class="dash"><span>Yaz dönemi · ${h.year}</span></div>
    ${h.courses.map(e => `<button class="course" data-code="${esc(e.code)}" ${BY_CODE[e.code] ? '' : 'disabled'}>
      <span class="info"><span class="code">${esc(e.code)}</span><div class="name">${esc(info(e).name)}</div></span>${badge(e.grade)}
    </button>`).join('')}
  </div>`).join('');
}

function renderCourses(popCode) {
  const failed = failedCourses();
  $('failCount').textContent = failed.length;
  segmented('modeSeg', mode);
  $('years').hidden = mode !== 'sem';
  const year = Math.ceil(sem / 2);
  $('years').querySelectorAll('.yg').forEach(g => g.classList.toggle('open', Number(g.dataset.year) === year));
  $('years').querySelectorAll('.yy button').forEach(b => b.classList.toggle('on', Number(b.dataset.sem) === sem));

  let html = '';
  if (mode === 'sem') {
    const s = SEMESTERS[sem - 1], r = calc(s.courses);
    html = `
      <div class="card semhead rise" style="--i:0">
        <div><h3>${s.no}. Yarıyıl</h3><p>${year}. dönem · ${s.season} · ${s.courses.length} ders · ${s.courses.reduce((a, c) => a + c.ects, 0)} ECTS</p></div>
        <div class="g"><b>${r.credit ? r.gpa.toFixed(2) : '—'}</b><span>GNO</span></div>
      </div>` + s.courses.map((c, i) => courseCard(c, i + 1, popCode)).join('') + summerBlock(year, s.courses.length + 1);
  } else if (mode === 'grade') {
    const order = [...(gradeAsc ? [...LETTERS].reverse() : LETTERS), 'S', 'U', 'W'];   // S/U/W hep sonda
    let i = 0;
    html = `<button class="btn sortbtn rise" style="--i:0" data-act="sort">${gradeAsc ? 'Düşük nottan yükseğe ↑' : 'Yüksek nottan düşüğe ↓'}</button>` +
      order.map(g => {
        const list = ALL.filter(c => shownGrade(c.code) === g);
        return list.length ? `<div class="group g-${g} rise" style="--i:${Math.min(++i, 10)}"><b>${g}</b><span>${list.length} ders · ${list.reduce((a, c) => a + c.credit, 0)} kredi</span></div>` +
          list.map(c => courseCard(c, ++i, popCode)).join('') : '';
      }).join('') || '';
    if (!ALL.some(c => shownGrade(c.code))) html = empty('Henüz not yok', 'Not girdikçe burada sıralanır.');
  } else {
    html = failed.length
      ? `<div class="card semhead failhead rise" style="--i:0">
          <div><h3>Kaldığın dersler</h3><p>FD · FF · NA · W (ve U)</p></div>
          <div class="g"><b>${failed.length}</b><span>${failed.reduce((a, c) => a + c.credit, 0)} KREDİ</span></div>
        </div>` + failed.map((c, i) => courseCard(c, i + 1, popCode)).join('')
      : empty('Kaldığın ders yok', 'FD, FF, NA veya W aldığın dersler burada listelenir.');
  }
  $('list').innerHTML = html;
}
const empty = (title, text) => `<div class="card empty rise" style="--i:0"><h2>${title}</h2><p class="note">${text}</p></div>`;

function goSemester(n) {
  if (n < 1 || n > 8) return;
  sem = n; localStorage.setItem('ui-sem', n);
  renderCourses(); replayEnter($('p-courses'));
}
function setMode(m) { mode = m; renderCourses(); replayEnter($('p-courses')); $('p-courses').scrollTop = 0; }

// ---------- Bu Dönem (sayfa ve ana ekran paneli ortak) ----------
const currentCourses = () => state.current.courses.map(c => BY_CODE[c]);
const electiveKind = c => c.code.startsWith('NTE') ? 'Teknik olmayan seçmeli' : 'Teknik seçmeli';
const courseName = c => c.elective ? (state.electiveNames[c.code] || electiveKind(c)) : c.name;
const nameField = c => `<label class="elabel">Ders adı · ${electiveKind(c)}</label>
  <input class="field" data-el="${c.code}" maxlength="120" autocomplete="off" placeholder="Ders kodu ve adını yaz" value="${esc(state.electiveNames[c.code] || '')}">`;

// seçmeli adını yaz; ders şu an alınmıyorsa son dönem kaydındaki adı da güncelle
function setElectiveName(code, value) {
  const prev = state.electiveNames[code] || '';
  if (value.trim()) state.electiveNames[code] = value.slice(0, 120); else delete state.electiveNames[code];
  if (!state.current.courses.includes(code)) {
    const h = [...state.history].reverse().find(x => x.courses.some(e => e.code === code));
    const e = h && h.courses.find(x => x.code === code);
    if (e && (e.name || '') === prev) { if (value.trim()) e.name = value.slice(0, 120); else delete e.name; }
  }
  save();
}
// yazarken odağı kaybetmemek için yeniden çizmeden görünen adları güncelle
function onNameInput(e) {
  const input = e.target.closest('input[data-el]');
  if (!input) return;
  const code = input.dataset.el;
  setElectiveName(code, input.value);
  const name = courseName(BY_CODE[code]);
  document.querySelectorAll(`.now[data-code="${code}"] .nowhead .name, [data-tile="${code}"] .name`).forEach(n => n.textContent = name);
}

function previewHtml(courses) {
  const cur = state.current;
  const drafted = courses.filter(c => cur.draft[c.code]);
  if (!drafted.length) return '';
  const graded = Object.fromEntries(Object.entries(cur.draft).filter(([, g]) => VALID.has(g)));   // W önizlemeyi değiştirmez
  const termGpa = calc(drafted, graded), all = calc(ALL, Object.assign({}, state.grades, graded));
  return `<div><span>Dönem GNO</span><b>${termGpa.credit ? termGpa.gpa.toFixed(2) : '—'}</b></div>
    <div><span>Yeni AGNO</span><b>${all.gpa.toFixed(2)}</b></div>`;
}

function nowRow(c, cls, i, popCode) {
  const g = state.current.draft[c.code] || '', open = openCode === c.code, old = state.grades[c.code];
  const list = c.nonCredit ? ['S','U'] : LETTERS;
  return `<div class="${cls} ${open ? 'open' : ''}" style="--i:${Math.min(i + 1, 10)}" data-code="${c.code}">
    <button class="nowhead" data-toggle="${c.code}">
      <span class="info">
        <span class="code">${c.code}${isFailed(c.code) ? `<em class="tag bad">Tekrar · ${shownGrade(c.code)}</em>` : old ? `<em class="tag">Yükseltme · ${old}</em>` : ''}</span>
        <div class="name">${esc(courseName(c))}</div>
        <div class="meta">${c.nonCredit ? 'Non-credit' : c.credit + ' kredi'} · ${c.ects} ECTS</div>
      </span>
      ${badge(g, popCode === c.code ? 'pop' : '')}
    </button>
    <div class="drawer"><div>
      ${c.elective ? nameField(c) : ''}
      <div class="grades ${c.nonCredit ? 'two' : ''}">${list.map(x => `<button class="g-${x} ${x === g ? 'on' : ''}" data-code="${c.code}" data-grade="${x}">${x}</button>`).join('')}<button class="g-W wide ${g === 'W' ? 'on' : ''}" data-code="${c.code}" data-grade="W">W · Çekildim</button></div>
      <button class="btn small" data-clear="${c.code}" ${g ? '' : 'disabled'}>Bu notu temizle</button>
    </div></div>
  </div>`;
}

const draftCount = () => state.current.courses.filter(c => state.current.draft[c]).length;
const commitLabel = n => n ? `${n} notu işle` : 'Notları işle';

function renderNow(popCode) {
  const cur = state.current, courses = currentCourses();
  $('curYear').textContent = cur.year;
  segmented('termSeg', cur.term);
  const credit = courses.reduce((a, c) => a + c.credit, 0), ects = courses.reduce((a, c) => a + c.ects, 0);
  $('curStats').textContent = courses.length ? `${courses.length} ders · ${credit} kredi · ${ects} ECTS` : 'Ders seçilmedi';

  const preview = $('preview'), html = previewHtml(courses);
  preview.hidden = !html;
  preview.innerHTML = html;

  $('curList').innerHTML = courses.map((c, i) => nowRow(c, 'now rise', i, popCode)).join('')
    || empty('Bu dönem hangi dersleri alıyorsun?', '"Ders seç" ile ekle. Notlar açıklanınca derse dokunup harf notunu seç, sonra "Notları işle".');

  const n = draftCount();
  $('nowActions').hidden = !courses.length;
  $('commitBtn').disabled = $('clearBtn').disabled = !n;
  $('commitBtn').textContent = commitLabel(n);
}

function renderHomeNow(popCode) {
  const cur = state.current, courses = currentCourses(), box = $('homeNow');
  if (!courses.length) homeOpen = false;
  box.classList.toggle('open', homeOpen);
  const n = draftCount(), credit = courses.reduce((a, c) => a + c.credit, 0);
  const head = `<button class="nphead" data-np>
    <span><h2>Bu dönem</h2><small>${cur.year} ${TERM_NAME[cur.term]}${courses.length ? ` · ${courses.length} ders · ${credit} kredi` : ''}${n ? ` · ${n} not girildi` : ''}</small></span>
    <i>${CHEVRON}</i></button>`;
  if (!courses.length) {
    box.innerHTML = head + '<div class="npbody"><button class="btn accent" data-act="pick">+ Ders seç</button></div>';
    return;
  }
  const tiles = courses.map(c => {
    const g = cur.draft[c.code] || '';
    return `<button class="nptile" data-tile="${c.code}">
      <span class="info"><span class="code">${c.code}</span><span class="name">${esc(courseName(c))}</span></span>${badge(g, popCode === c.code ? 'pop' : '')}</button>`;
  }).join('');
  const preview = previewHtml(courses);
  box.innerHTML = head +
    `<div class="fold tilesfold ${homeOpen ? '' : 'show'}"><div><div class="nptiles">${tiles}</div></div></div>
    <div class="fold detailfold ${homeOpen ? 'show' : ''}"><div><div class="npbody">
      ${preview ? `<div class="preview">${preview}</div>` : ''}
      ${courses.map((c, i) => nowRow(c, 'now', i, popCode)).join('')}
      <div class="pair">
        <button class="btn small" data-act="cleardraft" ${n ? '' : 'disabled'}>Notları temizle</button>
        <button class="btn small accent" data-act="commit" ${n ? '' : 'disabled'}>${commitLabel(n)}</button>
      </div>
    </div></div></div>`;
}

const applyOpen = root => root.querySelectorAll('.now').forEach(n => n.classList.toggle('open', n.dataset.code === openCode));

function setHomeOpen(open) {   // yeniden çizmeden aç/kapat, panel yerinde büyüsün
  const box = $('homeNow');
  homeOpen = open;
  if (!open) openCode = null;
  box.classList.toggle('open', open);
  box.querySelector('.tilesfold').classList.toggle('show', !open);
  box.querySelector('.detailfold').classList.toggle('show', open);
  applyOpen(box);
  if (open) setTimeout(() => {
    if (homeOpen && tab === 'home') $('p-home').scrollTo({ top: box.offsetTop - $('topbar').offsetHeight - 20, behavior: 'smooth' });
  }, 460);
}

// ders kartı, harf notu ve tek not temizleme düğmeleri
function entryClick(d, root, render) {
  const cur = state.current;
  if (d.toggle) {
    openCode = openCode === d.toggle ? null : d.toggle;
    applyOpen(root);
  } else if (d.grade) {
    cur.draft[d.code] = d.grade; save();
    const next = cur.courses.slice(cur.courses.indexOf(d.code) + 1).find(c => !cur.draft[c]) || cur.courses.find(c => !cur.draft[c]);
    openCode = d.code;
    render(d.code);
    void root.offsetHeight;          // önce seçilen not çizilsin, sonra sıradaki kart animasyonla açılsın
    openCode = next || null;
    applyOpen(root);
  } else if (d.clear) {
    delete cur.draft[d.clear]; save(); render();
  }
}

function clearDrafts() {
  const n = draftCount();
  if (!n) return;
  ask('Girilen notlar temizlensin mi?', `Henüz işlenmemiş ${n} not temizlenecek. Ders seçimin ve geçmiş kayıtların değişmez.`, 'Temizle', 'warn', () => {
    state.current.draft = {}; openCode = null; save(); renderTab(); toast('Notlar temizlendi');
  });
}

function commitGrades() {
  const cur = state.current;
  const codes = cur.courses.filter(c => cur.draft[c]);
  if (!codes.length) return;
  ask('Notlar işlensin mi?', `${codes.length} ders ${cur.year} ${TERM_NAME[cur.term]} dönemine kaydedilecek ve ortalamana eklenecek.`, 'İşle', 'accent', () => {
    for (const code of codes) {
      const entry = { code, grade: cur.draft[code] };
      if (BY_CODE[code].elective && state.electiveNames[code]) entry.name = state.electiveNames[code];
      setRecord(cur.year, cur.term, entry);
      delete cur.draft[code];
    }
    cur.courses = cur.courses.filter(c => !codes.includes(c));
    openCode = null; save(); renderTab(); toast(`${codes.length} not işlendi`);
  });
}

function toggleCurrent(code) {
  const cur = state.current, i = cur.courses.indexOf(code);
  if (i >= 0) { cur.courses.splice(i, 1); delete cur.draft[code]; if (openCode === code) openCode = null; }
  else cur.courses.push(code);
  cur.courses.sort((a, b) => ALL.indexOf(BY_CODE[a]) - ALL.indexOf(BY_CODE[b]));
  save();
}

// ---------- Ders seçme sayfası ----------
let showPassed = false;
function pickerList() {
  const q = ($('search') ? $('search').value : '').trim().toLocaleLowerCase('tr');
  const hit = c => !q || (c.code + ' ' + c.name + ' ' + courseName(c)).toLocaleLowerCase('tr').includes(q);
  const visible = c => hit(c) && (showPassed || !PASS.has(state.grades[c.code]) || state.current.courses.includes(c.code));
  const row = c => {
    const on = state.current.courses.includes(c.code), g = shownGrade(c.code);
    return `<button class="pick ${on ? 'on' : ''}" data-pick="${c.code}">
      <span class="box">${CHECK}</span>
      <span class="info"><span class="code">${c.code}${g ? `<em class="tag ${isFailed(c.code) ? 'bad' : ''}">${g}</em>` : ''}</span>
      <span class="name">${esc(courseName(c))}</span></span>
      <span class="cr">${c.credit} kr</span>
    </button>`;
  };
  const failed = failedCourses().filter(visible);
  let html = failed.length ? `<div class="pickhead bad">Kaldıkların</div>` + failed.map(row).join('') : '';
  html += SEMESTERS.map(s => {
    const list = s.courses.filter(c => visible(c) && !failed.includes(c));
    return list.length ? `<div class="pickhead">${s.no}. Yarıyıl</div>` + list.map(row).join('') : '';
  }).join('');
  $('pickList').innerHTML = html || '<p class="note" style="padding:14px 4px">Eşleşen ders yok.</p>';
  $('pickDone').textContent = `Tamam · ${state.current.courses.length} ders seçili`;
}
function pickerSheet() {
  openSheet(`<h3>Ders seç</h3><div class="sub">${state.current.year} ${TERM_NAME[state.current.term]}</div>
    <input class="field" id="search" placeholder="Kod veya ad ara" autocomplete="off">
    <button class="btn small" id="passToggle">${showPassed ? 'Geçtiklerimi gizle' : 'Geçtiklerimi de göster'}</button>
    <div id="pickList"></div>
    <div class="sheetfoot"><button class="btn accent" data-act="cancel" id="pickDone"></button></div>`);
  $('search').addEventListener('input', pickerList);
  $('passToggle').onclick = () => { showPassed = !showPassed; $('passToggle').textContent = showPassed ? 'Geçtiklerimi gizle' : 'Geçtiklerimi de göster'; pickerList(); };
  pickerList();
}

// ---------- Hedef ----------
function renderTarget(skip) {
  // Kalan kredi = notu olmayan dersler + tekrar alınacak (FD/FF/NA) dersler
  let open = 0, retake = 0, passedCredit = 0, passedWeighted = 0;
  for (const c of ALL) {
    if (!c.credit) continue;
    const g = state.grades[c.code];
    if (isFailed(c.code)) retake += c.credit;
    else if (g in POINTS) { passedCredit += c.credit; passedWeighted += POINTS[g] * c.credit; }
    else open += c.credit;
  }
  const rem = open + retake, total = passedCredit + rem;

  if (skip !== 'tValue') $('tValue').value = state.target.toFixed(2);
  $('tRange').value = state.target;
  $('tRange').style.setProperty('--p', state.target / 4 * 100 + '%');
  tween($('remTotal'), rem, 0);
  $('remOpen').textContent = open;
  $('remRetake').textContent = retake;

  const out = $('needed'), note = $('neededNote');
  out.className = ''; out.style.color = '';
  if (rem <= 0) { out.textContent = '—'; note.textContent = 'Kalan kredi yok.'; return; }
  const need = (state.target * total - passedWeighted) / rem;
  if (need > 4.000001) {
    out.textContent = 'İmkansız'; out.className = 'word'; out.style.color = 'var(--bad)';
    note.textContent = `Kalan ${rem} kredinin hepsi AA olsa en fazla ${((passedWeighted + 4 * rem) / total).toFixed(2)} olur.`;
  } else if (need <= 0) {
    out.textContent = '0.00'; out.style.color = 'var(--good)';
    note.textContent = 'Hedef şimdiden garanti.';
  } else {
    out.textContent = need.toFixed(2);
    out.style.color = need >= 3.5 ? 'var(--warn)' : need >= 2 ? 'var(--text)' : 'var(--good)';
    note.textContent = `Kalan ${rem} kredide tutturman gereken kredi ağırlıklı ortalama.`;
  }
}
function setTarget(v, skip) { state.target = Math.round(clamp(v, 0, 4) * 100) / 100; save(); renderTarget(skip); }

// ---------- Veri / Geçmiş ----------
function renderHistory() {
  const years = [...new Set(state.history.map(h => h.year))].sort();
  const row = (h, e) => {
    const i = info(e);
    return `<button class="hrow" data-year="${h.year}" data-term="${h.term}" data-code="${esc(e.code)}">
      <span class="info"><span class="code">${esc(e.code)}${e.as ? `<em class="tag">${esc(e.as)}</em>` : ''}${i.extra ? '<em class="tag">müfredat dışı</em>' : ''}</span>
      <span class="name">${esc(i.name)}</span></span>
      <span class="mini ${e.grade ? 'g-' + e.grade : ''}">${e.grade || '—'}</span>
    </button>`;
  };
  const block = h => {
    const r = calcItems(h.courses.map(e => Object.assign({ grade: e.grade }, info(e))));
    const cr = h.courses.reduce((a, e) => a + (e.grade === 'W' ? 0 : info(e).credit), 0);
    return `<div class="termhead"><b>${TERM_NAME[h.term]}</b><span>${cr} kredi${r.credit ? ' · GNO ' + r.gpa.toFixed(2) : ''}</span></div>` + h.courses.map(e => row(h, e)).join('');
  };
  let i = 0;
  let html = years.map(year => {
    const terms = state.history.filter(h => h.year === year);
    const regular = terms.filter(h => h.term !== 'yaz'), summer = terms.filter(h => h.term === 'yaz');
    return `<div class="card yearcard rise" style="--i:${++i}">
      <h2>${year}</h2>
      ${regular.map(block).join('')}
      ${summer.length ? `<div class="dash"><span>Yaz dönemi</span></div>` + summer.map(block).join('') : ''}
    </div>`;
  }).join('');

  const placed = new Set(state.history.flatMap(h => h.courses.map(e => e.code)));
  const loose = ALL.filter(c => state.grades[c.code] && !placed.has(c.code));
  if (loose.length) html += `<div class="card yearcard rise" style="--i:${Math.min(++i, 10)}">
    <h2>Dönemi belli olmayan notlar</h2>
    <p class="note" style="margin-bottom:8px">Transkript JSON'unu içe aktarınca bunlar dönemlerine yerleşir.</p>
    ${loose.map(c => `<button class="hrow" data-loose="${c.code}">
      <span class="info"><span class="code">${c.code}</span><span class="name">${esc(courseName(c))}</span></span>
      <span class="mini g-${state.grades[c.code]}">${state.grades[c.code]}</span></button>`).join('')}
  </div>`;
  $('history').innerHTML = html || empty('Henüz kayıt yok', 'Transkript JSON\'unu "Aktarım" bölümünden içe aktar ya da "Bu Dönem" ekranından not işle.');
}
function renderData() {
  segmented('dataSeg', dataView);
  $('history').hidden = dataView !== 'history';
  $('io').hidden = dataView !== 'io';
  if (dataView === 'history') renderHistory();
}

function historySheet(year, term, code) {
  const h = state.history.find(x => x.year === year && x.term === term);
  const e = h && h.courses.find(x => x.code === code);
  if (!e) return;
  const nc = BY_CODE[code] ? BY_CODE[code].nonCredit : (e.grade === 'S' || e.grade === 'U');
  const list = nc ? ['S','U'] : LETTERS;
  const wide = `<button class="g-W wide ${e.grade === 'W' ? 'on' : ''}" data-hist="W">W · Çekildim</button>`;
  openSheet(`<h3>${esc(info(e).name)}</h3><div class="sub">${esc(code)} · ${year} ${TERM_NAME[term]} · geçmiş kaydını düzelt</div>
    ${BY_CODE[code] && BY_CODE[code].elective ? `<label class="elabel">Ders adı · ${electiveKind(BY_CODE[code])}</label>
      <input class="field" id="histName" maxlength="120" autocomplete="off" placeholder="Ders kodu ve adını yaz" value="${esc(e.name || state.electiveNames[code] || '')}">` : ''}
    <div class="grades ${nc ? 'two' : ''}">${list.map(x => `<button class="g-${x} ${x === e.grade ? 'on' : ''}" data-hist="${x}">${x}</button>`).join('')}${wide}</div>
    <button class="btn bad" data-act="hdel">Kaydı sil</button>`);
  sheetCtx = { year, term, code };
  const input = $('histName');
  if (input) input.addEventListener('input', () => {
    const v = input.value.slice(0, 120);
    if (v.trim()) e.name = v; else delete e.name;
    const latest = state.history.filter(x => x.courses.some(y => y.code === code)).pop() === h;
    if (latest && !state.current.courses.includes(code)) {   // en son kayıtsa dersin görünen adı da değişir
      if (v.trim()) state.electiveNames[code] = v; else delete state.electiveNames[code];
    }
    save();
  });
}

// ---------- Transkript promptu ----------
function buildPrompt() {
  const curriculum = SEMESTERS.map(s => `${s.no}. yarıyıl:\n` + s.courses.map(c =>
    `  ${c.code} | ${c.name} | ${c.credit} kredi | ${c.ects} ECTS${c.nonCredit ? ' | non-credit (S/U)' : ''}${c.elective ? ' | seçmeli yuvası' : ''}`).join('\n')).join('\n');
  const example = JSON.stringify({
    grades: { MATH141: 'CC', PHYS101: 'CB', 'TE-1': 'BA' },
    electiveNames: { 'TE-1': 'ME4XX Ders Adı' },
    collapsed: {},
    target: 2.5,
    history: [
      { year: '2023-2024', term: 'guz', courses: [{ code: 'MATH141', grade: 'FF' }, { code: 'PHYS101', grade: 'CB', as: 'PHYS121' }] },
      { year: '2023-2024', term: 'yaz', courses: [{ code: 'MATH141', grade: 'CC' }] },
      { year: '2024-2025', term: 'guz', courses: [{ code: 'ME301', grade: 'W' }, { code: 'TE-1', grade: 'BA', name: 'ME4XX Ders Adı' }, { code: 'XYZ100', grade: 'BB', name: 'Müfredat dışı ders', credit: 3, ects: 5 }] }
    ],
    current: { year: '2025-2026', term: 'guz', courses: ['ME301'] }
  }, null, 2);
  return `Sen bir transkript dönüştürücüsün. Ekteki İYTE Makine Mühendisliği transkriptini "GNO Takip" uygulamasının içe aktarabileceği JSON'a çevir.

ÇIKTI BİÇİMİ (örnek; değerler uydurmadır)
${example}

KURALLAR
1. term yalnızca "guz", "bahar" veya "yaz". year akademik yıldır ("2023-2024"). Yaz okulu, biten akademik yıla aittir (2024 yazı = "2023-2024" + "yaz").
2. Notlar yalnızca: AA BA BB CB CC DC DD FD FF NA; non-credit derslerde S veya U. Çekilinen ders history'ye "W" olarak yazılır; grades'e W yazılmaz.
3. Transkriptteki her dönemi ve her dersi history'ye yaz. Tekrar alınan dersin her denemesi kendi döneminde yer alır.
4. grades: her müfredat dersi için kronolojik olarak EN SON not.
5. code her zaman aşağıdaki müfredat kodudur. Transkriptte farklı bir eşdeğer kod varsa onu "as" alanına yaz. Bilinen eşdeğerler: PHYS121→PHYS101, PHYS122→PHYS102, CE122→ME221, ME404 veya ME406→ME402.
6. Seçmeliler: teknik olmayanlar NTE-1, NTE-2; teknik olanlar TE-1…TE-5 yuvalarına alınış sırasıyla yerleşir. Asıl kod ve adı hem electiveNames'e hem history kaydının "name" alanına yaz. Tekrar alınan seçmeli aynı yuvada kalır. Devam eden (notu açıklanmamış) seçmelilerde de yuva kodunu current.courses'a, dersin asıl kodu ve adını electiveNames'e yaz. Ders adını transkriptte yazdığı gibi aktar.
7. Müfredatta karşılığı olmayan dersleri history'ye kendi koduyla, "name", "credit", "ects" alanlarıyla yaz; grades'e ekleme.
8. Notu henüz açıklanmamış (devam eden) dersleri history'ye değil current.courses listesine yaz. Devam eden ders yoksa courses boş liste olsun.
9. Muafiyet, eksik (I) gibi listede olmayan notları JSON'a koyma; sonda ayrıca belirt.
10. Hiçbir şeyi uydurma. Okunamayan veya emin olmadığın satırı tahmin etme, sonda listele.
11. Ad, soyad, öğrenci numarası, kimlik numarası gibi kişisel bilgileri JSON'a yazma.

MÜFREDAT (kod | ad | kredi | ECTS)
${curriculum}

TESLİM
Önce tek bir \`\`\`json kod bloğu ver. Ardından kısa bir kontrol notu yaz: transkriptteki genel not ortalaması, senin hesabın (kredi ağırlıklı; her dersin son notu) ve emin olmadığın satırlar.`;
}
function copyText(text) {
  if (native) { native.copyText(text); toast('Prompt kopyalandı'); return; }
  navigator.clipboard.writeText(text).then(() => toast('Prompt kopyalandı'), () => toast('Kopyalanamadı'));
}

// ---------- Gezinme ----------
const TABS = ['home','courses','now','target','data'];
const TITLES = { home:'Özet', courses:'Dersler', now:'Bu Dönem', target:'Hedef', data:'Veri' };

function updateChrome() {
  $('chip').textContent = calc(ALL).gpa.toFixed(2);
  $('subtitle').textContent = `İYTE ME · ${state.current.year} ${TERM_NAME[state.current.term]}`;
}
function renderTab() {
  if (tab === 'home') renderHome();
  else if (tab === 'courses') renderCourses();
  else if (tab === 'now') renderNow();
  else if (tab === 'target') renderTarget();
  else renderData();
  updateChrome();
}
function go(name) {
  tab = name;
  homeOpen = false; openCode = null;
  TABS.forEach(t => $('p-' + t).classList.toggle('on', t === name));
  document.querySelectorAll('#dock button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  $('pill').style.transform = `translateX(${TABS.indexOf(name) * 100}%)`;
  $('title').textContent = TITLES[name];
  const page = $('p-' + name);
  page.scrollTop = 0; $('topbar').classList.remove('compact');
  if (name === 'home') {   // halka her girişte baştan çizilsin
    const f = $('ringFill'); f.style.transition = 'none'; f.style.strokeDashoffset = 100; $('cgpa').textContent = '0.00';
    void page.offsetWidth; f.style.transition = '';
  }
  renderTab();
  replayEnter(page);
}

// ---------- Alt sayfa ----------
let sheetCtx = null;
function openSheet(html) {
  $('sheetBody').innerHTML = html;
  $('sheet').scrollTop = 0; $('sheet').style.transform = '';
  $('sheet').classList.add('on'); $('scrim').classList.add('on');
}
function closeSheet() {
  if (document.activeElement) document.activeElement.blur();
  $('sheet').style.transform = '';
  $('sheet').classList.remove('on'); $('scrim').classList.remove('on');
  sheetCtx = null;
  if (tab === 'home') renderHomeNow();
  if (tab === 'now') { $('p-now').classList.remove('enter'); renderNow(); }          // kartlar yeniden zıplamasın
  if (tab === 'courses') { $('p-courses').classList.remove('enter'); renderCourses(); }
  if (tab === 'data' && dataView === 'history') { $('p-data').classList.remove('enter'); renderHistory(); }
}
const sheetOpen = () => $('sheet').classList.contains('on');

function courseSheet(code) {
  const c = BY_CODE[code];
  const g = state.grades[code] || '', base = baseline(code), mod = changed(code), taking = state.current.courses.includes(code);
  const list = c.nonCredit ? ['S','U'] : LETTERS;
  const past = attempts(code);
  const clear = `<button class="btn" data-act="clear" ${g ? '' : 'disabled'}>Notu temizle</button>`;
  openSheet(`
    <h3>${esc(courseName(c))}</h3>
    <div class="sub">${code} · ${c.nonCredit ? 'Non-credit' : c.credit + ' kredi'} · ${c.ects} ECTS${mod ? ' · değiştirildi' : ''}</div>
    ${past.length ? `<div class="chips">${past.map(a => `<span class="${a.grade ? 'g-' + a.grade : ''}">${a.year} ${TERM_NAME[a.term]} · ${a.grade || '—'}</span>`).join('')}</div>` : ''}
    ${c.elective ? nameField(c) : ''}
    <div class="grades ${c.nonCredit ? 'two' : ''}">${list.map(x => `<button class="g-${x} ${x === g ? 'on' : ''}" data-grade="${x}">${x}</button>`).join('')}</div>
    ${mod ? `<div class="pair">${clear}<button class="btn warn" data-act="revert">↺ Eski not: ${base}</button></div>` : clear}
    ${taking ? '<button class="linkbtn" data-act="taking">Bu dönemden çıkar</button>'
             : '<button class="btn accent" data-act="taking" style="margin-top:10px">Bu döneme ekle</button>'}`);
  sheetCtx = { code };
}

function setGrade(code, g) {
  if (g) state.grades[code] = g; else delete state.grades[code];
  save(); closeSheet();
  if (tab === 'courses') { renderCourses(code); updateChrome(); } else renderTab();
  if (changed(code)) toast(`Eski nota (${baseline(code)}) dönmek için derse dokun`);
}

// Dersler listesindeki küçük "Bu dönem ✕" etiketi
function dropCourse(code) {
  const drop = () => { toggleCurrent(code); $('p-courses').classList.remove('enter'); renderCourses(); toast(`${code} bu dönemden çıkarıldı`); };
  if (!state.current.draft[code]) return drop();
  ask('Ders çıkarılsın mı?', `${code} için girdiğin ${state.current.draft[code]} notu henüz işlenmedi; ders çıkınca silinir.`, 'Çıkar', 'bad', drop);
}

let pendingConfirm = null;
function ask(title, text, okLabel, kind, onOk) {
  pendingConfirm = onOk;
  openSheet(`<h3>${esc(title)}</h3><div class="sub" style="line-height:1.55">${esc(text)}</div>
    <div class="pair"><button class="btn" data-act="cancel">Vazgeç</button><button class="btn ${kind}" data-act="ok">${esc(okLabel)}</button></div>`);
}

// ---------- İçe / dışa aktarma ----------
function extractJson(text) {   // yapay zekâ yanıtındaki ```json bloğu da kabul edilir
  const s = String(text).replace(/^\uFEFF/, '');
  const fence = s.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  return fence ? fence[1] : s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1);
}
function importText(text) {
  let data;
  try { data = JSON.parse(extractJson(text)); }
  catch (e) { toast('Geçerli bir JSON değil'); return; }
  if (!isObj(data) || !(isObj(data.grades) || Array.isArray(data.history))) { toast('Bu bir not yedeği değil'); return; }
  const next = withNames(normalize(data));
  // yalnızca geçmişte olan notları da geçerli notlara al (uygulamanın kendi yedeği olduğu gibi alınır)
  if (data.source !== 'gno-takip') for (const h of next.history) for (const e of h.courses)
    if (BY_CODE[e.code] && VALID.has(e.grade) && !(isObj(data.grades) && e.code in data.grades)) next.grades[e.code] = e.grade;
  const count = Object.keys(next.grades).filter(k => BY_CODE[k]).length;
  const current = Object.keys(state.grades).length;
  const terms = next.history.length;
  ask('İçe aktarılsın mı?', `Yedekte ${count} ders notu${terms ? ` ve ${terms} dönemlik geçmiş` : ''} var.` + (current ? ` Telefondaki verinin (${current} not) yerini alacak.` : ''), 'İçe aktar', 'accent', () => {
    state = next; openCode = null; save(); renderTab(); toast(`${count} not içe aktarıldı`);
  });
}
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
async function exportData() {
  const name = `iyte-me-grades-${new Date().toISOString().slice(0, 10)}.json`;
  const text = JSON.stringify(Object.assign({ source: 'gno-takip' }, state), null, 2);
  if (native) { native.exportFile(name, text); return; }
  if (isIOS && navigator.canShare) {   // iPhone: indirme yerine paylaş menüsü ("Dosyalar'a Kaydet", AirDrop...)
    for (const type of ['application/json', 'text/plain']) {
      const file = new File([text], name, { type });
      if (!navigator.canShare({ files: [file] })) continue;
      try { await navigator.share({ files: [file], title: 'GNO Takip yedeği' }); toast('Yedek hazır'); return; }
      catch (e) { if (e && e.name === 'AbortError') return; break; }
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type:'application/json' }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

$('importBtn').onclick = () => native ? native.pickImport() : $('importFile').click();
$('importFile').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = () => importText(r.result); r.readAsText(f);
  e.target.value = '';
};
$('pasteBtn').onclick = () => openSheet(`<h3>Yedek metnini yapıştır</h3><div class="sub">JSON'un tamamı (yapay zekâ yanıtı da olur)</div>
  <textarea class="field" id="pasteBox" spellcheck="false" placeholder='{ "grades": { ... } }'></textarea>
  <button class="btn accent" data-act="paste">Devam</button>`);
$('exportBtn').onclick = exportData;
$('copyPromptBtn').onclick = () => copyText(buildPrompt());
$('showPromptBtn').onclick = () => openSheet(`<h3>Transkript promptu</h3><div class="sub">Transkriptle birlikte bir yapay zekâya ver</div>
  <textarea class="field tall" readonly spellcheck="false">${esc(buildPrompt())}</textarea>
  <button class="btn accent" data-act="copyprompt">Kopyala</button>`);
$('resetBtn').onclick = () => ask('Her şey silinsin mi?', 'Tüm notlar, dönem geçmişi, bu dönem seçimi ve seçmeli ders adları silinir. Geri alınamaz.', 'Sil', 'bad', () => {
  state = blank(); save(); renderTab(); toast('Tüm veriler sıfırlandı');
});
$('revertAllBtn').onclick = () => {
  const codes = ALL.map(c => c.code).filter(changed);
  if (!codes.length) { toast('Değiştirilmiş not yok'); return; }
  ask('Eski notlara dönülsün mü?', `${codes.length} ders kayıtlı notuna dönecek: ${codes.map(c => `${c} ${state.grades[c] || '—'} → ${baseline(c)}`).join(', ')}.`, 'Geri al', 'warn', () => {
    for (const code of codes) state.grades[code] = baseline(code);
    save(); renderTab(); toast(`${codes.length} not geri alındı`);
  });
};

// ---------- Olaylar ----------
$('dock').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.tab); });
$('chip').onclick = () => go('home');
$('failTile').onclick = () => { mode = 'fail'; go('courses'); };
$('homeNow').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if ('np' in d) { if (currentCourses().length) setHomeOpen(!homeOpen); else pickerSheet(); }
  else if (d.tile) { openCode = d.tile; setHomeOpen(true); }
  else if (d.act === 'pick') pickerSheet();
  else if (d.act === 'cleardraft') clearDrafts();
  else if (d.act === 'commit') commitGrades();
  else entryClick(d, $('homeNow'), renderHomeNow);
});
$('chart').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  sem = Number(b.dataset.sem); mode = 'sem'; localStorage.setItem('ui-sem', sem); go('courses');
});

$('modeSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.v); });
$('years').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.sem) goSemester(Number(b.dataset.sem));
  else if (Math.ceil(sem / 2) !== Number(b.dataset.year)) goSemester(Number(b.dataset.year) * 2 - 1);
});
$('list').addEventListener('click', e => {
  if (e.target.closest('[data-act=sort]')) { gradeAsc = !gradeAsc; renderCourses(); replayEnter($('p-courses')); return; }
  const drop = e.target.closest('[data-drop]');
  if (drop) { dropCourse(drop.dataset.drop); return; }
  const b = e.target.closest('.course'); if (b) courseSheet(b.dataset.code);
});

$('yearPrev').onclick = () => shiftYear(-1);
$('yearNext').onclick = () => shiftYear(1);
function shiftYear(d) {
  const y = Number(state.current.year.slice(0, 4)) + d;
  state.current.year = `${y}-${y + 1}`; save(); renderNow(); updateChrome();
}
$('termSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { state.current.term = b.dataset.v; save(); renderNow(); updateChrome(); } });
$('pickBtn').onclick = pickerSheet;
$('commitBtn').onclick = commitGrades;
$('clearBtn').onclick = clearDrafts;
$('curList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  entryClick(b.dataset, $('curList'), code => { $('p-now').classList.remove('enter'); renderNow(code); });
});

$('tMinus').onclick = () => setTarget(state.target - .05);
$('tPlus').onclick = () => setTarget(state.target + .05);
$('tRange').oninput = e => setTarget(Number(e.target.value));
$('tValue').oninput = e => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) setTarget(v, 'tValue'); };
$('tValue').onblur = () => renderTarget();

$('dataSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { dataView = b.dataset.v; renderData(); replayEnter($('p-data')); $('p-data').scrollTop = 0; } });
$('history').addEventListener('click', e => {
  const b = e.target.closest('.hrow'); if (!b) return;
  if (b.dataset.loose) courseSheet(b.dataset.loose);
  else historySheet(b.dataset.year, b.dataset.term, b.dataset.code);
});

$('sheet').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.pick) { toggleCurrent(d.pick); b.classList.toggle('on'); $('pickDone').textContent = `Tamam · ${state.current.courses.length} ders seçili`; return; }
  if (d.grade) { setGrade(sheetCtx.code, d.grade); return; }
  if (d.hist) {
    const { year, term, code } = sheetCtx;
    setRecord(year, term, { code, grade: d.hist }); save(); closeSheet(); renderTab(); return;
  }
  const act = d.act;
  if (act === 'clear') setGrade(sheetCtx.code, '');
  else if (act === 'revert') {
    const code = sheetCtx.code, old = baseline(code);
    setGrade(code, old); toast(`${code} eski notuna döndü: ${old}`);
  }
  else if (act === 'taking') { const code = sheetCtx.code; toggleCurrent(code); closeSheet(); renderTab(); toast(state.current.courses.includes(code) ? `${code} bu döneme eklendi` : `${code} bu dönemden çıkarıldı`); }
  else if (act === 'hdel') {
    const { year, term, code } = sheetCtx;
    ask('Kayıt silinsin mi?', `${code} dersinin ${year} ${TERM_NAME[term]} kaydı silinecek.`, 'Sil', 'bad', () => {
      const h = state.history.find(x => x.year === year && x.term === term);
      const gone = h.courses.find(x => x.code === code);
      h.courses = h.courses.filter(x => x.code !== code);
      state.history = state.history.filter(x => x.courses.length);
      if (VALID.has(gone.grade)) syncGrade(code);
      save(); renderTab(); toast('Kayıt silindi');
    });
  }
  else if (act === 'cancel') closeSheet();
  else if (act === 'ok') { const fn = pendingConfirm; pendingConfirm = null; closeSheet(); if (fn) fn(); }
  else if (act === 'paste') { const v = $('pasteBox').value; closeSheet(); importText(v); }
  else if (act === 'copyprompt') { copyText(buildPrompt()); closeSheet(); }
});
$('scrim').onclick = closeSheet;
for (const id of ['sheet', 'curList', 'homeNow']) $(id).addEventListener('input', onNameInput);

// tutamaçtan aşağı sürükleyerek kapat
let dragY = null, dragBy = 0;
$('handle').addEventListener('pointerdown', e => { dragY = e.clientY; dragBy = 0; $('handle').setPointerCapture(e.pointerId); $('sheet').style.transition = 'none'; });
$('handle').addEventListener('pointermove', e => { if (dragY === null) return; dragBy = Math.max(0, e.clientY - dragY); $('sheet').style.transform = `translateY(${dragBy}px)`; });
function endDrag() {
  if (dragY === null) return;
  dragY = null; $('sheet').style.transition = '';
  if (dragBy > 90) closeSheet(); else $('sheet').style.transform = '';
}
$('handle').addEventListener('pointerup', endDrag);
$('handle').addEventListener('pointercancel', endDrag);

// yatay kaydırma ile yarıyıl değiştir
let sx = 0, sy = 0, swiping = false;
$('p-courses').addEventListener('touchstart', e => { swiping = mode === 'sem' && !e.target.closest('#years,#modeSeg'); sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive:true });
$('p-courses').addEventListener('touchend', e => {
  if (!swiping) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) goSemester(sem + (dx < 0 ? 1 : -1));
}, { passive:true });

document.querySelectorAll('.page').forEach(p => p.addEventListener('scroll', () => $('topbar').classList.toggle('compact', p.scrollTop > 24), { passive:true }));

$('legend').innerHTML = LETTERS.map(g => `<div class="g-${g}">${g}<span>${POINTS[g].toFixed(2)}</span></div>`).join('');

// ---------- Android köprüsü ----------
window.app = {
  importText,
  exportDone: ok => toast(ok ? 'Yedek kaydedildi' : 'Yedek kaydedilemedi'),
  importFailed: () => toast('Dosya okunamadı'),
  setInsets(top, bottom) {
    document.documentElement.style.setProperty('--top', top + 'px');
    document.documentElement.style.setProperty('--bottom', bottom + 'px');
  },
  back() {   // true: uygulama içinde işlendi
    if (sheetOpen()) { closeSheet(); return true; }
    if (tab === 'home' && homeOpen) { setHomeOpen(false); return true; }
    if (tab === 'courses' && mode !== 'sem') { setMode('sem'); return true; }
    if (tab !== 'home') { go('home'); return true; }
    return false;
  }
};
if (native) { const [t, b] = native.getInsets().split(',').map(Number); window.app.setInsets(t, b); }

go('home');

// Web sürümü: çevrimdışı çalışsın (APK'da file:// olduğundan devreye girmez)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost'))
  navigator.serviceWorker.register('sw.js').catch(() => {});

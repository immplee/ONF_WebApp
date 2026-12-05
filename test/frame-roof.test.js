/* 두 껍데기 한 지붕 2차(2026-12-06) — 학생 mount 와 선생님 껍데기가 두 벌로 갖고 있던 손을 assets/onf-frame.js 한 벌(ONF.frame.<이름>)로.
   잰다: 공용 손마다 동작 하나 + 변이 하나(진짜 onf-frame.js 한 줄을 망가뜨리면 그 동작 검사가 빨개진다) + 두 껍데기에 옛 몸통이 다시 안 생겼다.
   실행: node test/frame-roof.test.js */
const assert = require('assert'), fs = require('fs'), path = require('path');
const share = require('./frame-share');
const RD = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const SRC = RD('assets/onf-frame.js'), TSRC = RD('teacher/index.html');
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; console.log('  ✅ ' + n); } catch (e) { fail++; console.log('  ❌ ' + n + '\n     ' + e.message); } };
const js = (x) => JSON.parse(JSON.stringify(x));
/* 변이: onf-frame.js 의 a 를 b 로 바꿔 싣고 check 가 던지는지 — 안 던지면 검사가 눈먼 것 */
function mutant(name, a, b, mk, check) {
  const s = SRC.split(a).join(b);
  assert.notStrictEqual(s, SRC, '변이 자리 없음: ' + name);
  let red = false; try { check(mk(s)); } catch (e) { red = true; }
  assert.ok(red, '⛔ 변이(' + name + ')에도 검사가 초록 — 검사가 눈멀었다');
}

console.log('[🧷 두 껍데기 한 지붕 2차 — 공용 손]');

/* 🌙 theme — 묻는 창 목록 한 벌 · 아는 값만 · 바꾸면 물었던 창에 알림 · 최근 넷 */
function themeWorld(src) {
  const attrs = {}, ls = {}, meta = { c: '', setAttribute(k, v) { if (k === 'content') this.c = v; } };
  const g = { document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; }, getAttribute: (k) => attrs[k] }, querySelector: (q) => q === 'meta[name=theme-color]' ? meta : null },
    localStorage: { setItem: (k, v) => { ls[k] = v; } } };
  return { fr: share(g, src), attrs, ls, meta };
}
const win = (n) => { const w = { n, sent: [] }; w.postMessage = (m, o) => w.sent.push([m, o]); return w; };
function themeCheck(W) {
  const th = W.fr.theme, a = win('a'), b = win('b');
  th.set('dark'); th.ask({ source: a, origin: 'https://o1' });
  assert.deepStrictEqual(js(a.sent), [[{ onf: 'theme', v: 'dark' }, 'https://o1']], '물음에 지금 색을 그 출처로');
  th.set('purple');
  assert.ok(W.attrs['data-theme'] === 'dark' && W.ls.onfTheme === 'dark' && W.meta.c === '#1E1611', '모르는 값을 받았다');
  th.ask({ source: b, origin: 'https://o2' }); th.set('light');
  assert.deepStrictEqual(js([a.sent.slice(-1), b.sent.slice(-1)]), [[[{ onf: 'theme', v: 'light' }, 'https://o1']], [[{ onf: 'theme', v: 'light' }, 'https://o2']]], '바꾼 색을 물었던 창에 안 알렸다');
  assert.ok(W.meta.c === '#fdfbf7' && W.ls.onfTheme === 'light' && th.now() === 'light', '상태 막대·기억·now');
  const many = [1, 2, 3, 4, 5].map((i) => win('w' + i)); many.forEach((w) => th.ask({ source: w, origin: 'https://o' })); th.set('dark');
  assert.strictEqual(many[0].sent.length, 1, '다섯째 물음 뒤에도 첫 창을 기억한다(최근 넷만)');
}
t('🌙 theme — 물음 답(그 창·그 출처) · 아는 값만 · 바꾸면 물었던 창에 · 상태 막대 · 최근 넷', () => themeCheck(themeWorld()));
t('🌙 theme 변이 — set 이 물었던 창에 안 알리면 빨갛다', () => mutant('themeTell 빼기', '    try { global.localStorage.setItem(\'onfTheme\', v); } catch (e) {}\n    themeTell();', '    try { global.localStorage.setItem(\'onfTheme\', v); } catch (e) {}', (s) => themeWorld(s), themeCheck));

/* 📐 sab — env(safe-area-inset-bottom) 를 재고 1~60 만 */
function sabWorld(px, src) {
  const kids = [];
  const g = { document: { body: { appendChild: (e) => kids.push(e), removeChild: (e) => kids.splice(kids.indexOf(e), 1) }, createElement: () => ({ style: {} }) },
    getComputedStyle: () => ({ paddingBottom: px }) };
  return { fr: share(g, src), kids };
}
function sabCheck(mk) {
  for (const [px, want] of [['34px', 34], ['0px', 0], ['80px', 0], ['21.4px', 21]]) { const W = mk(px); assert.strictEqual(W.fr.sab(), want, px + ' → ' + want); assert.strictEqual(W.kids.length, 0, '잰 칸을 안 치웠다'); }
}
t('📐 sab — 홈 막대 몫 34 · 없음 0 · 60 넘는 값은 0 · 잰 칸은 치운다', () => sabCheck((px) => sabWorld(px)));
t('📐 sab 변이 — 상한을 풀면 빨갛다', () => mutant('상한 60 풀기', 'return v > 0 && v <= 60 ? v : 0;', 'return v > 0 ? v : 0;', (s) => s, (s) => sabCheck((px) => sabWorld(px, s))));

/* 📖 bk — 판 판정 손(상태 없음) */
function bkCheck(bk) {
  assert.strictEqual(bk.owner({ onfBook: 3 }), 3); assert.strictEqual(bk.owner({ b: 2 }), 2); assert.strictEqual(bk.owner(null), 0);
  assert.deepStrictEqual(js(bk.ask('https://x/e?view=cards&line=12')), { view: 'cards', line: 12 }); assert.deepStrictEqual(js(bk.ask('https://x/e?line=1e3')), { view: '', line: 0 }); assert.deepStrictEqual(js(bk.ask('nope')), { view: '', line: 0 });
  assert.strictEqual(bk.book('https://x/e?slug=young-s1-e3-jungah'), 's:young-s1-jungah'); assert.strictEqual(bk.book('https://x/e?fileId=F1&slug=a-b-c-d'), 'f:F1'); assert.strictEqual(bk.book('https://x/e?slug=a-b'), '');
  assert.ok(bk.mine('https://x/e?mode=mine&t=1') && !bk.mine('https://x/e?mode=mineral'));
  const p = { src: 'https://x/e?mode=share', views: ['review', 'line'] }, m = { src: 'https://x/e?mode=mine', views: ['tab', 'review'] };
  assert.ok(bk.can(p, { view: 'review', line: 0 }) && bk.can(p, { view: '', line: 5 }) && !bk.can(p, { view: 'cards', line: 0 }) && !bk.can(p, { view: '', line: 0 }), '교재 판 view·line');
  assert.ok(!bk.can(Object.assign({}, p, { views: ['cards'], out: 1 }), { view: 'cards', line: 0 }), '⛔ 카드 덱을 정적 판에 맡겼다');
  assert.ok(!bk.can(Object.assign({}, p, { gone: 1 }), { view: 'review', line: 0 }) && !bk.can(Object.assign({}, p, { sw: {} }), { view: 'review', line: 0 }), '⛔ 내린 판·갈아 끼우는 판');
  assert.ok(bk.tabOf(m, 'Friends S2') && !bk.tabOf(m, 'cards') && !bk.tabOf(p, 'Friends S2') && bk.canView(m, 'Friends S2') && bk.canView(m, 'review') && !bk.canView(m, 'cards'), '⭐ 내 문장 칸');
  assert.deepStrictEqual(js(bk.cfOk({ f: 'abcdefghij', s: 'E1', k: 'v1.a.b', x: 1 })), { f: 'abcdefghij', s: 'E1', k: 'v1.a.b' }); assert.strictEqual(bk.cfOk({ f: 'short', s: 'E1', k: 'v1.a.b' }), null); assert.strictEqual(bk.cfOk({ f: 'abcdefghij', s: 'E1', k: 'v2.a.b' }), null);
  const A = {}, B = { back: A }, C = { back: B }; A.back = C;   // 고리
  assert.ok(bk.opener(C, A) && !bk.opener(A, { }), '열어 준 판');
  assert.ok(bk.histSmall({ a: 1 }) && !bk.histSmall([1]) && !bk.histSmall({ s: 'x'.repeat(2100) }) && !bk.histSmall(null));
  assert.ok(bk.HIST_ID.test('abc1') && !bk.HIST_ID.test('a-b') && !bk.HIST_ID.test('x'.repeat(41)));
}
t('📖 bk — 판 칸 주인 · 묻는 view/line · 어느 교재 · 내 문장 · 맡길 판(덱은 정적 판 금지) · 사본 힌트 거르개 · 열어 준 판(고리 상한) · 기록 칸 거르개', () => bkCheck(share({}).bk));
t('📖 bk 변이 — 카드 덱을 정적 판에 맡기면 빨갛다', () => mutant('cards 금지 빼기', "!(p.out && a.view === 'cards') && ", '', (s) => share({}, s).bk, bkCheck));

t('⛔ 옛 몸통이 다시 안 생겼다 — 선생님 껍데기엔 별칭만 · 학생 mount 안에도 없다', () => {
  for (const [re, what] of [[/var themeAskers/, '테마 묻는 창 목록'], [/safe-area-inset-bottom,0px/, 'sab 재기'], [/\^v1\\\.\[A-Za-z0-9_-\]/, '사본 힌트 거르개'], [/var HIST_ID =/, 'HIST_ID'], [/'#1E1611' : '#fdfbf7'/, '테마 막대 색(받는 손)']]) {
    assert.ok(!re.test(TSRC.replace(/<script>\/\* 🌙 다크 모드[\s\S]*?<\/script>/, '')), '⛔ 선생님 껍데기에 ' + what + ' 몸통이 또 있다');
  }
  for (const re of [/var themeAskers/, /var HIST_ID =/, /safe-area-inset-bottom,0px/]) assert.strictEqual((SRC.match(new RegExp(re.source, 'g')) || []).length, 1, '⛔ onf-frame.js 에 ' + re + ' 이 한 벌이 아니다');
  for (const n of ['bookOwner', 'bookAsk', 'bookBook', 'bookMine', 'bookCan', 'bookTabOf', 'bookCanView', 'bookCfOk', 'bookOpener', 'histSmall']) {
    const m = TSRC.match(new RegExp('^function ' + n + '\\(([^)]*)\\) \\{[^\\n]*$', 'm'));
    assert.ok(m && /\{ return ONF\.frame\.bk\.[a-zA-Z]+\(/.test(m[0]), '⛔ 선생님 ' + n + ' 이 별칭이 아니다');
  }
});

console.log('\n' + pass + '개 통과, ' + fail + '개 실패'); process.exit(fail ? 1 : 0);

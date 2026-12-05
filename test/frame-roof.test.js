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

/* 🔐 ours·inside — 출처 자물쇠 공개 이름(ours = 그 액자 후손 · inside = 우리 액자 아무것의 후손 = 선생님 edgeOurs) */
function lockCheck(fr, top) {
  const exec = { parent: top }, sbx = { parent: exec }, user = { parent: sbx }, el = { contentWindow: exec }, pop = { parent: null }, lone = {}; lone.parent = lone;
  assert.ok(fr.ours(user, el) && fr.ours(exec, el) && !fr.ours(pop, el) && !fr.ours(top, el) && !fr.ours(null, el) && !fr.ours(user, { contentWindow: null }), 'ours');
  assert.ok(fr.inside(user) && fr.inside(exec) && !fr.inside(pop) && !fr.inside(lone) && !fr.inside(top), 'inside');
  const hostile = { get parent() { throw new Error('x'); } }; assert.ok(!fr.inside(hostile) && !fr.ours(hostile, el), '던지는 parent');
  let deep = user; for (let i = 0; i < 9; i++) deep = { parent: deep }; assert.ok(!fr.inside(deep), '상한 8');
}
t('🔐 ours·inside — 그 액자 후손 · 우리 액자 아무것의 후손 · 팝업·바깥·던지는 창·상한 8 은 아니다', () => { const top = {}; top.window = top; lockCheck(share(top), top); });
t('🔐 inside 변이 — 부모 비교를 빼면(아무 창이나 안) 빨갛다', () => { const top = {}; top.window = top; mutant('inside 열기', 'if (w.parent === global) return true; if (w.parent === w) return false;', 'return true;', (s) => share(top, s), (fr) => lockCheck(fr, top)); });

/* 🔑 fp — 지문 셈이 그대로(저장된 열쇠를 찾는다) */
const djb = (x) => { let h = 5381; for (const ch of String(x)) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; return h.toString(36); };
function fpCheck(fr) { for (const x of ['', 'Tok_1', 'h6GwGprFBZMU', '/x?mode=share&fileId=F']) assert.strictEqual(fr.fp(x), djb(x), 'fp(' + x + ')'); assert.strictEqual(fr.fp('Tok_1'), '3rvl5n', '못 박은 값(origin/main 선생님 rsWin 이 ?mode=student&t=Tok_1 에 준 .s.3rvl5n)'); }
t('🔑 fp — djb2·xor·36진 · 못 박은 값(학생 preKey·rsFp · 선생님 rsWin 이 같은 셈)', () => fpCheck(share({})));
t('🔑 fp 변이 — 시작 값이 바뀌면 빨갛다', () => mutant('5381 → 5380', 'for (var i = 0, h = 5381;', 'for (var i = 0, h = 5380;', (s) => share({}, s), fpCheck));

/* 🎚 sw — 주소 → 기억 → 기본 · 1 로 켤 때만 wipe · 열쇠는 부른 쪽 것 */
function swWorld(search, st, src) { const m = Object.assign({}, st); const g = { location: { search }, localStorage: { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } } }; return { fr: share(g, src), m }; }
function swCheck(mk) {
  let W = mk('', {}); assert.ok(W.fr.sw('out', 'onfOut') === true && !('onfOut' in W.m), '기본 켬 · 괜히 기억 안 함');
  W = mk('', {}); assert.strictEqual(W.fr.sw('hwout', 'onf_hwout', false), false, 'def false');
  W = mk('?out=0', {}); assert.ok(W.fr.sw('out', 'onfOut') === false && W.m.onfOut === '0', '0 기억');
  W = mk('', { onfOut: '0' }); assert.strictEqual(W.fr.sw('out', 'onfOut'), false, '기억 읽기');
  W = mk('?out=1', { onfOut: '0', onfOutFail: '1', keep: '1' }); assert.ok(W.fr.sw('out', 'onfOut', true, ['onfOutFail']) === true && W.m.onfOut === '1' && !('onfOutFail' in W.m) && W.m.keep === '1', '1 = 켜고 wipe');
  W = mk('?out=0', { onfOutFail: '1' }); W.fr.sw('out', 'onfOut', true, ['onfOutFail']); assert.strictEqual(W.m.onfOutFail, '1', '0 은 wipe 안 함');
  W = mk('?swap=x', { onfThSwap: '0' }); assert.strictEqual(W.fr.sw('swap', 'onfThSwap'), false, '모르는 주소 값 = 기억');
  W = mk('', { onfSwap: 'zz' }); assert.strictEqual(W.fr.sw('swap', 'onfSwap', false), false, '모르는 기억 = 기본');
}
t('🎚 sw — 주소 1|0 기억 · 없으면 기억 · 그것도 없으면 기본(켬) · 1 일 때만 물러남 기억 지움 · 모르는 값 무시', () => swCheck((q, st) => swWorld(q, st)));
t('🎚 sw 변이 — 0 일 때도 wipe 하면 빨갛다', () => mutant('wipe 늘 함', "if (v === '1') (wipe || [])", '(wipe || [])', (s) => s, (s) => swCheck((q, st) => swWorld(q, st, s))));

t('⛔ 두 껍데기가 한 벌을 부른다 — 선생님 edge 출처 = isAppOrigin · edgeOurs = inside · rsWin = fp · BOOK_*·HWOUTV = sw(키 그대로) · 학생 index.html phonepanel·swap·out·preKey', () => {
  assert.ok(/d\.onf !== 'edge' \|\| !\(window\.ONF && ONF\.frame && ONF\.frame\.isAppOrigin\(o\)\)/.test(TSRC) && /function edgeOurs\(w\) \{ return ONF\.frame\.inside\(w\); \}/.test(TSRC), '선생님 edge');
  assert.ok(!/googleusercontent\\\.com\$\/\.test\(o\) \|\| o === 'https:\/\/app\.ownify\.co\.kr'/.test(TSRC), '⛔ edge 출처 정규식을 손으로 또 썼다');
  assert.ok(/return '\.s\.' \+ ONF\.frame\.fp\(t\);/.test(TSRC) && !/5381/.test(TSRC), '선생님 rsWin');
  for (const [v, a] of [['BOOK_OUT', "'out', 'onfOut', true, \\['onfOutFail', 'onfOutFailHome', 'onfOutColdMiss'\\]"], ['BOOK_LG', "'lg', 'onfThLg'"], ['BOOK_PH', "'phonepanel', 'onfThPhonePanel'"], ['BOOK_SW', "'swap', 'onfThSwap'"]])
    assert.ok(new RegExp('^var ' + v + ' = !\\(window\\.ONF && ONF\\.frame\\) \\|\\| ONF\\.frame\\.sw\\(' + a + '\\);', 'm').test(TSRC), '선생님 ' + v);
  assert.ok(/^var HWOUTV = \(window\.ONF && ONF\.frame \? ONF\.frame\.sw\('hwout', 'onf_hwout', HWOUT_DEF === '1', \['onfHwOutFail'\]\) : HWOUT_DEF === '1'\) \? '1' : '0';/m.test(TSRC), '선생님 HWOUTV');
  const I = RD('index.html');
  assert.ok(/var phoneOn = ONF\.frame\.sw\('phonepanel', 'onfPhonePanel'\);/.test(I) && /var swapOn = ONF\.frame\.sw\('swap', 'onfSwap'\);/.test(I) && /preKey = 'k' \+ ONF\.frame\.fp\(token\);/.test(I) && !/5381/.test(I), '학생 index.html');
  assert.ok(!/5381/.test(SRC.replace(/function fp\(x\) \{[^\n]*/, '')), '⛔ onf-frame.js 에 지문 셈이 두 벌');
});

/* ⌨️ kbMeasure — 붙이기(B4 · 배율 거의 1 + 키보드 뜸만 — #119)·재기(B1·B3·B6·브라우저 보정) 한 벌 · 학생 sync·선생님 bookKb 둘 다 */
const IPH = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', AND = 'Mozilla/5.0 (Linux; Android 15) Chrome/141.0 Mobile';
const kbEl = () => ({ style: { transform: '' }, getBoundingClientRect() { const y = (/translateY\((\d+)px\)/.exec(this.style.transform) || [0, 0])[1] * 1; return { top: y, bottom: 844 + y }; } });
function kbCheck(mk) {
  const ip = mk(IPH), an = mk(AND);
  let el = kbEl(), m = ip.kbMeasure({ scale: 1.012, offsetTop: 10, height: 834 }, el);
  assert.ok(el.style.transform === '' && m.y === 0 && m.h === 0, '⛔ 1~2% 핀치에 밀었다(#119)');
  el = kbEl(); m = ip.kbMeasure({ scale: 1.012, offsetTop: 30, height: 500 }, el);
  assert.strictEqual(el.style.transform, '', '⛔ 키보드가 떠 있어도 1.2% 핀치 중엔 안 민다(#119 배율 거의 정확히 1)');
  el = kbEl(); m = ip.kbMeasure({ scale: 1.0005, offsetTop: 10, height: 834 }, el);
  assert.strictEqual(el.style.transform, '', '⛔ 키보드 없이 생긴 offsetTop(0.05% 핀치)에 밀었다(#119 키보드가 정말 떠 있을 때만)');
  el = kbEl(); m = ip.kbMeasure({ scale: 1, offsetTop: 30, height: 500 }, el);
  assert.deepStrictEqual([el.style.transform, m.y, m.h, m.top], ['translateY(30px)', 30, 344, 554], '키보드(사파리 +54)');
  el = kbEl(); m = an.kbMeasure({ scale: 1, offsetTop: 0, height: 500 }, el);
  assert.deepStrictEqual([el.style.transform, m.h, m.top], ['', 344, 500], '안드로이드 보정 0 · 밀림 없음');
  el = kbEl(); el.style.transform = 'translateY(30px)'; m = ip.kbMeasure({ scale: 1.5, offsetTop: 200, height: 300 }, el);
  assert.ok(el.style.transform === '' && m.h === 0, '핀치(≥2%) = 풀고 모름');
  el = kbEl(); m = ip.kbMeasure({ scale: 1, offsetTop: 0, height: 790 }, el);
  assert.ok(m.h === 0 && el.style.transform === '', 'KB_MIN 밑(단축 막대 54) = 키보드 아님');
}
t('⌨️ kbMeasure — 1~2% 핀치엔 안 민다 · 키보드면 되밀고 높이·윗선(사파리 +54 · 안드로이드 0) · 핀치 중 풀기 · KB_MIN 밑 0', () => kbCheck((ua) => share({ navigator: { userAgent: ua } })));
t('⌨️ kbMeasure 변이 — #119 규칙을 빼면(= 옛 선생님 bookKb) 빨갛다', () => mutant('#119 빼기 = 옛 선생님 bookKb', 'still && Math.abs(s - 1) < 0.001 && (r.bottom - r.top) - vv.height * s > KB_MIN && vv.offsetTop > 0', 'still && vv.offsetTop > 0', (s) => s, (s) => kbCheck((ua) => share({ navigator: { userAgent: ua } }, s))));
t('⌨️ 두 쪽이 한 벌을 부른다 — 학생 sync · 선생님 bookKb · 선생님 과제 판 hwKb 는 일부러 따로(밀기 없음)', () => {
  const sync = SRC.slice(SRC.indexOf('    function sync() {'), SRC.indexOf('    function sync() {') + 1600);
  assert.ok(/var km = kbMeasure\(vv, el\), h = km\.h, kbTopInFrame = km\.top;/.test(sync) && !/translateY/.test(sync), '학생 sync');
  const bk = TSRC.slice(TSRC.indexOf('function bookKb() {'), TSRC.indexOf('function hwKbSend'));
  assert.ok(/m = ONF\.frame\.kbMeasure\(vv, el\);/.test(bk) && !/translateY|KB_SLACK/.test(bk) && !/var KB_SLACK/.test(TSRC), '선생님 bookKb');
  assert.ok(/function hwKb\(\) \{[\s\S]*?top = h > 0 \? Math\.round\(kt - r\.top\) : 0;/.test(TSRC), '⛔ 과제 판 hwKb 를 건드렸다(KB_SLACK·밀기 없음이 맞다)');
});

console.log('\n' + pass + '개 통과, ' + fail + '개 실패'); process.exit(fail ? 1 : 0);

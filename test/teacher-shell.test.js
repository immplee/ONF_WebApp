/* teacher/index.html 기기 열쇠 「8초 덫」 — 2026-10-17
   받아 둔 열쇠(또는 받아 둔 구글 토큰)로 연 화면에서 **열고 8초** 안에 노크가 없으면 그 기기 열쇠를 7일 끄고 새로 읽었다.
   그 시계는 「서버(doGet)가 한 번 느린 것」(10-17 10:05:52 doGet 12.2초)과 「진짜 막힌 액자」를 못 갈랐다.
   → 판정 시계는 **액자 load 부터**(막힌 액자도 load 를 빨리 쏜다 — 2026-09-02 실측 279ms · 느린 서버는 load 가 doGet 뒤) ·
     7일 끄기는 **두 번 잇달아** 막혔을 때만(학생 껍데기 onfClTry → onfCl 과 같은 두 번 규칙).
   ⚠️ 진짜 load·노크 시각은 vm 이 못 본다 — 그건 헤드리스 크롬 전/후(보고서)고, 여기는 규칙이 **지워지지 않게** 지킨다.
   실행: node test/teacher-shell.test.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const share = require('./frame-share');   // 🧷 진짜 onf-frame.js 공용 손(theme·sab·bk …) — 껍데기가 ONF.frame 으로 부른다(2026-12-06 한 지붕 2차)

const html = fs.readFileSync(process.env.SHELL_HTML || path.join(__dirname, '..', 'teacher', 'index.html'), 'utf8');
const main = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('var CLIENT_ID'));
const SW = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('function toutOf'));   // 머리 기기 스위치 판정(본 스크립트 TOUTV 가 부른다)
let pass = 0, fail = 0;
function t(label, fn) {
  try { fn(); console.log('  ✅ ' + label); pass++; }
  catch (e) { console.log('  ❌ ' + label + '\n     ' + e.message); fail++; }
}

const CHROME = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36', platform: 'MacIntel', maxTouchPoints: 0 };
const KORIGIN = 'https://n-abc-0lu-script.googleusercontent.com';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const now = () => Math.floor(Date.now() / 1000);
const odk = () => 'odk1.' + b64({ email: 't@ownify.co.kr', hd: 'ownify.co.kr', iat: now(), exp: now() + 30 * 86400 }) + '.sig';
const gtok = () => 'x.' + b64({ exp: now() + 3000, hd: 'ownify.co.kr', email: 't@ownify.co.kr' }) + '.y';
const DAY = 86400000;

/* 껍데기 본 스크립트를 통째로 돌린다 — 시계는 손으로 돌린다(advance) · 액자 load·안쪽 노크는 손으로 쏜다. */
function boot(store, opt) {
  opt = opt || {};
  const calls = [], handlers = {}, els = {}, timers = new Map(), created = [];
  const spin = { gone: false, parentNode: { removeChild() { spin.gone = true; } } };   // #wait .onf-spin — 걷히면 gone
  let clock = 0, tid = 0;
  const el = (id) => els[id] || (els[id] = { id, hidden: id === 'app' || id === 'wait', style: { setProperty() {}, removeProperty() {} }, classList: { add() {}, remove() {}, toggle() {} },
    contentWindow: id === 'app' ? { name: 'appwin', postMessage() {} } : null, appendChild() {}, setAttribute() {}, parentNode: null, textContent: '', innerHTML: '', querySelector: () => null,
    _on: {}, addEventListener(tp, f) { (this._on[tp] = this._on[tp] || []).push(f); } });
  const ls = store || {};
  const g = {
    navigator: CHROME, console: { warn() {}, log() {}, info() {} }, atob: (b) => Buffer.from(b, 'base64').toString('binary'),
    URL, URLSearchParams, Date, JSON, Math,
    localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { if (opt.full) throw new Error('QuotaExceededError'); ls[k] = String(v); }, removeItem: (k) => { delete ls[k]; } },
    document: { getElementById: el, querySelector: (q) => (q === '#wait .onf-spin' && !spin.gone ? spin : null), createElement: (tag) => { const e = el('x' + Math.random()); e.tag = tag; if (tag === 'iframe') e.contentWindow = { name: 'hwwin', postMessage() {} }; created.push(e); return e; }, body: { appendChild(e) { e.parentNode = { removeChild() { e.removed = true; } }; } },
      documentElement: { setAttribute() {}, getAttribute() {} } },
    location: { search: opt.search || '', pathname: '/teacher/', href: 'https://class.ownify.co.kr/teacher', reload() { calls.push('reload'); } },
    history: { state: null, length: 2, replaceState() {}, pushState(st) { calls.push('push:' + JSON.stringify(st)); g.history.state = st; }, go(n) { calls.push('go:' + n); }, back() { calls.push('back'); } },
    sessionStorage: (() => { const m = Object.assign({}, opt.ss || {}); return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; })(),
    addEventListener: (type, fn) => { (handlers[type] = handlers[type] || []).push(fn); },
    removeEventListener: (type, fn) => { handlers[type] = (handlers[type] || []).filter((f) => f !== fn); },
    setTimeout: (fn, ms) => { timers.set(++tid, { fn, at: clock + (ms || 0) }); return tid; },
    clearTimeout: (id) => { timers.delete(id); }, setInterval: () => 0, clearInterval() {},
    google: { accounts: { id: { initialize() {}, renderButton() {}, prompt: () => calls.push('prompt'), cancel() {}, disableAutoSelect() {} } } }
  };
  g.window = g; g.top = g; g.self = g; if (!g.URL) g.URL = URL;   // 교재 판 주소 거름(teacherBookSrc)이 쓴다
  Object.assign(g, opt.g || {});   // opt.g = 더 실을 전역(교재 판 = onf-api.js 의 ONF.api.EXEC)
  vm.createContext(g);
  g.ONF = Object.assign({}, g.ONF || {}); g.ONF.frame = Object.assign(share(g), g.ONF.frame || {});   // 🧷 onf-frame.js 는 껍데기 머리에서 실린다 — 2차 공용 손만(나머지는 각 검사 흉내)
  vm.runInContext(SW + '\n' + main, g);
  const app = els.app;
  const R = {
    g, ls, els, calls, created, pop() { (handlers.popstate || []).slice().forEach((h) => h({})); },
    reloads: () => calls.filter((x) => x === 'reload').length,
    advance(ms) {                                                       // 시계를 ms 만큼 — 그 사이 때가 된 타이머를 차례로
      const end = clock + ms;
      for (;;) {
        let nx = null;
        for (const [k, v] of timers) if (v.at <= end && (!nx || v.at < nx[1].at)) nx = [k, v];
        if (!nx) break;
        timers.delete(nx[0]); clock = nx[1].at; nx[1].fn();
      }
      clock = end;
    },
    load() { (app._on.load || []).forEach((f) => f({ type: 'load' })); },   // 액자 load(교차 출처 — contentWindow.location 을 못 읽는다)
    post(data, origin) { (handlers.message || []).slice().forEach((h) => h({ data, source: { postMessage() {} }, origin })); },   // 남의 창 말
    knockAs(src) { (handlers.message || []).slice().forEach((h) => h({ data: { onf: 'auth-please', stale: false }, source: src, origin: KORIGIN })); },   // 📝 그 창으로 노크(appWin 이 그 창이 된다)
    postAs(data, src, origin) { (handlers.message || []).slice().forEach((h) => h({ data, source: src, origin: origin || KORIGIN })); },
    knock() { (handlers.message || []).slice().forEach((h) => h({ data: { onf: 'auth-please', stale: false }, source: { parent: app.contentWindow, postMessage() {} }, origin: KORIGIN })); },
    opened: () => /AKfycb/.test(String(app.src || '')),
    msg: () => String(els.waitmsg ? els.waitmsg.innerHTML : ''),
    spinning: () => !spin.gone
  };
  return R;
}

console.log('[선생님 껍데기 기기 열쇠 8초 덫]');

t('⛔ [10-17 사고] 느린 서버(load·노크 9초 · 12.2초) — 열쇠를 안 끄고 새로 읽지 않는다 · 받아 둔 열쇠도 그대로', () => {
  for (const ms of [9000, 12200]) {
    for (const tok of [odk(), gtok()]) {
      const R = boot({ onf_id_tok: tok });
      assert.ok(R.opened(), '전제: 받아 둔 것으로 바로 열었다');
      R.advance(ms);
      R.load(); R.knock();
      R.advance(30000);
      assert.strictEqual(R.reloads(), 0, '⛔ ' + ms + 'ms 느린 서버에서 새로 읽었다(다시 로그인 + 두 번째 doGet = 빈 화면 15~20초+)');
      assert.ok(!('onf_devkey_off' in R.ls), '⛔ ' + ms + 'ms 느린 서버 한 번에 그 기기 열쇠를 7일 껐다');
      assert.ok(!('onf_devkey_try' in R.ls), '⛔ 느린 서버를 「막힘」으로 셌다');
      assert.strictEqual(R.ls.onf_id_tok, tok, '⛔ 느린 서버에서 받아 둔 열쇠를 지웠다');
    }
  }
});

t('⛔ 진짜 막힘(load 빨리 · 노크 없음) — 첫 번째는 표시만 · 칸 치움 · 구글로 다시(새로 읽기) / 두 번째에 7일 끔', () => {
  const store = { onf_id_tok: odk() };
  const A = boot(store);
  A.advance(300); A.load();
  A.advance(7999);
  assert.strictEqual(A.reloads(), 0, '⛔ load 뒤 8초를 안 기다렸다');
  A.advance(1);
  assert.strictEqual(A.reloads(), 1, '⛔ 막힌 화면에 갇힌다 — load 뒤 8초에 구글 창구로 다시 열어야 한다');
  assert.ok(!('onf_devkey_off' in store), '⛔ 한 번 막힘으로 7일 껐다(구글 일시 오류 한 번이면 7일 로그인)');
  assert.ok(Number(store.onf_devkey_try) > 0, '⛔ 첫 막힘을 기록하지 않았다(두 번째를 못 센다)');
  assert.ok(!('onf_id_tok' in store), '⛔ 막힌 열쇠를 안 치웠다 — 새로 읽어도 같은 열쇠로 또 막힌다');
  //   그 사이 구글 창구로 열어 새 열쇠를 받았다 → 다음 열기에서 또 막힘 = 두 번 잇달아
  store.onf_id_tok = odk();
  const B = boot(store);
  B.advance(250); B.load(); B.advance(8000);
  assert.strictEqual(B.reloads(), 1);
  assert.ok(Number(store.onf_devkey_off) > 0, '⛔ 두 번 잇달아 막혔는데 안 껐다(진짜 막힌 기기가 열 때마다 8초+를 낸다)');
  assert.ok(!('onf_devkey_try' in store), '⛔ 끈 뒤에도 「한 번 막힘」이 남았다');
  assert.ok(!('onf_id_tok' in store));
  //   끈 뒤엔 받아 둔 열쇠를 안 쓴다(종전 그대로 — 7일 구글 창구)
  store.onf_id_tok = odk();
  const C = boot(store);
  assert.ok(!C.opened(), '⛔ 끈 기기가 열쇠로 또 열었다');
});

t('⛔ 한 번만 막힘 → 안 끔 · 다음 열쇠 열기가 성공하면 기록을 지운다(잇달아야 두 번) · 7일 지난 기록은 안 센다', () => {
  const store = { onf_id_tok: odk() };
  const A = boot(store); A.advance(300); A.load(); A.advance(8000);
  assert.ok(store.onf_devkey_try, '전제: 첫 막힘 기록');
  store.onf_id_tok = odk();
  const B = boot(store); B.advance(400); B.load(); B.advance(100); B.knock(); B.advance(30000);   // load 뒤 노크 — 성공
  assert.strictEqual(B.reloads(), 0);
  assert.ok(!('onf_devkey_try' in store), '⛔ 열쇠 열기가 성공했는데 「한 번 막힘」이 남았다 — 몇 주 뒤 한 번 막힘에 7일 꺼진다');
  assert.strictEqual(store.onf_id_tok !== undefined, true, '⛔ 성공한 열쇠를 지웠다');
  const C = boot(store); C.advance(300); C.load(); C.advance(8000);
  assert.ok(!('onf_devkey_off' in store), '⛔ 성공을 사이에 둔 두 번째 막힘으로 껐다(잇달아야 두 번)');
  assert.ok(store.onf_devkey_try, '⛔ 다시 첫 막힘으로 세야 한다');
  //   노크가 load 보다 먼저 와도(안쪽 스크립트는 바깥 load 전에 돈다) 성공
  store.onf_id_tok = odk();
  const D = boot(store); D.advance(300); D.knock(); D.advance(50); D.load(); D.advance(30000);
  assert.strictEqual(D.reloads(), 0, '⛔ 노크 뒤에 온 load 로 덫이 다시 섰다');
  assert.ok(!('onf_devkey_try' in store), '⛔ 노크가 먼저 온 성공을 성공으로 안 셌다');
  //   7일 지난 「한 번 막힘」은 잇달음이 아니다
  store.onf_id_tok = odk(); store.onf_devkey_try = String(Date.now() - 8 * DAY);
  const E = boot(store); E.advance(300); E.load(); E.advance(8000);
  assert.ok(!('onf_devkey_off' in store), '⛔ 8일 전 막힘과 오늘 막힘을 잇달음으로 셌다');
  assert.ok(Date.now() - Number(store.onf_devkey_try) < DAY, '⛔ 오늘 막힘을 새로 기록하지 않았다');
});

t('⛔ [보강] 열쇠로 연 느린 서버(load 12초) — 8초에 안내를 안 띄우고 도는 원을 그대로 둔다(서버가 느린 것뿐 · 10-17 12.2초 · 7일 최대 12.7초)', () => {
  for (const tok of [odk(), gtok()]) {
    const R = boot({ onf_id_tok: tok });
    R.advance(8000);
    assert.strictEqual(R.msg(), '', '⛔ 느린 서버에 8초에 「화면이 안 열렸어요」를 띄웠다(곧 그려질 화면 위에 겁주는 말)');
    assert.ok(R.spinning(), '⛔ 느린 서버에 8초에 도는 원을 걷었다');
    R.advance(4000); R.load(); R.knock(); R.advance(60000);
    assert.strictEqual(R.msg(), '', '⛔ 그려진 뒤에 안내가 떴다');
    assert.strictEqual(R.reloads(), 0);
  }
});

t('열쇠 열기인데 load 가 너무 오래 안 옴(연결 멈춤) — 열고 30초에 안내(원 걷음) · 열쇠를 끄지도 새로 읽지도 않는다', () => {
  const store = { onf_id_tok: odk() };
  const R = boot(store);
  R.advance(29999);
  assert.strictEqual(R.msg(), '', '⛔ 30초 전에 안내가 떴다');
  assert.ok(R.spinning());
  R.advance(1);
  assert.ok(/화면이 안 열렸어요/.test(R.msg()), '⛔ 멈춘 연결에 안내가 없다(도는 원만 영영)');
  assert.ok(!R.spinning(), '⛔ 안내를 띄웠는데 원이 계속 돈다(「곧 됩니다」 거짓말)');
  R.advance(60000);
  assert.strictEqual(R.reloads(), 0);
  assert.ok(!('onf_devkey_off' in store) && !('onf_devkey_try' in store), '⛔ load 도 안 왔는데 막힘으로 셌다(느린 서버일 수 있다)');
  //   그 뒤 늦게 load 가 오고 노크도 없으면 — 그때부터 8초에 막힘(첫 번째)
  R.load(); R.advance(8000);
  assert.strictEqual(R.reloads(), 1, '⛔ 늦게 온 load 뒤 노크가 없는데 갇힌다');
  assert.ok(store.onf_devkey_try && !('onf_devkey_off' in store));
});

t('⛔ [2026-10-22 사고] 로그인 길(구글 토큰)도 load 부터 8초 — 느린 doGet(load 12초)에 8초 안내·원 걷기 없음 · load 빠르면 load+8초 · load 없으면 열고 30초 · 새로 읽지도 기록하지도 않는다', () => {
  for (const loadAt of [12000, 300, null]) {
    const store = {};
    const R = boot(store);
    assert.ok(!R.opened(), '전제: 받아 둔 것이 없으면 바로 안 연다');
    R.g.onCredential({ credential: gtok() });
    assert.ok(R.opened(), '전제: 구글 토큰으로 연다');
    const due = loadAt === null ? 30000 : loadAt + 8000;
    if (loadAt !== null) { R.advance(Math.min(loadAt, 8000)); }
    if (loadAt === 12000) {
      assert.strictEqual(R.msg(), '', '⛔ 아직 읽는 중(load 전)인 액자에 8초에 「화면이 안 열렸어요」를 띄웠다(2026-10-22 Peter 사고)');
      assert.ok(R.spinning(), '⛔ 아직 읽는 중인데 8초에 원을 걷었다');
      R.advance(loadAt - 8000);
    }
    if (loadAt !== null) R.load();
    R.advance(due - (loadAt === null ? 0 : loadAt) - 1);
    assert.strictEqual(R.msg(), '', '⛔ 안내가 ' + due + 'ms 보다 일찍 떴다(load=' + loadAt + ')');
    R.advance(1);
    assert.ok(/화면이 안 열렸어요/.test(R.msg()), '⛔ 로그인 길 안내가 ' + due + 'ms 에 안 떴다(load=' + loadAt + ')');
    assert.ok(!R.spinning(), '⛔ 안내를 띄웠는데 원이 계속 돈다');
    R.advance(60000);
    assert.strictEqual(R.reloads(), 0, '⛔ 로그인 길에서 새로 읽었다');
    assert.ok(!('onf_devkey_off' in store) && !('onf_devkey_try' in store), '⛔ 로그인 길을 열쇠 막힘으로 셌다');
  }
  //   느린 doGet 이 결국 그려지면(load 뒤 노크) 안내는 끝까지 없다
  const R = boot({}); R.g.onCredential({ credential: gtok() });
  R.advance(12000); R.load(); R.knock(); R.advance(60000);
  assert.strictEqual(R.msg(), '', '⛔ 그려진 느린 화면에 안내가 떴다');
});

t('⛔ [🟡1] 「한 번 막힘」 기록은 새로고침에 안 사라진다 — 막힘 1 → 다음 열쇠 열기 3초에 새로고침 → 그다음 막힘이 「2번째」', () => {
  const store = { onf_id_tok: odk() };
  const A = boot(store); A.advance(300); A.load(); A.advance(8000);
  assert.ok(store.onf_devkey_try, '전제: 첫 막힘 기록');
  store.onf_id_tok = odk();
  const B = boot(store); B.advance(3000);                                   // 다음 열쇠 열기 — 판정 전에 사람이 새로고침(B 는 버려진다)
  assert.ok(store.onf_devkey_try, '⛔ 판정도 전에(노크·막힘 없이) 「한 번 막힘」을 지웠다 — 새로고침하면 두 번 규칙이 처음부터');
  const C = boot(store); C.advance(300); C.load(); C.advance(8000);
  assert.ok(Number(store.onf_devkey_off) > 0, '⛔ 새로고침을 사이에 둔 두 번째 막힘을 「2번째」로 안 셌다');
  assert.ok(!('onf_devkey_try' in store), '⛔ 끈 뒤에도 「한 번 막힘」이 남았다');
  //   열쇠 길 노크(stale 도 — 서버가 열쇠를 거절해도 액자는 떴다)를 받으면 그때 지운다
  delete store.onf_devkey_off; store.onf_devkey_try = String(Date.now()); store.onf_id_tok = odk();
  const D = boot(store); D.advance(2000);
  D.post({ onf: 'auth-please' }, 'https://evil.example'); D.post({ onf: 'x' }, KORIGIN);   // 노크 전 남의 말 — appWin 이 안 정해진다
  assert.ok(store.onf_devkey_try, '⛔ 노크 전(남의 말)에 「한 번 막힘」을 지웠다');
  D.knock();
  assert.ok(!('onf_devkey_try' in store), '⛔ 열쇠 길 노크를 받았는데 「한 번 막힘」이 남았다');
  //   로그인 길(구글 창구) 노크는 열쇠 길 성공이 아니다 — 안 지운다(진짜 막힌 기기가 영영 「첫 번째」에 머문다)
  store.onf_devkey_try = String(Date.now()); delete store.onf_id_tok;
  const E = boot(store); E.g.onCredential({ credential: gtok() }); E.advance(1000); E.knock();
  assert.ok(store.onf_devkey_try, '⛔ 로그인 길 노크로 「한 번 막힘」을 지웠다 — 막힌 기기가 두 번째에 안 꺼진다');
});

t('⛔ [🟡2] 저장소가 가득 차 setItem 이 던져도 받아 둔 열쇠는 치운다 — 새로 읽기가 끝없이 돌지 않는다', () => {
  const store = { onf_id_tok: odk() };
  const A = boot(store, { full: true }); A.advance(300); A.load(); A.advance(8000);
  assert.strictEqual(A.reloads(), 1, '전제: 막힘에 한 번 새로 읽는다');
  assert.ok(!('onf_id_tok' in store), '⛔ setItem 이 던지자 열쇠를 안 치웠다 — 새로 읽어도 같은 열쇠로 또 막혀 끝없이 돈다');
  const B = boot(store, { full: true });
  assert.ok(!B.opened(), '⛔ 새로 읽은 뒤에도 열쇠로 다시 열었다(끝없는 새로 읽기)');
});

t('⛔ [🟡3] load 셈 가장자리 — 읽히는 빈 문서(about:blank) load 는 안 센다 · 두 번째 load 로 시계를 다시 안 세운다 · 열고 25초 load 면 30초 시계를 걷는다', () => {
  //   ① about:blank(같은 출처라 읽힌다) load — 세면 느린 서버를 8초에 막힘으로 판다
  const store = { onf_id_tok: odk() };
  const A = boot(store);
  A.els.app.contentWindow.location = { href: 'about:blank' };
  A.advance(100); A.load();
  delete A.els.app.contentWindow.location;
  A.advance(8000);
  assert.strictEqual(A.reloads(), 0, '⛔ 첫 빈 문서 load 를 진짜 load 로 셌다(8초에 막힘 판정)');
  assert.ok(!store.onf_devkey_try);
  A.advance(1900); A.load(); A.advance(7999);                               // 진짜 load(10초) — 그 뒤 8초
  assert.strictEqual(A.reloads(), 0);
  A.advance(1);
  assert.strictEqual(A.reloads(), 1, '⛔ 빈 문서 뒤 진짜 load 를 안 셌다');
  //   ② load 두 번 — 두 번째로 시계를 다시 세우면 막힘 판정이 밀린다
  const B = boot({ onf_id_tok: odk() });
  B.advance(300); B.load(); B.advance(4700); B.load(); B.advance(3300);    // 첫 load 뒤 8초 = 8.3초
  assert.strictEqual(B.reloads(), 1, '⛔ 두 번째 load 로 시계를 다시 세웠다(막힘 판정이 늦어진다)');
  //   ③ 열고 25초에 load — 30초 시계를 안 걷으면 load 5초 뒤(30초)에 막힘으로 판다
  const C = boot({ onf_id_tok: odk() });
  C.advance(25000); C.load(); C.advance(5000);
  assert.strictEqual(C.reloads(), 0, '⛔ 30초 시계를 안 걷었다 — load 5초 만에 막힘 판정');
  assert.strictEqual(C.msg(), '', '⛔ load 가 왔는데 30초에 안내를 띄웠다');
  C.advance(1000); C.knock(); C.advance(30000);                             // load 6초 뒤 노크 — 정상
  assert.strictEqual(C.reloads(), 0);
});

t('정상 열쇠 열기(노크 8초 안) — 안내도 새로 읽기도 기록도 없다(지금과 같다)', () => {
  const store = { onf_id_tok: odk() };
  const R = boot(store);
  R.advance(2500); R.load(); R.knock(); R.advance(60000);
  assert.strictEqual(R.reloads(), 0);
  assert.strictEqual(R.msg(), '');
  assert.ok(!('onf_devkey_off' in store) && !('onf_devkey_try' in store));
});

console.log('\n[🔁 선생님 홈 — 래퍼는 떴는데 앱 프레임이 없으면 한 번 저절로 다시 연다 (2026-10-22 Peter 「A+B」 중 B · 반박 🟡5 반영)]');
/* 액자 창 대역 — kids = 자식(sandboxFrame) 수 · app = 그 자식의 자식(userHtmlFrame = 우리 앱) 수 · location.replace 를 적는다 */
function cw(R, kids, app) {
  const w = R.els.app.contentWindow, nav = [];
  w.length = kids;
  w[0] = kids > 0 ? { length: app } : undefined;
  w.location = { get href() { throw new Error('cross-origin'); }, replace(u) { nav.push(u); } };
  return nav;
}
function loginOpen() { const R = boot({}); R.g.onCredential({ credential: gtok() }); return R; }

t('T1 로그인 길 · 래퍼는 떴는데 앱 프레임 0 → 3초 뒤에도 0 이면 같은 주소로 한 번(replace — 기록 칸 안 쌓음) · 8초 안내 시계를 다시 세운다(다시 여는 동안 「안 열렸어요」 안 적음) · 다시 연 것도 같으면 또 안 연다', () => {
  const R = loginOpen(), nav = cw(R, 1, 0), src = R.els.app.src;
  R.advance(4000); R.load(); R.advance(2999);
  assert.strictEqual(nav.length, 0, '⛔ 3초를 안 기다렸다');
  R.advance(1);
  assert.deepStrictEqual(nav, [src], '⛔ 앱 없는 래퍼를 같은 주소로 다시 안 열었다');
  R.advance(9000);
  assert.strictEqual(R.msg(), '', '⛔ 다시 여는 동안(다시 연 문서 load 전) 「화면이 안 열렸어요」를 적었다');
  R.load(); R.advance(7999);
  assert.strictEqual(R.msg(), '', '⛔ 다시 연 문서 load 뒤 8초를 안 기다렸다');
  R.advance(1);
  assert.ok(/화면이 안 열렸어요/.test(R.msg()), '⛔ 다시 연 뒤 load+8초에도 노크가 없는데 종전 안내가 없다');
  R.advance(60000);
  assert.strictEqual(nav.length, 1, '⛔ 두 번 넘게 열었다');
  assert.strictEqual(R.reloads(), 0);
});

t('T2 정상(앱 있음 · 노크) · 노크만 놓친 화면(앱 있음 · 노크 없음 — 2026-08-14 Mary) · 노크 없는 안내 한 장 · 노크 뒤 load · 3초 안 노크 — 다시 안 연다', () => {
  for (const knock of [true, false]) {
    const R = loginOpen(), nav = cw(R, 1, 1);
    R.advance(2500); R.load(); if (knock) R.knock(); R.advance(60000);
    assert.strictEqual(nav.length, 0, '⛔ 앱이 뜬 화면(노크를 놓쳐도 도는 화면)을 다시 열었다');
  }
  const R = loginOpen(), nav = cw(R, 1, 0);
  R.advance(2000); R.knock(); R.load(); R.advance(60000);
  assert.strictEqual(nav.length, 0, '⛔ 노크한 화면(안 보낸 글이 있을 수 있다)을 다시 열었다');
  const Q = loginOpen(), nq = cw(Q, 1, 0);
  Q.advance(300); Q.load(); Q.advance(2000); Q.knock(); Q.advance(60000);
  assert.strictEqual(nq.length, 0, '⛔ 3초 안에 노크한 화면을 다시 열었다');
  const A = loginOpen(), na = cw(A, 1, 0);
  A.advance(300); A.load(); A.advance(1000); A.els.app.contentWindow[0] = { length: 1 }; A.advance(60000);
  assert.strictEqual(na.length, 0, '⛔ 3초 안에 앱 프레임이 생긴 화면을 다시 열었다');
});

t('T3 🟡5 자식 0 화면(구글 오류·여러 계정 /a/macros 리다이렉트 중간 문서·「액세스 권한 필요」)은 안 탄다 — 진행 중 doGet 을 안 끊는다 · 로그인 전(잠금 화면) · 느린 서버도 안 연다', () => {
  const Z = loginOpen(), nz = cw(Z, 0, 0);
  Z.advance(300); Z.load(); Z.advance(60000);
  assert.strictEqual(nz.length, 0, '⛔ 자식 0 문서(리다이렉트 중간일 수 있다)를 다시 열었다');
  const R = boot({}), nav = cw(R, 0, 0);
  R.advance(120000);
  assert.ok(!R.opened() && nav.length === 0, '⛔ 로그인 전에 액자를 열었다');
  const S = loginOpen(), ns = cw(S, 1, 1);
  S.advance(12000); S.load(); S.knock(); S.advance(60000);
  assert.strictEqual(ns.length, 0, '⛔ 느린 서버를 다시 열었다(doGet 두 번)');
});

t('T4 열쇠 길은 안 탄다 — 8초 덫이 그 한 번(구글 창구로 새로 읽기)이다 · 겹쳐 다시 열지 않는다', () => {
  const store = { onf_id_tok: odk() };
  const R = boot(store), nav = cw(R, 1, 0);
  R.advance(300); R.load(); R.advance(8000);
  assert.strictEqual(nav.length, 0, '⛔ 열쇠 길에서 덫 말고 따로 다시 열었다');
  assert.strictEqual(R.reloads(), 1, '전제: 덫은 종전대로');
});

t('📝 주소의 mode — student·hwbook(과제 판 2026-10-23)만 안쪽으로 넘긴다 · 모르는 mode 는 버린다 · t 는 모양만', () => {
  const src = (q) => { const R = boot({ onf_id_tok: odk() }, { search: q }); return String(R.els.app.src || ''); };
  assert.ok(/[?&]mode=hwbook(&|$)/.test(src('?mode=hwbook&t=Tok_1')) && /[?&]t=Tok_1(&|$)/.test(src('?mode=hwbook&t=Tok_1')), '⛔ 과제 판 주소가 안쪽에 안 간다: ' + src('?mode=hwbook&t=Tok_1'));
  assert.ok(/[?&]mode=student(&|$)/.test(src('?mode=student&t=Tok_1')), '학생 한 명 창은 그대로');
  assert.ok(!/mode=/.test(src('?mode=evil&t=Tok_1')), '⛔ 모르는 mode 를 안쪽 doGet 에 흘렸다');
  assert.ok(!/t=/.test(src('?mode=hwbook&t=bad%20tok')), '⛔ 모양이 틀린 t 를 넘겼다');
  // 🖥️ 과제 판 화면 확장 창(2026-10-29) — mode=hwext · 세트 꼴 s · ext=1 만
  const S = 'h0123456789abcdef0123', x = src('?mode=hwext&t=Tok_1&s=' + S + '&ext=1');
  assert.ok(/[?&]mode=hwext(&|$)/.test(x) && /[?&]s=h0123456789abcdef0123(&|$)/.test(x) && /[?&]ext=1(&|$)/.test(x) && /[?&]t=Tok_1(&|$)/.test(x), '⛔ 확장 창 주소가 안쪽에 안 간다: ' + x);
  assert.ok(!/[?&]s=/.test(src('?mode=hwext&t=Tok_1&s=evil')) && !/[?&]s=/.test(src('?mode=hwbook&t=Tok_1&s=' + S)) && !/ext=/.test(src('?mode=hwbook&t=Tok_1&ext=1')), '⛔ 세트 꼴이 아니거나 다른 화면에 s·ext 를 흘렸다');
});

t('📝 과제 판 — 「열어 줘(hwbook)」 = 껍데기 주소를 안 바꾸고(새로 읽기 0 = 로그인 다시 안 물음) 위에 과제 판 액자 · 홈(우리 안쪽 창)에서 온 것만 · 모양 거름 · 홈에 hwOpened', () => {
  const L = '402d6a62-96ae-817f-86ec-ecaf4f919ab9', HREF = 'https://class.ownify.co.kr/teacher';
  assert.ok(/[?&]l=402d6a62/.test(String(boot({ onf_id_tok: odk() }, { search: '?mode=hwbook&t=Tok_1&l=' + L }).els.app.src || '')), '⛔ 주소로 연 과제 판 — l 이 안쪽에 안 간다');
  assert.ok(!/[?&]l=/.test(String(boot({ onf_id_tok: odk() }, { search: '?mode=student&t=Tok_1&l=' + L }).els.app.src || '')), '⛔ 학생 창에 l 을 흘렸다');
  const R = boot({ onf_id_tok: odk() }), told = [], me = { parent: R.els.app.contentWindow, postMessage: (m) => told.push(m) }, other = { parent: R.els.app.contentWindow, postMessage() {} };
  R.knockAs(me);
  const frames = () => R.created.filter((e) => e.tag === 'iframe');
  R.postAs({ onf: 'hwbook', t: 'Tok_1', l: L }, other);
  R.postAs({ onf: 'hwbook', t: 'Tok 1', l: L }, me);
  R.postAs({ onf: 'hwbook', t: 'Tok_1', l: L }, me, 'https://evil.example');
  assert.equal(frames().length, 0, '⛔ 노크한 창이 아닌 창·틀린 모양·다른 출처의 말로 열었다');
  R.postAs({ onf: 'hwbook', t: 'Tok_1', l: L, f: [{ id: 'PHOTOaaaaaaaa1', ymd: '2026-10-20' }, { id: 'bad id', ymd: '2026-10-20' }], hwt: { p: '{"s":"Tok_1"}', sig: 'A'.repeat(43) } }, me);
  assert.equal(R.g.location.href, HREF, '⛔ 껍데기 주소를 바꿨다(새로 읽기 = WebKit 로그인 다시)');
  assert.equal(frames().length, 1);
  assert.equal(frames()[0].src, R.g.EXEC + '?mode=hwbook&t=Tok_1&l=' + L, '⛔ 과제 판 액자 주소');
  assert.ok(R.calls.some((c) => /^push:\{"onfHw":1/.test(c)), '⛔ 뒤로 = 닫기 칸이 없다');
  assert.ok(told.some((m) => m.onf === 'hwOpened' && m.t === 'Tok_1' && m.l === L), '⛔ 홈에 hwOpened(띄운 판 t·l — 홈이 새로 고침 뒤 다시 연다 · 2026-11-08)');
  assert.ok(!JSON.stringify(R.calls).includes('PHOTO') && R.g.sessionStorage.getItem('onfHwGo') === null, '⛔ 고른 사진을 주소·저장소에 남겼다');
});
t('🔄 새로 고침 덮개(Peter 2026-11-08 「수업 자료를 연 채 새로 고침하면 잠깐 반짝 홈이 보이고 다시 수업 자료」) — 판이 떠 있던 탭이면 홈 액자를 붙이는 순간 판과 같은 덮개 · 판이 뜨면/홈이 hwRsNo 면/로그인 화면이면 걷힘 · 판을 닫으면 표시도 지움 · 토큰 없음', () => {
  const L = '402d6a62-96ae-817f-86ec-ecaf4f919ab9';
  const covers = (R) => R.created.filter((e) => e.className === 'onf-hwcover' && !e.removed);
  //   판을 띄우면 표시(시각만 — 토큰·수업 id 없음) · 닫으면 지움
  const A = boot({ onf_id_tok: odk() }), me = { parent: A.els.app.contentWindow, postMessage() {} }; A.knockAs(me);
  A.postAs({ onf: 'hwbook', t: 'Tok_1', l: L }, me);
  const up = A.g.sessionStorage.getItem('onfHwUp');
  assert.ok(/^\d+$/.test(String(up)), '⛔ 판을 띄웠는데 이 탭에 표시를 안 남겼다: ' + up);
  //   새로 고침 — 표시가 있으면 덮개 · 없으면 없음 · 주소로 연 창(mode=…)엔 없음
  const R = boot({ onf_id_tok: odk() }, { ss: { onfHwUp: String(Date.now()) } });
  assert.strictEqual(covers(R).length, 1, '⛔ 판이 떠 있던 탭인데 새로 고침 때 덮개가 없다(홈이 반짝 보인다)');
  assert.strictEqual(covers(boot({ onf_id_tok: odk() })).length, 0, '⛔ 판이 없던 탭에 덮개를 깔았다');
  assert.strictEqual(covers(boot({ onf_id_tok: odk() }, { ss: { onfHwUp: String(Date.now() - 13 * 3600000) } })).length, 0, '⛔ 12시간 넘은 표시로 덮었다');
  assert.strictEqual(covers(boot({ onf_id_tok: odk() }, { ss: { onfHwUp: String(Date.now()) }, search: '?mode=student&t=Tok_1' })).length, 0, '⛔ 주소로 연 학생 창에 덮개를 깔았다');
  //   판이 다시 뜨면 걷힘(판의 같은 「불러오는 중」으로 이어짐)
  const me2 = { parent: R.els.app.contentWindow, postMessage() {} }; R.knockAs(me2);
  R.postAs({ onf: 'hwbook', t: 'Tok_1', l: L, rs: 1 }, me2);
  assert.strictEqual(covers(R).length, 0, '⛔ 판이 떴는데 덮개가 남았다');
  //   홈이 안 되살림 → 바로 걷고 표시도 지움 · 다른 창의 말은 무시
  const N = boot({ onf_id_tok: odk() }, { ss: { onfHwUp: String(Date.now()) } }), me3 = { parent: N.els.app.contentWindow, postMessage() {} }; N.knockAs(me3);
  N.postAs({ onf: 'hwRsNo' }, { parent: N.els.app.contentWindow, postMessage() {} });
  assert.strictEqual(covers(N).length, 1, '⛔ 홈이 아닌 창의 말로 덮개를 걷었다');
  N.postAs({ onf: 'hwRsNo' }, me3);
  assert.ok(covers(N).length === 0 && N.g.sessionStorage.getItem('onfHwUp') === null, '⛔ 홈이 「안 되살린다」고 했는데 덮개·표시가 남았다');
  //   10초 안전판
  const T = boot({ onf_id_tok: odk() }, { ss: { onfHwUp: String(Date.now()) } }); T.advance(10001);
  assert.ok(covers(T).length === 0 && T.g.sessionStorage.getItem('onfHwUp') === null, '⛔ 아무 말이 없는데 덮개가 10초 넘게 남는다');
  assert.ok(/function gate\([^)]*\) \{[^\n]*\n  gateGo = go; gateBackOn = !!back;\n  gating\(true\);[^\n]*\n  hwCoverOff\(false\);/.test(html) && /html\.onf-gating \.onf-hwcover/.test(html), '⛔ 로그인 화면(gate)을 덮개가 가린다');
});
t('🔄 새로 고침 = 교재 판을 홈 노크(bookHello)를 안 기다리고 액자를 붙이는 순간(mount) 되살린다(Peter 2026-11-08 「모든 창 빨리」 · 학생 껍데기 rsBoot 와 같다) · 노크가 와도 두 번 안 연다 · 기억 없음·주소로 연 창 = 안 연다', () => {
  const E1 = 'https://class.ownify.co.kr/young-s1-e1-jungah?mode=share&t=STUTOK';
  const keep = JSON.stringify({ h: E1, l: 270, m: 0, r: 0, o: 0, c: null, st: null, e: 't@ownify.co.kr', at: Date.now() });
  const panels = (R) => R.created.filter((e) => e.className === 'onf-bookpanel' && !e.removed);
  const API = { ONF: { api: { EXEC: 'https://script.google.com/macros/s/BOOKEXEC/exec' } } };
  const R = boot({ onf_id_tok: odk() }, { ss: { onfThOpenBook: keep }, g: API });
  assert.strictEqual(panels(R).length, 1, '⛔ 새로 고침 뒤 교재 판이 홈 노크를 기다린다(홈이 먼저 보인다)');
  const me = { parent: R.els.app.contentWindow, postMessage() {} }; R.knockAs(me);
  R.postAs({ onf: 'bookHello' }, me);
  assert.strictEqual(panels(R).length, 1, '⛔ 홈 노크에 판을 또 열었다');
  assert.strictEqual(panels(boot({ onf_id_tok: odk() }, { g: API })).length, 0, '⛔ 기억이 없는데 판을 열었다');
  assert.strictEqual(panels(boot({ onf_id_tok: odk() }, { ss: { onfThOpenBook: keep }, search: '?mode=student&t=Tok_1', g: API })).length, 0, '⛔ 주소로 연 학생 창에서 mount 때 판을 열었다(종전대로 노크 때)');
});
t('🔄 2차(Peter 2026-11-08) 교재 판 되살리기 = 첫 받기부터 교재가 알린 회차(st.sheet) — slug 주소는 경로 -eN- · fileId 주소는 sheetName · 줄(line)은 뺀다 · 같으면·모르는 꼴·내 문장은 그대로', () => {
  const API = { ONF: { api: { EXEC: 'https://script.google.com/macros/s/BOOKEXEC/exec' } } };
  const panelSrc = (R) => (R.g.books.filter((q) => !q.parked)[0] || {}).src || '';
  const go = (h, sheet) => boot({ onf_id_tok: odk() }, { ss: { onfThOpenBook: JSON.stringify({ h, l: 270, m: 0, r: 0, o: 0, c: null, st: sheet === undefined ? null : { sheet, top: 0, left: 0, side: null }, e: 't@ownify.co.kr', at: Date.now() }) }, g: API });
  const SL = 'https://class.ownify.co.kr/young-s1-e1-jungah?mode=share&t=STUTOK&line=40&view=cards';
  assert.ok(/slug=young-s1-e3-jungah/.test(panelSrc(go(SL, 'E3_Third'))) && !/line=|view=/.test(panelSrc(go(SL, 'E3_Third'))), '⛔ slug 주소를 알린 회차로 안 고쳤다(연 회차를 먼저 그리고 다시 받는다): ' + panelSrc(go(SL, 'E3_Third')));
  assert.ok(/slug=young-s1-e1-jungah/.test(panelSrc(go(SL, 'E1_First'))) && !/line=|view=/.test(panelSrc(go(SL, 'E1_First'))), '⛔ 같은 회차라도 교재가 상태를 알렸는데 한 번 쓰는 말(line·view)이 남았다 — 닫은 카드가 다시 열린다: ' + panelSrc(go(SL, 'E1_First')));
  assert.ok(/line=40/.test(panelSrc(go(SL))) && /view=cards/.test(panelSrc(go(SL))), '⛔ 상태 없는 옛 기억에서 line·view 를 뺐다(그 기억은 주소가 전부다)');
  assert.ok(/slug=young-s1-e1-jungah/.test(panelSrc(go(SL, 'Bonus'))), '⛔ 회차 번호 없는 이름으로 slug 를 고쳤다');
  assert.ok(/slug=young-s1-e1-jungah/.test(panelSrc(go(SL))), '⛔ 상태 없는 기억으로 주소를 고쳤다');
  const FI = 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILEaaaaaaaa01&sheetName=E3&line=12';
  const f = panelSrc(go(FI, 'E5_Five'));
  assert.ok(/sheetName=E5_Five/.test(f) && !/sheetName=E3(&|$)/.test(f) && !/line=/.test(f), '⛔ fileId 주소의 회차(sheetName)를 안 고쳤다: ' + f);
  assert.strictEqual(R0rs('https://class.ownify.co.kr/?mode=mine&t=Tok_1', 'E5_Five'), 'https://class.ownify.co.kr/?mode=mine&t=Tok_1', '⛔ 내 문장 주소를 고쳤다');
  function R0rs(h, sn) { return go(SL).g.rsHref(h, sn); }
});
t('🔄 2차(Peter 2026-11-08) 과제 판 옆 교재 — 그 교재가 알린 상태(bookState)를 이 탭에 적고(교재 줄기만 · 토큰 없음) 새로 고침 뒤 같은 교재가 노크하면 한 번 돌려준다(bookRestore) · 다른 교재엔 안 준다 · 판을 닫으면 잊는다 · 판 열기 전 비우기엔 안 지운다', () => {
  const HREF = 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILEaaaaaaaa01&sheetName=E3';
  const open = (ss, fresh) => {
    const R = boot({ onf_id_tok: odk() }, { ss }), me = { parent: R.els.app.contentWindow, postMessage() {} };
    const ce = R.g.document.createElement; R.g.document.createElement = (tag) => { const e = ce(tag); e.style.setProperty = (k, v) => { e.style[k] = v; }; e.style.removeProperty = (k) => { delete e.style[k]; }; e.blur = () => {}; return e; };
    R.g.ONF = Object.assign({}, R.g.ONF || {}, { api: { EXEC: R.g.EXEC } }); if (R.g.window && R.g.window !== R.g) R.g.window.ONF = R.g.ONF;
    R.knockAs(me); R.postAs(fresh ? { onf: 'hwbook', t: 'Tok_1' } : { onf: 'hwbook', t: 'Tok_1', rs: 1 }, me);
    const fr = R.created.filter((e) => e.tag === 'iframe')[0], inner = { parent: { parent: fr.contentWindow }, postMessage() {} };
    R.postAs({ onf: 'auth-please' }, inner); R.inner = inner;
    R.side = (href) => { R.postAs({ onf: 'hwbookView', v: 'side', href }, inner); const bk = R.created.filter((e) => e.tag === 'iframe').slice(-1)[0], got = [], w = { parent: bk.contentWindow, postMessage: (m) => got.push(JSON.parse(JSON.stringify(m))) }; R.postAs({ onf: 'bookHi' }, w); return { w, got }; };
    return R;
  };
  const A = open({}), a = A.side(HREF);
  A.postAs({ onf: 'bookState', st: { sheet: 'E5_Five', top: 900, left: 0, side: { t: 'note' } } }, a.w);
  const kept = A.g.sessionStorage.getItem('onfThHwBk');
  assert.ok(kept && JSON.parse(kept).b === 'f:FILEaaaaaaaa01' && JSON.parse(kept).st.sheet === 'E5_Five', '⛔ 옆 교재 상태를 안 적었다: ' + kept);
  assert.ok(kept.indexOf('Tok_1') < 0, '⛔ 학생 토큰이 저장소에 들어갔다');
  //   새로 고침 — 판이 같은 교재를 다시 열면 첫 노크에 한 번
  const B = open({ onfThHwBk: kept }), b = B.side(HREF);
  assert.deepStrictEqual(b.got.filter((m) => m.onf === 'bookRestore').map((m) => [m.st.sheet, m.st.top, m.st.side.t]), [['E5_Five', 900, 'note']], '⛔ 새로 고침 뒤 옆 교재에 상태를 안 돌려줬다(판이 고른 처음 회차로 열린다)');
  B.postAs({ onf: 'bookHi' }, b.w);
  assert.strictEqual(b.got.filter((m) => m.onf === 'bookRestore').length, 1, '⛔ 노크마다 옛 상태를 또 보냈다');
  //   첫 받기부터 기억한 회차(액자 주소) · 비교 열쇠는 판이 보낸 원래 주소 — 판이 같은 주소로 「옆에」를 다시 보내도 액자를 새로 안 받는다(2차 「회차 튐」)
  const bfr = () => B.created.filter((e) => e.tag === 'iframe');
  const bsrc = bfr().slice(-1)[0].src || '';
  assert.ok(/sheetName=E5_Five/.test(bsrc) && !/sheetName=E3(&|$)/.test(bsrc), '⛔ 옆 교재가 판이 고른 회차(E3)로 먼저 받는다(그다음 E5 로 튄다): ' + bsrc);
  assert.ok(/sheetName=E3(&|$)/.test(B.g.hwBk.src), '⛔ 비교 열쇠가 원래 주소가 아니다: ' + B.g.hwBk.src);
  const nB = bfr().length; B.postAs({ onf: 'hwbookView', v: 'book', href: HREF }, B.inner);
  assert.strictEqual(bfr().length, nB, '⛔ 판이 같은 주소를 다시 보내자 옆 교재를 새로 받았다');
  //   exec 주소의 slug= 칸도 회차를 고친다(slug 로 연 교재)
  assert.ok(/slug=young-s1-e5-jungah/.test(B.g.rsHref('https://script.google.com/x/exec?t=T&mode=share&slug=young-s1-e3-jungah&embed=1', 'E5_Five')), '⛔ exec 주소 slug 칸 회차를 안 고쳤다');
  //   다른 교재 — 안 준다
  const C = open({ onfThHwBk: kept }), c = C.side(HREF.replace('FILEaaaaaaaa01', 'FILEbbbbbbbb02'));
  assert.ok(!c.got.some((m) => m.onf === 'bookRestore'), '⛔ 다른 교재에 옛 상태를 줬다');
  assert.ok(!/E5_Five/.test(C.created.filter((x) => x.tag === 'iframe').slice(-1)[0].src || ''), '⛔ 다른 교재 주소를 옛 회차로 고쳤다');
  //   판을 닫으면 잊는다
  B.g.hwClose();
  assert.strictEqual(B.g.sessionStorage.getItem('onfThHwBk'), null, '⛔ 과제 판을 닫았는데 옆 교재 기억이 남았다');
  //   되살리기(rs)가 아닌 열기 — 사람이 새로 연 판엔 옛 상태를 안 준다(판 hwShape rs 와 같은 약속 · 2차 검토)
  const E = open({ onfThHwBk: kept }, true), e = E.side(HREF);
  assert.ok(!e.got.some((m) => m.onf === 'bookRestore'), '⛔ 되살리기가 아닌 판 열기에 옛 옆 교재 상태를 줬다');
  assert.ok(/sheetName=E3(&|$)/.test(E.created.filter((x) => x.tag === 'iframe').slice(-1)[0].src || ''), '⛔ 되살리기가 아닌 판 열기에 옛 회차 주소를 실었다');
  //   숨긴(미리 띄운 park) 옆 교재가 먼저 노크해도 그때는 안 준다(안 보이는 판은 굴린 자리가 0) — 보일 때(hwBkUnpark) 준다
  const P = open({ onfThHwBk: kept }), pg = [];
  P.postAs({ onf: 'hwbookBookWarm', href: HREF }, P.inner);
  const pk = P.created.filter((x) => x.tag === 'iframe').slice(-1)[0], pw = { parent: pk.contentWindow, postMessage: (m) => pg.push(JSON.parse(JSON.stringify(m))) };
  P.postAs({ onf: 'bookHi' }, pw);
  assert.ok(!pg.some((m) => m.onf === 'bookRestore'), '⛔ 숨긴 옆 교재에 되살리기를 써 버렸다');
  P.postAs({ onf: 'hwbookView', v: 'side', href: HREF }, P.inner);
  assert.ok(!pg.some((m) => m.onf === 'bookRestore'), '⛔ 보이는 그 순간(교재가 제 크기를 받기 전)에 되살리기를 보냈다');
  P.advance(200);
  assert.deepStrictEqual(pg.filter((m) => m.onf === 'bookRestore').map((m) => m.st.sheet), ['E5_Five'], '⛔ 숨긴 판이 보였는데 되살리기를 안 줬다');
  //   숨긴 판을 1분 넘어 보여도 — 액자가 기억한 회차로 받았으면 굴린 자리·옆 창까지 마저 준다
  const Q = open({ onfThHwBk: kept }), qg = [];
  Q.postAs({ onf: 'hwbookBookWarm', href: HREF }, Q.inner);
  const qk = Q.created.filter((x) => x.tag === 'iframe').slice(-1)[0], qw = { parent: qk.contentWindow, postMessage: (m) => qg.push(JSON.parse(JSON.stringify(m))) };
  Q.postAs({ onf: 'bookHi' }, qw); Q.g.Date = { now: () => Date.now() + 61000 };
  Q.postAs({ onf: 'hwbookView', v: 'side', href: HREF }, Q.inner); Q.advance(200);
  assert.deepStrictEqual(qg.filter((m) => m.onf === 'bookRestore').map((m) => m.st.top), [900], '⛔ 기억한 회차로 받은 숨긴 판을 1분 뒤 보였더니 굴린 자리를 안 줬다(반쪽)');
  //   1분 넘어 노크하면(되살리기 자리가 지났다) 안 준다
  const D = open({ onfThHwBk: kept }); D.g.Date = { now: () => Date.now() + 61000 }; const dd = D.side(HREF);
  assert.ok(!dd.got.some((m) => m.onf === 'bookRestore'), '⛔ 되살리기 자리가 지나 연 교재에 옛 상태를 줬다');
  assert.ok(/sheetName=E3(&|$)/.test(D.created.filter((x) => x.tag === 'iframe').slice(-1)[0].src || ''), '⛔ 되살리기 자리가 지났는데 옛 회차 주소를 실었다');
});
t('🪟 검토 2026-11-12 — 과제 판 옆 교재 기억도 창마다 열쇠(rsWin · RS_KEY 와 같다) — 홈 기억(옛 열쇠 그대로)을 학생 창이 안 읽고 · 학생 창 기억은 제 열쇠', () => {
  const mem = JSON.stringify({ b: 'f:FILEaaaaaaaa01', st: { sheet: 'E5_Five', top: 9 }, at: Date.now() });
  const H = boot({ onf_id_tok: odk() }, { ss: { onfThHwBk: mem } }), S = boot({ onf_id_tok: odk() }, { ss: { onfThHwBk: mem }, search: '?mode=student&t=Tok_1' });
  assert.ok(H.g.HWBK_KEY === 'onfThHwBk' && H.g.hwBkRs && H.g.hwBkRs.b === 'f:FILEaaaaaaaa01', '⛔ 홈이 제(옛 열쇠) 기억을 못 읽는다');
  assert.ok(/^onfThHwBk\.s\.[a-z0-9]+$/.test(S.g.HWBK_KEY) && S.g.hwBkRs === null, '⛔ 학생 창이 홈 옆 교재 기억을 읽었다: ' + S.g.HWBK_KEY);
  const S2 = boot({ onf_id_tok: odk() }, { ss: { [S.g.HWBK_KEY]: mem }, search: '?mode=student&t=Tok_1' });
  assert.ok(S2.g.hwBkRs && S2.g.hwBkRs.st.sheet === 'E5_Five', '⛔ 학생 창이 제 기억을 못 읽는다');
});
t('🔄 검토 2026-11-08 — 숨긴 미리 판(hwbookWarm)이 먼저 와도 hwRsNo 면 덮개를 걷는다 · 교재 판 되살리기는 로고 막 뒤에 붙는다(같은 z 5) · 로그인 화면엔 교재 판도 숨긴다', () => {
  const covers = (R) => R.created.filter((e) => e.className === 'onf-hwcover' && !e.removed);
  const R = boot({ onf_id_tok: odk() }, { ss: { onfHwUp: String(Date.now()) } }), me = { parent: R.els.app.contentWindow, postMessage() {} }; R.knockAs(me);
  R.postAs({ onf: 'hwbookWarm', t: 'Tok_1' }, me);   // 학생 창 위 수업 준비 창을 되살리며 미리 띄움
  assert.ok(R.g.hwBox && R.g.hwWarmOn, '전제: 숨긴 미리 판이 있다');
  R.postAs({ onf: 'hwRsNo' }, me);
  assert.strictEqual(covers(R).length, 0, '⛔ 숨긴 미리 판 때문에 「안 되살린다」를 무시하고 덮개를 10초 남겼다');
  const m = html.slice(html.indexOf('function mount() {'), html.indexOf('\nfunction ', html.indexOf('function mount() {') + 20));
  assert.ok(m.indexOf('ONF.load.bind') >= 0 && m.indexOf('rsBoot()') > m.indexOf('ONF.load.bind'), '⛔ 교재 판 되살리기가 로고 막보다 먼저 붙는다(막 밑에 깔려 안 보이는데 눌린다)');
  assert.ok(/html\.onf-gating \.onf-bookpanel/.test(html), '⛔ 로그인 화면(gate) 위에 교재 판이 남는다');
});
t('🔐 교재 판 기억 = 그 선생님 것(Peter 2026-11-08 「로그아웃해도 마지막에 연 교재 기억이 남는다」) — 다른 계정·신원 모름·옛 기억(e 없음)이면 안 열고 지운다 · 같은 계정이면 연다 · 「다른 계정으로 로그인」은 바로 지운다', () => {
  const E1 = 'https://class.ownify.co.kr/young-s1-e1-jungah?mode=share&t=STUTOK';
  const API = { ONF: { api: { EXEC: 'https://script.google.com/macros/s/BOOKEXEC/exec' } } };
  const keepOf = (e) => JSON.stringify(Object.assign({ h: E1, l: 270, m: 0, r: 0, o: 0, c: null, st: null, at: Date.now() }, e === undefined ? {} : { e }));
  const panels = (R) => R.created.filter((x) => x.className === 'onf-bookpanel' && !x.removed);
  assert.strictEqual(panels(boot({ onf_id_tok: odk() }, { ss: { onfThOpenBook: keepOf('t@ownify.co.kr') }, g: API })).length, 1, '⛔ 같은 계정인데 교재 판을 안 되살렸다');
  for (const [e, why] of [['other@ownify.co.kr', '다른 계정'], [undefined, '옛 기억(신원 없음)']]) {
    const R = boot({ onf_id_tok: odk() }, { ss: { onfThOpenBook: keepOf(e) }, g: API });
    assert.ok(panels(R).length === 0 && R.g.sessionStorage.getItem('onfThOpenBook') === null, '⛔ ' + why + ' 기억으로 남의 교재(학생 토큰)를 열었다(또는 안 지웠다)');
  }
  const R = boot({ onf_id_tok: odk() }, { ss: { onfThOpenBook: keepOf('t@ownify.co.kr') }, g: API });
  R.g.offerOther(); R.els.other.onclick();
  assert.strictEqual(R.g.sessionStorage.getItem('onfThOpenBook'), null, '⛔ 「다른 계정으로 로그인」 뒤에도 앞 계정의 교재 기억이 남았다');
});
t('🔄 새로 고침 되살리기 표(rs · 2026-11-08 검토 ④) — 홈이 rs:1 로 연 판에만 노크 답 hw.rs = 1 · 보통 열기엔 없음(판이 제 기억 쪽·보기를 안 쓴다) · 꼴은 정확히 1 만', () => {
  for (const [rs, want] of [[1, 1], [undefined, undefined], ['1', undefined], [true, undefined]]) {
    const R = boot({ onf_id_tok: odk() }), me = { parent: R.els.app.contentWindow, postMessage() {} };
    R.knockAs(me);
    R.postAs({ onf: 'hwbook', t: 'Tok_1', l: '402d6a62-96ae-817f-86ec-ecaf4f919ab9', rs }, me);
    const fr = R.created.filter((e) => e.tag === 'iframe')[0], got = [], inner = { parent: { parent: fr.contentWindow }, postMessage: (m) => got.push(m) };
    R.postAs({ onf: 'auth-please' }, inner);
    assert.strictEqual(got[0].hw && got[0].hw.rs, want, '⛔ rs=' + JSON.stringify(rs) + ' → hw.rs ' + JSON.stringify(got[0].hw && got[0].hw.rs));
  }
});
t('🎧 들으며 필기(4단계 · 2026-10-24) — 홈이 고른 녹음(날짜·올린 시각)이 판 노크 답 hw.a 로 간다 · 꼴이 틀리면 null', () => {
  const R = boot({ onf_id_tok: odk() }), me = { parent: R.els.app.contentWindow, postMessage() {} };
  R.knockAs(me);
  R.postAs({ onf: 'hwbook', t: 'Tok_1', a: { d: '2026-10-22', at: 1792700000000 } }, me);
  const fr = R.created.filter((e) => e.tag === 'iframe')[0], got = [], inner = { parent: { parent: fr.contentWindow }, postMessage: (m) => got.push(m) };
  R.postAs({ onf: 'auth-please' }, inner);
  assert.deepEqual(JSON.parse(JSON.stringify(got[0].hw.a)), { d: '2026-10-22', at: 1792700000000 }, '⛔ 고른 녹음이 판에 안 갔다');
  const R2 = boot({ onf_id_tok: odk() }), me2 = { parent: R2.els.app.contentWindow, postMessage() {} };
  R2.knockAs(me2); R2.postAs({ onf: 'hwbook', t: 'Tok_1', a: { d: '2026-10-22"><x', at: 'zz' } }, me2);
  const fr2 = R2.created.filter((e) => e.tag === 'iframe')[0], got2 = [], in2 = { parent: { parent: fr2.contentWindow }, postMessage: (m) => got2.push(m) };
  R2.postAs({ onf: 'auth-please' }, in2);
  assert.strictEqual(got2[0].hw.a, null, '⛔ 꼴이 틀린 녹음 고르기를 넘겼다');
});
t('⑧ 과제 여는 동안 ✕ 는 숨김 · 15초 넘게 「불러오는 중」 이면만 보임(갇힘 방지) · 노크가 오면 안 보임 (Peter 2026-10-24)', () => {
  const R = boot({ onf_id_tok: odk() }), me = { parent: R.els.app.contentWindow, postMessage() {} };
  R.knockAs(me); R.postAs({ onf: 'hwbook', t: 'Tok_1' }, me);
  const x = R.created.filter((e) => e.className === 'onf-hwx').slice(-1)[0];
  assert.strictEqual(x.hidden, true, '⛔ 여는 순간 ✕ 가 보인다');
  R.advance(16000);
  assert.strictEqual(x.hidden, false, '⛔ 15초 넘게 못 떠도 ✕ 가 없다(갇힘)');
  const R2 = boot({ onf_id_tok: odk() }), me2 = { parent: R2.els.app.contentWindow, postMessage() {} };
  R2.knockAs(me2); R2.postAs({ onf: 'hwbook', t: 'Tok_1' }, me2);
  const fr = R2.created.filter((e) => e.tag === 'iframe')[0], x2 = R2.created.filter((e) => e.className === 'onf-hwx').slice(-1)[0];
  R2.postAs({ onf: 'auth-please' }, { parent: { parent: fr.contentWindow }, postMessage() {} });
  R2.advance(16000);
  assert.strictEqual(x2.hidden, true, '⛔ 다 떴는데 15초 뒤 ✕ 가 나왔다');
});
t('📖 교재 미리 띄우기(2026-10-31 「과제 사진 열어 놓은 데서 교재 불러오는 게 너무 느려」) — 판이 주소를 보내면(hwbookBookWarm) 사진 보기 동안 교재 액자를 숨긴 채 만든다 · 누르면 같은 액자 보이기만(다시 안 받음) · 남의 주소·남의 창·교재 보는 중은 안 함', () => {
  const R = boot({ onf_id_tok: odk() }), me = { parent: R.els.app.contentWindow, postMessage() {} };
  R.knockAs(me); R.postAs({ onf: 'hwbook', t: 'Tok_1' }, me);
  const fr = R.created.filter((e) => e.tag === 'iframe')[0], inner = { parent: { parent: fr.contentWindow }, postMessage() {} };
  R.postAs({ onf: 'auth-please' }, inner);
  const panels = () => R.created.filter((e) => e.className === 'onf-hwbk' && e.parentNode && !e.removed);
  const HREF = 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILEaaaaaaaa01&sheetName=E3';
  const ce = R.g.document.createElement; R.g.document.createElement = (tag) => { const e = ce(tag); e.style.setProperty = (k, v) => { e.style[k] = v; }; e.style.removeProperty = (k) => { delete e.style[k]; }; e.blur = () => {}; return e; };
  R.g.ONF = Object.assign({}, R.g.ONF || {}, { api: { EXEC: R.g.EXEC } }); if (R.g.window && R.g.window !== R.g) R.g.window.ONF = R.g.ONF;
  R.postAs({ onf: 'hwbookBookWarm', href: 'https://evil.example/?mode=share&t=Tok_1' }, inner);
  R.postAs({ onf: 'hwbookBookWarm', href: HREF }, { parent: {}, postMessage() {} });
  assert.strictEqual(panels().length, 0, '⛔ 남의 주소·남의 창으로 교재를 띄웠다');
  R.postAs({ onf: 'hwbookBookWarm', href: HREF }, inner);
  assert.strictEqual(panels().length, 1, '⛔ 미리 띄우기를 안 했다');
  assert.strictEqual(panels()[0].style.display, 'none', '⛔ 미리 띄운 교재가 사진 위에 보인다');
  const bk0 = R.created.filter((e) => e.tag === 'iframe').slice(-1)[0];
  assert.ok(/[?&]park=1/.test(bk0.src || '') && !/park=1/.test(R.g.hwBk.src), '⛔ 미리 띄운 교재가 「대기」가 아니다(학생 화면에 선생님 접속 중이 뜬다) · 또는 판 열쇠에 park 가 붙었다: ' + bk0.src);
  const ifr = () => R.created.filter((e) => e.tag === 'iframe').length, n0 = ifr();
  R.postAs({ onf: 'hwbookView', v: 'side', href: HREF }, inner);
  const got = []; R.postAs({ onf: 'bookHi' }, { parent: bk0.contentWindow, postMessage: (m) => got.push(m) });
  assert.ok(got.some((m) => m.onf === 'bookPark' && m.on === false), '⛔ 보였는데 교재 「대기」를 안 풀었다: ' + JSON.stringify(got));
  assert.strictEqual(ifr(), n0, '⛔ 누를 때 교재 액자를 새로 만들었다');
  assert.notStrictEqual(panels()[0].style.display, 'none', '⛔ 누른 뒤에도 교재가 숨어 있다');
  R.postAs({ onf: 'hwbookBookWarm', href: HREF.replace('E3', 'E4') }, inner);
  assert.ok(R.g.hwBk && /sheetName=E3/.test(R.g.hwBk.src) && !/E4/.test(R.g.hwBk.src), '⛔ 교재를 보는 중인데 미리 띄우기가 교재를 바꿨다: ' + (R.g.hwBk && R.g.hwBk.src));
});
t('📖 과제 판 + 교재(5단계 · 2026-10-24) — 옆에 = 과제 판 왼쪽 반 · 과제 판 전용 교재 액자 오른쪽 반(홈 옆 교재 판 기계 안 씀) · 교재만 = 과제 판 숨김 + 「과제로」 칩 · 사진만 = 교재 숨김 · 남의 주소 거절 · 과제 판 액자에서 온 말만', () => {
  const R = boot({ onf_id_tok: odk() }), me = { parent: R.els.app.contentWindow, postMessage() {} };
  R.knockAs(me);
  R.postAs({ onf: 'hwbook', t: 'Tok_1' }, me);
  const fr = R.created.filter((e) => e.tag === 'iframe')[0], boardGot = [], inner = { parent: { parent: fr.contentWindow }, postMessage: (m) => boardGot.push(m) };
  R.postAs({ onf: 'auth-please' }, inner);
  const box = R.created.filter((e) => e.className === 'onf-hwbox')[0], panels = () => R.created.filter((e) => e.className === 'onf-hwbk' && e.parentNode && !e.removed);
  const HREF = 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILEaaaaaaaa01&sheetName=E3';
  const ce = R.g.document.createElement; R.g.document.createElement = (tag) => { const e = ce(tag); e.style.setProperty = (k, v) => { e.style[k] = v; }; e.style.removeProperty = (k) => { delete e.style[k]; }; e.blur = () => {}; return e; };   // 교재 판 칸 값(--bl)
  R.g.ONF = Object.assign({}, R.g.ONF || {}, { api: { EXEC: R.g.EXEC } }); if (R.g.window && R.g.window !== R.g) R.g.window.ONF = R.g.ONF;   // teacherBookSrc 가 쓰는 exec 주소(onf-api.js 몫)
  R.postAs({ onf: 'hwbookView', v: 'side', href: 'https://evil.example/?mode=share&t=Tok_1' }, inner);
  assert.strictEqual(panels().length, 0, '⛔ 남의 주소로 교재 판을 띄웠다');
  R.postAs({ onf: 'hwbookView', v: 'side', href: HREF }, { parent: {}, postMessage() {} });
  assert.strictEqual(panels().length, 0, '⛔ 과제 판 액자가 아닌 창의 말을 받았다');
  R.postAs({ onf: 'hwbookView', v: 'side', href: HREF }, inner);
  assert.strictEqual(panels().length, 1, '⛔ 옆에 — 교재 판이 안 떴다');
  const bkFr = R.created.filter((e) => e.tag === 'iframe').slice(-1)[0], bkWait = R.created.filter((e) => e.className === 'onf-wait').slice(-1)[0];
  assert.ok(/position:relative;z-index:1/.test(bkFr.style.cssText) && /position:absolute/.test(bkWait.style.cssText), '⛔ 교재 액자가 「불러오는 중」 막 아래에 깔린다(교재가 떠도 영영 가림 · Peter 2026-10-24)');
  assert.ok(/\/\d+px$|^\d+px$/.test(box.style.right) && box.style.right !== '', '⛔ 옆에 — 과제 판이 왼쪽 반으로 안 줄었다: ' + box.style.right);
  const dv = R.created.filter((e) => e.className === 'onf-hwdiv')[0];
  assert.ok(dv && dv.parentNode, '⛔ 옆에 — 경계선(폭 끌기)이 없다');
  // 📖 옆에 한 줄(hwBand) = 교재 칸이 판 위 — 아이패드는 굴리기 판정이 판 액자의 clip-path 를 안 봐 교재가 안 굴렀다(Peter 2026-10-30) · 판 떠 있는 것이 교재 칸에 걸칠 때만 판이 위
  R.postAs({ onf: 'hwBand', h: 112 }, inner);
  assert.deepStrictEqual([box.style.zIndex, panels()[0].style.zIndex], ['50', '51'], '⛔ 옆에 한 줄 — 판 액자가 교재 칸 위에 있다(아이패드 교재 굴리기를 먹는다)');
  R.postAs({ onf: 'hwRec', rs: [[5000, 300, 200, 100, 0]] }, inner);
  assert.deepStrictEqual([box.style.zIndex, panels()[0].style.zIndex], ['52', '50'], '⛔ 판 창이 교재 칸에 걸쳤는데 판이 교재 아래 — 창이 안 보인다');
  R.postAs({ onf: 'hwRec', rs: [] }, inner);
  assert.deepStrictEqual([box.style.zIndex, panels()[0].style.zIndex], ['50', '51'], '⛔ 창이 사라졌는데 판이 계속 교재 위');
  R.postAs({ onf: 'hwBand', h: 0 }, inner);
  assert.deepStrictEqual([R.g.hwSplitAt(100, 1000), R.g.hwSplitAt(550, 1000), R.g.hwSplitAt(900, 1000), R.g.hwSplitAt(5, 0)], [0.4, 0.55, 0.72, 0.5], '⛔ 경계선 끌기 범위 = 과제 판 40%~72%(설계 §0-9)');
  // ⑬ 펜 줄 하나 — 과제 판 도구 → 껍데기 → 교재(노크한 창) · 늦게 뜬 교재엔 노크 때 마지막 것
  R.postAs({ onf: 'hwPen', tool: 'marker', pick: { pen: { color: '#E5484D', w: 3 }, marker: { color: 'ink', w: 14 } }, stampK: 1 }, inner);
  const bookGot = [], bookWin = { parent: bkFr.contentWindow, postMessage: (m) => bookGot.push(m) };
  R.postAs({ onf: 'bookHi' }, bookWin);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(bookGot[0] || {})), { onf: 'penRelay', tool: 'marker', pick: { pen: { color: '#E5484D', w: 3 }, marker: { color: 'ink', w: 14 } }, stampK: 1 }, '⛔ 교재가 노크했는데 마지막 펜 도구를 안 받았다');
  R.postAs({ onf: 'hwPen', tool: 'pen', pick: {} }, inner);
  assert.strictEqual(bookGot[1] && bookGot[1].tool, 'pen', '⛔ 도구를 바꿨는데 교재에 안 갔다');
  R.postAs({ onf: 'hwPen', tool: 'x"><b', pick: {} }, inner);
  assert.strictEqual(bookGot.length, 2, '⛔ 꼴이 틀린 도구를 중계했다');
  R.postAs({ onf: 'hwbookView', v: 'book' }, inner);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(bookGot[2] || {})), { onf: 'penRelay', off: 1 }, '⛔ 교재만인데 교재 펜 줄을 안 되살렸다(과제 판이 숨어 펜 줄이 하나도 없다)');
  R.postAs({ onf: 'hwbookView', v: 'side' }, inner);
  assert.strictEqual(bookGot[3] && bookGot[3].tool, 'pen', '⛔ 옆에로 돌아왔는데 과제 판 도구를 다시 안 보냈다');
  // ◎ 옆 교재 두 손가락 고리 → 과제 판 펜 줄(Ownify 2026-11-02) — 꼴 거름 · 옆에일 때만
  R.postAs({ onf: 'penRing', tool: 'marker', pick: { marker: { color: '#FFC2DA', w: 18 }, pen: { color: 'x'.repeat(40), w: 3 } } }, bookWin);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(boardGot.filter((m) => m && m.onf === 'bookPenRing'))), [{ onf: 'bookPenRing', tool: 'marker', pick: { marker: { color: '#FFC2DA', w: 18 } }, stampK: 0 }], '⛔ 교재 고리에서 고른 도구가 과제 판에 안 갔다(또는 꼴 틀린 색을 넘겼다)');
  R.postAs({ onf: 'penRing', tool: 'x"><b' }, bookWin);
  assert.strictEqual(boardGot.filter((m) => m && m.onf === 'bookPenRing').length, 1, '⛔ 꼴이 틀린 도구를 넘겼다');
  R.postAs({ onf: 'hwbookView', v: 'book' }, inner);
  R.postAs({ onf: 'hwbookView', v: 'book' }, inner);
  assert.strictEqual(box.style.visibility, 'hidden', '⛔ 교재만 — 과제 판이 안 숨었다');
  assert.ok(!R.created.some((e) => e.className === 'onf-hwchip'), '⛔ 교재만 — 「📝 과제로」 칩이 남았다(교재 머리 줄 [과제 사진으로] 가 맡는다 · 페이지 추가 4단계)');
  assert.ok(!R.created.some((e) => e.className === 'onf-hwdiv' && e.parentNode && !e.removed), '⛔ 교재만인데 경계선이 남았다');
  // 🎧 교재만에서도 녹음 플레이어(Peter 2026-10-28 「교재만 누르니 녹음 듣기 창이 안 따라와」) — 판이 알린 플레이어 모양만 과제 판을 오려 교재 위에
  R.postAs({ onf: 'hwRec', rs: [[1500, 820, 500, 240, 16]] }, { parent: {}, postMessage() {} });
  assert.strictEqual(box.style.visibility, 'hidden', '⛔ 과제 판 액자가 아닌 창의 플레이어 자리를 받았다');
  R.postAs({ onf: 'hwRec', rs: [[1500, 820, 500, 240, 16]] }, inner);
  assert.ok(box.style.visibility === '' && box.style.pointerEvents === '' && box.style.zIndex === '52', '⛔ 교재만 + 플레이어 — 과제 판(플레이어)이 교재 위에 안 보인다');
  assert.strictEqual(box.style.clipPath, 'path("M16 0h468a16 16 0 0 1 16 16v208a16 16 0 0 1 -16 16h-468a16 16 0 0 1 -16 -16v-208a16 16 0 0 1 16 -16z")', '⛔ 플레이어 모양(둥근 귀)으로만 오리지 않았다 — 오린 밖이 교재를 가리거나 누름을 먹는다');
  assert.deepStrictEqual([box.style.left, box.style.top, box.style.overflow], ['1500px', '820px', 'hidden'], '⛔ 판 상자가 화면 전체 — 아이패드는 clip-path 를 안 보고 교재 굴리기를 먹는다(2026-10-31 · 상자를 플레이어 묶음 크기로 · 오림은 상자 안 좌표)');
  R.postAs({ onf: 'hwRec', rs: [[1500, 820, 500, 240, 16], [1700, 700, 220, 110, 0]] }, inner);
  assert.ok(/^path\("M16 120.*zM200 0h220/.test(box.style.clipPath) && box.style.top === '700px', '⛔ 속도 창이 열렸는데 그 자리를 안 오렸다(상자 = 두 창 묶음 · 오림은 상자 안 좌표)');
  R.postAs({ onf: 'hwRec', rs: [['x', 1, 2, 3, 4]] }, inner);
  assert.ok(box.style.visibility === 'hidden' && box.style.clipPath === '' && box.style.zIndex === '50', '⛔ 꼴이 틀린 자리를 받았다(또는 숨길 때 z-index:50 이 지워졌다)');
  R.postAs({ onf: 'hwRec', rs: [[1500, 820, 500, 240, 16]] }, inner);
  R.postAs({ onf: 'hwRec', rs: [] }, inner);
  assert.ok(box.style.visibility === 'hidden' && box.style.pointerEvents === 'none' && box.style.clipPath === '', '⛔ 플레이어를 닫았는데 교재만에서 과제 판 조각이 남았다');
  R.postAs({ onf: 'hwRec', rs: [[1500, 820, 500, 240, 16]] }, inner);
  R.postAs({ onf: 'hwbookView', v: 'side', href: HREF }, inner);
  assert.ok(box.style.clipPath === '' && box.style.zIndex === '50' && box.style.visibility === '', '⛔ 옆에 — 과제 판이 오린 채로 남았다');
  R.postAs({ onf: 'hwbookView', v: 'book' }, inner);
  assert.ok(box.style.visibility === '' && /^path\(/.test(box.style.clipPath), '⛔ 교재만으로 다시 왔는데 떠 있는 플레이어가 안 보인다');
  R.postAs({ onf: 'hwbookView', v: 'photo' }, inner);
  assert.ok(box.style.visibility === '' && box.style.right === '0px', '⛔ 사진만 — 과제 판이 전체로 안 돌아왔다(right 를 비우면 inset:0 의 오른쪽이 지워져 폭 0 — 2026-10-24 라이브)');
  assert.strictEqual(panels()[0].style.display, 'none', '⛔ 사진만 — 교재 액자가 안 숨었다');
  assert.ok(!R.created.some((e) => e.className && /onf-bookpanel/.test(e.className)), '⛔ 홈 옆 교재 판(books)을 건드렸다');
  R.g.hwClose();   // 과제 판 닫기(뒤로·‹ 모두 여기로) = 그 교재 액자도 지움
  assert.strictEqual(panels().length, 0, '⛔ 과제 판을 닫았는데 교재 액자가 남았다');
});
t('🌤 과제 판 「교재 옆에」 정적 판(2026-10-31 넓히기 ②) — 말 out:1 이면 홈 옆 판과 같은 함수(ONF.frame.outOpen) · out 없으면 종전 구글 판 · 안 뜨면 같은 액자에 지금 길 · 보기만 바꿈은 길 그대로 · 정적 판 출처 노크 받음', () => {
  const R = boot({ onf_id_tok: odk() }), me = { parent: R.els.app.contentWindow, postMessage() {} };
  R.knockAs(me); R.postAs({ onf: 'hwbook', t: 'Tok_1' }, me);
  const fr = R.created.filter((e) => e.tag === 'iframe')[0], inner = { parent: { parent: fr.contentWindow }, postMessage() {} };
  R.postAs({ onf: 'auth-please' }, inner);
  const ce = R.g.document.createElement; R.g.document.createElement = (tag) => { const e = ce(tag); e.style.setProperty = (k, v) => { e.style[k] = v; }; e.style.removeProperty = (k) => { delete e.style[k]; }; e.blur = () => {}; return e; };
  const opened = [], execs = [];
  R.g.ONF = { api: { EXEC: R.g.EXEC }, frame: { ...R.g.ONF.frame, OUT_BOOK: 'https://app.ownify.co.kr/book/', fallBlocked: () => false, isAppOrigin: (o) => o === 'https://app.ownify.co.kr' || /googleusercontent\.com$/.test(o),
    outOpen: (el, u, cf, tok, back) => { opened.push({ el, u, cf, back }); return { stop() {}, stuck: () => false }; },
    openExec: (el, u) => { execs.push(u); el.src = u; return { stop() {}, stuck: () => false }; } } };
  const HREF = 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILEaaaaaaaa01&sheetName=E3';
  const CF = { f: 'FILEaaaaaaaa01', s: 'E3', k: 'v1.eyJmIjoiRjEifQ.sig-test-not-live' };
  R.postAs({ onf: 'hwbookView', v: 'side', href: HREF, out: 1, cf: Object.assign({ evil: 1 }, CF) }, inner);
  assert.strictEqual(opened.length, 1, '⛔ out:1 인데 같은 함수(outOpen)로 정적 판을 안 열었다');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(opened[0].cf)), CF, '⛔ 사본 힌트를 거름(bookCfOk) 없이 넘기거나 안 넘겼다');
  assert.ok(opened[0].u.indexOf(R.g.EXEC + '?') === 0 && /[?&]embed=1(&|$)/.test(opened[0].u) && /[?&]t=Tok_1(&|$)/.test(opened[0].u), '⛔ 정적 판 주소가 교재 판 거름(teacherBookSrc)을 안 지났다: ' + opened[0].u);
  assert.strictEqual(execs.length, 0, '⛔ 정적 판인데 구글 판도 열었다');
  //   보기만 바꿈(교재만) — 같은 액자 그대로
  R.postAs({ onf: 'hwbookView', v: 'book' }, inner);
  assert.ok(opened.length === 1 && execs.length === 0, '⛔ 보기만 바꿨는데 다시 열었다');
  //   정적 판 출처의 노크(bookHi)를 받는다(펜 줄 중계)
  const got = [], bkWin = { parent: opened[0].el.contentWindow, postMessage: (m) => got.push(m) };
  R.postAs({ onf: 'bookHi' }, bkWin, 'https://app.ownify.co.kr');
  R.postAs({ onf: 'hwbookView', v: 'side' }, inner);
  assert.ok(got.some((m) => m && m.onf === 'penRelay'), '⛔ 정적 판 노크를 안 받았다(펜 줄 중계 0)');
  //   안 뜸 → 같은 액자에 지금 길
  opened[0].back('hello');
  assert.ok(execs.length === 1 && execs[0] === opened[0].u, '⛔ 정적 판이 안 떴는데 같은 주소로 지금 길을 안 열었다');
  //   out 없는 다른 교재 → 종전 구글 판
  R.postAs({ onf: 'hwbookView', v: 'side', href: HREF.replace('E3', 'E4') }, inner);
  assert.ok(opened.length === 1 && execs.length === 2 && /sheetName=E4/.test(execs[1]), '⛔ out 없는데 정적 판');
});
t('📝 과제 판 액자 — 노크엔 지금 토큰 + 고른 사진·입장권(한 번만) · 그 액자 후손·googleusercontent 만 · 홈 노크 자물쇠(appWin)는 안 건드림 · ‹ 와 뒤로 = 닫기(홈엔 뒤로 안 보냄)', () => {
  const L = '402d6a62-96ae-817f-86ec-ecaf4f919ab9', HWT = { p: '{"s":"Tok_1"}', sig: 'A'.repeat(43) };
  const R = boot({ onf_id_tok: odk() }), homeGot = [], me = { parent: R.els.app.contentWindow, postMessage: (m) => homeGot.push(m) };
  R.knockAs(me); homeGot.length = 0;
  R.postAs({ onf: 'hwbook', t: 'Tok_1', l: L, f: [{ id: 'PHOTOaaaaaaaa1', ymd: '2026-10-20' }], hwt: HWT }, me);
  const fr = R.created.filter((e) => e.tag === 'iframe')[0], got = [], inner = { parent: { parent: fr.contentWindow }, postMessage: (m) => got.push(m) };
  R.postAs({ onf: 'auth-please' }, { parent: {}, postMessage: (m) => got.push(m) });
  R.postAs({ onf: 'auth-please' }, inner, 'https://evil.example');
  assert.equal(got.length, 0, '⛔ 남의 창·다른 출처 노크에 토큰을 줬다');
  R.postAs({ onf: 'auth-please' }, inner);
  assert.equal(got.length, 1); assert.ok(/^odk1\./.test(got[0].token) && got[0].hist === 0 && got[0].side === 1, '⛔ 과제 판에 「교재 옆에」 할 줄 안다고 안 알렸다');
  assert.equal(got[0].sa, undefined, '⛔ 브라우저인데 홈 화면 앱이라고 했다(‹ 가 다시 보인다)');
  assert.deepEqual(JSON.parse(JSON.stringify(got[0].hw)), { f: [{ id: 'PHOTOaaaaaaaa1', ymd: '2026-10-20' }], hwt: HWT, a: null }, '⛔ 고른 사진·입장권');
  R.postAs({ onf: 'auth-please', stale: true }, inner);
  assert.equal(got.length, 1, '⛔ 죽은 토큰을 또 줬다(판이 「로그인이 필요해요」 에 갇힌다)');
  assert.ok(R.calls.includes('prompt'), '⛔ 만료 토큰 — 구글에서 새로 받지 않았다');
  assert.ok(!homeGot.some((m) => m.onf === 'auth'), '⛔ 과제 판 노크가 홈 자물쇠를 건드렸다');
  R.g.navigator = Object.assign({}, R.g.navigator, { standalone: true });   // 아이패드 홈 화면 앱 — 브라우저 뒤로가 없다
  const fresh = gtok(); R.g.onCredential({ credential: fresh });
  assert.equal(got[1].sa, 1, '⛔ 홈 화면 앱인데 판에 안 알렸다(‹ 가 숨어 못 나간다 · 반박 🔴1)');
  assert.equal(got.length, 2, '⛔ 새로 받은 토큰을 판에 안 줬다'); assert.equal(got[1].token, fresh);
  assert.equal(got[1].hw, undefined, '⛔ 고른 사진을 두 번 줬다(다시 열기마다 사진을 또 붙인다)');
  R.postAs({ onf: 'auth-please', stale: true }, inner);   // 홈이 그새 또 새 토큰을 받았다면 그것을 바로 — 같은 것이면 다시 받기
  assert.equal(got.length, 2);
  R.postAs({ onf: 'hwbookBack' }, inner);
  assert.ok(R.calls.includes('go:-2'), '⛔ ‹ = 과제 판 칸(판 + 「홈으로 나갈까요?」 물음 칸 · Peter 2026-10-25 ③)을 한 번에 걷기(닫기)');
  R.g.history.state = null; R.pop();
  assert.ok(R.created.find((e) => e.className === 'onf-hwbox').removed, '⛔ 뒤로 = 과제 판 액자 닫기');
  assert.ok(!homeGot.some((m) => m.onf === 'hist-pop'), '⛔ 과제 판 칸을 걷은 뒤로를 홈 「뒤로」 로 보냈다(홈 창이 닫힌다)');
  R.postAs({ onf: 'auth-please' }, inner);
  assert.equal(got.length, 2, '⛔ 닫힌 액자 노크에 답했다');
  // 두 번 열면 과제 판 칸은 하나(덮어쓰기) · 붙이기 전에 주소
  R.postAs({ onf: 'hwbook', t: 'Tok_1', l: L }, me); R.postAs({ onf: 'hwbook', t: 'Tok_1', l: L }, me);
  assert.equal(R.calls.filter((c) => /^push:\{"onfHw"/.test(c)).length, 4, '⛔ 열려 있는 과제 판 위에 칸을 또 쌓았다(처음 2 = 판 + 물음 칸 · 닫은 뒤 다시 2 · 열려 있는 판을 또 열면 0)');
});

t('📝 과제 미리 띄우기 — hwbookWarm = 안 보이는 액자(&warm=1 · 뒤로 칸 없음) · 과제 열기 = 그 액자를 보이고 hwbookGo{l,hw} · 다른 학생이면 새로 · 안 보이는 동안 뒤로는 안 닫음', () => {
  const L = '402d6a62-96ae-817f-86ec-ecaf4f919ab9', HWT = { p: '{"s":"Tok_1"}', sig: 'A'.repeat(43) };
  const R = boot({ onf_id_tok: odk() }), me = { parent: R.els.app.contentWindow, postMessage() {} };
  R.knockAs(me);
  const frames = () => R.created.filter((e) => e.tag === 'iframe'), pushes = () => R.calls.filter((c) => /^push:/.test(c)).length;
  R.postAs({ onf: 'hwbookWarm', t: 'Tok_1' }, me);
  assert.equal(frames().length, 1); assert.equal(frames()[0].src, R.g.EXEC + '?mode=hwbook&t=Tok_1&warm=1');
  const box = R.created.find((e) => e.className === 'onf-hwbox');
  assert.ok(/visibility:hidden/.test(box.style.cssText) && /pointer-events:none/.test(box.style.cssText), '⛔ 미리 띄운 액자가 보인다');
  assert.equal(pushes(), 0, '⛔ 미리 띄우기가 뒤로 칸을 쌓았다');
  R.postAs({ onf: 'hwbookWarm', t: 'Tok_1' }, me); assert.equal(frames().length, 1, '같은 학생이면 다시 안 띄운다');
  R.g.history.state = null; R.pop(); assert.ok(!box.removed, '⛔ 안 보이는 미리 띄운 판을 뒤로가 닫았다');
  const got = [], inner = { parent: { parent: frames()[0].contentWindow }, postMessage: (m) => got.push(m) };
  // ⛔ 미리 띄운 판이 자리 알림(hwRec·hwBand)을 보내도 드러나면 안 된다 — 드러나면 「불러오는 중」이 화면을 덮고, 뒤로 칸이 없어 뒤로 가기가 사이트 밖으로 나갔다(Peter 2026-10-31)
  const vis0 = box.style.visibility, pe0 = box.style.pointerEvents;
  R.postAs({ onf: 'hwRec', rs: [] }, inner); R.postAs({ onf: 'hwBand', h: 112 }, inner);
  assert.deepStrictEqual([box.style.visibility, box.style.pointerEvents], [vis0, pe0], '⛔ 미리 띄운 판이 자리 알림에 드러났다(hwLay)');
  R.postAs({ onf: 'auth-please' }, inner);   // 미리 띄운 판이 먼저 노크(토큰만)
  assert.equal(got.length, 1); assert.equal(got[0].hw, undefined);
  R.postAs({ onf: 'hwbook', t: 'Tok_1', l: L, f: [{ id: 'PHOTOaaaaaaaa1', ymd: '2026-10-20' }], hwt: HWT }, me);
  assert.equal(frames().length, 1, '⛔ 과제 열기가 새 액자를 또 만들었다(미리 띄운 것을 써야)');
  assert.equal(box.style.visibility, '', '⛔ 보이지 않았다');
  assert.equal(pushes(), 2, '보일 때 뒤로 칸 둘(판 + 「홈으로 나갈까요?」 물음 칸 · ③)');
  assert.deepEqual(JSON.parse(JSON.stringify(got[1])), { onf: 'hwbookGo', l: L, hw: { f: [{ id: 'PHOTOaaaaaaaa1', ymd: '2026-10-20' }], hwt: HWT, a: null } }, '⛔ hwbookGo');
  // 늦게 뜬 판 — 과제 열기 뒤에 노크하면 토큰 다음에 바로 hwbookGo
  const R2 = boot({ onf_id_tok: odk() }), me2 = { parent: R2.els.app.contentWindow, postMessage() {} }; R2.knockAs(me2);
  R2.postAs({ onf: 'hwbookWarm', t: 'Tok_1' }, me2); R2.postAs({ onf: 'hwbook', t: 'Tok_1', l: L, f: [], hwt: HWT }, me2);
  const got2 = [], in2 = { parent: { parent: R2.created.filter((e) => e.tag === 'iframe')[0].contentWindow }, postMessage: (m) => got2.push(m) };
  R2.postAs({ onf: 'auth-please' }, in2);
  assert.deepEqual(got2.map((m) => m.onf), ['auth', 'hwbookGo'], '⛔ 늦게 뜬 판에 열기 말을 안 줬다');
  // 토큰이 죽은 채 늦게 뜬 판 — 새로 받은 토큰 뒤에도 「열어」 가 간다(반박 🔴1)
  const R4 = boot({ onf_id_tok: odk() }), me4 = { parent: R4.els.app.contentWindow, postMessage() {} }; R4.knockAs(me4);
  R4.postAs({ onf: 'hwbookWarm', t: 'Tok_1' }, me4); R4.postAs({ onf: 'hwbook', t: 'Tok_1', l: L, f: [], hwt: HWT }, me4);
  const got4 = [], in4 = { parent: { parent: R4.created.filter((e) => e.tag === 'iframe')[0].contentWindow }, postMessage: (m) => got4.push(m) };
  R4.g.pending = 'x.' + b64({ exp: now() - 10, hd: 'ownify.co.kr', email: 't@ownify.co.kr' }) + '.y';   // 그새 토큰이 죽었다
  R4.postAs({ onf: 'auth-please' }, in4); assert.equal(got4.length, 0, '죽은 토큰은 안 준다(새로 받기)');
  R4.g.onCredential({ credential: gtok() });
  assert.deepEqual(got4.map((m) => m.onf), ['auth', 'hwbookGo'], '⛔ 새 토큰 길에서 「열어」 가 빠졌다');
  assert.ok(R4.created.some((e) => e.className === 'onf-hwx'), '⛔ 미리 띄운 판에 닫기 단추가 없다');
  // 다른 학생 — 미리 띄운 것을 걷고 새로
  const R3 = boot({ onf_id_tok: odk() }), me3 = { parent: R3.els.app.contentWindow, postMessage() {} }; R3.knockAs(me3);
  R3.postAs({ onf: 'hwbookWarm', t: 'Tok_1' }, me3); R3.postAs({ onf: 'hwbook', t: 'Tok_2', l: L }, me3);
  const fr3 = R3.created.filter((e) => e.tag === 'iframe');
  assert.equal(fr3.length, 2); assert.ok(R3.created.filter((e) => e.className === 'onf-hwbox')[0].removed); assert.ok(/t=Tok_2&l=/.test(fr3[1].src));
});

t('📱 과제 판 뒤로 한 칸씩(Peter 2026-10-25 ③) — 교재만/옆에 = 보기 칸 · 뒤로 = 사진만 · 다시 뒤로 = 판에 「홈으로 나갈까요?」 · 취소 = 물음 칸 다시 · 확인(‹ 길) = 남은 칸 걷고 닫기', () => {
  const R = boot({ onf_id_tok: odk() }), me = { parent: R.els.app.contentWindow, postMessage() {} };
  R.knockAs(me); R.postAs({ onf: 'hwbook', t: 'Tok_1' }, me);
  const fr = R.created.filter((e) => e.tag === 'iframe')[0], got = [], inner = { parent: { parent: fr.contentWindow }, postMessage: (m) => got.push(m) };
  R.postAs({ onf: 'auth-please' }, inner);
  const ce = R.g.document.createElement; R.g.document.createElement = (tag) => { const e = ce(tag); e.style.setProperty = (k, v) => { e.style[k] = v; }; e.blur = () => {}; return e; };
  R.g.ONF = Object.assign({}, R.g.ONF || {}, { api: { EXEC: R.g.EXEC } });
  const box = R.created.find((e) => e.className === 'onf-hwbox'), st = () => JSON.parse(JSON.stringify(R.g.history.state));
  assert.deepStrictEqual(st(), { onfHw: 1, n: 0, lg: 1 }, '⛔ 과제 판을 열면 맨 위가 물음 칸이어야 한다(뒤로 = 홈으로 나갈까요?)');
  R.postAs({ onf: 'hwbookView', v: 'book', href: 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILEaaaaaaaa01&sheetName=E3' }, inner);
  assert.deepStrictEqual(st(), { onfHw: 1, n: 0, lg: 1, hv: 1 }, '⛔ 교재만 — 보기 칸을 안 넣었다(뒤로가 학생 창으로 나간다)');
  R.postAs({ onf: 'hwbookView', v: 'side' }, inner);
  assert.strictEqual(R.calls.filter((c) => /"hv":1/.test(c)).length, 1, '⛔ 교재만 ↔ 옆에 사이에 보기 칸을 또 쌓았다');
  got.length = 0;
  R.g.history.state = { onfHw: 1, n: 0, lg: 1 }; R.pop();   // 뒤로 — 보기 칸 빠짐
  assert.ok(!box.removed && box.style.visibility === '' && box.style.right === '0px', '⛔ 뒤로 = 사진만이 아니다(판이 닫혔거나 교재가 남았다)');
  assert.deepStrictEqual(got.map((m) => m.onf), ['hwbookView'], '⛔ 사진만으로 돌아갔는데 판에 안 알렸다(또는 벌써 물었다)');
  R.g.history.state = { onfHw: 1, n: 0 }; R.pop();   // 다시 뒤로 — 물음 칸 빠짐
  assert.ok(!box.removed, '⛔ 물음 칸이 빠졌는데 판을 닫았다(묻지 않고 나갔다)');
  assert.deepStrictEqual(got.slice(-1).map((m) => m.onf), ['hwLeaveAsk'], '⛔ 「홈으로 나갈까요?」 를 판에 안 물었다');
  R.postAs({ onf: 'hwLeaveKeep' }, inner);
  assert.deepStrictEqual(st(), { onfHw: 1, n: 0, lg: 1 }, '⛔ 취소 = 물음 칸 다시');
  R.g.history.state = { onfHw: 1, n: 0 }; R.pop();
  R.postAs({ onf: 'hwbookBack' }, inner);   // 확인 — ‹ 와 같은 길
  assert.ok(R.calls.includes('go:-1'), '⛔ 확인 = 남은 판 칸 하나 걷기');
  R.g.history.state = null; R.pop();
  assert.ok(box.removed, '⛔ 확인 뒤 판이 안 닫혔다');
  // 교재 ✕(bookClose) = 사진만 — 보기 칸을 코드로 걷는다
  const R2 = boot({ onf_id_tok: odk() }), me2 = { parent: R2.els.app.contentWindow, postMessage() {} }; R2.knockAs(me2); R2.postAs({ onf: 'hwbook', t: 'Tok_1' }, me2);
  const in2 = { parent: { parent: R2.created.filter((e) => e.tag === 'iframe')[0].contentWindow }, postMessage() {} }; R2.postAs({ onf: 'auth-please' }, in2);
  const ce2 = R2.g.document.createElement; R2.g.document.createElement = (tag) => { const e = ce2(tag); e.style.setProperty = (k, v) => { e.style[k] = v; }; e.blur = () => {}; return e; };
  R2.g.ONF = Object.assign({}, R2.g.ONF || {}, { api: { EXEC: R2.g.EXEC } });
  R2.postAs({ onf: 'hwbookView', v: 'book', href: 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILEaaaaaaaa01&sheetName=E3' }, in2);
  const n0 = R2.calls.filter((c) => c === 'back').length;
  R2.postAs({ onf: 'hwbookView', v: 'photo' }, in2);
  assert.strictEqual(R2.calls.filter((c) => c === 'back').length, n0 + 1, '⛔ 사진만으로 돌아가면서 보기 칸을 안 걷었다(뒤로가 한 번 헛돈다)');
});
t('👆 손짓 밖이면 과제 판 뒤로 칸을 미룬다(Peter 2026-10-31 아이패드 「뒤로 = 홈페이지가 통째로 닫혀 크롬 첫 화면」 · WebKit 은 손짓 없이 쌓은 칸 + 앞 칸 하나를 건너뛴다) — isActive 거짓이면 안 쌓고 · 판 hwTap(손 뗌) 때 쌓는다 · 그때도 손짓 밖이면 또 기다린다 · 손짓 안이면 종전대로 바로 · userActivation 없는 브라우저도 바로 · 기다리는 채 뒤로 = 판 닫기 + 홈도 한 칸', () => {
  const mk = (ua) => { const R = boot({ onf_id_tok: odk() }), homeGot = []; if (ua !== undefined) R.g.navigator = Object.assign({}, R.g.navigator, { userActivation: ua }); const me = { parent: R.els.app.contentWindow, postMessage: (m) => homeGot.push(m) }; R.knockAs(me); R.postAs({ onf: 'hwbook', t: 'Tok_1' }, me);
    const fr = R.created.filter((e) => e.tag === 'iframe')[0], inner = { parent: { parent: fr.contentWindow }, postMessage() {} }; R.postAs({ onf: 'auth-please' }, inner); return { R, inner, homeGot }; };
  const ua = { isActive: false }, { R, inner } = mk(ua), st = () => JSON.parse(JSON.stringify(R.g.history.state));
  assert.ok(!(R.g.history.state && R.g.history.state.onfHw) && R.g.hwHistWait === true, '⛔ 손짓 밖인데 칸을 쌓았다(뒤로에서 건너뛰어져 사이트 밖으로 나간다)');
  R.postAs({ onf: 'hwTap' }, inner);
  assert.ok(!(R.g.history.state && R.g.history.state.onfHw), '⛔ hwTap 이 왔지만 아직 손짓 밖인데 쌓았다');
  ua.isActive = true; R.postAs({ onf: 'hwTap' }, inner);
  assert.deepStrictEqual(st(), { onfHw: 1, n: 0, lg: 1 }, '⛔ 판을 만진 손짓 안에서 칸을 안 쌓았다');
  assert.strictEqual(R.g.hwHistWait, false);
  const n1 = R.calls.filter((c) => /push/.test(c)).length; R.postAs({ onf: 'hwTap' }, inner);
  assert.strictEqual(R.calls.filter((c) => /push/.test(c)).length, n1, '⛔ 이미 쌓았는데 hwTap 마다 또 쌓았다');
  //   손짓 안 = 바로 · userActivation 없음 = 바로
  [{ isActive: true }, null].forEach((u) => { const { R: Q } = mk(u === null ? undefined : u); assert.ok(Q.g.history.state && Q.g.history.state.onfHw && Q.g.hwHistWait === false, '⛔ 손짓 안(또는 옛 브라우저)인데 칸을 미뤘다 ' + JSON.stringify(u)); });
  //   기다리는 채 뒤로 = 판 닫기 · 홈에 뒤로를 넘긴다(hwSkip 거짓)
  //   🟠2·🟡5 — 판이 저절로 켠 교재(손짓 밖)는 보기 칸도 미루고 · 교재 액자만 만져도(hwTap) 판 칸·물음 칸·보기 칸을 한 번에 맞춘다
  { const u2 = { isActive: false }, { R: V, inner: vi } = mk(u2);
    const ce = V.g.document.createElement; V.g.document.createElement = (tag) => { const e = ce(tag); e.style.setProperty = (k, v) => { e.style[k] = v; }; e.blur = () => {}; e.focus = () => {}; return e; };
    V.g.ONF = Object.assign({}, V.g.ONF || {}, { api: { EXEC: V.g.EXEC } });
    V.postAs({ onf: 'hwbookView', v: 'book', href: 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILEaaaaaaaa01&sheetName=E3' }, vi);
    assert.ok(!(V.g.history.state && V.g.history.state.onfHw) && V.g.hwHistWait, '⛔ 손짓 밖 보기 바꿈에 칸을 쌓았다');
    const bkFr = V.created.filter((e) => e.tag === 'iframe').slice(-1)[0], bkWin = { parent: null, postMessage() {} }; bkFr.contentWindow = bkWin;
    u2.isActive = true; V.postAs({ onf: 'hwTap' }, bkWin);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(V.g.history.state)), { onfHw: 1, n: 0, lg: 1, hv: 1 }, '⛔ 교재 액자 hwTap 에 판 칸·물음 칸·보기 칸을 맞추지 않았다(뒤로 한 번에 사진 + 「나갈까요?」 가 같이 온다)');
    assert.strictEqual(V.g.hwHistWait, false); }
  //   판 칸은 손짓 안에서 쌓였는데 나중(손짓 10초 밖)에 판이 저절로 교재를 켜면 — 보기 칸만 미뤘다가 다음 손짓에
  { const u3 = { isActive: true }, { R: Y, inner: yi } = mk(u3);
    const ce = Y.g.document.createElement; Y.g.document.createElement = (tag) => { const e = ce(tag); e.style.setProperty = (k, v) => { e.style[k] = v; }; e.blur = () => {}; e.focus = () => {}; return e; };
    Y.g.ONF = Object.assign({}, Y.g.ONF || {}, { api: { EXEC: Y.g.EXEC } });
    u3.isActive = false; Y.postAs({ onf: 'hwbookView', v: 'side', href: 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILEaaaaaaaa01&sheetName=E3' }, yi);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(Y.g.history.state)), { onfHw: 1, n: 0, lg: 1 }, '⛔ 손짓 밖에 보기 칸을 쌓았다(WebKit 이 찍어 뒤로에서 건너뛴다)');
    u3.isActive = true; Y.postAs({ onf: 'hwTap' }, yi);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(Y.g.history.state)), { onfHw: 1, n: 0, lg: 1, hv: 1 }, '⛔ 다음 손짓에 미룬 보기 칸을 안 쌓았다'); }
  //   보기 칸만 미룬 채 「나갈까요?」(물음 칸 빠짐) 중 손짓 — 물음 칸 없는 판 칸 위에 보기 칸을 쌓지 않는다(쌓으면 hwHistUp 3칸 → go(-3) 이 학생 창 칸까지 · 전수 검수 🟠2)
  { const u4 = { isActive: true }, { R: Z, inner: zi } = mk(u4);
    const ce = Z.g.document.createElement; Z.g.document.createElement = (tag) => { const e = ce(tag); e.style.setProperty = (k, v) => { e.style[k] = v; }; e.blur = () => {}; e.focus = () => {}; return e; };
    Z.g.ONF = Object.assign({}, Z.g.ONF || {}, { api: { EXEC: Z.g.EXEC } });
    u4.isActive = false; Z.postAs({ onf: 'hwbookView', v: 'side', href: 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILEaaaaaaaa01&sheetName=E3' }, zi);
    Z.g.history.state = { onfHw: 1, n: 0 }; Z.pop();   // 스와이프 뒤로 — 물음 칸 빠짐(「나갈까요?」)
    u4.isActive = true; Z.postAs({ onf: 'hwTap' }, zi);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(Z.g.history.state)), { onfHw: 1, n: 0 }, '⛔ 물음 칸 없는 판 칸 위에 보기 칸을 쌓았다(칸 수 어긋남)');
    assert.strictEqual(Z.g.hwHvWait, false); assert.strictEqual(Z.g.hwHistWait, false, '⛔ 판 칸은 쌓여 있는데 「판 칸 미룸」 으로 남았다(뒤로가 홈에 엉뚱한 hist-pop)'); }
  //   판 칸을 미룬 채 손짓 안에서 바로 보기를 바꾸면(hwTap 보다 보기 말이 먼저) — 판 칸 → 보기 칸 차례로
  { const u5 = { isActive: false }, { R: X, inner: xi } = mk(u5);
    const ce = X.g.document.createElement; X.g.document.createElement = (tag) => { const e = ce(tag); e.style.setProperty = (k, v) => { e.style[k] = v; }; e.blur = () => {}; e.focus = () => {}; return e; };
    X.g.ONF = Object.assign({}, X.g.ONF || {}, { api: { EXEC: X.g.EXEC } });
    u5.isActive = true; X.postAs({ onf: 'hwbookView', v: 'book', href: 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILEaaaaaaaa01&sheetName=E3' }, xi);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(X.g.history.state)), { onfHw: 1, n: 0, lg: 1, hv: 1 }, '⛔ 판 칸을 미룬 채 손짓 안 보기 바꿈 — 칸을 차례로 안 쌓았다'); }
  const { R: W, homeGot: wg } = mk({ isActive: false }); W.g.history.state = null; W.pop();
  assert.ok(W.created.find((e) => e.className === 'onf-hwbox').removed && W.g.hwHistWait === false, '⛔ 미룬 채 뒤로 — 판이 안 닫혔다');
  assert.ok(wg.some((m) => m.onf === 'hist-pop'), '⛔ 미룬 채 뒤로는 홈 칸을 뺐는데 홈에 「뒤로」 를 안 넘겼다(홈 칸 수가 어긋난다)');
});
t('👆 기록 칸 줄 — 진짜 뒤로(브라우저)가 오면 줄에 남은 칸을 버린다(그 칸들은 아래 칸보다 위였다) · 줄이 남은 채 과제 판을 열면 과제 판 칸도 미룬다(차례) · 손짓에 줄 → 과제 판 칸 차례로', () => {
  const R = boot({ onf_id_tok: odk() }), ua = { isActive: false }; R.g.navigator = Object.assign({}, R.g.navigator, { userActivation: ua });
  const me = { parent: R.els.app.contentWindow, postMessage() {} }; R.knockAs(me);
  R.postAs({ onf: 'hist', op: 'push', id: 'abc1', state: { a: 1 } }, me);
  assert.strictEqual(R.g.histQ.length, 1, '전제: 손짓 밖 홈 칸은 줄로');
  R.g.history.state = null; R.pop();
  assert.strictEqual(R.g.histQ.length, 0, '⛔ 진짜 뒤로 뒤에도 줄 칸이 남았다(다음 손짓에 죽은 칸을 쌓는다)');
  R.postAs({ onf: 'hist', op: 'push', id: 'abc2', state: { a: 2 } }, me);
  ua.isActive = true;   // 손짓 안이지만 줄이 남았다 — 과제 판 칸이 줄을 앞지르면 안 된다 → hwHistPush 가 줄부터 쌓는다
  R.postAs({ onf: 'hwbook', t: 'Tok_1' }, me);
  assert.strictEqual(R.g.histQ.length, 0, '⛔ 과제 판 열기(손짓 안)가 줄을 먼저 안 쌓았다');
  assert.ok(R.g.history.state && R.g.history.state.onfHw && !R.g.hwHistWait, '⛔ 줄을 쌓은 뒤 과제 판 칸을 안 쌓았다');
});
t('📱 왼쪽 끝 쓸기 = 앱 뒤로(Peter 2026-10-25 ④⑦ · onf-edge) — 안쪽 노크(ask)에 edge-on · back 은 맨 위가 우리 칸일 때만 코드로 뒤로 · 바닥·남의 출처는 아무것도 안 함', () => {
  const R = boot({ onf_id_tok: odk() }), got = [], src = { parent: vm.runInContext('window', R.g), postMessage: (m, o) => got.push([m, o]) };   // 우리 껍데기 바로 아래 액자
  R.postAs({ onf: 'edge', op: 'ask' }, { parent: null, postMessage: (m, o) => got.push([m, o]) });
  assert.strictEqual(got.length, 0, '⛔ 우리 액자 밖 창(같은 출처 팝업)의 노크에 답했다(2026-10-31 전수 검수)');
  R.postAs({ onf: 'edge', op: 'ask' }, src);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(got)), [[{ onf: 'edge-on' }, KORIGIN]], '⛔ 안쪽 노크에 edge-on 으로 답하지 않았다');
  R.postAs({ onf: 'edge', op: 'ask' }, src, 'https://evil.example');
  assert.strictEqual(got.length, 1, '⛔ 남의 출처 노크에 답했다');
  const backs = () => R.calls.filter((c) => c === 'back').length;
  R.g.history.state = null; R.postAs({ onf: 'edge', op: 'back' }, src);
  assert.strictEqual(backs(), 0, '⛔ 바닥(홈)에서 쓸었는데 뒤로 갔다(앱 밖으로 나간다)');
  for (const s of [{ onfHist: 'h1', n: 1 }, { onfBook: 'k', n: 0, bd: 1 }, { onfHw: 1, n: 0, lg: 1 }]) { R.g.history.state = s; R.postAs({ onf: 'edge', op: 'back' }, src); }
  assert.strictEqual(backs(), 3, '⛔ 홈 칸·판 칸·과제 판 칸이 맨 위인데 쓸기가 뒤로를 안 했다');
  R.g.history.state = { onfHist: 'h1', n: 1 }; R.postAs({ onf: 'edge', op: 'back' }, src, 'https://evil.example');
  assert.strictEqual(backs(), 3, '⛔ 남의 출처 쓸기에 뒤로 갔다');
});

t('🖥️ 과제 판 확장 창(mode=hwext) — 안쪽이 extBook 으로 교재 주소를 주면 시트만 교재 칸(ext=1)을 겹친다 · 빈 주소 = 숨김 · 같은 주소는 다시 안 읽음 · 남의 창·다른 화면·남의 주소는 무시', () => {
  const BOOK = 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILE1234567&sheetName=E2&ttok=TT&tas=Peter';
  const R = boot({ onf_id_tok: odk() }, { search: '?mode=hwext&t=Tok_1&s=h0123456789abcdef0123&ext=1' }), me = { parent: R.els.app.contentWindow, postMessage() {} }, other = { parent: R.els.app.contentWindow, postMessage() {} };
  R.knockAs(me);
  R.g.ONF = Object.assign({}, R.g.ONF || {}, { api: { EXEC: R.g.EXEC } }); if (R.g.window && R.g.window !== R.g) R.g.window.ONF = R.g.ONF;   // teacherBookSrc 가 쓰는 exec 주소(onf-api.js 몫)
  const frames = () => R.created.filter((e) => e.tag === 'iframe'), box = () => R.created.find((e) => e.className === 'onf-extbk');
  R.postAs({ onf: 'extBook', href: BOOK }, other);
  R.postAs({ onf: 'extBook', href: 'https://evil.example/?mode=share&t=Tok_1&fileId=F' }, me);
  assert.equal(frames().length, 0, '⛔ 노크한 창이 아닌 창·남의 주소로 교재 칸을 열었다');
  R.postAs({ onf: 'extBook', href: BOOK }, me);
  assert.equal(frames().length, 1, '⛔ 교재 칸이 없다');
  const src = String(frames()[0].src || '');
  assert.ok(/[?&]ext=1(&|$)/.test(src) && /[?&]fileId=FILE1234567/.test(src) && /[?&]ttok=TT/.test(src), '⛔ 시트만(ext=1) 선생님 교재가 아니다: ' + src);
  R.postAs({ onf: 'extBook', href: '' }, me); assert.equal(box().style.display, 'none', '⛔ 과제 판으로 돌아왔는데 교재 칸이 덮고 있다');
  R.postAs({ onf: 'extBook', href: BOOK }, me); assert.equal(frames().length, 1); assert.equal(box().style.display, '', '⛔ 다시 교재로 갔는데 안 보인다');
  const H = boot({ onf_id_tok: odk() }, { search: '?mode=hwbook&t=Tok_1' }), me2 = { parent: H.els.app.contentWindow, postMessage() {} };
  H.g.ONF = Object.assign({}, H.g.ONF || {}, { api: { EXEC: H.g.EXEC } }); if (H.g.window && H.g.window !== H.g) H.g.window.ONF = H.g.ONF;
  H.knockAs(me2); H.postAs({ onf: 'extBook', href: BOOK }, me2);
  assert.equal(H.created.filter((e) => e.tag === 'iframe').length, 0, '⛔ 확장 창이 아닌 화면이 교재 칸을 열었다');
});

t('⚡ 확장 창 옆 교재 미리(extBookPre · 2026-11-14) — 숨겨 미리 읽고(자리는 잡고 안 보임 = visibility) · 교재로 넘어가면(extBook 같은 주소) 다시 안 읽고 보이기만 · 보이는 칸은 미리 띄우기가 안 건드림 · 남의 창 무시', () => {
  const B1 = 'https://class.ownify.co.kr/?mode=share&t=Tok_1&fileId=FILE1234567&sheetName=E2&ttok=TT&tas=Peter', B2 = B1.replace('E2', 'E3');
  const R = boot({ onf_id_tok: odk() }, { search: '?mode=hwext&t=Tok_1&s=h0123456789abcdef0123&ext=1' }), me = { parent: R.els.app.contentWindow, postMessage() {} }, other = { parent: R.els.app.contentWindow, postMessage() {} };
  R.knockAs(me);
  R.g.ONF = Object.assign({}, R.g.ONF || {}, { api: { EXEC: R.g.EXEC } }); if (R.g.window && R.g.window !== R.g) R.g.window.ONF = R.g.ONF;
  const frames = () => R.created.filter((e) => e.tag === 'iframe'), box = () => R.created.find((e) => e.className === 'onf-extbk'), seen = (b) => b.style.display !== 'none' && b.style.visibility !== 'hidden';
  R.postAs({ onf: 'extBookPre', href: B1 }, other); assert.equal(frames().length, 0, '⛔ 남의 창 말로 미리 띄웠다');
  R.postAs({ onf: 'extBookPre', href: B1 }, me);
  assert.equal(frames().length, 1, '⛔ 미리 안 읽었다'); const src0 = String(frames()[0].src || '');
  assert.ok(/[?&]ext=1(&|$)/.test(src0), '⛔ 시트만(ext=1) 아님: ' + src0);
  assert.equal(seen(box()), false, '⛔ 미리 띄운 교재 칸이 과제 판을 덮는다'); assert.notEqual(box().style.display, 'none', '⛔ display:none — 교재가 크기 0 으로 그려진다');
  R.postAs({ onf: 'extBook', href: B1 }, me);
  assert.equal(frames().length, 1); assert.equal(String(frames()[0].src || ''), src0, '⛔ 교재로 넘어갈 때 다시 읽었다'); assert.equal(seen(box()), true, '⛔ 교재로 넘어갔는데 안 보인다');
  R.postAs({ onf: 'extBookPre', href: B2 }, me); assert.equal(seen(box()), true, '⛔ 보이는 교재 칸을 미리 띄우기가 숨겼다'); assert.equal(String(frames()[0].src || ''), src0, '⛔ 보이는 교재 칸을 미리 띄우기가 갈아 끼웠다');
  R.postAs({ onf: 'extBook', href: '' }, me); assert.equal(box().style.display, 'none');
  R.postAs({ onf: 'extBookPre', href: B1 }, me); assert.equal(seen(box()), false, '⛔ 과제 판으로 돌아온 뒤 미리 띄우기가 교재 칸을 보였다');
});

console.log(`\n${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);

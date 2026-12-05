/* 🔄 새 코드 알아채기(2026-11-14 Peter 「새로 배포한 코드는 새로 고침을 안 눌러도」) — assets/onf-frame.js verWatch + 두 껍데기 배선.
   잰다: ① 처음 값 = 기준(바뀜 아님) ② 정적 판 도장(v.json)·껍데기 ETag 가 바뀌면 onNew 한 번 ③ 보이는 동안엔 절대 onBack(다시 읽기) 안 함
        ④ 30초 넘게 숨었다 돌아올 때만 onBack + clog reopen:ver ⑤ 못 읽은 칸(망·404)은 바뀜이 아님 ⑥ 남의 출처 script 는 안 묻는다 ⑦ fetch 없는 창은 아무것도 안 함
        ⑧ 배선 — 학생 mount·선생님 mount: onNew = 숨긴 판만 bookRetire(+ 선생님 미리 띄운 과제 판 hwClose) · onBack = 보이는 판 rsSave → location.reload
   실행: node test/ver-reload.test.js */
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const FSRC = fs.readFileSync(path.join(ROOT, 'assets', 'onf-frame.js'), 'utf8'), TSRC = fs.readFileSync(path.join(ROOT, 'teacher', 'index.html'), 'utf8');
let pass = 0, fail = 0;
const T = [];
const t = (n, f) => T.push([n, f]);
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };

/** onf-frame.js 를 vm 에 — fetch 는 표(srv)에서 답한다 · 시계·숨김·5분 틱은 손으로 민다 */
function setup(o) {
  o = o || {};
  const srv = { 'https://app.ownify.co.kr/v.json': { ok: true, v: 'A' }, 'https://class.ownify.co.kr/teacher/': { ok: true, etag: '"p1"' }, 'https://class.ownify.co.kr/assets/onf-frame.js': { ok: true, etag: 'W/"f1"' } };
  const asked = [], beacons = [], ticks = [], vis = [], ML = [], TO = [];
  //   🔒 판 액자(2026-11-14 검토) — 다시 읽기 전에 {onf:'canReload'} 를 묻는다 · 답 = o.busy(기본 false) · o.mute = 답 없음(옛 판) · o.frames 로 갈아 끼움
  //   ⛔ 진짜 꼴(2026-11-14 재검토): 홈·교재 판 액자는 붙인 뒤 contentWindow.location.replace 로 열어 src 속성이 **빈 채**다 · 구글 로그인 단추만 src 를 단다
  const mkFr = (src, ans) => { const w = { postMessage: (m, org) => { w.asked = (w.asked || 0) + 1; w.org = org; if (ans === 'mute') return; ML.slice().forEach((f) => f({ data: { onf: 'canReloadAns', id: m.id, busy: typeof ans === 'function' ? ans() : !!ans }, source: w })); } }; return { getAttribute: (k) => (k === 'src' ? src : null), contentWindow: w }; };
  const frames = o.frames || [mkFr('', () => !!o.busy), mkFr('', () => !!o.busy2), mkFr('https://accounts.google.com/gsi/button?x=1', 'mute')];
  const doc = { hidden: false, addEventListener(k, f) { if (k === 'visibilitychange') vis.push(f); }, documentElement: { setAttribute() {} },
    querySelectorAll: (q) => (q === 'iframe' ? frames : [{ src: 'https://class.ownify.co.kr/assets/onf-frame.js' }, { src: 'https://accounts.google.com/gsi/client' }, { href: 'https://class.ownify.co.kr/assets/onf-frame.js' }]) };
  const g = { URL, document: doc, location: { origin: 'https://class.ownify.co.kr', pathname: '/teacher/', search: o.search || '', href: 'https://class.ownify.co.kr/teacher/' },
    navigator: { userAgent: 'node', sendBeacon: (u, b) => { beacons.push([u, JSON.parse(b)]); return true; } }, localStorage: null, sessionStorage: null,
    addEventListener(k, f) { if (k === 'message') ML.push(f); }, removeEventListener(k, f) { const i = ML.indexOf(f); if (i >= 0) ML.splice(i, 1); },
    setTimeout(f) { TO.push(f); return TO.length; }, clearTimeout(i) { TO[i - 1] = null; }, Promise, JSON, Array, String };
  g.T = 1.7e12; g.Date = { now: () => g.T };
  if (!o.noFetch) {
    g.fetch = (u, opt) => {
      asked.push([u, (opt && opt.method) || 'GET']);
      const r = srv[u];
      if (!r || r.err) return Promise.reject(new Error('net'));
      return Promise.resolve({ ok: r.ok, headers: { get: (k) => (k === 'etag' ? r.etag || null : null) }, json: () => Promise.resolve({ v: r.v }) });
    };
  }
  g.setInterval = (f, ms) => { ticks.push([f, ms]); return ticks.length; };
  g.window = g; vm.createContext(g);
  vm.runInContext(FSRC, g, { filename: 'onf-frame.js' });
  const calls = { nw: 0, back: 0 };
  g.ONF.frame.verWatch('/teacher/', () => calls.nw++, () => { calls.back++; return o.backRet; });
  const hide = (ms) => { doc.hidden = true; vis.forEach((f) => f()); g.T += ms; doc.hidden = false; vis.forEach((f) => f()); };
  return { g, srv, asked, beacons, ticks, calls, hide, frames, mkFr, o, tick: () => ticks.forEach((x) => x[0]()), timeout: () => TO.splice(0).forEach((f) => f && f()) };
}

console.log('[🔄 새 코드 알아채기 — verWatch]');
t('처음 값은 기준(바뀜 아님) · 같은 값 5분 틱·30초 넘게 숨었다 와도 아무 일 없음 · 5분 틱 · 남의 출처 script(구글 로그인)는 안 묻고 같은 파일은 한 번만', async () => {
  const s = setup(); await flush();
  assert.deepStrictEqual(s.asked.map((x) => x.join(' ')), ['https://app.ownify.co.kr/v.json GET', 'https://class.ownify.co.kr/teacher/ HEAD', 'https://class.ownify.co.kr/assets/onf-frame.js HEAD'], '⛔ 묻는 곳: ' + JSON.stringify(s.asked));
  assert.strictEqual(s.ticks.length, 1); assert.strictEqual(s.ticks[0][1], 5 * 60 * 1000, '⛔ 틱이 5분이 아니다');
  s.tick(); await flush(); s.hide(60000); await flush();
  assert.deepStrictEqual(s.calls, { nw: 0, back: 0 }, '⛔ 안 바뀌었는데 움직였다');
});
t('정적 판 도장이 바뀌면 onNew 한 번 · 보이는 동안엔 다시 안 읽는다 · 29초 숨김도 안 읽는다 · 31초 숨었다 오면 다시 읽고 clog reopen:ver(값 없음)', async () => {
  const s = setup(); await flush();
  s.srv['https://app.ownify.co.kr/v.json'].v = 'B';
  s.tick(); await flush();
  assert.deepStrictEqual(s.calls, { nw: 1, back: 0 }, '⛔ 바뀜에 onNew 한 번 · 보이는 중 다시 읽기 0 이어야: ' + JSON.stringify(s.calls));
  s.tick(); await flush(); s.hide(29000); await flush();
  assert.deepStrictEqual(s.calls, { nw: 1, back: 0 }, '⛔ 보이는 중·짧게 숨김에 다시 읽었거나 onNew 를 또 불렀다: ' + JSON.stringify(s.calls));
  s.hide(31000); await flush();
  assert.strictEqual(s.calls.back, 1, '⛔ 30초 넘게 숨었다 왔는데 다시 안 읽었다');
  assert.ok(s.beacons.length === 1 && s.beacons[0][1][0].c === 'reopen:ver' && /\/clog$/.test(s.beacons[0][0]), '⛔ clog 줄: ' + JSON.stringify(s.beacons));
});
t('숨은 동안 배포 — 31초 뒤 돌아온 그 순간 처음 알아도 onNew 뒤 바로 다시 읽는다', async () => {
  const s = setup(); await flush();
  s.srv['https://app.ownify.co.kr/v.json'].v = 'B';
  s.hide(120000); await flush();
  assert.deepStrictEqual(s.calls, { nw: 1, back: 1 }, '⛔ ' + JSON.stringify(s.calls));
});
t('껍데기(Vercel) ETag 가 바뀌어도 새 코드 · W/ 앞붙이만 다른 것은 같은 값', async () => {
  const s = setup(); await flush();
  s.srv['https://class.ownify.co.kr/assets/onf-frame.js'].etag = '"f1"'; s.tick(); await flush();
  assert.strictEqual(s.calls.nw, 0, '⛔ W/ 만 다른 ETag 를 바뀜으로 셌다');
  s.srv['https://class.ownify.co.kr/teacher/'].etag = '"p2"'; s.tick(); await flush();
  assert.strictEqual(s.calls.nw, 1, '⛔ 껍데기 페이지 ETag 바뀜을 못 알아챘다');
});
t('못 읽은 칸(망 끊김 · 404 · 도장 없음)은 바뀜이 아니다 · 나중에 처음 읽힌 값은 기준', async () => {
  const s = setup({}); s.srv['https://app.ownify.co.kr/v.json'] = { ok: false }; await flush();
  s.srv['https://class.ownify.co.kr/teacher/'].err = true; s.tick(); await flush();
  s.srv['https://app.ownify.co.kr/v.json'] = { ok: true, v: 'A' }; s.tick(); await flush();
  s.srv['https://class.ownify.co.kr/teacher/'].err = false; s.tick(); await flush();
  assert.strictEqual(s.calls.nw, 0, '⛔ 못 읽은 칸·처음 생긴 도장을 바뀜으로 셌다');
  s.srv['https://app.ownify.co.kr/v.json'].v = 'B'; s.tick(); await flush();
  assert.strictEqual(s.calls.nw, 1, '⛔ 나중에 생긴 도장을 기준으로 안 잡았다');
});
t('🔒 판이 바쁘면(쓰던 메모·안 보낸 글) 안 읽는다 · src 가 빈 판 액자(location.replace)에도 다 묻는다 · 구글 로그인 단추는 뺀다 · 모두 안 바쁘면 읽는다', async () => {
  const s = setup(); s.o.busy = true; await flush();
  s.srv['https://app.ownify.co.kr/v.json'].v = 'B'; s.hide(60000); await flush();
  assert.deepStrictEqual(s.calls, { nw: 1, back: 0 }, '⛔ 판이 바쁜데(쓰던 글) 다시 읽었다 — 글이 사라진다');
  assert.ok(s.frames[0].contentWindow.asked >= 1 && s.frames[1].contentWindow.asked >= 1, '⛔ src 가 빈 판 액자(location.replace 로 연 홈·교재)에 안 물었다 — 묻지도 않고 다시 읽어 초안이 사라진다');
  assert.ok(!s.frames[2].contentWindow.asked, '⛔ 구글 로그인 단추 액자에 물었다(답이 없어 영영 못 읽는다)');
  s.o.busy = false; s.o.busy2 = true; s.hide(60000); await flush();
  assert.strictEqual(s.calls.back, 0, '⛔ 둘째 판(교재)이 바쁜데 다시 읽었다');
  s.o.busy2 = false; s.hide(60000); await flush();
  assert.strictEqual(s.calls.back, 1, '⛔ 안 바빠졌는데 다시 안 읽는다');
});
t('🔒 답 없는 판(옛 판·구글 길·프린트)·시한 = 안 읽는다 · 시한 뒤 다음 돌아옴에 다시 묻는다', async () => {
  const s = setup(); s.frames[0] = s.mkFr('', 'mute'); await flush();
  s.srv['https://app.ownify.co.kr/v.json'].v = 'B'; s.hide(60000); await flush(); s.timeout(); await flush();
  assert.strictEqual(s.calls.back, 0, '⛔ 답 없는 판(옛 코드)이 있는데 다시 읽었다');
  s.frames[0] = s.mkFr('', false); s.hide(60000); await flush();
  assert.strictEqual(s.calls.back, 1, '⛔ 시한 뒤 다음 돌아옴에 다시 묻지 않는다(묻는 중 표시가 굳었다)');
  const q = setup({ frames: [] }); q.frames.push(q.mkFr('', 'mute')); await flush();   // 구글 길 액자 = 답하는 손이 없다(프린트 판·옛 판도 같다)
  q.srv['https://app.ownify.co.kr/v.json'].v = 'B'; q.hide(60000); await flush(); q.timeout(); await flush();
  assert.strictEqual(q.calls.back, 0, '⛔ 답 못 하는 액자(구글 길·프린트)가 있는데 다시 읽었다');
});
t('겹친 확인(5분 틱 + 돌아옴이 같이 날아감) — onNew·다시 읽기는 한 번씩', async () => {
  const s = setup(); await flush();
  s.srv['https://app.ownify.co.kr/v.json'].v = 'B';
  s.tick(); s.hide(60000); await flush();
  assert.deepStrictEqual(s.calls, { nw: 1, back: 1 }, '⛔ 겹친 확인이 onNew·다시 읽기를 두 번 불렀다: ' + JSON.stringify(s.calls));
});
t('onBack 이 false(선생님 구글 길 — 안 읽음)면 clog reopen:ver 를 안 남긴다(헛 기록)', async () => {
  const s = setup({ backRet: false }); await flush();
  s.srv['https://app.ownify.co.kr/v.json'].v = 'B'; s.hide(60000); await flush();
  assert.deepStrictEqual([s.calls.back, s.beacons.length], [1, 0], '⛔ 안 읽었는데 reopen:ver 를 남겼다: ' + JSON.stringify(s.beacons));
});
t('🖥️ 확장 창(주소 ext=1)은 알아채기를 아예 안 한다', async () => {
  const s = setup({ search: '?ext=1' }); await flush();
  assert.deepStrictEqual([s.asked.length, s.ticks.length], [0, 0], '⛔ 확장 창이 도장을 묻는다(큰 창과 오가기만 해도 스스로 다시 읽힌다)');
});
t('fetch 없는 창 — 아무것도 안 한다(틱도 안 건다 · 던지지 않는다)', async () => {
  const s = setup({ noFetch: true }); await flush();
  assert.deepStrictEqual([s.asked.length, s.ticks.length, s.calls.nw], [0, 0, 0]);
});

/** 배선 줄을 꺼내 가짜 판·가짜 verWatch 로 돌린다 — onNew·onBack 이 무엇을 부르나 */
function wire(src, re, extra) {
  const m = re.exec(src); assert.ok(m, '⛔ verWatch 배선 줄을 못 찾았다');
  const log = [], P = (n, parked) => ({ n, parked });
  const books = [P('a', true), P('b', false), P('c', true)];
  const g = Object.assign({ books, log, got: null, location: { reload: () => log.push('reload') },
    bookRetire: (p) => { log.push('retire ' + p.n); books.splice(books.indexOf(p), 1); },   // 진짜 bookRetire 는 판을 지울 수도 있다(bookPark → bookDrop) — 목록을 바꿔도 다 돈다
    bookShown: () => books.find((p) => !p.parked) || null, rsWinMine: () => true, rlMark: () => log.push('mark'), rsSave: (p) => log.push('rsSave ' + p.n), rsSaveNow: () => log.push('rsSaveNow') }, extra || {});
  g.window = g; g.global = g;
  g.verWatch = (page, a, b) => { g.got = { page, a, b }; };
  g.ONF = { frame: { verWatch: g.verWatch } };
  vm.createContext(g); vm.runInContext(m[0], g);
  assert.ok(g.got, '⛔ verWatch 를 안 불렀다');
  return g;
}
console.log('[🔄 배선 — 학생 mount · 선생님 mount]');
t('학생 mount — 숨긴 판만 bookRetire(보이는 판 그대로) · 돌아오면 홈만 보일 때만 rsSaveNow → reload(판이 보이면·홈 아닌 창이면 안 읽음 = 홈 튕김 지붕) · 페이지 = /index.html', async () => {
  const mi = FSRC.indexOf('  function mount(frameEl, src, opts) {'), me = FSRC.indexOf('return { _books: books, _drop: bookDrop };');
  const g = wire(FSRC.slice(mi, me), /verWatch\('\/index\.html'[^\n]*\n/, { opts: { home: true } });
  assert.strictEqual(g.got.page, '/index.html');
  g.got.a(); assert.deepStrictEqual(g.log, ['retire a', 'retire c'], '⛔ 내린 판: ' + g.log.join());
  g.log.length = 0; assert.strictEqual(g.got.b(), false, '⛔ 판이 보이는데 다시 읽으려 했다'); assert.deepStrictEqual(g.log, [], '⛔ 판이 보이는데 다시 읽었다(홈 튕김 · 2026-12-05): ' + g.log.join());
  g.books.forEach((p) => { p.parked = true; }); g.got.b(); assert.deepStrictEqual(g.log, ['rsSaveNow', 'reload'], '⛔ 홈만 보일 땐 다시 읽어야: ' + g.log.join());
  const g2 = wire(FSRC.slice(mi, me), /verWatch\('\/index\.html'[^\n]*\n/, { opts: { home: false } });
  g2.books.forEach((p) => { p.parked = true; }); assert.strictEqual(g2.got.b(), false, '⛔ 주소로 연 교재 창(홈 아님)을 다시 읽었다'); assert.deepStrictEqual(g2.log, []);
});
t('선생님 mount — 숨긴 판만 bookRetire · 미리 띄운(숨긴) 과제 판만 hwClose · 보이는 과제 판은 그대로 · 돌아오면 홈만 보일 때만 reload(교재·과제 판이 보이면 안 읽음 = 홈 튕김 지붕) · 페이지 = /teacher/', async () => {
  const mi = TSRC.indexOf('function mount() {'), me = TSRC.indexOf('\n}\n', mi);
  const re = /if \(window\.ONF && ONF\.frame && ONF\.frame\.verWatch\) ONF\.frame\.verWatch\([^\n]*\n/;
  let g = wire(TSRC.slice(mi, me), re, { hwBox: {}, hwWarmOn: true, hwClose: () => g.log.push('hwClose'), tOutLive: () => 'https://app.ownify.co.kr' });
  assert.strictEqual(g.got.page, '/teacher/');
  g.got.a(); assert.deepStrictEqual(g.log, ['retire a', 'retire c', 'hwClose'], '⛔ 내린 것: ' + g.log.join());
  g.log.length = 0; assert.strictEqual(g.got.b(), false, '⛔ 교재가 보이는데 다시 읽으려 했다'); assert.deepStrictEqual(g.log, [], '⛔ 교재가 보이는데 다시 읽었다(홈 튕김 · 2026-12-05): ' + g.log.join());
  g.books.forEach((p) => { p.parked = true; }); g.got.b(); assert.deepStrictEqual(g.log, ['mark', 'reload'], '⛔ 홈만 보일 땐 표시(rlMark) 뒤 다시 읽어야: ' + g.log.join());
  g = wire(TSRC.slice(mi, me), re, { hwBox: {}, hwWarmOn: false, hwClose: () => g.log.push('hwClose'), tOutLive: () => 'https://app.ownify.co.kr' });
  g.got.a(); assert.ok(g.log.indexOf('hwClose') < 0, '⛔ 보이는 과제 판을 닫았다');
  g.books.forEach((p) => { p.parked = true; }); g.log.length = 0; assert.strictEqual(g.got.b(), false, '⛔ 과제 판이 보이는데 다시 읽으려 했다'); assert.deepStrictEqual(g.log, [], '⛔ 과제 판이 보이는데 다시 읽었다');
  g = wire(TSRC.slice(mi, me), re, { hwBox: null, hwWarmOn: false, hwClose() {}, rsWinMine: () => false, tOutLive: () => 'https://app.ownify.co.kr' });
  g.books.forEach((p) => { p.parked = true; }); assert.strictEqual(g.got.b(), false, '⛔ 홈 아닌 창(주소로 연 과제 판 등)을 다시 읽었다'); assert.deepStrictEqual(g.log, []);
  g = wire(TSRC.slice(mi, me), re, { hwBox: {}, hwWarmOn: false, hwClose() {}, tOutLive: () => '' });
  assert.strictEqual(g.got.b(), false, '⛔ 안 읽었으면 false 를 돌려야 한다(헛 reopen:ver 기록)'); assert.deepStrictEqual(g.log, [], '⛔ 정적 선생님 홈이 아닌데(구글 길 · 다시 읽으면 로그인에서 멈출 수 있다) 다시 읽었다');
});

console.log('[🔭 기록 없이 다시 읽힘 — 두 껍데기 한 벌 onf-frame.js rlLost · 2026-12-05]');
/** onf-frame.js 의 RL_KEY·rlMark·reopen·rlLost 줄만 꺼내 가짜 저장소·navigation 꼴로 돌린다 — 무엇을 clog 하나 */
const FRAME = fs.readFileSync(path.join(__dirname, '..', 'assets', 'onf-frame.js'), 'utf8');
function lost(o) {
  const a = FRAME.indexOf("  var RL_KEY = 'onfRlAt';"), b = FRAME.indexOf('\n  }\n', FRAME.indexOf('  function rlLost(rsKey) {')) + 5;
  assert.ok(a > 0 && b > a, '⛔ rlLost 줄을 못 찾았다');
  const ss = Object.assign({}, o.ss), logs = [];
  const g = { Date: { now: () => 1e12 }, Number, String,
    sessionStorage: { getItem: (k) => (k in ss ? ss[k] : null), setItem: (k, v) => { ss[k] = String(v); }, removeItem: (k) => { delete ss[k]; } },
    performance: { getEntriesByType: () => [{ type: o.nav }] }, navigator: { standalone: !!o.app }, matchMedia: () => ({ matches: false }) };
  g.global = g; g.whoBeacon = (row, now) => logs.push(row.c.replace(/^reopen:/, '') + (now ? '' : '(기다림)'));
  vm.createContext(g); vm.runInContext(FRAME.slice(a, b), g); g.rlLost(o.key || 'onfThOpenBook');
  return { logs, ss, g };
}
t('판을 연 채(RS 남음) 표시 없이 다시 떴다 = reopen:lost-<꼴>-<앱|탭> 한 줄 · 우리가 15초 안에 부른 다시 읽기·판 없는 홈은 안 센다 · 표시는 남기지 않는다', () => {
  let r = lost({ ss: { onfThOpenBook: '{}' }, nav: 'reload', app: true });
  assert.deepStrictEqual(r.logs, ['lost-r-a'], '⛔ 홈 화면 앱 다시 읽힘: ' + r.logs); assert.ok(!('onfRlAt' in r.ss), '⛔ 표시가 남았다(다음 다시 읽힘을 가린다)');
  assert.deepStrictEqual(lost({ ss: { onfThOpenBook: '{}' }, nav: 'navigate' }).logs, ['lost-n-t']);
  assert.deepStrictEqual(lost({ ss: { onfThOpenBook: '{}' }, nav: 'back_forward' }).logs, ['lost-b-t']);
  assert.deepStrictEqual(lost({ ss: { onfThOpenBook: '{}', onfRlAt: String(1e12 - 3000) }, nav: 'reload' }).logs, [], '⛔ 우리가 부른 다시 읽기를 셌다');
  assert.deepStrictEqual(lost({ ss: { onfThOpenBook: '{}', onfRlAt: String(1e12 - 60000) }, nav: 'reload' }).logs, ['lost-r-t'], '⛔ 낡은 표시가 다시 읽힘을 가렸다');
  assert.deepStrictEqual(lost({ ss: {}, nav: 'reload' }).logs, [], '⛔ 판 없는 홈 다시 읽기를 셌다');
  assert.deepStrictEqual(lost({ key: 'onfOpenBook', ss: { onfOpenBook: '{}' }, nav: 'reload' }).logs, ['lost-r-t'], '⛔ 학생 판 기억 열쇠로는 안 센다');
  //   reopen = 표시 + 한 줄(지문 안 기다림 — 곧 다시 읽힌다) · 꼴이 이상한 까닭은 표시만
  r = lost({ ss: {}, nav: 'reload' }); r.logs.length = 0; r.g.reopen('pull'); r.g.reopen('<x>');
  assert.deepStrictEqual(r.logs, ['pull'], '⛔ reopen 줄이 틀렸다(또는 지문을 기다린다)'); assert.ok('onfRlAt' in r.ss, '⛔ reopen 이 표시를 안 남겼다');
});
t('whoBeacon now — 누구 지문을 기다리는 중이어도 곧 다시 읽힐 줄(reopen·lost)은 바로 간다 · 보통 줄은 지문을 기다려 붙인다', async () => {
  const a = FRAME.indexOf('  function whoBeacon(row, now) {'), b = FRAME.indexOf('\n  }\n', a) + 5;
  assert.ok(a > 0, '⛔ whoBeacon 을 못 찾았다');
  let done; const sent = [], g = { JSON, who: { b: '', r: '', p: new Promise((ok) => { done = ok; }) }, devOf: () => 'ipad', wBase: () => 'https://w' };
  g.global = { navigator: { sendBeacon: (u, x) => { sent.push(JSON.parse(x)[0]); return true; } } };
  vm.createContext(g); vm.runInContext(FRAME.slice(a, b), g);
  g.whoBeacon({ c: 'reopen:pull' }, true); g.whoBeacon({ c: 'perf' });
  assert.deepStrictEqual(sent.map((r) => r.c), ['reopen:pull'], '⛔ 곧 다시 읽힐 줄이 지문을 기다린다(다시 읽히면 잃는다) — 또는 보통 줄이 안 기다렸다');
  g.who.b = 'abc'; g.who.r = 'S'; done(); await new Promise((ok) => setImmediate(ok));
  assert.deepStrictEqual(sent.map((r) => r.c + ':' + (r.b || '')), ['reopen:pull:', 'perf:abc']);
});
t('두 껍데기 배선 — 선생님 reopenLog·rlMark·rlLost = 공용 한 벌 · 학생 판 기억 열쇠 바로 뒤 rlLost · 학생 스스로 다시 읽는 자리마다 표시 · verWatch 는 읽기 전 표시', () => {
  assert.ok(/function reopenLog\(why\) \{ try \{ ONF\.frame\.reopen\(why\); \} catch \(e\) \{\} \}/.test(TSRC) && /try \{ ONF\.frame\.rlLost\(RS_KEY\); \} catch/.test(TSRC) && !/sessionStorage\.setItem\(RL_KEY/.test(TSRC), '⛔ 선생님 껍데기가 따로 센다');
  assert.ok(/    var RS_KEY = 'onfOpenBook'[^\n]*\n    rlLost\(RS_KEY\);/.test(FRAME), '⛔ 학생 껍데기가 뜰 때 rlLost 를 안 부른다');
  assert.strictEqual((FRAME.match(/rsSaveNow\(\); reopen\('pull(?:book)?'\); global\.location\.reload\(\)/g) || []).length, 2, '⛔ 학생 당겨서 새로고침이 표시 없이 다시 읽는다');
  assert.ok(!/=== 'reload'\) \{ rsSaveNow\(\); global\.location\.reload\(\)/.test(FRAME), '⛔ 표시 없는 당겨서 새로고침이 남았다');
  assert.ok(/if \(!ok\) return; rlMark\(\); if \(onBack\(\) === false\)/.test(FRAME), '⛔ verWatch 가 다시 읽기 전에 표시를 안 한다');
  assert.ok(/move = function \(\) \{ rlMark\(\); try \{ global\.location\.replace\(to\)/.test(FRAME), '⛔ 확장 창 갈아타기가 표시 없이 옮긴다');
});

(async () => {
  for (const [n, f] of T) { try { await f(); pass++; console.log('  ✅ ' + n); } catch (e) { fail++; console.log('  ❌ ' + n + '\n     ' + String(e && e.message).split('\n')[0]); } }
  console.log('\n' + pass + '개 통과, ' + fail + '개 실패'); if (fail) process.exit(1);
})();

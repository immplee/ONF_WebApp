/* ⛶ 전체 화면 대신 켜기(assets/onf-frame.js · 2026-10-29) — 액자 겹 안 교재가 {onf:'fullscreen'} 을 보내면 맨 위 껍데기가 켜고 끄고 알린다.
   왜: 교재는 액자마다 allow 가 없어 스스로 못 켠다(구글 액자는 우리가 못 단다). 이 길이 막히면 ☰ 「⛶ 전체 화면」이 조용히 아무 일도 안 한다.
   실행: node test/fullscreen.test.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function env(extra) {
  const L = {}, DL = {}, calls = [];
  const g = {};
  vm.createContext(g);
  vm.runInContext('var window = this; var localStorage = null; var location = { search: "", pathname: "/" }; var navigator = { userAgent: "node" };', g);
  g.addEventListener = (k, f) => { (L[k] = L[k] || []).push(f); };
  g.removeEventListener = () => {};
  const doc = {
    fullscreenElement: null,
    documentElement: { requestFullscreen() { calls.push('req'); doc.fullscreenElement = doc.documentElement; (DL.fullscreenchange || []).forEach((f) => f()); return Promise.resolve(); } },
    exitFullscreen() { calls.push('exit'); doc.fullscreenElement = null; (DL.fullscreenchange || []).forEach((f) => f()); return Promise.resolve(); },
    addEventListener: (k, f) => { (DL[k] = DL[k] || []).push(f); },
    createElement: () => ({ style: {}, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {} } })
  };
  g.document = doc;
  if (extra) Object.assign(g, extra);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'assets', 'onf-frame.js'), 'utf8'), g, { filename: 'onf-frame.js' });
  const W = vm.runInContext("window", g);   // 안쪽 전역(바깥 g 와 === 가 아니다)
  const frame = (parent) => { const w = { got: [], postMessage(m, o) { w.got.push([m, o]); } }; w.parent = parent; return w; };
  const send = (data, source, origin) => (L.message || []).forEach((f) => f({ data, source, origin }));
  return { g: W, doc, calls, frame, send, L };
}

let pass = 0, fail = 0;
function t(label, fn) {
  try { fn(); console.log('  ✅ ' + label); pass++; }
  catch (e) { console.log('  ❌ ' + label + '\n     ' + e.message); fail++; }
}
const last = (w) => JSON.parse(JSON.stringify(w.got.pop()));   // 안쪽 창 글은 다른 realm 객체 — 모양만 잰다
const GAS = 'https://n-abc123-0lu-script.googleusercontent.com', OUT = 'https://app.ownify.co.kr';

console.log('[⛶ 전체 화면 대신 켜기]');
t('우리 액자 안(구글 액자 겹) 교재가 켜 달라면 켜고 · 끄라면 끄고 · 물어본 창에 상태를 알린다', () => {
  const s = env(), mid = s.frame(s.g), book = s.frame(mid);
  s.send({ onf: 'fullscreen', on: true }, book, GAS);
  assert.deepStrictEqual(s.calls, ['req']);
  assert.deepStrictEqual(last(book), [{ onf: 'fsState', on: true }, GAS]);
  s.send({ onf: 'fullscreen', on: false }, book, GAS);
  assert.deepStrictEqual(s.calls, ['req', 'exit']);
  assert.deepStrictEqual(last(book), [{ onf: 'fsState', on: false }, GAS]);
});
t('정적 교재 판(app.ownify.co.kr)도 · on 없이 보내면 뒤집기', () => {
  const s = env(), book = s.frame(s.g);
  s.send({ onf: 'fullscreen' }, book, OUT);
  assert.deepStrictEqual(s.calls, ['req']);
});
t('⛔ 남의 출처 · 이 창 밖에서 온 말은 안 듣는다', () => {
  const s = env(), other = { parent: null, postMessage() {} }; other.parent = other;
  s.send({ onf: 'fullscreen', on: true }, s.frame(s.g), 'https://evil.example');
  s.send({ onf: 'fullscreen', on: true }, other, GAS);
  assert.deepStrictEqual(s.calls, []);
});
t('이미 켜져 있으면 다시 안 켜고 지금 상태만 알린다', () => {
  const s = env(), book = s.frame(s.g);
  s.send({ onf: 'fullscreen', on: true }, book, OUT); s.send({ onf: 'fullscreen', on: true }, book, OUT);
  assert.deepStrictEqual(s.calls, ['req']);
  assert.deepStrictEqual(last(book), [{ onf: 'fsState', on: true }, OUT]);
});

(async () => {
async function ta(label, fn) {
  try { await fn(); console.log('  ✅ ' + label); pass++; }
  catch (e) { console.log('  ❌ ' + label + '\n     ' + e.message); fail++; }
}
console.log('[🖥️ 모니터 알림 · 확장 창 열기]');
const EXT = 'https://script.ownify.co.kr/?fileId=F&sheetName=E1&ttok=x&ext=1';
function mon(isExt, details) {
  const SL = {}, opened = [], TO = [];
  const screen = { isExtended: isExt, addEventListener: (k, f) => { (SL[k] = SL[k] || []).push(f); } };
  const open = (u, n, f) => { const w = { u, n, f, closed: false, close() { w.closed = true; }, location: {}, focus() {} }; opened.push(w); return w; };
  const e = env({ screen, open, URL, getScreenDetails: details ? () => Promise.resolve(details) : undefined, setInterval: () => 1, clearInterval() {}, setTimeout: (f, ms) => { TO.push([f, ms]); return TO.length; }, clearTimeout() {} });
  return Object.assign(e, { screen, SL, opened, TO });
}
t('monitorHello = 지금 상태 바로 · 꽂으면(change) 알림 · 사파리처럼 모르면 can:false', () => {
  const s = mon(false), book = s.frame(s.g);
  s.send({ onf: 'monitorHello' }, book, GAS);
  assert.deepStrictEqual(last(book)[0], { onf: 'monitor', on: false, can: true, ext: false });
  s.screen.isExtended = true; s.SL.change.forEach((f) => f());
  assert.deepStrictEqual(last(book)[0], { onf: 'monitor', on: true, can: true, ext: false }, '⛔ 모니터를 꽂았는데 교재에 안 알렸다');
  const n = mon(undefined), b2 = n.frame(n.g); n.send({ onf: 'monitorHello' }, b2, GAS);
  assert.deepStrictEqual(last(b2)[0], { onf: 'monitor', on: false, can: false, ext: false });
});
await ta('extOpen — 모니터 없음 = 보통 창 · 붙음 = 그 모니터 자리·크기 · 열림 알림 · ⛔ 우리 ext 주소만', async () => {
  const s = mon(false), book = s.frame(s.g);
  s.send({ onf: 'extOpen', url: EXT }, book, GAS);
  assert.strictEqual(s.opened.length, 1); assert.ok(/width=1280,height=800/.test(s.opened[0].f));
  assert.deepStrictEqual(last(book)[0], { onf: 'extState', on: true, why: '' });
  for (const bad of ['https://evil.example/?ext=1', 'https://script.ownify.co.kr/?fileId=F', 'javascript:alert(1)']) s.send({ onf: 'extOpen', url: bad }, book, GAS);
  assert.strictEqual(s.opened.length, 1, '⛔ 남의 주소·ext 없는 주소로 창을 열었다');
  const cur = { availLeft: 0, availTop: 0, availWidth: 1440, availHeight: 900 }, mo = { availLeft: 1440, availTop: 0, availWidth: 1920, availHeight: 1080 };
  const m = mon(true, { currentScreen: cur, screens: [cur, mo] }), b2 = m.frame(m.g);
  m.send({ onf: 'extOpen', url: EXT }, b2, GAS); await new Promise((r) => setImmediate(r));
  assert.ok(/left=1440,top=0,width=1920,height=1080/.test(m.opened[0].f), '⛔ 모니터가 붙었는데 그 모니터 자리로 안 열었다: ' + m.opened[0].f);
  m.send({ onf: 'extClose' }, b2, GAS);
  assert.ok(m.opened[0].closed, '⛔ 닫기를 안 했다'); assert.deepStrictEqual(last(b2)[0], { onf: 'extState', on: false, why: '' });
});
t('창이 막히면 blocked 로 알린다(허락을 묻는 사이 손길이 식은 때)', () => {
  const s = mon(false); s.g.open = () => null; const book = s.frame(s.g);
  s.send({ onf: 'extOpen', url: EXT }, book, GAS);
  assert.deepStrictEqual(last(book)[0], { onf: 'extState', on: false, why: 'blocked' });
});
t('🖥️ 판이 떠나도 창은 남는다(extRelease) — 다음 판 monitorHello 에 ext:true · 그 판 extOpen = 같은 창을 그 주소로(새 창 0) · 10분 주인 없으면 닫음 · 남의 판은 못 놓음', () => {
  const s = mon(false), a = s.frame(s.g), b = s.frame(s.g), c = s.frame(s.g);
  s.send({ onf: 'extOpen', url: EXT }, a, GAS); assert.strictEqual(s.opened.length, 1);
  s.send({ onf: 'extRelease' }, c, GAS); s.send({ onf: 'monitorHello' }, c, GAS);
  assert.strictEqual(last(c)[0].ext, false, '⛔ 주인 아닌 판이 창을 놓았다');
  s.send({ onf: 'extRelease' }, a, GAS);
  assert.ok(!s.opened[0].closed, '⛔ 판이 떠났다고 창을 닫았다(다음 판이 이어 못 쓴다)');
  s.send({ onf: 'monitorHello' }, b, GAS);
  assert.deepStrictEqual(last(b)[0], { onf: 'monitor', on: false, can: true, ext: true }, '⛔ 다음 판에 주인 없는 창이 있다고 안 알렸다');
  const EXT2 = 'https://script.ownify.co.kr/?fileId=G&sheetName=E2&ttok=y&ext=1';
  s.send({ onf: 'extOpen', url: EXT2 }, b, GAS);
  assert.strictEqual(s.opened.length, 1, '⛔ 새 창을 또 열었다'); assert.strictEqual(s.opened[0].location.href, EXT2, '⛔ 남은 창을 새 판 주소로 안 옮겼다');
  assert.deepStrictEqual(last(b)[0], { onf: 'extState', on: true, why: '' });
  s.send({ onf: 'extRelease' }, b, GAS);
  const lone = s.TO.filter((x) => x[1] === 600000).pop(); assert.ok(lone, '⛔ 주인 없는 창 10분 시계가 없다');
  lone[0](); assert.ok(s.opened[0].closed, '⛔ 10분 주인 없는 창을 안 닫았다');
});
console.log('[📱 아이패드 확장 창 = 맨 주소 링크 + 맡긴 긴 주소(2026-11-02 Peter 「https://class.ownify.co.kr/ 만」)]');
function store(init) { const m = Object.assign({}, init || {}); return { m, getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; }
t('extPend — 우리 ext 주소만 30초 맡김 · 빈 url = 지움 · ⛔ 남의 출처·바깥 창·남의 주소는 안 맡김', () => {
  const ls = store(), s = mon(false); s.g.localStorage = ls; const book = s.frame(s.g);
  s.send({ onf: 'extPend', url: EXT }, book, GAS);
  const p = JSON.parse(ls.m.onfExtPend || 'null'); assert.ok(p && p.u === EXT && Math.abs(Date.now() - p.t) < 2000, '⛔ 긴 확장 주소를 안 맡겼다(새 창이 홈으로 뜬다)');
  assert.strictEqual(s.opened.length, 0, '⛔ 맡기기만 해야 하는데 창을 열었다');
  s.send({ onf: 'extPend', url: '' }, book, GAS); assert.ok(!('onfExtPend' in ls.m), '⛔ 짧게 눌렀는데 맡긴 주소가 남았다');
  for (const bad of ['https://evil.example/?ext=1', 'https://script.ownify.co.kr/?fileId=F', 'javascript:alert(1)']) s.send({ onf: 'extPend', url: bad }, book, GAS);
  s.send({ onf: 'extPend', url: EXT }, s.frame(s.g), 'https://evil.example');
  const other = { postMessage() {} }; other.parent = other; s.send({ onf: 'extPend', url: EXT }, other, GAS);
  assert.ok(!('onfExtPend' in ls.m), '⛔ 남의 주소·출처·창의 말로 맡겼다(새 창이 거기로 간다)');
});
t('index.html 머리 — 맨 주소로 뜬 새 창은 30초 안 맡긴 주소로 간다(미리보기가 먼저 읽어도 · 새로 고침은 안 감) · 낡음·맨 주소 아님·남의 주소면 그냥 홈', () => {
  const H = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const js = (H.match(/<script>\/\* 📱 아이패드 「화면 확장」 새 창[\s\S]*?\*\/([\s\S]*?)<\/script>/) || [])[1];
  assert.ok(js, '⛔ index.html 머리에 맡긴 주소 꺼내기가 없다');
  assert.ok(H.indexOf(js) < H.indexOf('/assets/onf-load.js'), '⛔ 꺼내기가 로고 로딩 뒤다(홈이 먼저 그려진다)');
  const run = (loc, ls, nav) => { const went = []; const ctx = { location: Object.assign({ pathname: '/', search: '', hash: '', replace: (u) => went.push(u) }, loc), localStorage: ls, JSON, Date }; if (nav) ctx.performance = { getEntriesByType: (k) => (k === 'navigation' ? [{ type: nav }] : []) }; vm.runInNewContext(js, ctx); return went; };
  const T = 'https://class.ownify.co.kr/teacher/?mode=hwext&t=S&s=1&ext=1', pend = (u, ago) => store({ onfExtPend: JSON.stringify({ u, t: Date.now() - ago }) });
  let ls = pend(T, 5000); assert.deepStrictEqual(run({}, ls), [T], '⛔ 맡긴 확장 주소로 안 갔다');
  { const B = 'https://script.ownify.co.kr/?t=S&mode=share&fileId=F&ttok=x&ext=1', st = [], H2 = { replaceState: (a, b, u) => st.push(u) };   // ⚡ 맨 주소(/) 확장 창 = 문서 그대로 주소만(2026-12-05 「확장 창 너무 느려」 — 307 + 다시 받기 없앰)
    const ctx = { location: { pathname: '/', search: '', hash: '', replace: () => st.push('RELOAD') }, history: H2, localStorage: pend(B, 3000), JSON, Date }; vm.runInNewContext(js, ctx);
    assert.deepStrictEqual(st, ['/?t=S&mode=share&fileId=F&ttok=x&ext=1'], '⛔ 맨 주소 확장 창을 문서째 다시 받았다(replaceState 아님)'); }
  /* 📱 2026-11-28 Peter 「화면 확장을 누르면 홈화면으로 나가지는 경우가 있어」 — 꾹 누르면 사파리·크롬 링크 미리보기가 이 주소(/)를 **진짜로 열어** 맡긴 주소를 먼저 꺼낸다.
     그때 지우면 「새로운 윈도우에서 열기」로 뜬 진짜 창은 빈손 = 선생님 홈(아이패드 시뮬레이터 재현: 미리보기 EXT · 새 창 HOME). 30초 안엔 두 번째도 간다 */
  assert.deepStrictEqual(run({}, ls, 'navigate'), [T], '⛔ 미리보기가 먼저 꺼내 간 뒤 진짜 새 창이 홈으로 떴다');
  assert.deepStrictEqual(run({}, pend(T, 3000), 'reload'), [], '⛔ 맨 주소 새로 고침(선생님 홈)까지 확장 창으로 끌고 갔다');
  assert.deepStrictEqual(run({}, pend(T, 3000), 'back_forward'), [], '⛔ 뒤로 가기로 돌아온 홈까지 확장 창으로 끌고 갔다');
  assert.deepStrictEqual(run({}, pend(EXT, 1000)), [EXT]);
  ls = pend(T, 31000); assert.deepStrictEqual(run({}, ls), [], '⛔ 낡은(30초 넘은) 주소로 갔다'); assert.ok(!('onfExtPend' in ls.m));
  assert.deepStrictEqual(run({ search: '?t=abc' }, pend(T, 1000)), [], '⛔ 학생 링크(맨 주소 아님)까지 끌고 갔다');
  assert.deepStrictEqual(run({ pathname: '/i/abcdef' }, pend(T, 1000)), []);
  for (const bad of ['https://evil.example/?ext=1', 'https://class.ownify.co.kr/?fileId=F', 'javascript:alert(1)//?ext=1']) assert.deepStrictEqual(run({}, pend(bad, 1000)), [], '⛔ 남의 주소로 갔다: ' + bad);
  assert.deepStrictEqual(run({}, store()), []);
});
console.log('[🖥️ 모니터 창 이어 쓰기(2026-11-05 Peter 「하루 한 번 띄워 두고 어떤 교재·과제 판을 열든 따라오게」)]');
function bus() { const chs = []; return function BC(name) { const me = { name, onmessage: null, ls: [], addEventListener(k, f) { if (k === 'message') me.ls.push(f); }, postMessage(m) { chs.filter((c) => c !== me && c.name === name).forEach((c) => { const ev = { data: JSON.parse(JSON.stringify(m)) }; if (c.onmessage) c.onmessage(ev); c.ls.forEach((f) => f(ev)); }); } }; chs.push(me); return me; }; }
function monPair() {
  const BC = bus(), TO = [], app = [], rep = [];
  const tm = { setTimeout: (f, ms) => { TO.push([f, ms]); return TO.length; }, clearTimeout: (i) => { if (TO[i - 1]) TO[i - 1][0] = () => {}; }, setInterval: () => 0, BroadcastChannel: BC, URL };
  const MU = 'https://class.ownify.co.kr/?t=T1&mode=share&fileId=A&sheetName=E1&ttok=x&ext=1';
  const m = env(Object.assign({}, tm, { location: { search: MU.slice(MU.indexOf('?')), pathname: '/', href: MU, replace: (u) => rep.push(u) } }));
  m.doc.body = { appendChild: (x) => app.push(x) };
  const t = env(Object.assign({}, tm));
  return { m, t, TO, app, rep };
}
t('🔑 주소창 토큰이 지워진 확장 창(hideToken) = 이 탭 sessionStorage 토큰으로 열쇠 · 그 학생 idle 에 덮고 · 같은 학생 go 는 다시 안 읽음 · ⛔ localStorage(다른 탭 학생)는 안 씀 (Peter 2026-12-05 「다른 학생 자료로 옮기면 연결 안 됨 · 홈으로 나가도 대기 화면 안 떠」)', () => {
  const mk = (ss, ls) => {
    const BC = bus(), TO = [], app = [], rep = [];
    const tm = { setTimeout: (f, ms) => { TO.push([f, ms]); return TO.length; }, clearTimeout: (i) => { if (TO[i - 1]) TO[i - 1][0] = () => {}; }, setInterval: () => 0, BroadcastChannel: BC, URL };
    const MU = 'https://class.ownify.co.kr/?mode=share&fileId=A&sheetName=E1&ttok=x&ext=1';   // t 없음 = hideToken 뒤
    const st = (o) => ({ getItem: (k) => (k in o ? o[k] : null), setItem() {}, removeItem() {} });
    const m = env(Object.assign({}, tm, { sessionStorage: st(ss), localStorage: st(ls), location: { search: MU.slice(MU.indexOf('?')), pathname: '/', href: MU, replace: (u) => rep.push(u) } }));
    m.doc.body = { appendChild: (x) => app.push(x) };
    const t = env(Object.assign({}, tm));
    return { m, t, TO, app, rep };
  };
  const p = mk({ onfTok: 'T1' }, {}), book = p.t.frame(p.t.g);
  p.t.send({ onf: 'monitorHello' }, book, OUT);
  assert.deepStrictEqual(last(book), [{ onf: 'monState', key: 'share|A|T1' }, OUT], '⛔ 창 열쇠에 학생 토큰이 없다(선생님 판 idle·go 와 영영 안 맞는다)');
  p.t.send({ onf: 'monIdle', url: 'https://class.ownify.co.kr/?t=T1&mode=share&fileId=A&ttok=x&ext=1', why: 'swap' }, book, OUT);
  const c = p.TO.filter((x) => x[1] === 1500).pop(); assert.ok(c, '⛔ 보이던 학생이 떠났는데(갈아 끼움·홈) 대기 화면 시계가 없다'); c[0]();
  assert.strictEqual(p.app.length, 1, '⛔ 대기 화면을 안 덮었다');
  p.t.send({ onf: 'monGo', url: 'https://class.ownify.co.kr/?t=T1&mode=share&fileId=A&ttok=x&ext=1' }, book, OUT);
  assert.strictEqual(p.rep.length, 0, '⛔ 같은 학생인데 창을 다시 읽었다');
  const q = mk({}, { onfTok: 'OTHER' }), b2 = q.t.frame(q.t.g);
  q.t.send({ onf: 'monitorHello' }, b2, OUT);
  assert.deepStrictEqual(last(b2), [{ onf: 'monState', key: 'share|A|' }, OUT], '⛔ 탭끼리 같이 쓰는 localStorage 토큰(다른 학생)을 열쇠에 넣었다');
});
t('🌐 확장 창 주소(script.ownify.co.kr/?…ext=1 · fileId 있어도) = class 로 넘긴다 — 선생님 껍데기와 같은 출처라야 BroadcastChannel(onf-mon)이 닿는다(Peter 2026-12-05 · 종전 fileId 있으면 script 에 머물러 창 소리가 영영 안 갔다)', () => {
  const R = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8')).redirects;
  const hit = (host, q) => R.find((r) => r.source === '/' && r.has.some((h) => h.type === 'host' && h.value === host) && r.has.filter((h) => h.type === 'query').every((h) => q[h.key] === h.value) && !(r.missing || []).some((m) => m.type === 'query' && m.key in q));
  const r = hit('script.ownify.co.kr', { mode: 'share', fileId: 'F', ttok: 'x', ext: '1' });
  assert.ok(r && /^https:\/\/class\.ownify\.co\.kr\/$/.test(r.destination), '⛔ 확장 창이 script 출처에 남는다');
  assert.ok(!hit('script.ownify.co.kr', { fileId: 'F', sheetName: 'E1' }), '⛔ 학생 교재(fileId · ext 없음)까지 옮겼다');
});
t('창 소리(beat)를 들은 선생님 껍데기 = monHello 한 판에 monState(key) · monGo(다른 화면) = 창이 그 주소로 갈아탐 · 같은 화면이면 그대로 · ⛔ 남의 주소는 안 나름', () => {
  const p = monPair(), book = p.t.frame(p.t.g);
  p.t.send({ onf: 'monitorHello' }, book, OUT);
  assert.deepStrictEqual(last(book), [{ onf: 'monState', key: 'share|A|T1' }, OUT], '⛔ 창이 있는데 판에 안 알렸다(monitorHello 로 듣기 등록)');
  p.t.send({ onf: 'monGo', url: 'https://script.ownify.co.kr/?t=T1&mode=share&fileId=A&sheetName=E3&ttok=x&ext=1' }, book, OUT);
  assert.strictEqual(p.rep.length, 0, '⛔ 같은 교재인데 창을 다시 불렀다(회차는 방이 따라간다)');
  const HW = 'https://class.ownify.co.kr/teacher/?mode=hwext&t=T2&s=h0123456789abcdef0123&ext=1';
  p.t.send({ onf: 'monGo', url: HW }, book, OUT);
  assert.deepStrictEqual(p.rep, [HW], '⛔ 모니터 창이 새 화면(과제 판)으로 안 갈아탔다');
  for (const bad of ['https://evil.example/?ext=1', 'https://class.ownify.co.kr/?fileId=B', 'javascript:alert(1)']) p.t.send({ onf: 'monGo', url: bad }, book, OUT);
  p.t.send({ onf: 'monGo', url: HW.replace('T2', 'T9') }, p.t.frame(p.t.g), 'https://evil.example');
  assert.strictEqual(p.rep.length, 1, '⛔ 남의 주소·출처로 창을 옮겼다');
});
t('monIdle = 창이 그 화면을 보이고 있을 때만 1.5초 뒤 로고 · 그 사이 monGo 면 안 덮음 · 다른 화면의 idle 은 무시', () => {
  const p = monPair(), book = p.t.frame(p.t.g), A = 'https://script.ownify.co.kr/?t=T1&mode=share&fileId=A&ext=1';
  p.t.send({ onf: 'monIdle', url: 'https://class.ownify.co.kr/teacher/?mode=hwext&t=T2&s=h0123456789abcdef0123&ext=1' }, book, OUT);
  assert.ok(!p.TO.some((x) => x[1] === 1500), '⛔ 다른 화면이 떠났는데 로고로 덮으려 했다');
  p.t.send({ onf: 'monIdle', url: A }, book, OUT);
  const c = p.TO.filter((x) => x[1] === 1500).pop(); assert.ok(c, '⛔ 보이던 화면이 떠났는데 로고 시계가 없다');
  p.t.send({ onf: 'monGo', url: A }, book, OUT); c[0]();
  assert.strictEqual(p.app.length, 0, '⛔ 다시 불렀는데 로고로 덮었다');
  p.t.send({ onf: 'monIdle', url: A }, book, OUT); p.TO.filter((x) => x[1] === 1500).pop()[0]();
  assert.strictEqual(p.app.length, 1, '⛔ 로고를 안 덮었다(쉬는 시간에 학생 교재가 모니터에 남는다)');
  assert.ok(/onf-512\.png/.test(p.app[0].innerHTML) && /pointer-events:none/.test(p.app[0].style.cssText), '⛔ 로고 덮개 모양이 다르다');
});
t('🔁 판 직통 다리(2026-11-26 Peter 「원서 리콜링카드 확장 창에 『아직 담은 문장이 없어요』 · 근본적으로」) — 출처가 다른 두 판(정적·구글)도 껍데기끼리 나른다 · 손님 판에만 · 그 판 출처로 · 남의 출처·빈 인사는 안 나름', () => {
  const p = monPair(), tch = p.t.frame(p.t.g), ext = p.m.frame(p.m.g), stray = p.t.frame(p.t.g);
  p.t.send({ onf: 'xbOut', m: null }, tch, OUT);   // 선생님 판(정적) 인사 = 손님 등록 · 빈 인사는 안 나른다
  p.m.send({ onf: 'xbOut', m: { ch: 'hi', f: 'MINE', pid: 'p1' } }, ext, GAS);   // 확장 창 판(구글) hi
  assert.deepStrictEqual(last(tch), [{ onf: 'xbIn', m: { ch: 'hi', f: 'MINE', pid: 'p1' } }, OUT], '⛔ 확장 창 hi 가 다른 출처 선생님 판에 안 닿았다');
  assert.ok(!stray.got.length, '⛔ 인사 안 한 판(손님 아님)에 보냈다');
  p.t.send({ onf: 'xbOut', m: { ch: 'cd', f: 'MINE', h: '<div id="onfCardsBack"></div>' } }, tch, OUT);
  assert.deepStrictEqual(last(ext), [{ onf: 'xbIn', m: { ch: 'cd', f: 'MINE', h: '<div id="onfCardsBack"></div>' } }, GAS], '⛔ 선생님 카드가 확장 창(구글 판)에 안 닿았다');
  const n0 = ext.got.length; p.t.send({ onf: 'xbOut', m: { ch: 'cd', f: 'MINE', h: 'x' } }, p.t.frame(p.t.g), 'https://evil.example');
  assert.strictEqual(ext.got.length, n0, '⛔ 남의 출처 판 글을 날랐다');
  p.t.send({ onf: 'xbOut', m: null }, tch, OUT); assert.strictEqual(ext.got.length, n0, '⛔ 빈 인사를 날랐다');
});
t('창 소리가 없으면(모니터 창 없음) monState 없음 — 판이 갈아타기를 안 부른다', () => {
  const s = env(), book = s.frame(s.g);
  s.send({ onf: 'monitorHello' }, book, OUT);
  assert.ok(!book.got.some((x) => x[0].onf === 'monState'));
});
t('🖥️ onfMonTop(2026-11-23 Peter 「모든 페이지 따라가기 · 보이면 안 되는 페이지는 로고」) — 홈이 맨 위 = 창이 보이는 화면을 로고 · 판이 맨 위 = 그 판에 monTop · 창 소리 없으면 아무것도', () => {
  const p = monPair(), book = p.t.frame(p.t.g);
  assert.strictEqual(typeof p.t.g.onfMonTop, 'function', '⛔ 껍데기에 onfMonTop 이 없다(focusTop 이 부른다)');
  const stray = p.t.frame(p.t.g); p.t.g.onfMonTop(stray); assert.ok(!stray.got.some((x) => x[0].onf === 'monTop'), '⛔ monHello 안 한 판(출처 모름)에 보냈다');
  p.t.send({ onf: 'monitorHello' }, book, OUT); p.t.g.onfMonTop(book); assert.deepStrictEqual(last(book), [{ onf: 'monTop' }, OUT], '⛔ 맨 위가 된 판에 안 알렸다(그 판 출처로)');
  p.t.g.onfMonTop(null); const c = p.TO.filter((x) => x[1] === 0).pop(); assert.ok(c && !p.TO.some((x) => x[1] === 1500), '⛔ 홈이 맨 위인데 바로(0ms) 덮는 시계가 아니다(Peter 2026-12-05 「바로바로」)'); c[0]();
  assert.strictEqual(p.app.length, 1, '⛔ 홈이 맨 위인데 모니터에 마지막 교재가 남았다');
  const s = env(), b2 = s.frame(s.g); s.send({ onf: 'monitorHello' }, b2, OUT); s.g.onfMonTop(b2); s.g.onfMonTop(null);
  assert.ok(!b2.got.some((x) => x[0].onf === 'monTop'), '⛔ 모니터 창이 없는데 판에 말했다');
  const T = fs.readFileSync(path.join(__dirname, '..', 'teacher', 'index.html'), 'utf8');
  assert.ok(/function focusTop\(\)[^\n]*\n[^\n]*if \(el !== frame\) onfMonTop\(el\.contentWindow\); else setTimeout\(focusTopHome, 0\);/.test(T), '⛔ 선생님 껍데기 focusTop 이 맨 위 바뀜을 안 알린다(판 = 바로 · 홈 = 같은 손이 끝난 뒤 다시 보고)');
  assert.ok(/function focusTopHome\(\) \{[^\n]*if \(!bookShown\(\) && !hw && typeof onfMonTop === 'function'\) onfMonTop\(null\);/.test(T), '⛔ 판 갈아 끼우는 한순간에도 home 을 보낸다(확장 창이 바로 덮으니 깜박인다)');
  // 🏠 판이 먼저 보낸 idle(park · 1.5초 기다림) 뒤 홈 → 기다림을 끊고 바로
  { const q = monPair(), bk = q.t.frame(q.t.g), A = 'https://script.ownify.co.kr/?t=T1&mode=share&fileId=A&ext=1';
    q.t.send({ onf: 'monitorHello' }, bk, OUT); q.t.send({ onf: 'monIdle', url: A, why: 'park' }, bk, OUT);
    assert.ok(q.TO.some((x) => x[1] === 1500), '판 idle park = 1.5초 그대로');
    q.t.g.onfMonTop(null); const h = q.TO.filter((x) => x[1] === 0).pop(); assert.ok(h, '⛔ park 기다리는 중에 온 홈이 막혔다(1.5초를 다 기다린다)'); h[0]();
    assert.strictEqual(q.app.length, 1, '⛔ 홈인데 바로 안 덮었다'); }
});
t('🖥️ 로고 갇힘 되살리기(2026-11-25 Peter 「원본 창을 켜면 확장 창에 로고만」) — 덮인 창 박자에 cov · 선생님 껍데기가 판에 monState cov:1 · go 로 걷히면 cov 없음', () => {
  const p = monPair(), book = p.t.frame(p.t.g), A = 'https://script.ownify.co.kr/?t=T1&mode=share&fileId=A&ext=1';
  p.t.send({ onf: 'monitorHello' }, book, OUT);
  p.t.send({ onf: 'monIdle', url: A, why: 'end' }, book, OUT); p.TO.filter((x) => x[1] === 1500).pop()[0]();
  assert.strictEqual(p.app.length, 1, '⛔ 로고를 안 덮었다');
  assert.deepStrictEqual(last(book), [{ onf: 'monState', key: 'share|A|T1', cov: 1 }, OUT], '⛔ 덮인 창이 그 사실을 안 알렸다(판이 걷을 수 없다 — 로고에 영영 갇힘)');
  p.t.send({ onf: 'monGo', url: A }, book, OUT);
  assert.deepStrictEqual(last(book), [{ onf: 'monState', key: 'share|A|T1' }, OUT], '⛔ 걷힌 뒤에도 덮였다고 알린다');
  p.t.g.onfMonTop(null); p.TO.filter((x) => x[1] === 1500).pop()[0]();
  assert.deepStrictEqual(last(book), [{ onf: 'monState', key: 'share|A|T1', cov: 1 }, OUT], '⛔ 홈이 덮은 뒤 cov 가 안 실렸다');
});
t('🖥️ 모니터 창 갈아타기 = 문서 그대로 · 겹 액자(2026-12-02 Peter 「다른 걸로·다른 학생으로 옮기면 왼쪽 위에 작게」 — 주소를 옮기면 전체 화면이 풀렸다) · 입장권 답은 그 창·그 출처만 · 못 서면 종전대로 옮김', () => {
  const tk = 'tch.' + 'a'.repeat(20) + '.' + 'b'.repeat(30), store = { onf_tch: JSON.stringify({ tk, x: Math.floor(Date.now() / 1000) + 3600 }) };
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const p = monPair(), boxes = [], old = { replaced: [], style: {} };
  p.m.g.localStorage = ls; p.m.g.ONF.api = { EXEC: 'https://script.google.com/macros/s/X/exec' };
  const hist = []; p.m.g.history = { state: { k: 1 }, replaceState: (st, ti, u) => hist.push([st, u]) };
  const mk = (tag) => { const e = { tag, style: {}, kids: [], className: '', isConnected: true, setAttribute() {}, appendChild(c) { e.kids.push(c); }, addEventListener() {}, removeEventListener() {} };
    if (tag === 'iframe') e.contentWindow = { got: [], location: { replace(u) { e.loads = (e.loads || []).concat(u); } }, postMessage(m, o) { e.contentWindow.got.push([m, o]); } }; return e; };
  p.m.doc.createElement = mk; p.m.doc.body = { appendChild: (x) => { if (/onf-monbox/.test(x.className || '')) boxes.push(x); else p.app.push(x); } };
  p.m.doc.getElementById = (id) => (id === 'app' ? { style: old.style, contentWindow: { location: { replace: (u) => old.replaced.push(u) } } } : null);
  p.m.doc.querySelectorAll = () => [];
  const book = p.t.frame(p.t.g), HW = 'https://class.ownify.co.kr/teacher/?mode=hwext&t=T2&s=h0123456789abcdef0123&ext=1';
  p.t.send({ onf: 'monGo', url: HW }, book, OUT);
  assert.deepStrictEqual(p.rep, [], '⛔ 수업 자료로 갈아탈 때 문서를 옮겼다(전체 화면이 풀린다)');
  const hx = boxes[0] && boxes[0].kids[0];
  assert.ok(hx && /^https:\/\/app\.ownify\.co\.kr\/hwext\/\?t=T2&s=h0123456789abcdef0123$/.test((hx.loads || [])[0]), '⛔ 겹 액자에 정적 확장 판을 안 열었다 ' + JSON.stringify(hx && hx.loads));
  assert.strictEqual(old.style.visibility, 'hidden', '⛔ 처음 판을 안 숨겼다');
  assert.deepStrictEqual(old.replaced, [], '⛔ 처음 판을 바로 비웠다(그리기 전이면 첫 판 감시가 빈 문서를 「안 떴다」로 — 물러남 기억·구글 판 다시 · test/repro/mon-early.mjs)');
  const blank = p.TO.filter((x) => x[1] === 90000);
  assert.strictEqual(blank.length, 1, '⛔ 처음 판 비우기 유예 시계가 없다(첫 판 감시 최장 ≈62초보다 길게)');
  blank[0][0]();
  assert.deepStrictEqual(old.replaced, ['about:blank'], '⛔ 유예 뒤에도 처음 판을 안 비웠다(안 보이는 채 옛 학생을 따라간다)');
  assert.deepStrictEqual(hist, [[{ k: 1 }, '/teacher/?mode=hwext&t=T2&s=h0123456789abcdef0123&ext=1']], '⛔ 주소를 지금 화면으로 안 바꿨다(새로고침·탭 되살림이 옛 화면으로 선다)');
  p.m.send({ onf: 'auth-please' }, p.m.frame(p.m.g), OUT);
  assert.ok(!hx.contentWindow.got.length, '⛔ 겹 액자가 아닌 창에 입장권을 줬다');
  p.m.send({ onf: 'auth-please' }, hx.contentWindow, 'https://evil.example');
  assert.ok(!hx.contentWindow.got.length, '⛔ 남의 출처로 입장권을 줬다');
  p.m.send({ onf: 'auth-please' }, hx.contentWindow, OUT);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(hx.contentWindow.got)), [[{ onf: 'auth', token: tk, hist: 0 }, OUT]], '⛔ 정적 확장 판 노크에 입장권을 안 줬다');
  /* 📖 「교재 옆에」 — 옆 교재(embed=1) · 보이는 옆 교재는 미리 띄우기가 안 건드린다 · go 로 다른 화면 갔다 같은 수업 자료로 돌아오면 옆 교재 그대로 */
  const SIDE = 'https://class.ownify.co.kr/?t=T2&mode=share&fileId=F9&sheetName=E2&ttok=TT&tsg=SG&ext=1';
  p.m.send({ onf: 'extBook', href: SIDE }, hx.contentWindow, OUT);
  const bk = boxes[1] && boxes[1].kids[0], bkBox = boxes[1];
  const loads = () => (bk.loads || []).concat(bk.src ? [bk.src] : []);
  assert.ok(bk && /^https:\/\/script\.google\.com\/macros\/s\/X\/exec\?t=T2&fileId=F9&sheetName=E2&mode=share&ttok=TT&tsg=SG&embed=1&ext=1$/.test(loads()[0]) && bkBox.style.visibility === '',
    '⛔ 옆 교재를 선생님 껍데기와 같게(지금 길 · embed=1) 안 열었다 ' + JSON.stringify(loads()));
  p.m.send({ onf: 'extBookPre', href: SIDE.replace('F9', 'F8') }, hx.contentWindow, OUT);
  assert.ok(bkBox.style.visibility === '' && loads().length === 1, '⛔ 미리 띄우기가 보이는 옆 교재를 숨기거나 갈아 끼웠다');
  p.m.send({ onf: 'extBook', href: 'https://evil.example/?t=T2&mode=share' }, hx.contentWindow, OUT);
  assert.ok(bkBox.style.visibility === '', '⛔ 모르는 꼴 주소에 옆 교재를 숨겼다(선생님 껍데기는 그대로)');
  const BK = 'https://class.ownify.co.kr/?t=T2&mode=share&fileId=F2_0123456789&sheetName=E1&ttok=TT&tas=Peter&tsg=SG&ext=1';
  // 🔑 갈아탈 때도 선생님 창이 담아 둔 그 교재 열쇠(cfKept)를 싣는다(Peter 2026-12-05 「다른 학생 교재로 옮겨 갈 때 로딩이 늦어」 — 종전 null = 구글 다리)
  p.m.g.atob = (x) => Buffer.from(x, 'base64').toString('binary');
  const KK = 'v1.' + Buffer.from(JSON.stringify({ f: 'F2_0123456789', e: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url') + '.c2ln';
  store.onfCfKeep = JSON.stringify({ F2_0123456789: { k: KK, at: 1 } });
  p.t.send({ onf: 'monGo', url: BK }, book, OUT);
  assert.deepStrictEqual(p.rep, [], '⛔ 교재로 갈아탈 때 문서를 옮겼다');
  assert.ok(loads()[1] === 'https://app.ownify.co.kr/book/' && bkBox.style.visibility === '',   // ⚡ 2026-12-05 「확장 창 너무 느려」 — 선생님 보기 교재도 정적 판(첫 판·선생님 창과 같은 outOpen)
    '⛔ 교재(선생님 보기)를 정적 판으로 안 열었다 ' + JSON.stringify(loads()));
  p.m.send({ onf: 'outHello' }, bk.contentWindow, OUT);
  const ob = bk.contentWindow.got.map((x) => x[0]).filter((x) => x.onf === 'outBoot').pop();
  assert.ok(ob && ob.cf && ob.cf.k === KK && ob.cf.f === 'F2_0123456789' && ob.cf.s === 'E1', '⛔ 교재로 갈아탈 때 담아 둔 열쇠(cf)를 안 실었다(구글 다리로 느리게) ' + JSON.stringify(ob));
  p.t.send({ onf: 'monGo', url: HW }, book, OUT);
  assert.ok(/fileId=F9&.*embed=1/.test(loads()[2]) && bkBox.style.visibility === '', '⛔ 같은 수업 자료로 돌아왔는데 옆 교재가 사라졌다(판은 다시 안 읽어 extBook 을 다시 안 보낸다) ' + JSON.stringify(loads()));
  p.m.send({ onf: 'extBook', href: '' }, hx.contentWindow, OUT);
  assert.strictEqual(bkBox.style.visibility, 'hidden', '⛔ 빈 주소(과제 판으로 돌아옴)에 옆 교재를 안 숨겼다');
  /* ⭐ 내 문장 = 정적 /mine/(첫 판과 같다) · 물러남 기억이면 지금 길 */
  const MN = 'https://class.ownify.co.kr/?t=T3&mode=mine&ttok=TT&tsg=' + 'S'.repeat(43) + '&ext=1';
  p.t.send({ onf: 'monGo', url: MN }, book, OUT);
  assert.ok(/^https:\/\/app\.ownify\.co\.kr\/mine\/$/.test(loads()[3]), '⛔ 내 문장을 정적 판으로 안 열었다 ' + JSON.stringify(loads()));
  store.onfOut = '0';
  p.t.send({ onf: 'monGo', url: MN.replace('T3', 'T4') }, book, OUT);
  assert.ok(/^https:\/\/script\.google\.com\/.*t=T4&mode=mine/.test(loads()[4]), '⛔ 이 기기 out=0 인데 정적 판을 열었다 ' + JSON.stringify(loads()));
  delete store.onfOut;
  p.t.send({ onf: 'monGo', url: HW.replace('T2', 'T5').replace('0123&', '0124&') }, book, OUT);
  p.m.send({ onf: 'outFail', why: 'bridge' }, hx.contentWindow, OUT);
  assert.deepStrictEqual(p.rep, [HW.replace('T2', 'T5').replace('0123&', '0124&')], '⛔ 정적 확장 판이 못 섰는데 종전대로 안 옮겼다(빈 화면에 갇힘)');
  delete store.onf_tch; const p2 = monPair(); p2.m.g.localStorage = ls; p2.m.g.ONF.api = { EXEC: 'x' };
  p2.t.send({ onf: 'monGo', url: HW }, p2.t.frame(p2.t.g), OUT);
  assert.deepStrictEqual(p2.rep, [HW], '⛔ 입장권이 없는데 옮기지 않았다(선생님 껍데기 로그인 길)');
});
console.log(`${pass}개 통과, ${fail}개 실패`);
if (fail) process.exit(1);
})();

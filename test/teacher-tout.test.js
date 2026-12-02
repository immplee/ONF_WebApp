/* teacher/index.html 정적 선생님 홈 「정적 먼저」·로그인 → Worker 입장권(tch.) — 밖으로 4-④-2c 껍데기 몫(2026-10-30)
   · 로그인(GIS 팝업·홈 화면 앱 리디렉트 gsiBack 둘 다 onCredential)마다 남은 7일 이하면 POST <Worker>/t/login {idt} → localStorage onf_tch {tk, x}
   · 기기 스위치 ?tout=1|0(onf_tout · 기본 꺼짐) · 입장권 있을 때만 · 홈(mode 없음)만 · 홈 화면 앱(standalone)은 아직 안 함
   · 판 outHello → outBoot{tk} · 그리기 전 outFail·시한 = 지금 길(구글 홈) + 그날 기억 · homeDrawn 뒤엔 안 바꾼다 · 화면 auth-please → auth{tch}
   ⚠️ 진짜 Worker·정적 판·WebKit 은 vm 이 못 본다 — 라이브 재기는 보고서. 실행: node test/teacher-tout.test.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'teacher', 'index.html'), 'utf8');
const main = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('var CLIENT_ID'));
const SW = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('function toutOf'));   // 머리 기기 스위치 판정(본 스크립트 TOUTV 가 부른다)
const FRAMEJS = fs.readFileSync(path.join(__dirname, '..', 'assets', 'onf-frame.js'), 'utf8');

const CHROME = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36', platform: 'MacIntel', maxTouchPoints: 0 };
const MACSAFARI = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 0 };
const IPHONE = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/141.0.7390.96 Mobile/15E148 Safari/604.1', platform: 'iPhone', maxTouchPoints: 5 };
const IPAD = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 5 };
const KORIGIN = 'https://n-abc-0lu-script.googleusercontent.com';
const APP = 'https://app.ownify.co.kr', TURL = APP + '/teacher/';
const WORKER = APP + '/w', WORKER_FB = 'https://onf-media.edia--orker.workers.dev';   // 🇰🇷 서울 길(2026-10-30) · 물러남 = workers.dev
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const now = () => Math.floor(Date.now() / 1000);
const gtok = (em) => 'x.' + b64({ exp: now() + 3000, hd: 'ownify.co.kr', email: em || 't@ownify.co.kr' }) + '.y';
const tch = (tag, em) => 'tch.' + b64({ e: em || 't@ownify.co.kr', n: 'Luna', o: 0, iat: now(), x: now() + 30 * 86400, z: tag || 'a' }) + '.' + 'S'.repeat(43);
const odk = () => 'odk1.' + b64({ email: 't@ownify.co.kr', hd: 'ownify.co.kr', iat: now(), exp: now() + 30 * 86400 }) + '.sig';
const tkMail = (tk) => JSON.parse(Buffer.from(tk.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString()).e;
const tchCell = (days, tag) => JSON.stringify({ tk: tch(tag), x: now() + Math.round(days * 86400) });
const tick = () => new Promise((r) => setImmediate(r));
//   🏫 기본값(머리 TOUT_DEF · 2026-10-30 넓히기 준비) — 시험 '0' · 켜기 커밋 '2'. 「스위치 꺼진 기기」를 보는 검사는 OFF 를 깐다(기본 '0' 이면 빈 칸 = 종전 그대로)
const DEF = /^var TOUT_DEF = '([012])';/m.exec(html)[1], OFF = DEF === '0' ? {} : { onf_tout: '0' };

/* 껍데기 본 스크립트를 통째로 돌린다 — fetch·시계·액자 창은 대역 · 판 말은 손으로 쏜다 */
function boot(store, opt) {
  opt = opt || {};
  const calls = [], handlers = {}, els = {}, timers = new Map(), logs = [], fetches = [], nav = [], sent = [];
  let clock = 0, tid = 0;
  const win = { name: 'appwin', postMessage(m, o) { sent.push({ m: JSON.parse(JSON.stringify(m)), o }); },
    location: { get href() { throw new Error('cross-origin'); }, replace(u) { nav.push(String(u)); } } };
  const el = (id) => els[id] || (els[id] = { id, hidden: id === 'app' || id === 'wait', style: {}, classList: { add() {}, remove() {}, toggle() {} },
    contentWindow: id === 'app' ? win : null, isConnected: true, appendChild() {}, setAttribute() {}, parentNode: null, textContent: '', innerHTML: '', querySelector: () => null,
    _on: {}, addEventListener(tp, f) { (this._on[tp] = this._on[tp] || []).push(f); } });
  const ls = store || {};
  const ss = {}; if (opt.gsi) ss.onf_gsi = opt.gsi;
  const log = (...a) => logs.push(a.map(String).join(' '));
  const g = {
    navigator: Object.assign({}, CHROME, opt.nav || {}), console: { warn: log, log, info: log, error: log }, atob: (b) => Buffer.from(b, 'base64').toString('binary'),
    URL, URLSearchParams, Date, JSON, Math, Promise,
    localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: (k) => { delete ls[k]; } },
    sessionStorage: { getItem: (k) => (k in ss ? ss[k] : null), setItem: (k, v) => { ss[k] = String(v); }, removeItem: (k) => { delete ss[k]; } },
    document: { getElementById: el, querySelector: () => null, createElement: (tag) => { const e = el('x' + Math.random()); e.tag = tag; return e; }, body: { appendChild(e) { e.parentNode = { removeChild() {} }; } },
      documentElement: { setAttribute() {}, getAttribute() {} } },
    location: { search: opt.search || '', pathname: '/teacher/', origin: 'https://class.ownify.co.kr', href: 'https://class.ownify.co.kr/teacher/' + (opt.search || ''), reload() { calls.push('reload'); } },
    history: { state: null, length: 2, replaceState() {}, pushState() {}, go() {}, back() {} },
    addEventListener: (type, fn) => { (handlers[type] = handlers[type] || []).push(fn); },
    removeEventListener: (type, fn) => { handlers[type] = (handlers[type] || []).filter((f) => f !== fn); },
    setTimeout: (fn, ms) => { timers.set(++tid, { fn, at: clock + (ms || 0) }); return tid; },
    clearTimeout: (id) => { timers.delete(id); }, setInterval: () => 0, clearInterval() {},
    fetch: (url, init) => {
      fetches.push({ url, init });
      const r = typeof opt.fetch === 'function' ? opt.fetch(url, init) : { status: 200, body: { ok: true, tk: tch('new'), n: 'Luna', o: 0, x: now() + 30 * 86400 } };
      if (r === 'net') return Promise.reject(new TypeError('net'));
      return Promise.resolve({ ok: r.status >= 200 && r.status < 300, status: r.status, json: () => Promise.resolve(r.body) });
    },
    google: { accounts: { id: { initialize() {}, renderButton() {}, prompt: () => calls.push('prompt'), cancel() {}, disableAutoSelect: () => calls.push('disableAutoSelect') } } }
  };
  if (opt.noFrameJs !== true) {
    vm.createContext(g); g.window = g; g.top = g; g.self = g;
    vm.runInContext(FRAMEJS, g);                                     // 진짜 onf-frame.js — ONF.frame.WORKER·OUT_BOOK·isAppOrigin 을 그쪽에서
  } else { g.window = g; g.top = g; g.self = g; vm.createContext(g); }
  vm.runInContext(SW + '\n' + main, g);
  const R = {
    g, ls, ss, els, calls, logs, fetches, nav, sent, win,
    advance(ms) {
      const end = clock + ms;
      for (;;) {
        let nx = null;
        for (const [k, v] of timers) if (v.at <= end && (!nx || v.at < nx[1].at)) nx = [k, v];
        if (!nx) break;
        timers.delete(nx[0]); clock = nx[1].at; nx[1].fn();
      }
      clock = end;
    },
    load() { (els.app._on.load || []).forEach((f) => f({ type: 'load' })); },
    fire(data, source, origin) { (handlers.message || []).slice().forEach((h) => h({ data, source, origin })); },
    fromApp(data) { R.fire(data, win, APP); },                       // 정적 판(액자 직접 자식 · 정적 출처)
    knockG(src) { R.lastSrc = src || { parent: win, postMessage(m, o) { sent.push({ m: JSON.parse(JSON.stringify(m)), o, g: 1 }); } }; R.fire({ onf: 'auth-please', stale: false }, R.lastSrc, KORIGIN); },
    opened: () => nav.concat([String(els.app.src || '')]).filter(Boolean),
    execOpen: () => R.opened().some((u) => /AKfycb/.test(u)),
    staticOpen: () => R.opened().some((u) => u === TURL),
    sentTo: (o) => sent.filter((x) => x.o === o).map((x) => x.m)
  };
  return R;
}
const login = (R, tok) => R.g.onCredential({ credential: tok || gtok() });

let pass = 0, fail = 0;
const tests = [];
function t(label, fn) { tests.push([label, fn]); }

console.log('[🏫 선생님 껍데기 — 로그인 → Worker 입장권 · 정적 먼저]');

t('A0 onf-frame.js 가 Worker 바탕 주소를 낸다(있는 상수에서 · 새로 적지 않는다) · 껍데기는 그 이름만 부른다', () => {
  const R = boot({});
  assert.strictEqual(R.g.ONF.frame.WORKER, WORKER);
  assert.ok(!/onf-media\.edia--orker/.test(main), '⛔ 껍데기에 Worker 주소를 새로 적었다(onf-frame.js 상수를 써라)');
  assert.ok(!/['"]https:\/\/app\.ownify\.co\.kr\/teacher/.test(main), '⛔ 껍데기에 정적 선생님 판 주소를 새로 적었다(ONF.frame.OUT_BOOK 에서)');
});

t('A1 로그인(팝업 onCredential) → POST <Worker>/t/login {idt} (text/plain · 머리말 없음) → onf_tch = {tk, x}', async () => {
  const R = boot({}), tok = gtok();
  login(R, tok); await tick(); await tick();
  assert.strictEqual(R.fetches.length, 1, '⛔ /t/login 을 안 불렀다');
  const f = R.fetches[0];
  assert.strictEqual(f.url, WORKER + '/t/login');
  assert.strictEqual(f.init.method, 'POST');
  assert.ok(!f.init.headers, '⛔ 머리말을 달면 사전 요청(preflight)이 붙는다');
  assert.deepStrictEqual(JSON.parse(f.init.body), { idt: tok });
  const c = JSON.parse(R.ls.onf_tch);
  assert.ok(/^tch\./.test(c.tk) && c.x > now(), '⛔ 입장권 칸 꼴이 틀렸다: ' + R.ls.onf_tch);
  assert.deepStrictEqual(Object.keys(c).sort(), ['tk', 'x'], '⛔ 입장권 칸에 다른 것을 적었다');
  assert.ok(R.execOpen(), '⛔ 지금 길(구글 홈)을 안 열었다 — 입장권 받기는 덧붙이는 것이다');
});

t('A2 홈 화면 앱 리디렉트 길(gsiBack · sessionStorage onf_gsi)도 /t/login · standalone 도 입장권은 받는다', async () => {
  const tok = gtok();
  const R = boot({}, { gsi: tok, nav: { standalone: true } });
  await tick(); await tick();
  assert.strictEqual(R.fetches.length, 1, '⛔ 리디렉트로 받은 토큰을 /t/login 에 안 보냈다');
  assert.deepStrictEqual(JSON.parse(R.fetches[0].init.body), { idt: tok });
  assert.ok(/^tch\./.test(JSON.parse(R.ls.onf_tch).tk));
  assert.ok(!('onf_gsi' in R.ss), '⛔ 한 번 쓴 리디렉트 토큰이 남았다');
});

t('A2b WebKit(사파리·아이폰 크롬·아이패드 · devkeyOff)도 /t/login 입장권은 받는다 — 기기 열쇠처럼 저장은 안 하고 이 페이지 메모리에만', async () => {
  for (const nav of [MACSAFARI, IPHONE, IPAD]) {
    const R = boot({ ...OFF }, { nav });
    login(R); await tick(); await tick();
    assert.strictEqual(R.fetches.length, 1, '⛔ WebKit 에서 입장권을 안 받았다: ' + nav.platform);
    assert.ok(!('onf_tch' in R.ls), '⛔ WebKit 이 30일 입장권을 저장소에 남겼다: ' + nav.platform);
    assert.ok(/^tch\./.test(R.g.tchGet().tk), '⛔ 메모리에도 없다');
    R.g.tchDrop(); assert.strictEqual(R.g.tchGet(), null);
  }
  //   기기 열쇠를 7일 끈 크롬(DK_OFF)도 같은 규칙(devkeyOff)
  const K = boot({ onf_devkey_off: String(Date.now()), ...OFF });
  login(K); await tick(); await tick();
  assert.ok(!('onf_tch' in K.ls) && K.g.tchGet());
});

t('A2c 계정이 바뀌면(같은 컴퓨터 Mary → Peter) 7일 규칙 없이 옛 입장권을 버리고 새로 묻는다 · 그 사이 옛 계정으로 정적 먼저를 안 연다', async () => {
  const R = boot({ onf_tch: JSON.stringify({ tk: tch('m', 'mary@ownify.co.kr'), x: now() + 25 * 86400 }), onf_tout: '1' });
  login(R, gtok('peter@ownify.co.kr'));
  assert.ok(!R.staticOpen() && R.execOpen(), '⛔ 다른 계정의 입장권으로 정적 먼저를 열었다');
  R.fromApp({ onf: 'outHello' });
  assert.ok(!R.sent.some((x) => x.m.onf === 'outBoot'), '⛔ 다른 계정의 입장권을 줬다');
  await tick(); await tick();
  assert.strictEqual(R.fetches.length, 1, '⛔ 다른 계정인데 /t/login 을 안 불렀다');
  //   대소문자만 다르면 같은 계정(안 묻는다)
  const S = boot({ onf_tch: JSON.stringify({ tk: tch('p', 'peter@ownify.co.kr'), x: now() + 25 * 86400 }), onf_tout: '1' });
  login(S, gtok('Peter@Ownify.co.kr')); await tick();
  assert.strictEqual(S.fetches.length, 0); assert.ok(S.staticOpen());
  //   실패해도 옛 계정 칸은 안 돌아온다
  const F = boot({ onf_tch: JSON.stringify({ tk: tch('m', 'mary@ownify.co.kr'), x: now() + 25 * 86400 }) }, { fetch: () => ({ status: 503, body: { ok: false, reason: 'off' } }) });
  login(F, gtok('peter@ownify.co.kr')); await tick(); await tick();
  assert.ok(!('onf_tch' in F.ls), '⛔ 다른 계정 입장권이 남았다');
  //   새로 받은 것은 새 계정
  const N = boot({ onf_tch: JSON.stringify({ tk: tch('m', 'mary@ownify.co.kr'), x: now() + 25 * 86400 }) }, { fetch: () => ({ status: 200, body: { ok: true, tk: tch('p', 'peter@ownify.co.kr'), x: now() + 30 * 86400 } }) });
  login(N, gtok('peter@ownify.co.kr')); await tick(); await tick();
  assert.strictEqual(tkMail(JSON.parse(N.ls.onf_tch).tk), 'peter@ownify.co.kr');
});

t('A2d 「다른 계정으로」 두 갈래(잠금 화면 버튼 · 안쪽 🔒 other) 모두 입장권도 버린다', async () => {
  const R = boot({ onf_tch: tchCell(20), ...OFF });
  login(R, 'x.' + b64({ exp: now() + 3000, email: 'me@gmail.com' }) + '.y');   // 회사 밖 계정 → 버튼이 뜬다
  R.els.other.onclick();
  assert.ok(!('onf_tch' in R.ls), '⛔ 잠금 화면 「다른 계정으로」가 입장권을 남겼다');
  const K = boot({ onf_tch: tchCell(20), ...OFF });
  login(K); K.knockG();
  K.fire({ onf: 'auth-please', stale: true, other: true }, K.lastSrc, KORIGIN);
  assert.ok(!('onf_tch' in K.ls), '⛔ 안쪽 「다른 계정으로 로그인」이 입장권을 남겼다');
});

t('A3 남은 7일 넘으면 안 묻는다 · 7일 이하·만료·깨진 칸이면 새로', async () => {
  for (const [cell, want] of [[tchCell(20), 0], [tchCell(8), 0], [tchCell(6.9), 1], [tchCell(-1), 1], ['{bad', 1], [JSON.stringify({ tk: 'odk1.x.y', x: now() + 99999 }), 1]]) {
    const R = boot({ onf_tch: cell });
    login(R); await tick(); await tick();
    assert.strictEqual(R.fetches.length, want, '⛔ 칸 ' + cell.slice(0, 40) + ' 에서 묻기 ' + R.fetches.length + '번');
  }
});

t('A4 실패·꺼짐 = 조용히 지금 길 — 503 off·unverified · 400 · 그물 끊김 · 꼴 틀린 답(tch 아님·x 없음·x 지남) 은 안 적는다 · 403(끊김)은 받아 둔 것도 지운다', async () => {
  const bads = [{ status: 503, body: { ok: false, reason: 'off' } }, { status: 503, body: { ok: false, reason: 'unverified' } }, { status: 400, body: { ok: false, reason: 'invalid_token' } }, 'net',
    { status: 200, body: { ok: true, tk: 'odk1.a.b', x: now() + 99 } }, { status: 200, body: { ok: true, tk: tch() } }, { status: 200, body: { ok: true, tk: tch(), x: now() - 5 } }, { status: 200, body: { ok: false } }];
  for (const b of bads) {
    const R = boot({}, { fetch: () => b });
    login(R); await tick(); await tick();
    assert.ok(!('onf_tch' in R.ls), '⛔ 실패 답을 적었다: ' + JSON.stringify(b));
    assert.ok(R.execOpen(), '⛔ 실패에 지금 길이 막혔다');
  }
  const old = tchCell(3);
  const K = boot({ onf_tch: old }, { fetch: () => ({ status: 503, body: { ok: false, reason: 'off' } }) });
  login(K); await tick(); await tick();
  assert.strictEqual(K.ls.onf_tch, old, '⛔ 꺼짐(503)에 아직 산 입장권을 지웠다');
  const X = boot({ onf_tch: old }, { fetch: () => ({ status: 403, body: { ok: false, reason: 'revoked' } }) });
  login(X); await tick(); await tick();
  assert.ok(!('onf_tch' in X.ls), '⛔ 끊긴 선생님(403)의 입장권을 남겼다');
});

t('B0 꺼짐(tout 없음 · 기본) = 지금 길 그대로 — 입장권이 있어도 정적 판을 안 열고 · 정적 출처 노크·판 말은 버린다 · 구글 노크엔 종전 답', async () => {
  for (const st of [{ onf_tch: tchCell(20), ...OFF }, { onf_tch: tchCell(20), onf_tout: '0' }]) {
    const R = boot(st), tok = gtok();
    login(R, tok);
    assert.ok(!R.staticOpen() && R.execOpen(), '⛔ 꺼짐에 정적 판을 열었다');
    R.fromApp({ onf: 'auth-please', stale: false });
    R.fromApp({ onf: 'bookHello' });
    assert.strictEqual(R.sent.length, 0, '⛔ 꺼짐에 정적 출처 말에 답했다: ' + JSON.stringify(R.sent));
    R.knockG();
    assert.deepStrictEqual(R.sent.map((x) => x.m), [{ onf: 'auth', token: tok, hist: 1 }], '⛔ 구글 노크 답이 종전과 다르다');
  }
  const Q = boot({ onf_tch: tchCell(20) }, { search: '?tout=0' });
  login(Q);
  assert.strictEqual(Q.ls.onf_tout, '0'); assert.ok(!Q.staticOpen());
});

t('B1 ?tout=1(기억) · 입장권 있음 · 홈 → 정적 판 먼저(주소에 입장권 없음) → outHello 에 outBoot{tk} · homeDrawn 뒤 60초 · outFail 와도 그대로 · 화면 노크엔 auth{tch}', async () => {
  const cell = tchCell(20), tk = JSON.parse(cell).tk;
  const R = boot({ onf_tch: cell }, { search: '?tout=1' }), tok = gtok();
  login(R, tok);
  assert.strictEqual(R.ls.onf_tout, '1');
  assert.deepStrictEqual(R.nav, [TURL], '⛔ 정적 판을 먼저 안 열었다: ' + JSON.stringify(R.nav));
  R.fromApp({ onf: 'outHello' });
  assert.deepStrictEqual(R.sentTo(APP), [{ onf: 'outBoot', tk }], '⛔ outBoot 꼴이 틀렸다');
  R.advance(1500); R.fromApp({ onf: 'homeDrawn' });
  R.advance(60000);
  R.fromApp({ onf: 'outFail', why: 'error' });
  R.load(); R.advance(60000);
  assert.deepStrictEqual(R.nav, [TURL], '⛔ 그린 뒤 지금 길로 바꿨다');
  assert.ok(!('onfTOutFail' in R.ls), '⛔ 그린 판을 실패로 적었다');
  assert.strictEqual(R.calls.filter((c) => c === 'reload').length, 0);
  R.sent.length = 0;
  R.fromApp({ onf: 'auth-please', stale: false });
  assert.deepStrictEqual(R.sent.map((x) => [x.m, x.o]), [[{ onf: 'auth', token: tk, hist: 1 }, APP]], '⛔ 정적 화면에 구글 토큰을 줬거나 입장권을 안 줬다');
  //   그 뒤 기억만으로(주소 없이) 다시 열어도 정적 먼저
  const S = boot({ onf_tch: cell, onf_tout: '1' });
  login(S);
  assert.deepStrictEqual(S.nav, [TURL]);
});

t('B2 그리기 전 outFail · hello 없음 · 그리기 시한 → 지금 길(같은 액자에 구글 홈) + 물러남 기억(까닭별) — outFail(copy · hard) = 하루 · 시한(slow) = 이번만 → 연달아 2번째 = 10분 · ?tout=1 이 기억을 지운다', async () => {
  const cell = tchCell(20);
  const cases = [
    ['copy', (R) => { R.fromApp({ onf: 'outHello' }); R.fromApp({ onf: 'outFail', why: 'copy' }); }],
    ['hello', (R) => { R.advance(60000); }],
    ['paint', (R) => { R.fromApp({ onf: 'outHello' }); R.advance(60000); }],
    ['time', (R) => { R.fromApp({ onf: 'outHello' }); R.fromApp({ onf: 'outFail', why: 'time' }); }]
  ];
  for (const [why, go] of cases) {
    const slow = why !== 'copy';
    const store = { onf_tch: cell, onf_tout: '1' };
    const R = boot(store);
    login(R, gtok());
    go(R);
    assert.strictEqual(R.nav[0], TURL);
    assert.ok(R.nav.slice(1).some((u) => /AKfycb/.test(u)) || /AKfycb/.test(String(R.els.app.src || '')), '⛔ ' + why + ' — 물러나 지금 길로 안 갔다: ' + JSON.stringify(R.nav));
    const [at, n] = String(store.onfTOutFail).split(',').map(Number);
    assert.strictEqual(n, 1, '⛔ ' + why + ' — 연속 1 이 아니다');
    assert.ok(slow ? at === 0 : at - Date.now() > 86400000 - 60000, '⛔ ' + why + ' — ' + (slow ? '시한(slow)인데 막았다' : 'hard 인데 하루를 안 막았다') + ': ' + store.onfTOutFail);
    //   물러난 뒤 옛 정적 문서의 노크는 버린다 · 구글 노크엔 구글 토큰
    R.sent.length = 0;
    R.fromApp({ onf: 'auth-please', stale: false });
    assert.strictEqual(R.sent.length, 0, '⛔ 물러난 정적 판에 답했다');
    const N = boot(store); login(N);
    if (!slow) { assert.ok(!N.staticOpen() && N.execOpen(), '⛔ hard 로 물러난 기기가 또 정적 판을 열었다'); }
    else {
      assert.ok(N.staticOpen(), '⛔ ' + why + ' — 시한 한 번에 다음 열기까지 지금 길로 묶었다');
      N.advance(60000);   // 연달아 2번째 시한(hello)
      assert.ok(Number(String(store.onfTOutFail).split(',')[0]) - Date.now() > 600000 - 60000 && /,2$/.test(store.onfTOutFail), '⛔ ' + why + ' — 연달아 2번째가 10분이 아니다: ' + store.onfTOutFail);
      const M = boot(store); login(M);
      assert.ok(!M.staticOpen() && M.execOpen(), '⛔ ' + why + ' — 10분 막힘 동안 또 정적 판');
    }
    const Y = boot(store, { search: '?tout=1' }); login(Y);
    assert.ok(Y.staticOpen(), '⛔ ?tout=1 이 물러남 기억을 안 지웠다');
  }
  //   그리면(homeDrawn) 연속 0
  const st = { onf_tch: cell, onf_tout: '1', onfTOutFail: '0,3' }, D = boot(st); login(D, gtok());
  D.fromApp({ onf: 'outHello' }); D.fromApp({ onf: 'homeDrawn' });
  assert.ok(!('onfTOutFail' in st), '⛔ 그렸는데 연속 물러남이 남았다');
});

t('B3 물러난 지금 길도 종전처럼 돈다 — 구글 노크에 구글 토큰 · load 뒤 노크 없으면 8초 안내', async () => {
  const R = boot({ onf_tch: tchCell(20), onf_tout: '1' }), tok = gtok();
  login(R, tok);
  R.load();                                                        // 정적 문서 load — 지금 길 시계가 세면 안 된다
  R.fromApp({ onf: 'outFail', why: 'none' });
  R.advance(7000);
  assert.strictEqual(String(R.els.waitmsg ? R.els.waitmsg.innerHTML : ''), '', '⛔ 정적 문서 load 를 지금 길 시계가 셌다');
  R.knockG();
  assert.deepStrictEqual(R.sent.map((x) => x.m), [{ onf: 'auth', token: tok, hist: 1 }]);
  //   정적 문서 load 를 「첫 진짜 load」로 써 버리면 지금 길의 「래퍼만 뜸 → 한 번 다시」(T1)가 죽는다
  const Q = boot({ onf_tch: tchCell(20), onf_tout: '1' });
  login(Q); Q.load(); Q.fromApp({ onf: 'outFail', why: 'none' });
  Q.win.length = 1; Q.win[0] = { length: 0 };
  const n0 = Q.nav.length;
  Q.load(); Q.advance(3000);
  assert.strictEqual(Q.nav.length, n0 + 1, '⛔ 물러난 지금 길의 「한 번 다시 열기」가 안 돌았다(정적 문서 load 를 셌다)');
  assert.ok(/AKfycb/.test(Q.nav[Q.nav.length - 1]));
});

t('HX 🖥️ 화면 확장 창(mode=hwext · 2026-11-01) — 입장권·켬이면 Pages /hwext/?t&s 먼저(outBoot 없음 · 노크에 입장권) · 섰으면 물러남 기억 0 · outFail·시한 = 같은 액자 구글 확장 창(mode=hwext&t&s&ext=1) + 기억 onfHwExtOutFail · 꼴 틀린 세트·입장권 없음 = 구글', async () => {
  const cell = tchCell(20), tk = JSON.parse(cell).tk, SET = 'h' + 'a'.repeat(20), XURL = APP + '/hwext/?t=Tok_1&s=' + SET;
  const R = boot({ onf_tch: cell, onf_tout: '1' }, { search: '?mode=hwext&t=Tok_1&s=' + SET + '&ext=1' });
  login(R, gtok());
  assert.deepStrictEqual(R.opened()[0], XURL, '⛔ 확장 창이 정적 판을 먼저 안 열었다: ' + JSON.stringify(R.opened()));
  R.fromApp({ onf: 'outHello' });
  assert.deepStrictEqual(R.sentTo(APP), [], '⛔ 확장 판에 outBoot 을 보냈다(노크로 입장권을 받는다)');
  R.sent.length = 0;
  R.fromApp({ onf: 'auth-please', stale: false });
  assert.deepStrictEqual(R.sent.map((x) => [x.m, x.o]), [[{ onf: 'auth', token: tk, hist: 1 }, APP]], '⛔ 확장 판 노크에 입장권을 안 줬다(또는 구글 토큰)');
  //   노크는 「섰다」가 아니다 — 노크 뒤라도 첫 보기 전 outFail 이면 물러난다(반박 검토 🔴)
  const K = boot({ onf_tch: cell, onf_tout: '1' }, { search: '?mode=hwext&t=Tok_1&s=' + SET + '&ext=1' }); login(K, gtok());
  K.fromApp({ onf: 'outHello' }); K.fromApp({ onf: 'auth-please', stale: false }); K.fromApp({ onf: 'outFail', why: 'bridge' });
  assert.ok(K.opened().some((u) => /AKfycb/.test(u) && /mode=hwext/.test(u)), '⛔ 노크 뒤 열리기 전 outFail 을 버렸다(멈춤)');
  R.fromApp({ onf: 'outDrawn' });
  R.advance(60000); R.fromApp({ onf: 'outFail', why: 'bridge' });
  assert.ok(!R.execOpen() && !('onfHwExtOutFail' in R.ls), '⛔ 선(outDrawn) 확장 판을 구글로 바꿨거나 실패로 적었다');
  for (const [why, go] of [['fail-bridge', (Q) => { Q.fromApp({ onf: 'outHello' }); Q.fromApp({ onf: 'outFail', why: 'bridge' }); }], ['hello', (Q) => Q.advance(60000)], ['paint', (Q) => { Q.fromApp({ onf: 'outHello' }); Q.advance(60000); }]]) {
    const store = { onf_tch: cell, onf_tout: '1' }, Q = boot(store, { search: '?mode=hwext&t=Tok_1&s=' + SET + '&ext=1' });
    login(Q, gtok()); go(Q);
    const g = Q.opened().filter((u) => /AKfycb/.test(u));
    assert.ok(g.length && /mode=hwext/.test(g[0]) && /t=Tok_1/.test(g[0]) && /s=h[a]{20}/.test(g[0]) && /ext=1/.test(g[0]), '⛔ ' + why + ' — 구글 확장 창(같은 t·s·ext)으로 안 물러났다: ' + JSON.stringify(Q.opened()));
    assert.ok(/,1$/.test(String(store.onfHwExtOutFail)), '⛔ ' + why + ' — 물러남 기억(hwext)이 없다: ' + store.onfHwExtOutFail);
    assert.ok(!('onfTOutFail' in store), '⛔ 확장 창 물러남을 선생님 홈 기억에 적었다');
  }
  //   물러남 기억(hwext)이 막는 동안은 곧장 구글 · 선생님 홈 기억(thome)은 확장 창을 안 막는다
  const blk = { onf_tch: cell, onf_tout: '1', onfHwExtOutFail: (Date.now() + 3600e3) + ',1' }, B = boot(blk, { search: '?mode=hwext&t=Tok_1&s=' + SET + '&ext=1' }); login(B, gtok());
  assert.ok(!B.opened().some((u) => /\/hwext\//.test(u)) && B.execOpen(), '⛔ 확장 창 물러남 기억이 막는 동안 또 정적 판');
  const blk2 = { onf_tch: cell, onf_tout: '1', onfTOutFail: (Date.now() + 3600e3) + ',1' }, B2 = boot(blk2, { search: '?mode=hwext&t=Tok_1&s=' + SET + '&ext=1' }); login(B2, gtok());
  assert.deepStrictEqual(B2.opened()[0], XURL, '⛔ 선생님 홈 물러남 기억이 확장 창을 막았다');
  for (const [store, search] of [[{ onf_tch: cell, onf_tout: '1' }, '?mode=hwext&t=Tok_1&s=hBAD&ext=1'], [{ onf_tout: '1' }, '?mode=hwext&t=Tok_1&s=' + SET], [{ onf_tch: cell }, '?mode=hwext&t=Tok_1&s=' + SET + '&tout=0']]) {
    const Q = boot(store, { search }); login(Q, gtok());
    assert.ok(!Q.opened().some((u) => /\/hwext\//.test(u)) && Q.execOpen(), '⛔ 정적 확장 판을 열면 안 되는데 열었다: ' + search);
  }
});

t('B1s 🪟 학생 한 명 창(?mode=student&t · 2026-11-29 구글 밖으로 C) — 정적 선생님 판에 mode·t 를 실어 먼저(/teacher/?mode=student&t) · outBoot·그림·물러남은 홈과 같은 칸(thome) · 물러나면 구글 학생 창(같은 mode·t)', async () => {
  const cell = tchCell(20), tk = JSON.parse(cell).tk, SURL = TURL + '?mode=student&t=Tok_1';
  const R = boot({ onf_tch: cell, onf_tout: '1' }, { search: '?mode=student&t=Tok_1' });
  login(R);
  assert.deepStrictEqual(R.nav, [SURL], '⛔ 학생 창 정적 판을 먼저 안 열었다: ' + JSON.stringify(R.nav));
  R.fromApp({ onf: 'outHello' });
  assert.deepStrictEqual(R.sentTo(APP), [{ onf: 'outBoot', tk }]);
  R.fromApp({ onf: 'homeDrawn' }); R.advance(60000);
  assert.deepStrictEqual(R.nav, [SURL]); assert.ok(!('onfTOutFail' in R.ls));
  const store = { onf_tch: cell, onf_tout: '1' }, Q = boot(store, { search: '?mode=student&t=Tok_1' }); login(Q);
  Q.fromApp({ onf: 'outFail', why: 'copy' });
  const g = Q.opened().filter((u) => /AKfycb/.test(u));
  assert.ok(g.length && /mode=student/.test(g[0]) && /t=Tok_1/.test(g[0]), '⛔ 물러난 길이 구글 학생 창(같은 mode·t)이 아니다: ' + JSON.stringify(Q.opened()));
  assert.ok(/,1$/.test(String(store.onfTOutFail)), '⛔ 물러남 기억(thome)이 없다');
  const B = boot({ onf_tch: cell, onf_tout: '1', onfTOutFail: (Date.now() + 3600e3) + ',1' }, { search: '?mode=student&t=Tok_1' }); login(B);
  assert.ok(!B.staticOpen() && B.execOpen(), '⛔ 물러남 기억이 막는 동안 또 정적 판');
});

t('B4 입장권 없음·만료 · 꼴 틀린 학생 한 명 창(mode=student)·과제 판(hwbook) · 홈 화면 앱(standalone) · WebKit(맥 사파리·아이폰 크롬·아이패드) → 정적 먼저 안 함', async () => {
  const st = (o) => Object.assign({ onf_tout: '1' }, o);
  for (const [store, opt] of [[st({}), {}], [st({ onf_tch: tchCell(-1) }), {}], [st({ onf_tch: tchCell(20) }), { search: '?mode=student&t=Tok_bad<' }],
    [st({ onf_tch: tchCell(20) }), { search: '?mode=student' }], [st({ onf_tch: tchCell(20) }), { search: '?mode=hwbook&t=Tok_1' }], [st({ onf_tch: tchCell(20) }), { nav: { standalone: true } }],
    [st({ onf_tch: tchCell(20) }), { nav: MACSAFARI }], [st({ onf_tch: tchCell(20) }), { nav: IPHONE }], [st({ onf_tch: tchCell(20) }), { nav: IPAD }]]) {
    const R = boot(store, opt);
    login(R);
    assert.ok(!R.staticOpen() && R.execOpen(), '⛔ 정적 먼저를 했다: ' + JSON.stringify([Object.keys(store), opt]));
  }
});

t('B5 화면 auth-please stale → 입장권 칸 비우고 구글에 새로 → 새 로그인 → /t/login → 새 입장권으로 auth · other 면 자동 선택도 끈다', async () => {
  const cell = tchCell(20);
  const R = boot({ onf_tch: cell, onf_tout: '1' });
  login(R); await tick(); await tick();
  assert.strictEqual(R.fetches.length, 0, '전제: 남은 20일이면 안 묻는다');
  R.fromApp({ onf: 'outHello' }); R.fromApp({ onf: 'homeDrawn' });
  R.fromApp({ onf: 'auth-please', stale: false });
  R.sent.length = 0;
  R.fromApp({ onf: 'auth-please', stale: true });
  assert.ok(!('onf_tch' in R.ls), '⛔ 거절당한 입장권을 남겼다');
  assert.ok(R.calls.includes('prompt'), '⛔ 새로 받으러 구글에 안 갔다');
  assert.strictEqual(R.sent.length, 0, '⛔ 죽은 입장권·구글 토큰을 정적 화면에 줬다');
  login(R); await tick(); await tick();
  assert.strictEqual(R.fetches.length, 1, '⛔ 새 구글 토큰으로 /t/login 을 안 불렀다');
  const nt = JSON.parse(R.ls.onf_tch).tk;
  assert.deepStrictEqual(R.sent.map((x) => [x.m, x.o]), [[{ onf: 'auth', token: nt, hist: 1 }, APP]], '⛔ 새 입장권을 화면에 안 줬다');
  const O = boot({ onf_tch: cell, onf_tout: '1' });
  login(O); O.fromApp({ onf: 'outHello' }); O.fromApp({ onf: 'homeDrawn' }); O.fromApp({ onf: 'auth-please' });
  O.fromApp({ onf: 'auth-please', stale: true, other: true });
  assert.ok(O.calls.includes('disableAutoSelect') && !('onf_tch' in O.ls) && !('onf_id_tok' in O.ls));
});

t('C1 출처 자물쇠 — 정적 먼저 동안 노크·판 말(bookFrom 홈)은 그 액자 직접 자식 + 정적 출처만 · 남의 창·남의 출처·비슷한 이름은 버린다 · 한 번 정한 창만', async () => {
  const cell = tchCell(20), tk = JSON.parse(cell).tk;
  const R = boot({ onf_tch: cell, onf_tout: '1' });
  login(R); R.fromApp({ onf: 'outHello' }); R.fromApp({ onf: 'homeDrawn' });
  R.sent.length = 0;
  const other = { postMessage(m, o) { R.sent.push({ m: JSON.parse(JSON.stringify(m)), o, other: 1 }); } };
  R.fire({ onf: 'auth-please' }, other, APP);                                   // 남의 창
  R.fire({ onf: 'auth-please' }, R.win, 'https://app.ownify.co.kr.evil.com');   // 비슷한 이름
  R.fire({ onf: 'auth-please' }, R.win, 'http://app.ownify.co.kr');              // http
  R.fire({ onf: 'auth-please' }, { parent: R.win, postMessage() {} }, APP);      // 정적 판 안 액자(정적은 겹이 없다)
  R.fire({ onf: 'outHello' }, other, APP);
  assert.strictEqual(R.sent.length, 0, '⛔ 자물쇠 밖 말에 답했다: ' + JSON.stringify(R.sent));
  R.fromApp({ onf: 'auth-please' });
  assert.deepStrictEqual(R.sent.map((x) => x.m), [{ onf: 'auth', token: tk, hist: 1 }]);
  R.sent.length = 0;
  R.fromApp({ onf: 'bookHello' });
  assert.ok(R.sent.some((x) => x.m.onf === 'caps' && x.o === APP), '⛔ 정적 홈의 bookHello 에 답이 없다(홈 갈래 자물쇠)');
  //   한 번 정한 창(정적 판)만 — 그 뒤 구글 출처 노크는 안 받는다
  R.sent.length = 0;
  R.knockG();
  assert.ok(!R.sent.some((x) => x.m.onf === 'auth'), '⛔ 정한 창 말고 다른 창에 토큰을 줬다');
});

t('C2 과제 판(hwbook) 노크 자물쇠 — 구글 판이면 그대로 googleusercontent 만 · 정적 과제 판(hwOut)이면 그 액자 직접 자식 + 그 판 출처만(아래 H*)', () => {
  const blk = main.slice(main.indexOf('/* onf-hwbook:begin */'));
  assert.ok(/if \(hwFr && hwFrom\(ev\.source\)\) \{[^\n]*\n[^\n]*\n\s*if \(hwOut\) \{ if \(ev\.source !== hwFr\.contentWindow \|\| ev\.origin !== hwOut\.org\) return; \}\n\s*else \{ if \(d\.onf === 'outHello' \|\| d\.onf === 'outFail'\) return; try \{ if \(!\/\(\^\|\\\.\)googleusercontent\\\.com\$\/\.test\(new URL\(ev\.origin\)\.hostname\)\) return; \}/.test(blk), '⛔ 과제 판 노크 자물쇠가 바뀌었다');
});

t('E1 정적 화면이 노크한 뒤 그리기 전 outFail → 노크 칸을 비워 지금 길 구글 노크를 받는다(구글 토큰으로 답)', async () => {
  const R = boot({ onf_tch: tchCell(20), onf_tout: '1' }), tok = gtok();
  login(R, tok); R.fromApp({ onf: 'outHello' }); R.fromApp({ onf: 'auth-please', stale: false });
  R.fromApp({ onf: 'outFail', why: 'error' });
  R.sent.length = 0; R.knockG();
  assert.deepStrictEqual(R.sent.map((x) => x.m), [{ onf: 'auth', token: tok, hist: 1 }], '⛔ 물러난 뒤에도 노크 칸이 정적 창에 박혔다');
});

t('E2 열쇠 길(받아 둔 odk1 · reuse) + 정적 먼저 — 정적 문서 load 를 8초 덫이 안 세고 · 정적 노크가 「한 번 막힘」을 안 지운다 · 물러난 뒤엔 덫이 종전대로', async () => {
  const store = { onf_id_tok: odk(), onf_tch: tchCell(20), onf_tout: '1', onf_devkey_try: String(Date.now()) };
  const R = boot(store);
  assert.deepStrictEqual(R.nav, [TURL], '⛔ 열쇠 길에서 정적 먼저를 안 했다');
  R.load(); R.fromApp({ onf: 'outHello' }); R.advance(2000); R.fromApp({ onf: 'homeDrawn' }); R.fromApp({ onf: 'auth-please' });
  R.advance(60000);
  assert.strictEqual(R.calls.filter((c) => c === 'reload').length, 0, '⛔ 정적 문서 load 를 열쇠 덫이 셌다(새로 읽기)');
  assert.ok('onf_devkey_try' in store, '⛔ 정적 홈이 뜬 것을 열쇠 길이 뜬 것으로 쳤다');
  assert.ok('onf_id_tok' in store);
  const Q = boot({ onf_id_tok: odk(), onf_tch: tchCell(20), onf_tout: '1' });
  Q.load(); Q.fromApp({ onf: 'outFail', why: 'none' });
  Q.load(); Q.advance(8000);
  assert.strictEqual(Q.calls.filter((c) => c === 'reload').length, 1, '⛔ 물러난 지금 길(열쇠)의 8초 덫이 안 돈다');
});

t('E3 판 말은 그 판 출처만 — 다른 출처(pages.dev·구글)의 outFail 은 물러나게 못 하고 homeDrawn 은 확정 못 한다', async () => {
  for (const o of ['https://onf-app.pages.dev', KORIGIN]) {
    const R = boot({ onf_tch: tchCell(20), onf_tout: '1' });
    login(R); R.fromApp({ onf: 'outHello' });
    R.fire({ onf: 'outFail', why: 'x' }, R.win, o);
    assert.deepStrictEqual(R.nav, [TURL], '⛔ 다른 출처 outFail 로 물러났다: ' + o);
    R.fire({ onf: 'homeDrawn' }, R.win, o);
    R.advance(60000);
    assert.ok(R.nav.length > 1 && /AKfycb/.test(R.nav[1]), '⛔ 다른 출처 homeDrawn 으로 확정됐다: ' + o);
  }
});

t('E4 hello 때 입장권이 사라졌으면 outBoot 없이 물러난다 · 꼴 틀린 입장권 칸은 없는 것', async () => {
  const R = boot({ onf_tch: tchCell(20), onf_tout: '1' });
  login(R); delete R.ls.onf_tch;
  R.fromApp({ onf: 'outHello' });
  assert.ok(!R.sent.some((x) => x.m.onf === 'outBoot'), '⛔ 빈 입장권을 보냈다');
  assert.ok(R.nav.length > 1 && /AKfycb/.test(R.nav[1]), '⛔ 입장권 없이 정적 판에 머물렀다');
  const body = b64({ e: 't@ownify.co.kr' });   // 계정은 맞고(계정 대조를 지나) 꼴만 틀린 칸
  for (const tk of ['tch.' + body + '.' + 'S'.repeat(10), 'tch.' + body + '.' + 'S'.repeat(43) + '<', 'xtch.' + body + '.' + 'S'.repeat(43), 'tch.' + body]) {
    const B = boot({ onf_tch: JSON.stringify({ tk, x: now() + 20 * 86400 }), onf_tout: '1' });
    login(B); await tick(); await tick();
    assert.ok(!B.staticOpen(), '⛔ 꼴 틀린 입장권으로 정적 먼저: ' + tk);
    assert.strictEqual(B.fetches.length, 1, '⛔ 꼴 틀린 칸이 있다고 새로 안 물었다: ' + tk);
  }
});

t('E5 이중 잠금 한 겹씩 — 정적 먼저 동안 pages.dev(우리 다른 정적 출처) 직접 자식 노크·bookHello 는 버린다 · 판 출처라도 판 안 후손의 bookHello 는 버린다', async () => {
  const R = boot({ onf_tch: tchCell(20), onf_tout: '1' });
  login(R); R.fromApp({ onf: 'outHello' }); R.fromApp({ onf: 'homeDrawn' });
  R.sent.length = 0;
  R.fire({ onf: 'auth-please' }, R.win, 'https://onf-app.pages.dev');
  R.fire({ onf: 'bookHello' }, R.win, 'https://onf-app.pages.dev');
  const kid = { parent: R.win, postMessage(m, o) { R.sent.push({ m: JSON.parse(JSON.stringify(m)), o, kid: 1 }); } };
  R.fire({ onf: 'bookHello' }, kid, APP);
  assert.strictEqual(R.sent.length, 0, '⛔ 잠금 한 겹을 넘었다: ' + JSON.stringify(R.sent));
  R.fromApp({ onf: 'bookHello' });
  assert.ok(R.sent.some((x) => x.m.onf === 'caps'), '전제: 그 판 창 bookHello 는 받는다');
});

t('D1 입장권은 주소·기록·로그 어디에도 안 실린다(정적 먼저 성공·물러남·새로 받기 전부)', async () => {
  const runs = [];
  const A = boot({ onf_tch: tchCell(20), onf_tout: '1' }, { search: '?tout=1' }); login(A); A.fromApp({ onf: 'outHello' }); A.fromApp({ onf: 'homeDrawn' }); A.fromApp({ onf: 'auth-please' }); runs.push(A);
  const B = boot({ onf_tch: tchCell(20), onf_tout: '1' }); login(B); B.fromApp({ onf: 'outHello' }); B.fromApp({ onf: 'outFail', why: 'auth' }); B.advance(60000); runs.push(B);
  const C = boot({}); login(C); await tick(); await tick(); runs.push(C);
  const D = boot({ onf_tch: tchCell(20), onf_tout: '1' }); login(D); D.fromApp({ onf: 'outHello' }); D.fromApp({ onf: 'homeDrawn' }); D.fromApp({ onf: 'auth-please', stale: true }); login(D); await tick(); await tick(); runs.push(D);
  for (const R of runs) {
    const seen = R.opened().concat(R.logs, [R.g.location.href, R.g.location.search]);
    assert.ok(!seen.some((s) => /tch\./.test(s)), '⛔ 입장권이 주소·로그에 실렸다: ' + seen.filter((s) => /tch\./.test(s)).join(' | '));
  }
});

t('D2 onf-frame.js 없는 옛 사본 — 입장권 받기·정적 먼저 둘 다 조용히 안 함(지금 길)', async () => {
  const R = boot({ onf_tch: tchCell(20), onf_tout: '1' }, { noFrameJs: true });
  login(R); await tick();
  assert.strictEqual(R.fetches.length, 0);
  assert.ok(!R.staticOpen() && R.execOpen());
});

/* ── 🏫 머리 미리 받기(tPre · 2026-10-30 「새로 고침 2배」) — 머리 스크립트를 따로 돌린다(본 스크립트보다 먼저 · ONF 없이) ── */
const HEAD = /<script>(\/\* 🏫 정적 먼저 사본 미리 받기[\s\S]*?)<\/script>/.exec(html);
function head(store, opt) {
  opt = opt || {};
  const ls = store || {}, fetches = [], ss = opt.ss || {};
  const g = { navigator: Object.assign({}, CHROME, opt.nav || {}), location: { search: opt.search || '' },
    sessionStorage: { getItem: (k) => (k in ss ? ss[k] : null), setItem: (k, v) => { ss[k] = String(v); } }, URLSearchParams, Date, JSON, Math, Promise, Number,
    localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: (k) => { delete ls[k]; } },
    matchMedia: () => ({ matches: false }), setTimeout: (f) => { g.__tm = f; return 1; }, clearTimeout() {}, AbortController,
    fetch: (url, init) => { fetches.push({ url, init }); return opt.fetch ? opt.fetch(url, init) : Promise.resolve({ json: () => Promise.resolve({ ok: true, api: 1, c: {} }) }); } };
  g.window = g; g.top = opt.framed ? {} : g; g.self = g;
  vm.createContext(g); vm.runInContext(SW + '\n' + HEAD[1], g);
  return { g, fetches, pre: g.tPre };
}
const eligible = (o) => Object.assign({ onf_tout: '1', onf_tch: tchCell(20) }, o);
const PRE_CASES = [[eligible({}), {}], [{ onf_tch: tchCell(20) }, { search: '?tout=1' }], [eligible({}), { search: '?tout=0' }], [{ onf_tch: tchCell(20) }, {}],
  [eligible({ onf_tch: tchCell(-1) }), {}], [eligible({ onf_tch: '{bad' }), {}], [{ onf_tout: '1' }, {}], [eligible({ onfTOutFail: (Date.now() + 3600000) + ',3' }), {}],
  [eligible({ onfTOutFail: (Date.now() + 3600000) + ',3' }), { search: '?tout=1' }], [eligible({ onfTOutFail: String(Date.now() - 2 * 86400000) }), {}], [eligible({ onfTOutFail: '0,1' }), {}], [eligible({ onfTOutFail: (Date.now() - 1) + ',2' }), {}], [eligible({ onf_devkey_off: String(Date.now()) }), {}],
  [eligible({}), { search: '?mode=student&t=Tok_1' }], [eligible({}), { search: '?mode=student&t=a<b' }], [eligible({}), { search: '?mode=student' }], [eligible({}), { search: '?mode=hwbook&t=Tok_1' }], [eligible({}), { nav: { standalone: true } }],
  [eligible({}), { nav: MACSAFARI }], [eligible({}), { nav: IPHONE }], [eligible({}), { nav: IPAD }],
  //   📱 tout=2(WebKit·홈 화면 앱도) — 기억값 · 주소 · 그날 물러남 · 열쇠 꺼짐 기기도 · mode 는 여전히 안 함
  [eligible({ onf_tout: '2' }), { nav: MACSAFARI }], [eligible({ onf_tout: '2' }), { nav: IPHONE }], [eligible({ onf_tout: '2' }), { nav: IPAD }], [eligible({ onf_tout: '2' }), { nav: Object.assign({ standalone: true }, IPAD) }],
  [{ onf_tch: tchCell(20) }, { search: '?tout=2', nav: IPAD }], [eligible({ onf_tout: '2' }), {}], [eligible({ onf_tout: '2', onf_devkey_off: String(Date.now()) }), {}],
  [eligible({ onf_tout: '2', onfTOutFail: String(Date.now()) }), { nav: IPAD }], [eligible({ onf_tout: '2', onfTOutFail: String(Date.now()) }), { search: '?tout=2', nav: IPAD }],
  [eligible({ onf_tout: '2' }), { search: '?mode=student&t=Tok_1', nav: IPAD }], [eligible({ onf_tout: '2' }), { search: '?tout=1', nav: IPAD }], [eligible({ onf_tout: '2' }), { search: '?tout=0', nav: IPAD }]];

t('P1 머리 미리 받기 — 묻는 때 = tOutQ 와 같다(스위치·주소·입장권·그날 물러남·열쇠 꺼짐·mode·홈 화면 앱·WebKit 전부) · POST <Worker>/t/home/get {tk} 머리말 없음 · 저장소에 안 쓴다', () => {
  assert.ok(HEAD, '⛔ 머리 미리 받기 스크립트가 없다');
  assert.ok(html.indexOf(HEAD[0]) < html.indexOf('<link rel="stylesheet"'), '⛔ 스타일시트 뒤에 있다(스타일을 기다린다)');
  let fired = 0;
  for (const [store, opt] of PRE_CASES) {
    const before = JSON.stringify(store), hs = JSON.parse(before), H = head(hs, opt), R = boot(JSON.parse(before), opt);
    const q = R.g.tOutQ();
    assert.strictEqual(H.fetches.length === 1, q, '⛔ 머리 미리 받기와 tOutQ 가 다르다: ' + JSON.stringify([Object.keys(store), opt.search, opt.nav && opt.nav.platform]) + ' 머리=' + H.fetches.length + ' tOutQ=' + q);
    if (H.fetches.length) {
      fired++;
      const f = H.fetches[0], tk = JSON.parse(store.onf_tch).tk;
      assert.strictEqual(f.url, WORKER + '/t/home/get');
      assert.strictEqual(f.init.method, 'POST'); assert.ok(!f.init.headers, '⛔ 머리말 = 사전 요청');
      assert.deepStrictEqual(JSON.parse(f.init.body), { tk });
      assert.strictEqual(H.pre.tk, tk);
    } else assert.strictEqual(H.pre, null);
    assert.strictEqual(JSON.stringify(hs), before, '⛔ 머리 스크립트가 저장소를 바꿨다');
  }
  assert.ok(fired >= 3, '전제: 묻는 경우가 셋 넘게 있었다 — ' + fired);
  assert.strictEqual(head(eligible({}), { framed: true }).fetches.length, 0, '⛔ 남의 액자 안에서 물었다');
});

/* ── 📱 tout=2 — WebKit(아이패드·아이폰·맥 사파리)·홈 화면 앱도 정적 먼저(2026-10-30 · 익명 다리 ONF_TeacherBridge) ── */
t('W1 tout=2 · WebKit·홈 화면 앱 + 입장권 → 구글 버튼 없이 곧장 정적 판 먼저(2026-10-31 아이패드 7초 = 사람 손) → outBoot{tk} · 화면 노크엔 auth{tch} · 받아 둔 구글 토큰은 안 쓴다 · One Tap 도 안 띄운다', async () => {
  for (const nav of [MACSAFARI, IPHONE, IPAD, Object.assign({ standalone: true }, IPAD)]) {
    const cell = tchCell(20), tk = JSON.parse(cell).tk;
    const R = boot({ onf_tch: cell, onf_id_tok: gtok() }, { search: '?tout=2', nav });
    assert.strictEqual(R.ls.onf_tout, '2');
    assert.deepStrictEqual(R.nav, [TURL], '⛔ tout=2 WebKit 이 로그인 전에 정적 판을 안 열었다(구글 버튼을 기다린다 = 7초): ' + nav.platform + ' ' + JSON.stringify(R.nav));
    assert.ok(R.g.tchOnly === true && R.g.pending === '' && !R.execOpen(), '⛔ WebKit 이 받아 둔 구글 토큰으로 구글 exec 를 열 수 있게 됐다(구글 창구 전엔 쿠키가 없다)');
    assert.ok(R.els.lock.hidden === true && R.els.app.hidden === false, '⛔ 로그인 화면이 정적 홈을 가린다');
    assert.ok(R.calls.indexOf('prompt') < 0, '⛔ 입장권으로 연 홈 위에 One Tap 을 띄웠다');
    assert.strictEqual(R.fetches.filter((f) => /\/t\/login$/.test(f.url)).length, 0, '전제: 남은 20일 = 안 묻는다');
    R.fromApp({ onf: 'outHello' });
    assert.deepStrictEqual(R.sentTo(APP), [{ onf: 'outBoot', tk }]);
    R.fromApp({ onf: 'homeDrawn' }); R.sent.length = 0;
    R.fromApp({ onf: 'auth-please', stale: false });
    assert.deepStrictEqual(R.sent.map((x) => [x.m, x.o]), [[{ onf: 'auth', token: tk, hist: 1 }, APP]], '⛔ 정적 화면에 입장권 대신 다른 것을 줬다');
    login(R); await tick(); await tick();   // 나중에 구글 로그인(다른 길에서 prompt)이 와도 다시 열지 않는다
    assert.deepStrictEqual(R.nav, [TURL], '⛔ 로그인이 다시 열기를 불렀다');
  }
  //   🪟 학생 한 명 창(꼴 맞는 t · 2026-11-29)도 곧장 정적 판(그 mode·t) — 구글 버튼 없이
  { const P = boot({ onf_tout: '2', onf_tch: tchCell(20) }, { nav: IPAD, search: '?mode=student&t=abc' });
    assert.ok(P.g.tchOnly && P.nav.length === 1 && P.nav[0] === TURL + '?mode=student&t=abc', '⛔ 아이패드 학생 창이 정적 판으로 곧장 안 갔다: ' + JSON.stringify(P.nav)); }
  //   입장권 없음 · 그날 물러남 기억 · 꼴 틀린 학생 한 명 창 = 종전대로 로그인 화면(구글 버튼)
  for (const [st, sr] of [[{ onf_tout: '2' }, ''], [{ onf_tout: '2', onf_tch: tchCell(20), onfTOutFail: (Date.now() + 3600000) + ',2' }, ''], [{ onf_tout: '2', onf_tch: tchCell(20) }, '?mode=student&t=a%3Cb']]) {
    const L = boot(st, { nav: IPAD, search: sr });
    assert.ok(L.nav.length === 0 && !L.g.tchOnly && L.g.document.getElementById('lock').hidden !== true, '⛔ 정적 먼저를 못 탈 때 로그인 화면이 아니다: ' + JSON.stringify(st) + sr);
  }
  //   tout=1 은 종전대로 WebKit 을 뺀다 · 크롬에선 2 = 1
  const O = boot({ onf_tch: tchCell(20), onf_tout: '1' }, { nav: IPAD }); login(O);
  assert.ok(!O.staticOpen() && O.execOpen(), '⛔ tout=1 이 WebKit 에서 정적 먼저를 했다');
  const C = boot({ onf_tch: tchCell(20), onf_tout: '2' }); login(C);
  assert.ok(C.staticOpen(), '⛔ 크롬에서 tout=2 가 정적 먼저를 안 했다');
  const Z = boot({ onf_tch: tchCell(20), onf_tout: '2' }, { search: '?tout=0', nav: IPAD }); login(Z);
  assert.ok(Z.ls.onf_tout === '0' && !Z.staticOpen());
});
t('D0 기본값 한 곳(머리 toutOf · TOUT_DEF) — 주소 > 기억 > 기본 · 기본은 \'0\'(시험) 또는 \'2\'(넓힘: 크롬 류 + WebKit·홈 화면 앱 — 익명 다리 꺼진 빌드면 판 outFail anon) · ?tout=0 은 기본보다 앞선다 · 머리·본 스크립트 같은 답', async () => {
  assert.ok(DEF === '0' || DEF === '1' || DEF === '2', '⛔ 기본값이 0·1·2 가 아니다: ' + DEF);   // '1' = 크롬 류만 기본 켬(2026-10-31 · WebKit 은 아이패드 실기기 확인 뒤 '2')
  assert.strictEqual((html.match(/function toutOf\(/g) || []).length, 1, '⛔ 판정 함수가 한 벌이 아니다');
  assert.ok(HEAD[1].includes("toutOf(sw, ls.getItem('onf_tout'))") && !/\? sw : ls\.getItem\('onf_tout'\)/.test(HEAD[1]), '⛔ 머리가 스위치를 따로 판정한다');
  const T = boot({}).g.toutOf;
  for (const [sw, kept, want] of [['1', '0', '1'], ['2', null, '2'], ['0', '2', '0'], [null, '1', '1'], [null, '0', '0'], [null, null, DEF], ['x', 'y', DEF], [null, '', DEF]]) assert.strictEqual(T(sw, kept), want, JSON.stringify([sw, kept]));
  //   주소·기억 없는 기기 — 크롬 = 기본이 0 아니면 정적 먼저 · WebKit(아이패드) = 기본 2 일 때만
  for (const [nav, on] of [[CHROME, DEF !== '0'], [IPAD, DEF === '2'], [Object.assign({ standalone: true }, IPAD), DEF === '2']]) {
    const R = boot({ onf_tch: tchCell(20) }, { nav }); login(R); await tick(); await tick();
    assert.strictEqual(R.staticOpen(), on, '⛔ 기본값 ' + DEF + ' 인데 ' + nav.platform + (nav.standalone ? '(홈 화면 앱)' : '') + ' 정적 먼저=' + R.staticOpen());
    assert.ok(!('onf_tout' in R.ls), '⛔ 기본값을 기기에 기억했다(다음에 기본을 바꿔도 안 따라온다)');
    assert.strictEqual(head({ onf_tch: tchCell(20) }, { nav }).fetches.length === 1, on, '⛔ 머리 미리 받기가 기본값을 다르게 본다: ' + nav.platform);
  }
  const Z = boot({ onf_tch: tchCell(20) }, { search: '?tout=0' }); login(Z);
  assert.ok(Z.ls.onf_tout === '0' && !Z.staticOpen(), '⛔ ?tout=0 이 기본을 못 이겼다');
  const Y = boot({ onf_tch: tchCell(20), onf_tout: '0' }, { nav: IPAD }); login(Y); await tick();
  assert.ok(!Y.staticOpen(), '⛔ 기억된 0 이 기본을 못 이겼다');
});

t('W2 tout=2 WebKit 입장권은 저장소에 남는다(다음 열기) — /t/login 답 · 구글 홈이 준 입장권(BOOT.tch) 둘 다 · tout 없으면 종전대로 메모리만 · 저장 실패 = 메모리', async () => {
  for (const nav of [IPHONE, IPAD, Object.assign({ standalone: true }, IPAD)]) {
    const R = boot({ onf_tout: '2' }, { nav });
    login(R); await tick(); await tick();
    assert.ok(R.execOpen() && !R.staticOpen(), '전제: 입장권 없는 첫 열기 = 지금 길');
    assert.ok(/^tch\./.test(JSON.parse(R.ls.onf_tch || 'null').tk), '⛔ tout=2 WebKit 이 /t/login 입장권을 저장 안 했다: ' + nav.platform);
    //   /t/login 꺼짐(TLOGIN 0)이면 구글 홈(#122)이 준 입장권으로
    const G = boot({ onf_tout: '2' }, { nav, fetch: () => ({ status: 503, body: { ok: false, reason: 'off' } }) }), gt = gtok();
    login(G, gt); await tick(); await tick();
    assert.ok(!('onf_tch' in G.ls), '전제: /t/login 꺼짐');
    G.knockG(); const nt = tch('g'); G.fire({ onf: 'tch', tk: nt }, G.lastSrc, KORIGIN);
    assert.strictEqual(JSON.parse(G.ls.onf_tch).tk, nt, '⛔ tout=2 WebKit 이 구글 홈 입장권을 저장 안 했다');
    //   다음 열기(새 껍데기 · 구글 버튼 로그인) = 정적 먼저
    const N = boot({ onf_tout: '2', onf_tch: G.ls.onf_tch }, { nav }); login(N);
    assert.deepStrictEqual(N.nav, [TURL], '⛔ 받아 둔 입장권으로 다음 열기가 정적 먼저를 안 탔다');
  }
  const M = boot({ ...OFF }, { nav: IPAD }); login(M); await tick(); await tick();
  assert.ok(!('onf_tch' in M.ls) && M.g.tchGet(), '⛔ tout 없는 WebKit 이 입장권을 저장소에 남겼다(또는 메모리에도 없다)');
  const F = boot({ onf_tout: '2' }, { nav: IPAD }); F.g.localStorage.setItem = () => { throw new Error('QuotaExceeded'); };
  login(F); await tick(); await tick();
  assert.ok(F.g.tchGet() && /^tch\./.test(F.g.tchGet().tk), '⛔ 저장 못 한 기기가 이 페이지에서도 입장권을 잃었다');
});

t('W3 tout=2 WebKit 판이 outFail(anon — 익명 다리 꺼진 빌드) → 지금 길 + 그날 기억(clog reopen:tout-fail-anon) → 그날 다음 열기는 바로 지금 길', async () => {
  const beacons = [], nav = Object.assign({ sendBeacon: (u, b) => { beacons.push(JSON.parse(b)[0].c); return true; } }, IPAD), store = { onf_tch: tchCell(20), onf_tout: '2' };
  const R = boot(store, { nav }); login(R);
  R.fromApp({ onf: 'outFail', why: 'anon' });
  assert.ok(R.nav[0] === TURL && /AKfycb/.test(R.nav[R.nav.length - 1]), '⛔ 익명 다리 꺼짐에 지금 길로 안 갔다: ' + JSON.stringify(R.nav));
  assert.ok(Number(String(store.onfTOutFail).split(',')[0]) > Date.now() + 3600000 && beacons.indexOf('reopen:tout-fail-anon') >= 0 && beacons.indexOf('fallback:thome:fail-anon:1') >= 0, '⛔ 익명 다리 꺼짐 물러남이 하루(hard) 기억·기록이 아니다: ' + store.onfTOutFail + ' ' + beacons);
  const N = boot(store, { nav: IPAD }); login(N);
  assert.ok(!N.staticOpen() && N.execOpen());
});

t('W4 입장권만으로 연 정적 홈(tchOnly)이 그리기 전에 물러나면 → 구글 exec 를 바로 열지 않고 로그인 화면(구글 창구) → 누르면 지금 길 · 로그인 뒤 물러남은 종전대로 곧장 지금 길', async () => {
  for (const kick of [(R) => R.fromApp({ onf: 'outFail', why: 'copy' }), (R) => R.advance(9000), (R) => { R.fromApp({ onf: 'outHello' }); R.advance(24000); }]) {   // 📱 구글 없는 기기 = 시한 세 배(아래 W4s)
    const R = boot({ onf_tch: tchCell(20), onf_tout: '2' }, { nav: IPAD });
    assert.deepStrictEqual(R.nav, [TURL]);
    kick(R);
    assert.deepStrictEqual(R.nav, [TURL], '⛔ 구글 창구 전에 구글 exec 를 열었다(WebKit 「화면이 안 열렸어요」): ' + JSON.stringify(R.nav));
    assert.ok(R.els.lock.hidden === false && R.els.app.hidden === true && R.els.wait.hidden === true, '⛔ 물러난 뒤 로그인 화면이 안 보인다(빈 화면·도는 원에 갇힘)');
    assert.ok(!R.els.gateBack || R.els.gateBack.hidden !== false, '⛔ 돌아갈 홈이 없는데 「홈으로 돌아가기」를 보였다');
    login(R); await tick(); await tick();
    assert.ok(R.execOpen() && R.els.lock.hidden === true && R.els.app.hidden === false && R.els.wait.hidden === false, '⛔ 로그인 뒤 지금 길이 안 열렸다: ' + JSON.stringify(R.nav));
    R.knockG(); assert.ok(R.sent.some((x) => x.g && x.m.onf === 'auth' && /^x\./.test(x.m.token)), '⛔ 물러난 지금 길 노크에 구글 토큰을 안 줬다');
  }
  //   로그인 뒤(구글 토큰 있음) 물러남 = 종전 그대로 곧장 지금 길
  const Q = boot({ onf_tch: tchCell(20), onf_tout: '2' }, { nav: IPAD }); login(Q); await tick();
  Q.fromApp({ onf: 'outFail', why: 'copy' });
  assert.ok(Q.execOpen() && Q.els.lock.hidden === true, '⛔ 구글 토큰이 있는데 로그인 화면을 또 보였다');
});

t('W4s 📱 구글 토큰 없는 기기(WebKit · 입장권만) — 정적 판 시한 세 배(느린 망에 로그인부터 띄우지 않게) · 시한 넘김·망으로 물러나도 물러남 기억 0(다음 열기 = 다시 정적 판) · 판이 못 연다고 한 것(outFail)은 종전대로 기억 · 구글 토큰 있으면 종전 시한 (Peter 아이폰 2026-11-26 「수업 자료 들어가려니 다시 로그인」)', async () => {
  const R = boot({ onf_tch: tchCell(20), onf_tout: '2' }, { nav: IPAD });
  R.advance(3000); assert.ok(R.els.lock.hidden !== false, '⛔ 3초 만에 로그인 화면(시한 세 배여야 한다)');
  R.advance(6000); assert.ok(R.els.lock.hidden === false, '전제: 9초 뒤엔 물러나 로그인 화면');
  assert.strictEqual(R.g.localStorage.getItem('onfTOutFail'), null, '⛔ 느린 망 물러남을 기억했다 — 다음 열기도 로그인부터');
  const H = boot({ onf_tch: tchCell(20), onf_tout: '2' }, { nav: IPAD });
  H.fromApp({ onf: 'outFail', why: 'copy' });
  assert.ok(H.g.localStorage.getItem('onfTOutFail') !== null, '⛔ 판이 못 연다고 한 것(outFail)은 기억해야 한다');
  const G = boot({ onf_tch: tchCell(20), onf_tout: '2' }, { nav: IPAD }); login(G); await tick();
  assert.ok(G.nav.length >= 1);
  const W = fs.readFileSync(path.join(__dirname, '..', 'teacher', 'index.html'), 'utf8');
  assert.match(W, /function gNone\(\) \{ return !pending && devkeyOff\(\); \}/, '구글 없는 기기 = 이 페이지 구글 토큰 없음 + 열쇠 못 쓰는 기기');
  assert.match(W, /me\.hw = helloAt\(hwFr, outWait\(HWOUT_HELLO_MS\), function \(k\) \{ if \(!me\.hi && !me\.ok\) hwOutBack\(me, helloWhyOf\(k\)\); \}\); \}/, '과제 판 머리 시한도 세 배(⏳ hello 시계 helloAt 로 · 2026-11-29)');
  assert.match(W, /hwOutBack\(me, 'paint'\); \}, outWait\(HWOUT_KNOCK_MS\)\); \}/, '과제 판 노크 시한도 세 배');
  assert.match(W, /if \(!outSlow\(why\)\) ONF\.frame\.fallBack\('hwbook', why\);/, '과제 판 느린 물러남은 기억 안 남김');
  assert.match(W, /if \(!outSlow\(why\)\) ONF\.frame\.fallBack\(key, why\);/, '선생님 홈·확장 창 느린 물러남도');
});

t('W5r 🔄 새로 고침 되살리기(rs:1) 판이 로그인 문에 걸려 「홈으로 돌아가기」 = 판 기억을 지운다(껍데기 onfHwUp · 홈에 hwClosed) — 안 지우면 새로 고침마다 문이 다시 떴다(검토 2 ⑤) · 보통 열기 문은 종전 그대로', async () => {
  for (const rs of [1, 0]) {
    const R = boot({ onf_tch: tchCell(20), onf_tout: '2', onf_hwout: '0' }, { nav: IPAD });
    R.fromApp({ onf: 'outHello' }); R.fromApp({ onf: 'homeDrawn' }); R.fromApp({ onf: 'auth-please', stale: false }); R.sent.length = 0;
    try { R.g.sessionStorage.setItem('onfHwUp', String(Date.now())); } catch (e) {}
    R.fromApp(rs ? { onf: 'hwbook', t: 'tokA', l: '', rs: 1 } : { onf: 'hwbook', t: 'tokA', l: '' });
    assert.ok(R.els.lock.hidden === false, '전제: 로그인 문');
    R.els.gateBack.onclick();
    const closed = R.sentTo(APP).some((m) => m.onf === 'hwClosed'), up = R.g.sessionStorage.getItem('onfHwUp');
    if (rs) assert.ok(closed && up === null, '⛔ 되살리기 문에서 돌아갔는데 판 기억이 남았다(다음 새로 고침에 또 문)');
    else assert.ok(!closed && up !== null, '⛔ 보통 열기 문에서 돌아가기가 판 기억을 건드렸다');
  }
});

t('W5 입장권만으로 연 홈(tchOnly)의 구글 과제 판(정적 판 끔 ?hwout=0) — 미리 띄우기(hwbookWarm)는 안 하고 · 열기(hwbook)는 로그인 화면(+「홈으로 돌아가기」) → 누르면 과제 판 + hwOpened · 돌아가기 = 정적 홈 그대로 · 로그인 뒤엔 바로', async () => {
  const R = boot({ onf_tch: tchCell(20), onf_tout: '2', onf_hwout: '0' }, { nav: IPAD });
  R.fromApp({ onf: 'outHello' }); R.fromApp({ onf: 'homeDrawn' }); R.fromApp({ onf: 'auth-please', stale: false }); R.sent.length = 0;
  R.fromApp({ onf: 'hwbookWarm', t: 'tokA' });
  assert.ok(!R.g.hwBox, '⛔ 구글 창구 전에 과제 판(구글 exec)을 미리 띄웠다 — 쿠키 없는 액자');
  R.fromApp({ onf: 'hwbook', t: 'tokA', l: '' });
  assert.ok(!R.g.hwBox && R.els.lock.hidden === false && R.els.app.hidden === true && R.els.gateBack.hidden === false, '⛔ 과제 판 열기가 로그인 화면(+돌아가기)을 안 거쳤다');
  assert.ok(/과제 판/.test(R.els.why.textContent), '⛔ 왜 로그인하는지 말하지 않는다');
  assert.ok(R.calls.indexOf('prompt') < 0, '⛔ One Tap(닫으면 몇 시간 안 뜸)을 썼다 — 버튼으로');
  R.els.gateBack.onclick();
  assert.ok(R.els.lock.hidden === true && R.els.app.hidden === false && !R.g.hwBox && R.g.gateGo === null, '⛔ 「홈으로 돌아가기」가 정적 홈으로 안 돌아갔다');
  login(R); await tick();
  assert.ok(!R.g.hwBox, '⛔ 그만둔 과제 판이 로그인 뒤 열렸다');
  //   다시 누르고 로그인 = 과제 판
  const S = boot({ onf_tch: tchCell(20), onf_tout: '2', onf_hwout: '0' }, { nav: IPAD });
  S.fromApp({ onf: 'outHello' }); S.fromApp({ onf: 'homeDrawn' }); S.fromApp({ onf: 'auth-please', stale: false }); S.sent.length = 0;
  S.fromApp({ onf: 'hwbook', t: 'tokA', l: '' });
  assert.ok(!S.g.hwBox && S.sentTo(APP).every((m) => m.onf !== 'hwOpened'));
  login(S); await tick();
  assert.ok(S.g.hwBox && S.els.lock.hidden === true && S.els.app.hidden === false, '⛔ 로그인 뒤 과제 판이 안 열렸다');
  assert.ok(S.sentTo(APP).some((m) => m.onf === 'hwOpened'), '⛔ 홈에 hwOpened 를 안 알렸다(모아 보기 창이 남는다)');
  //   로그인 뒤엔 문 없이 바로 · 미리 띄우기도
  S.fromApp({ onf: 'hwbookBack' });
  const T = boot({ onf_tch: tchCell(20), onf_tout: '2', onf_hwout: '0' }, { nav: IPAD }); login(T); await tick();
  T.fromApp({ onf: 'outHello' }); T.fromApp({ onf: 'homeDrawn' }); T.fromApp({ onf: 'auth-please', stale: false });
  T.fromApp({ onf: 'hwbookWarm', t: 'tokB' });
  assert.ok(T.g.hwBox && T.g.hwWarmOn, '⛔ 로그인 뒤 미리 띄우기가 안 됐다');
});

t('W5b 입장권만으로 연 홈(tchOnly)의 정적 과제 판(기본) — 로그인 화면 없이 바로 연다 · 미리 띄우기도 한다(Peter 2026-10-31 「구글 확인 없이 열리는데 이어 쓰기에서 계정 확인 — 순서가 이상해」 · 「Luna 이어 쓰기 로딩 오래」) · 정적 판이 안 뜨면 그때 로그인(판 층 숨김 · 돌아가기 = 판 닫기) · 미리 띄운 판이 안 뜨면 조용히 걷는다', async () => {
  const R = boot({ onf_tch: tchCell(20), onf_tout: '2' }, { nav: IPAD });
  R.fromApp({ onf: 'outHello' }); R.fromApp({ onf: 'homeDrawn' }); R.fromApp({ onf: 'auth-please', stale: false }); R.sent.length = 0;
  R.fromApp({ onf: 'hwbookWarm', t: 'tokA' });
  assert.ok(R.g.hwBox && R.g.hwWarmOn && R.g.hwOut, '⛔ 정적 과제 판인데 미리 띄우지 않았다');
  assert.ok(R.els.lock.hidden !== false, '⛔ 미리 띄우기가 로그인 화면을 띄웠다');
  R.fromApp({ onf: 'hwbook', t: 'tokA', l: '' });
  assert.ok(R.g.hwBox && !R.g.hwWarmOn && R.els.lock.hidden !== false && R.g.gateGo == null, '⛔ 정적 과제 판인데 로그인 화면을 거쳤다');
  assert.ok(R.sentTo(APP).some((m) => m.onf === 'hwOpened'), '⛔ 홈에 hwOpened 를 안 알렸다');
  //   보이는 정적 판이 안 떴다 → 로그인 화면(판 층 숨김) · 돌아가기 = 판 닫기
  R.g.hwOutBack(R.g.hwOut, 'paint');
  assert.ok(R.els.lock.hidden === false && R.els.gateBack.hidden === false && R.g.hwBox && R.g.gateBackOn === true, '⛔ 구글 판으로 물러날 때 로그인 화면을 안 거쳤다(쿠키 없는 액자)');
  assert.ok(/html\.onf-gating \.onf-hwbox, html\.onf-gating \.onf-hwbk, html\.onf-gating \.onf-hwdiv, html\.onf-gating \.onf-hwcover, html\.onf-gating \.onf-bookpanel \{ visibility:hidden !important/.test(html) && /function gate\([^)]*\) \{[^\n]*\n  gateGo = go; gateBackOn = !!back;\n  gating\(true\);/.test(html), '⛔ 로그인 화면 동안 판 층(과제 판·옆 교재·손잡이)을 숨기지 않는다 — 판이 로그인 화면을 덮는다');
  R.els.gateBack.onclick();
  assert.ok(R.els.lock.hidden === true && !R.g.hwBox, '⛔ 「홈으로 돌아가기」가 물러난 과제 판을 안 닫았다');
  //   미리 띄운 정적 판이 안 떴다 → 조용히 걷는다(로그인 화면 없음)
  const S = boot({ onf_tch: tchCell(20), onf_tout: '2' }, { nav: IPAD });
  S.fromApp({ onf: 'outHello' }); S.fromApp({ onf: 'homeDrawn' }); S.fromApp({ onf: 'auth-please', stale: false });
  S.fromApp({ onf: 'hwbookWarm', t: 'tokB' }); assert.ok(S.g.hwWarmOn && S.g.hwOut);
  S.g.hwOutBack(S.g.hwOut, 'hello');
  assert.ok(!S.g.hwBox && S.els.lock.hidden !== false, '⛔ 미리 띄운 판이 물러나며 로그인 화면을 띄웠거나 쿠키 없는 구글 판을 남겼다');
});

t('W5c 입장권만으로 연 홈의 정적 과제 판(2026-10-31 전수 검수) — 옆 교재는 로그인 없이 연다(교재 exec = 익명 배포 · 로그인 문을 넣었다 걷음) · 경계 손잡이는 판과 같이 걷힌다(주석 끝에 붙어 안 돌던 회귀) · 미리 띄운 정적 판이 살아 있으면 입장권이 사라져도 로그인 안 묻고 그 판', () => {
  const R = boot({ onf_tch: tchCell(20), onf_tout: '2' }, { nav: IPAD });
  R.fromApp({ onf: 'outHello' }); R.fromApp({ onf: 'homeDrawn' }); R.fromApp({ onf: 'auth-please', stale: false });
  R.fromApp({ onf: 'hwbook', t: 'tokA', l: '' });
  const bw = { name: 'hwwin', postMessage() {} }; R.g.hwFr.contentWindow = bw;
  let execs = 0; R.g.ONF.frame.openExec = () => { execs++; return { stop() {} }; }; R.g.ONF.api = { EXEC: R.g.EXEC };   // 교재 주소 거름(teacherBookSrc)이 EXEC 를 쓴다 — teacher-shell 검사와 같은 대역
  R.fire({ onf: 'auth-please' }, bw, R.g.hwOut.org);
  R.fire({ onf: 'hwbookView', v: 'side', href: 'https://class.ownify.co.kr/?mode=share&t=tokA&fileId=FILEaaaaaaaa01&sheetName=E3' }, bw, R.g.hwOrigin);
  assert.ok(R.els.lock.hidden !== false && R.g.gateGo == null, '⛔ 옆 교재에 로그인을 물었다 — 교재 exec 는 익명 배포라 쿠키가 필요 없다');
  assert.strictEqual(execs, 1, '⛔ 옆 교재를 안 열었다');
  //   정적 판이 구글 판으로 물러나면 보기를 사진으로(구글 판은 사진으로 새로 뜬다 — 옛 옆 교재가 남으면 판과 어긋난다 · 다른 세션 지적)
  { const Q = boot({ onf_tch: tchCell(20), onf_tout: '2' }, { nav: IPAD }); Q.fromApp({ onf: 'outHello' }); Q.fromApp({ onf: 'homeDrawn' }); Q.fromApp({ onf: 'auth-please', stale: false });
    Q.fromApp({ onf: 'hwbook', t: 'tokQ', l: '' }); const qw = { postMessage() {} }; Q.g.hwFr.contentWindow = qw; Q.g.ONF.frame.openExec = () => ({ stop() {} }); Q.g.ONF.api = { EXEC: Q.g.EXEC };
    Q.fire({ onf: 'auth-please' }, qw, Q.g.hwOut.org);
    Q.fire({ onf: 'hwbookView', v: 'side', href: 'https://class.ownify.co.kr/?mode=share&t=tokQ&fileId=FILEaaaaaaaa01&sheetName=E3' }, qw, Q.g.hwOrigin);
    assert.strictEqual(Q.g.hwView, 'side');
    Q.g.hwOutBack(Q.g.hwOut, 'stale');
    assert.strictEqual(Q.g.hwView, 'photo', '⛔ 구글 판으로 물러났는데 옛 보기(옆 교재)가 남았다'); }
  const div = R.g.hwDiv; assert.ok(div && div.parentNode, '손잡이가 있어야 한다(옆에)'); let gone = false; div.parentNode.removeChild = () => { gone = true; };
  R.g.hwClose();
  assert.ok(gone && R.g.hwDiv === null, '⛔ 판을 닫았는데 경계 손잡이가 홈 위에 남았다(누름을 먹는 회색 막대)');
  //   미리 띄운 정적 판이 살아 있으면 그것(입장권이 그새 사라져 hwOutQ 거짓이어도)
  const S = boot({ onf_tch: tchCell(20), onf_tout: '2' }, { nav: IPAD });
  S.fromApp({ onf: 'outHello' }); S.fromApp({ onf: 'homeDrawn' }); S.fromApp({ onf: 'auth-please', stale: false });
  S.fromApp({ onf: 'hwbookWarm', t: 'tokB' }); const warm = S.g.hwBox; assert.ok(warm && S.g.hwWarmOn);
  delete S.ls.onf_tch;
  S.fromApp({ onf: 'hwbook', t: 'tokB', l: '' });
  assert.ok(S.els.lock.hidden !== false && S.g.hwBox === warm && !S.g.hwWarmOn, '⛔ 미리 띄운 정적 판이 있는데 로그인부터 물었다');
  //   판이 띄운 로그인 화면은 판과 같이 닫힌다(정적 판 물러남 → 로그인 화면 → 판 닫기)
  const T = boot({ onf_tch: tchCell(20), onf_tout: '2' }, { nav: IPAD });
  T.fromApp({ onf: 'outHello' }); T.fromApp({ onf: 'homeDrawn' }); T.fromApp({ onf: 'auth-please', stale: false });
  T.fromApp({ onf: 'hwbook', t: 'tokC', l: '' }); T.g.hwOutBack(T.g.hwOut, 'paint');
  assert.ok(T.els.lock.hidden === false);
  T.g.hwClose();
  assert.ok(T.els.lock.hidden === true && T.g.gateGo === null && T.els.app.hidden === false, '⛔ 판을 닫았는데 판이 띄운 로그인 화면이 남았다(홈이 가려진 채)');
});

t('P2 머리의 Worker 주소(W·FB) = onf-frame.js 상수(ONF_W_EDGE·ONF_W_FB) 쌍둥이 · ONF.frame.WORKER 와도 같다 · 머리 말고 본 스크립트엔 여전히 안 적는다', () => {
  const R = boot({}), fr = (n) => (new RegExp(n + " = '([^']+)'").exec(FRAMEJS) || [])[1], hd = (n) => (new RegExp("var W = '([^']+)', FB = '([^']+)'").exec(HEAD[1]) || [])[n];
  assert.ok(fr('ONF_W_EDGE') && hd(1), '⛔ 주소를 못 찾았다');
  assert.strictEqual(hd(1), fr('ONF_W_EDGE'), '⛔ 머리 서울 길 주소가 onf-frame.js ONF_W_EDGE 와 다르다');
  assert.strictEqual(hd(2), fr('ONF_W_FB'), '⛔ 머리 물러남 주소가 onf-frame.js ONF_W_FB 와 다르다');
  assert.strictEqual(hd(1), R.g.ONF.frame.WORKER, '⛔ 머리 주소가 ONF.frame.WORKER 와 다르다');
  assert.ok(!/https:\/\/[^'"\s]*(workers\.dev|ownify\.co\.kr\/w)/.test(main), '⛔ 본 스크립트에 Worker 주소가 적혀 있다(ONF.frame.WORKER 만)');
});

t('P2b 머리 서울 길 물러남 — JSON 아님/끊김 → workers.dev 로 한 번 더 + sessionStorage onfEdgeDown · 답은 그쪽 것 · 물러난 탭은 곧장 workers.dev · 시한(abort)은 고장 아님 · 둘 다 끊기면 null', async () => {
  const mk = (ss, seq) => { let i = 0; return head(eligible({}), { ss, fetch: () => seq[i++]() }); };
  const J = (o) => () => Promise.resolve({ json: () => Promise.resolve(o) }), HTML = () => Promise.resolve({ json: () => Promise.reject(new SyntaxError('html')) }), NET = () => Promise.reject(new TypeError('net'));
  const D = { ok: true, api: 1, c: {} };
  let ss = {}, H = mk(ss, [HTML, J(D)]);
  assert.deepStrictEqual(await H.pre.p, D); assert.deepStrictEqual(H.fetches.map((f) => f.url), [WORKER + '/t/home/get', WORKER_FB + '/t/home/get']); assert.strictEqual(ss.onfEdgeDown, '1');
  H = mk(ss, [J(D)]); await H.pre.p; assert.deepStrictEqual(H.fetches.map((f) => f.url), [WORKER_FB + '/t/home/get'], '⛔ 물러난 탭이 서울 길을 또 물었다');
  ss = {}; H = mk(ss, [NET, NET]); assert.strictEqual(await H.pre.p, null); assert.strictEqual(H.fetches.length, 2);
  ss = {}; H = mk(ss, [J({ ok: false, why: 'off' })]); assert.deepStrictEqual(await H.pre.p, { ok: false, why: 'off' }); assert.strictEqual(H.fetches.length, 1); assert.ok(!ss.onfEdgeDown, '⛔ JSON 답이 고장으로 쳐졌다');
  ss = {}; let rej; H = mk(ss, [() => new Promise((_, r) => { rej = r; })]); H.g.__tm(); assert.strictEqual(await H.pre.p, null); rej(new Error('aborted')); await tick();
  assert.strictEqual(H.fetches.length, 1, '⛔ 시한 뒤 다시 물었다'); assert.ok(!ss.onfEdgeDown, '⛔ 시한이 고장으로 쳐졌다');
});

t('P3 머리 답 → 판 hello 에 outBoot{tk, d} 한 번(다음 hello 는 종전 {tk}) · 답 전엔 안 보냄 · 못 받음(null)·다른 입장권 = 종전 {tk} · 기다리는 새 물러남 = 안 보냄', async () => {
  const D = { ok: true, api: 1, c: { boot: { ts: 1, age: 0, v: { ok: true } } } };
  const go = (pre, cell) => { cell = cell || tchCell(20); const R = boot({ onf_tch: cell, onf_tout: '1' }); R.g.tPre = pre(JSON.parse(cell).tk); login(R); return { R, tk: JSON.parse(cell).tk }; };
  let res; const later = new Promise((r) => { res = r; });
  let { R, tk } = go((tk) => ({ tk, p: later }));
  assert.deepStrictEqual(R.nav, [TURL]);
  R.fromApp({ onf: 'outHello' }); await tick();
  assert.deepStrictEqual(R.sentTo(APP), [], '⛔ 머리 답 전에 outBoot 을 보냈다(판이 따로 묻는다)');
  res(D); await tick(); await tick();
  assert.deepStrictEqual(R.sentTo(APP), [{ onf: 'outBoot', tk, d: D }], '⛔ 머리 답을 안 실었다: ' + JSON.stringify(R.sentTo(APP)));
  assert.strictEqual(R.g.tPre, null, '⛔ 넘긴 사본을 계속 잡고 있다');
  R.fromApp({ onf: 'outHello' }); await tick();
  assert.deepStrictEqual(R.sentTo(APP).slice(1), [{ onf: 'outBoot', tk }], '⛔ 다시 읽힌 판에 옛 사본을 또 줬다');
  ({ R, tk } = go((tk) => ({ tk, p: Promise.resolve(null) })));
  R.fromApp({ onf: 'outHello' }); await tick(); await tick();
  assert.deepStrictEqual(R.sentTo(APP), [{ onf: 'outBoot', tk }], '⛔ 못 받은 머리 답에 종전 outBoot 이 아니다');
  ({ R, tk } = go(() => ({ tk: JSON.parse(tchCell(20, 'other')).tk, p: Promise.resolve(D) })));
  R.fromApp({ onf: 'outHello' }); await tick(); await tick();
  assert.deepStrictEqual(R.sentTo(APP), [{ onf: 'outBoot', tk }], '⛔ 다른 입장권으로 받은 사본을 실었다');
  let res2; ({ R, tk } = go((tk) => ({ tk, p: new Promise((r) => { res2 = r; }) })));
  R.fromApp({ onf: 'outHello' }); R.fromApp({ onf: 'outFail', why: 'error' }); res2(D); await tick(); await tick();
  assert.ok(!R.sentTo(APP).some((m) => m.onf === 'outBoot'), '⛔ 물러난 판에 사본을 보냈다');
  //   정적 먼저를 안 타면(스위치 꺼짐) 사본을 버린다
  const K = boot({ onf_tch: tchCell(20), ...OFF }); K.g.tPre = { tk: 'x', p: Promise.resolve(D) }; login(K);
  assert.ok(K.execOpen() && K.g.tPre === null, '⛔ 안 쓰는 사본을 잡고 있다');
});

t('G1 기기 열쇠(odk1 · reuse)로 연 구글 홈이 넘긴 입장권 { onf:\'tch\', tk } — 정한 그 구글 창·출처만 · 같은 계정만 · 만료는 본문 x · 칸 꼴 {tk, x}', () => {
  const R = boot({ onf_id_tok: odk() });
  assert.ok(R.execOpen() && !R.staticOpen(), '전제: 입장권 없는 열쇠 길 = 지금 길');
  const tk = tch('gas');
  R.fire({ onf: 'tch', tk }, R.win, KORIGIN);
  assert.ok(!('onf_tch' in R.ls), '⛔ 노크 전(창을 정하기 전)에 받았다');
  R.knockG();
  R.fire({ onf: 'tch', tk }, { parent: null }, KORIGIN);
  R.fire({ onf: 'tch', tk }, R.lastSrc, 'https://evil.googleusercontent.com.example');
  assert.ok(!('onf_tch' in R.ls), '⛔ 정한 창·출처가 아닌 말을 받았다');
  for (const bad of [tch('m', 'mary@ownify.co.kr'), 'odk1.' + tk.slice(4), 'tch.' + b64({ e: 't@ownify.co.kr', x: now() - 5 }) + '.' + 'S'.repeat(43), 'tch.x.y', 7, null])
    R.fire({ onf: 'tch', tk: bad }, R.lastSrc, KORIGIN);
  assert.ok(!('onf_tch' in R.ls), '⛔ 다른 계정·꼴 틀림·만료 입장권을 받았다');
  R.fire({ onf: 'tch', tk, x: now() + 999 * 86400 }, R.lastSrc, KORIGIN);
  const c = JSON.parse(R.ls.onf_tch);
  assert.deepStrictEqual(c, { tk, x: JSON.parse(Buffer.from(tk.split('.')[1], 'base64').toString()).x }, '⛔ 칸 꼴 · 만료는 본문 x 에서');
  assert.ok(R.fetches.every((f) => !/\/t\/login$/.test(f.url)), '⛔ 받은 입장권으로 /t/login 을 또 불렀다');
  //   다음 열기 = 정적 먼저(기기 스위치 켠 기기)
  const N = boot({ onf_id_tok: odk(), onf_tch: R.ls.onf_tch, onf_tout: '1' });
  assert.ok(N.staticOpen(), '⛔ 받아 둔 입장권으로 다음 열기가 정적 먼저를 안 탔다');
});

t('G2 구글 홈 입장권 — 같은 계정 것이 7일 넘게 남았으면 안 바꾼다 · 7일 이하·다른 계정 것은 바꾼다 · 열쇠 못 쓰는 기기(devkeyOff)는 메모리만 · 정적 판 창은 못 넣는다', async () => {
  const keep = tchCell(20, 'old');
  const A = boot({ onf_id_tok: odk(), onf_tch: keep, ...OFF }); A.knockG(); A.fire({ onf: 'tch', tk: tch('new') }, A.lastSrc, KORIGIN);
  assert.strictEqual(A.ls.onf_tch, keep, '⛔ 넉넉한 입장권을 갈아 끼웠다');
  const B = boot({ onf_id_tok: odk(), onf_tch: tchCell(5, 'old'), ...OFF }); B.knockG(); const nt = tch('new'); B.fire({ onf: 'tch', tk: nt }, B.lastSrc, KORIGIN);
  assert.strictEqual(JSON.parse(B.ls.onf_tch).tk, nt, '⛔ 7일 이하 입장권을 안 바꿨다');
  const M = boot({ onf_id_tok: odk(), onf_tch: JSON.stringify({ tk: tch('m', 'mary@ownify.co.kr'), x: now() + 25 * 86400 }), ...OFF }); M.knockG(); M.fire({ onf: 'tch', tk: nt }, M.lastSrc, KORIGIN);
  assert.strictEqual(JSON.parse(M.ls.onf_tch).tk, nt, '⛔ 다른 계정 입장권을 남겼다');
  const K = boot({ onf_devkey_off: String(Date.now()), ...OFF }, { fetch: () => ({ status: 503, body: { ok: false, reason: 'off' } }) });
  login(K); K.knockG(); K.fire({ onf: 'tch', tk: nt }, K.lastSrc, KORIGIN);
  assert.ok(!('onf_tch' in K.ls) && K.g.tchGet().tk === nt, '⛔ 열쇠 못 쓰는 기기가 입장권을 저장소에 남겼다(또는 메모리에도 없다)');
  const S = boot({ onf_tch: tchCell(20), onf_tout: '1' }); login(S); S.fromApp({ onf: 'outHello' }); S.fromApp({ onf: 'auth-please' });
  const before = S.ls.onf_tch; S.fromApp({ onf: 'tch', tk: tch('static') });
  assert.strictEqual(S.ls.onf_tch, before, '⛔ 정적 판 창이 입장권을 갈아 끼웠다');
});

t('G3 스스로 다시 연 자리 = clog 한 줄(reopen:<까닭> · 기기 꼴 · 값 없음 · sendBeacon) — 열쇠 덫 새로 읽기 · 정적 먼저 물러남(hello·fail) · 다시 로그인(stale)', () => {
  const beacons = [], nav = { sendBeacon: (u, b) => { beacons.push({ u, b: JSON.parse(b) }); return true; } };
  const K = boot({ onf_id_tok: odk() }, { nav }); K.load(); K.advance(8000);
  assert.strictEqual(K.calls.filter((c) => c === 'reload').length, 1, '전제: 열쇠 덫이 새로 읽었다');
  assert.deepStrictEqual(beacons.map((x) => x.b), [[{ k: 'err', c: 'reopen:key-noknock', d: 'mac' }]], '⛔ 열쇠 덫 새로 읽기 기록이 없다');
  assert.strictEqual(beacons[0].u, WORKER + '/clog');
  beacons.length = 0;
  const T = boot({ onf_tch: tchCell(20), onf_tout: '1' }, { nav }); login(T); T.advance(3000);
  const U = boot({ onf_tch: tchCell(20), onf_tout: '1' }, { nav }); login(U); U.fromApp({ onf: 'outHello' }); U.fromApp({ onf: 'outFail', why: 'copy' });
  const V = boot({ onf_tch: tchCell(20), onf_tout: '1' }, { nav }); login(V); V.fromApp({ onf: 'outFail', why: '<b>Bad' });
  assert.deepStrictEqual(beacons.map((x) => x.b[0].c), ['reopen:tout-hello', 'fallback:thome:hello:1', 'reopen:tout-fail-copy', 'fallback:thome:fail-copy:1', 'reopen:tout-fail-x', 'fallback:thome:fail-x:1'], '⛔ 물러남 한 줄(fallback:<판>:<까닭>:<연속>)이 없거나 꼴이 다르다');
  assert.ok(beacons.every((x) => x.u === WORKER + '/clog' && x.b.length === 1 && x.b[0].k === 'err' && x.b[0].d === 'mac' && Object.keys(x.b[0]).length === 3), '⛔ 물러남 기록에 값 칸이 붙었다');
  beacons.length = 0;
  const S = boot({ onf_id_tok: odk() }, { nav }); S.knockG(); S.fire({ onf: 'auth-please', stale: true }, S.lastSrc, KORIGIN);
  assert.deepStrictEqual(beacons.map((x) => x.b[0].c), ['reopen:stale-key']);
  const all = JSON.stringify(beacons);
  assert.ok(all.indexOf('tch.') < 0 && all.indexOf('odk1.') < 0 && all.indexOf('@') < 0, '⛔ 기록에 토큰·이메일');
  //   sendBeacon 없는 브라우저 = 조용히 안 보낸다(화면 일은 그대로)
  const Q = boot({ onf_id_tok: odk() }); Q.load(); Q.advance(8000);
  assert.strictEqual(Q.calls.filter((c) => c === 'reload').length, 1);
});

/* ═══ 📝 정적 과제 판(onf-hwout · 2026-10-31) ═══ — 홈(구글 창)이 hwbook/hwbookWarm 을 보내면 과제 판 액자를 연다 · 정적 먼저면 Pages /hwbook/ */
const HWB = APP + '/hwbook/', LSN = '3d4d6a62-96ae-81aa-a000-000000000009';
const HDEF = /^var HWOUT_DEF = '([01])'/m.exec(main)[1], HOFF = HDEF === '0' ? {} : { onf_hwout: '0' };
/** 로그인 + 홈 구글 창 노크(appWin) 뒤 홈이 과제 판을 연다 · 과제 판 액자 창(hf)을 달아 둔다 */
function hwHome(R) {   // 홈 창 노크 — 정적 선생님 홈이 살아 있으면 그 판(직접 자식 · 정적 출처) · 아니면 구글 창
  if (R.g.tOutLive()) { R.fromApp({ onf: 'outHello' }); R.fromApp({ onf: 'homeDrawn' }); R.fromApp({ onf: 'auth-please' }); R.home = [R.win, APP]; }
  else { R.knockG(); R.home = [R.lastSrc, KORIGIN]; }
  R.sent.length = 0;
}
function hwOpenR(store, opt, msg) {
  const R = boot(Object.assign({ onf_tout: '0' }, store), opt), tok = gtok();
  login(R, tok); hwHome(R);
  R.fire(Object.assign({ onf: 'hwbook', t: 'tokHwA01', l: LSN }, msg || {}), R.home[0], R.home[1]);
  const hf = { nav: [], sent: [], location: { replace(u) { hf.nav.push(String(u)); } }, postMessage(m, o) { hf.sent.push({ m: JSON.parse(JSON.stringify(m)), o }); } };
  hf.parent = hf;
  if (R.g.hwFr) R.g.hwFr.contentWindow = hf;
  R.hf = hf; R.tok = tok;
  R.hw = (data, origin, src) => R.fire(data, src || hf, origin || APP);
  return R;
}
const fallN = (R) => Number(String(R.ls.onfHwOutFail || '0,0').split(',')[1]);

t('H1 스위치 꺼짐(기본 HWOUT_DEF · ?hwout=0) · 입장권 없음 · WebKit(tout=2 아님) = 종전 구글 판(exec?mode=hwbook) — 정적 판 주소 0', () => {
  for (const [store, opt] of [[{ onf_tch: tchCell(20), ...HOFF }, {}], [{ onf_tch: tchCell(20) }, { search: '?hwout=0' }], [{}, { search: '?hwout=1' }], [{ onf_tch: tchCell(20) }, { search: '?hwout=1', nav: MACSAFARI }]]) {
    const R = hwOpenR(store, opt);
    assert.ok(/AKfycb[\w-]+\/exec\?mode=hwbook&t=tokHwA01&l=/.test(String(R.g.hwFr.src)), '⛔ 구글 판이 아니다: ' + R.g.hwFr.src + ' · ' + JSON.stringify(opt));
    assert.strictEqual(R.g.hwOut, null);
  }
});

t('H2 ?hwout=1 + 입장권 = 정적 판 /hwbook/?t&l(열기) · &warm=1(미리 띄우기) — 주소에 입장권·토큰 0 · 기기에 기억(onf_hwout)', () => {
  const R = hwOpenR({ onf_tch: tchCell(20) }, { search: '?hwout=1' });
  assert.strictEqual(String(R.g.hwFr.src), HWB + '?t=tokHwA01&l=' + LSN);
  assert.strictEqual(R.ls.onf_hwout, '1');
  const W = boot({ onf_tch: tchCell(20), onf_hwout: '1', onf_tout: '0' }); login(W); hwHome(W);
  W.fire({ onf: 'hwbookWarm', t: 'tokHwA01' }, W.home[0], W.home[1]);
  assert.strictEqual(String(W.g.hwFr.src), HWB + '?t=tokHwA01&warm=1');
  for (const u of [R.g.hwFr.src, W.g.hwFr.src]) assert.ok(!/tch\.|x\.ey|odk1/.test(u), '⛔ 주소에 입장권·토큰');
  //   tout=2 WebKit 기기는 정적 판(익명 다리)
  const K = hwOpenR({ onf_tch: tchCell(20), onf_tout: '2', onf_hwout: '1' }, { nav: IPAD });
  assert.strictEqual(String(K.g.hwFr.src), HWB + '?t=tokHwA01&l=' + LSN);
});

t('H3 정적 판 outHello → 노크 → 답 = 입장권(tch.)만(구글 토큰 아님) + 고른 사진·입장권(hw) 한 번 · 물러남 기억 비움 · 그 판 출처·그 창 말고는(구글 출처·pages.dev·다른 창) 안 받는다', () => {
  const R = hwOpenR({ onf_tch: tchCell(20), onf_hwout: '1', onfHwOutFail: '0,2' }, {}, { f: [{ id: 'F1abcdefghij', ymd: '2026-10-30' }] });
  const tk = JSON.parse(R.ls.onf_tch).tk;
  R.hw({ onf: 'auth-please' }, KORIGIN); R.hw({ onf: 'auth-please' }, 'https://onf-app.pages.dev'); R.hw({ onf: 'auth-please' }, APP, { parent: R.hf, postMessage() {} });
  assert.strictEqual(R.hf.sent.length, 0, '⛔ 다른 출처·창의 노크에 답했다');
  R.hw({ onf: 'outHello' }); R.hw({ onf: 'auth-please' });
  const a = R.hf.sent.filter((x) => x.m.onf === 'auth');
  assert.strictEqual(a.length, 1); assert.strictEqual(a[0].o, APP);
  assert.strictEqual(a[0].m.token, tk, '⛔ 정적 과제 판에 입장권이 아닌 것을 줬다');
  assert.deepStrictEqual(a[0].m.hw.f, [{ id: 'F1abcdefghij', ymd: '2026-10-30' }]);
  assert.ok(!('onfHwOutFail' in R.ls), '⛔ 판이 섰는데 물러남 기억을 안 비웠다');
  R.advance(60000);
  assert.strictEqual(R.hf.nav.length, 0, '⛔ 선 판을 시계가 구글 판으로 바꿨다');
});

t('H4 시한 — outHello 4초 안 없음 = hello · outHello 뒤 노크 10초 안 없음 = paint → 같은 액자에 구글 판(replace · 같은 t·l·warm) + 물러남 기억 · 그 뒤 구글 노크는 구글 토큰 + 고른 사진 그대로', () => {
  const R = hwOpenR({ onf_tch: tchCell(20), onf_hwout: '1' }, {}, { f: [{ id: 'F1abcdefghij', ymd: '2026-10-30' }] });
  R.advance(3999); assert.strictEqual(R.hf.nav.length, 0);
  R.advance(2);
  assert.ok(R.hf.nav.length === 1 && /AKfycb[\w-]+\/exec\?mode=hwbook&t=tokHwA01&l=/.test(R.hf.nav[0]), '⛔ hello 시한 뒤 구글 판으로 안 갔다: ' + R.hf.nav);
  assert.strictEqual(fallN(R), 1); assert.strictEqual(R.g.hwOut, null);
  const gsrc = { parent: R.hf, postMessage(m, o) { gsrc.sent.push(JSON.parse(JSON.stringify(m))); }, sent: [] };
  R.hw({ onf: 'auth-please' }, KORIGIN, gsrc);
  assert.strictEqual(gsrc.sent[0].token, R.tok, '⛔ 물러난 구글 판에 구글 토큰을 안 줬다');
  assert.deepStrictEqual(gsrc.sent[0].hw.f, [{ id: 'F1abcdefghij', ymd: '2026-10-30' }]);
  const P = hwOpenR({ onf_tch: tchCell(20), onf_hwout: '1' });
  P.hw({ onf: 'outHello' }); P.advance(9999); assert.strictEqual(P.hf.nav.length, 0); P.advance(2);
  assert.strictEqual(P.hf.nav.length, 1, '⛔ 노크 시한(paint) 뒤 구글 판으로 안 갔다');
  const W = boot({ onf_tch: tchCell(20), onf_hwout: '1', onf_tout: '0' }); login(W); hwHome(W);
  W.fire({ onf: 'hwbookWarm', t: 'tokHwA01' }, W.home[0], W.home[1]);
  const wf = { nav: [], location: { replace(u) { wf.nav.push(u); } } }; W.g.hwFr.contentWindow = wf; W.advance(4001);
  assert.ok(/mode=hwbook&t=tokHwA01&warm=1$/.test(wf.nav[0]), '⛔ 미리 띄운 판 물러남이 warm 을 잃었다: ' + wf.nav[0]);
});

t('H4b 미리 띄운 정적 판을 연(hwbookGo) 뒤 물러나면 — 구글 판은 warm 이 아니라 그 수업(l)으로 · 노크 답에 고른 사진(hw) · 옛 보기 띠·플레이어 비움 · 「불러오는 중」 다시(2026-10-31 전수 검수 C2·C3)', () => {
  const W = boot({ onf_tch: tchCell(20), onf_hwout: '1', onf_tout: '0' }); login(W); hwHome(W);
  W.fire({ onf: 'hwbookWarm', t: 'tokHwA01' }, W.home[0], W.home[1]);
  const wf = { nav: [], sent: [], location: { replace(u) { wf.nav.push(String(u)); } }, postMessage(m, o) { wf.sent.push(JSON.parse(JSON.stringify(m))); } }; wf.parent = wf;
  W.g.hwFr.contentWindow = wf;
  W.fire({ onf: 'outHello' }, wf, APP); W.fire({ onf: 'auth-please' }, wf, APP);
  W.fire({ onf: 'hwbook', t: 'tokHwA01', l: LSN, f: [{ id: 'F1abcdefghij', ymd: '2026-10-30' }] }, W.home[0], W.home[1]);
  assert.ok(wf.sent.some((m) => m.onf === 'hwbookGo' && m.l === LSN), '정적 판에 열기');
  W.g.hwBand = 112; W.g.hwCutTold = 590; W.g.hwRecR = [[1, 2, 3, 4, 0]];
  W.fire({ onf: 'auth-please', stale: true }, wf, APP);   // 정적 판 입장권 거절 → 구글 판
  assert.ok(wf.nav.length === 1 && /mode=hwbook&t=tokHwA01&l=/.test(wf.nav[0]) && !/warm=1/.test(wf.nav[0]), '⛔ 연 판이 warm=1 로 물러나 hwbookGo 를 영영 기다린다: ' + wf.nav[0]);
  assert.deepStrictEqual([W.g.hwBand, W.g.hwCutTold, W.g.hwRecR], [0, -1, null], '⛔ 물러난 판에 옛 띠·자른 폭·플레이어 자리가 남았다');
  const gsrc = { parent: wf, postMessage(m) { gsrc.sent.push(JSON.parse(JSON.stringify(m))); }, sent: [] };
  W.fire({ onf: 'auth-please' }, gsrc, KORIGIN);
  assert.deepStrictEqual(gsrc.sent[0] && gsrc.sent[0].hw && gsrc.sent[0].hw.f, [{ id: 'F1abcdefghij', ymd: '2026-10-30' }], '⛔ 물러난 구글 판에 고른 사진을 안 줬다');
});
t('H4c 미리 띄운 판이 걷혀도(10분) 홈에 hwClosed — 홈이 다시 띄운다(2026-10-31 전수 검수)', () => {
  const W = boot({ onf_tch: tchCell(20), onf_hwout: '1', onf_tout: '0' }); login(W); hwHome(W);
  W.fire({ onf: 'hwbookWarm', t: 'tokHwA01' }, W.home[0], W.home[1]);
  W.sent.length = 0; W.g.hwClose();
  const sent = W.sent.map((x) => x.m.onf);
  assert.ok(sent.includes('hwClosed'), '⛔ 미리 띄운 판을 걷고 홈에 안 알렸다: ' + JSON.stringify(sent));
});
t('H4d 교재만 + 녹음 플레이어 — 판 상자 = 플레이어 묶음 크기(아이패드 손가락 굴리기가 clip-path 를 안 봐 교재를 먹던 것) · 판 액자는 화면 크기 그대로 거꾸로 밀어 자리 맞춤 · 사진만으로 돌아오면 원래대로(2026-10-31 전수 검수)', () => {
  const R = hwOpenR({ onf_tch: tchCell(20), onf_hwout: '1' });
  const g = R.g; g.innerWidth = 1180; g.innerHeight = 820; const W = 1180, H = 820;
  g.hwView = 'book'; g.hwRecR = [[100, 600, 300, 80, 10], [120, 500, 200, 60, 8]]; g.hwLay();
  const b = g.hwBox.style, f = g.hwFr.style;
  assert.deepStrictEqual([b.left, b.top, b.right, b.bottom, b.overflow], ['100px', '500px', (W - 400) + 'px', (H - 680) + 'px', 'hidden'], '⛔ 판 상자가 화면 전체다(아이패드 교재 굴리기를 먹는다)');
  assert.deepStrictEqual([f.left, f.top, f.width, f.height], ['-100px', '-500px', W + 'px', H + 'px'], '⛔ 판 액자 자리가 플레이어와 어긋난다');
  assert.ok(/^path\("M ?20/.test(String(b.clipPath)) || /M\s*0\s*100|M20/.test(String(b.clipPath)) || String(b.clipPath).indexOf('path("') === 0, 'clip-path 는 상자 안 좌표');
  g.hwView = 'photo'; g.hwRecR = null; g.hwLay();
  assert.deepStrictEqual([b.left, b.top, b.bottom, b.overflow, f.left, f.top, f.width, f.height], ['0px', '0px', '0px', '', '0px', '0px', '100%', '100%'], '⛔ 사진만으로 돌아왔는데 판 상자가 작은 채');
});
t('H4e 죽은 토큰 노크 — One Tap 이 4초 안에 토큰을 못 주면 로그인 버튼 화면(gate) · 홈 교재 판은 과제 판 칸 뒤로에 안 숨는다(2026-10-31 전수 검수)', () => {
  const H = require('fs').readFileSync(require('path').join(__dirname, '..', 'teacher', 'index.html'), 'utf8');
  assert.ok(/var hb0 = hwBox; setTimeout\(function \(\) \{ if \(hwWant && hwBox && hwBox === hb0 && !gateGo\) gate\(function \(\) \{ hwTell\(\); \}/.test(H), '⛔ One Tap 이 막히면(쿨다운) 과제 판이 20초 뒤 「로그인을 확인하지 못했어요」에 갇힌다');
  assert.ok(/window\.addEventListener\('popstate', function \(\) \{ var s0 = histTop\(\); if \(s0 && s0\.onfHw\) (?:return;|\{ bkOver = null; return; \}) (?:if \(histVirt\) bkOver = null; else if \(bkOverCatch\(s0\)\) return; )?bookPop\(s0\); \}\);/.test(H), '⛔ 과제 판 칸 뒤로가 홈 교재 판을 숨기고 복원 기억을 지운다');
});
t('H5 그리기 전 outFail(anon·bridge)·입장권 없음·거절(stale 같은 입장권) = 구글 판 + 기억(까닭별 · 다리·입장권 = 느림 · anon = 하루) · 물러난 뒤 다음 열기는 막힘이면 바로 구글', () => {
  const R = hwOpenR({ onf_tch: tchCell(20), onf_hwout: '1' });
  R.hw({ onf: 'outHello' }); R.hw({ onf: 'outFail', why: 'anon' });
  assert.strictEqual(R.hf.nav.length, 1); assert.ok(Number(R.ls.onfHwOutFail.split(',')[0]) > Date.now() + 3600e3, '⛔ anon 이 하루 막힘이 아니다');
  R.fire({ onf: 'hwbook', t: 'tokHwA02', l: '' }, R.home[0], R.home[1]);
  assert.ok(/exec\?mode=hwbook&t=tokHwA02$/.test(String(R.g.hwFr.src)), '⛔ 막힌 기기가 또 정적 판을 열었다: ' + R.g.hwFr.src);
  const B = hwOpenR({ onf_tch: tchCell(20), onf_hwout: '1' });
  B.hw({ onf: 'outHello' }); B.hw({ onf: 'outFail', why: 'bridge' });
  assert.strictEqual(B.hf.nav.length, 1); assert.strictEqual(Number(B.ls.onfHwOutFail.split(',')[0]), 0, '⛔ 다리 늦음 첫 번째가 막힘이 됐다(느림 갈래 = 이번 한 번)');
  const S = hwOpenR({ onf_tch: tchCell(20), onf_hwout: '1' });
  S.hw({ onf: 'outHello' }); S.hw({ onf: 'auth-please' }); S.hw({ onf: 'auth-please', stale: true });
  assert.strictEqual(S.hf.nav.length, 1, '⛔ 거절당한 입장권에 구글 판으로 안 갔다'); assert.ok(!('onf_tch' in S.ls), '⛔ 거절당한 입장권을 남겼다');
  const N = hwOpenR({ onf_tch: tchCell(20), onf_hwout: '1' });
  N.g.tchDrop(); N.hw({ onf: 'outHello' }); N.hw({ onf: 'auth-please' });
  assert.strictEqual(N.hf.nav.length, 1, '⛔ 입장권이 사라졌는데 판이 답을 기다린다(끝없는 불러오는 중)');
  assert.ok(!N.hf.sent.some((x) => x.m.onf === 'auth'), '⛔ 정적 판에 구글 토큰을 줬다');
  //   판 말 아닌 출처의 outFail 은 무시
  const Z = hwOpenR({ onf_tch: tchCell(20), onf_hwout: '1' });
  Z.hw({ onf: 'outFail', why: 'anon' }, KORIGIN); Z.hw({ onf: 'outFail', why: 'anon' }, 'https://onf-app.pages.dev');
  assert.strictEqual(Z.hf.nav.length, 0, '⛔ 남의 출처 outFail 로 물러났다');
});

t('H6 닫으면(hwClose) 정적 판 시계도 걷힌다 · 다시 열면 새 판', () => {
  const R = hwOpenR({ onf_tch: tchCell(20), onf_hwout: '1' });
  R.g.hwClose(); R.advance(30000);
  assert.strictEqual(R.hf.nav.length, 0, '⛔ 닫은 판의 시계가 돌았다'); assert.strictEqual(R.g.hwOut, null);
});

(async () => {
  for (const [label, fn] of tests) {
    try { await fn(); console.log('  ✅ ' + label); pass++; }
    catch (e) { console.log('  ❌ ' + label + '\n     ' + e.message); fail++; }
  }
  console.log(`\n${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
})();

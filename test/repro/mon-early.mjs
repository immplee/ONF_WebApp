// 🖥️ 모니터 창 — 첫 판이 그리기 전에 갈아탈 때(2026-12-03 Peter 「고치지 않은 한계 고쳐줘」)
//   진짜 index.html·teacher/index.html 껍데기(mount·tOutOpen 감시 시계가 실제로 돈다)를 class.ownify.co.kr 대역에 싣고,
//   첫 판(정적 /mine/ · /hwext/)은 hello 를 늦게(1.5초) 보내는 가짜 판 — 0.3초에 go 로 갈아탄다.
//   잰다: 첫 판 감시가 「안 떴다」로 잘못 판정해 ① 물러남 기억(onfOutFail·onfHwExtOutFail)·전 판(onfOutPrev)을 적거나
//         ② 숨긴 첫 판 자리에 구글 판(script.google.com)을 다시 싣거나 ③ 물러남 길(콘솔 「안 떴다」 · 선생님 껍데기 = 로그인 문)을 타는가 — 셋 다 없어야 한다. 그리고 갈아탄 화면은 그대로 보인다.
//   node test/repro/mon-early.mjs [chromium|webkit]   · FRAME=<다른 onf-frame.js> 로 옛 코드와 견준다
import fs from 'node:fs'; import path from 'node:path';
const HERE = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname)), ROOT = path.join(HERE, '..', '..');
const pw = (await import(process.env.PW || '/Users/peter/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.js')).default;
const BR = process.argv[2] || 'chromium', W = { width: 1366, height: 892 };
let bad = 0; const say = (k, v, ok) => { if (!ok) bad++; console.log((ok ? '  ✅ ' : '  ❌ ') + k + ' = ' + JSON.stringify(v)); };
/* 가짜 정적 판 — 1.5초 뒤 outHello · outBoot/auth 받으면 그렸다고 알림 */
const APP = (kind, slow) => `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#3a5;color:#fff;font:20px sans-serif"><div id="t">${kind}</div><script>
function say(m) { try { parent.postMessage(m, 'https://class.ownify.co.kr'); } catch (e) {} }
addEventListener('message', function (e) { var d = e.data || {}; if (d.onf === 'outBoot') say({ onf: 'outDrawn' }); if (d.onf === 'auth') say({ onf: 'outDrawn' }); });
setTimeout(function () { say({ onf: 'outHello' }); ${kind === 'hwext' ? "setTimeout(function () { say({ onf: 'auth-please' }); }, 50);" : ''} }, ${slow ? 1500 : 100});
</script>`;
const TCH = '<!doctype html><meta charset="utf-8"><script>window.go = function (u) { new BroadcastChannel("onf-mon").postMessage({ k: "go", url: u }); };</script>';
const TK = 'tch.' + 'a'.repeat(20) + '.' + 'b'.repeat(30);
const b = await pw[BR].launch();
async function run(first, target, label) {
  const ctx = await b.newContext({ viewport: W }); const gas = [];
  await ctx.route('https://accounts.google.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  await ctx.route('https://class.ownify.co.kr/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === '/tch') return r.fulfill({ status: 200, contentType: 'text/html', body: TCH });
    if (u.pathname.startsWith('/assets/')) {
      const f = process.env.FRAME && u.pathname === '/assets/onf-frame.js' ? process.env.FRAME : path.join(ROOT, u.pathname);
      if (!fs.existsSync(f)) return r.fulfill({ status: 404 });
      return r.fulfill({ status: 200, contentType: /\.css$/.test(f) ? 'text/css' : 'application/javascript', body: fs.readFileSync(f) });
    }
    if (/^\/teacher\/?$/.test(u.pathname)) return r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(path.join(ROOT, 'teacher/index.html')) });
    if (u.pathname === '/' ) return r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(path.join(ROOT, 'index.html')) });
    return r.fulfill({ status: 404 });
  });
  await ctx.route('https://script.google.com/**', (r) => { gas.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><body>gas' }); });
  await ctx.route(/https:\/\/[^/]*workers\.dev\/.*|https:\/\/w\.ownify\.co\.kr\/.*/, (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false}' }));
  const apps = [];
  await ctx.route('https://app.ownify.co.kr/**', (r) => {
    const u = new URL(r.request().url()), k = u.pathname.split('/')[1]; apps.push(k + u.search.slice(0, 12));
    if (k === 'v.json' || k === 'prev') return r.fulfill({ status: 404 });
    const slow = (k === 'mine' && /STU1/.test(first)) || (k === 'hwext' && /STU1/.test(u.search));
    return r.fulfill({ status: 200, contentType: 'text/html', body: APP(k, slow) });
  });
  const tch = await ctx.newPage(); await tch.goto('https://class.ownify.co.kr/tch');
  await tch.evaluate((tk) => { localStorage.setItem('onf_tch', JSON.stringify({ tk, x: Math.floor(Date.now() / 1000) + 3600 })); localStorage.setItem('onfOutUsed', String(Date.now())); localStorage.setItem('onf_devkey_off', String(Date.now())); localStorage.setItem('onf_tout', '2'); }, TK);   // 선생님 껍데기 = 입장권만으로 정적 먼저(아이패드와 같은 길 · reuse tchOnly)
  const x = await ctx.newPage();
  const cons = []; x.on('console', (m) => { if (/\[onf\]/.test(m.text())) cons.push(m.text().slice(0, 70)); });
  await x.goto(first);
  await x.waitForTimeout(300);
  await tch.evaluate((u) => window.go(u), target);
  const g0 = gas.length;
  await x.waitForTimeout(Number(process.env.WAIT || 20000));
  const st = await x.evaluate(() => ({
    fail: ['onfOutFail', 'onfHwExtOutFail', 'onfTOutFail', 'onfOutPrev'].filter((k) => localStorage.getItem(k)),
    url: location.pathname + location.search,
    vis: [...document.querySelectorAll('.onf-monbox')].filter((b) => b.style.visibility !== 'hidden').length,
  }));
  st.gasAfterGo = gas.slice(g0).map((u) => u.slice(0, 90));
  st.apps = apps;
  if (process.env.SHOT) await x.screenshot({ path: process.env.SHOT + '-' + label.slice(0, 1) + '.png' });
  st.top = await x.evaluate(() => { const e = document.elementFromPoint(683, 446); return e ? (e.id || e.className || e.tagName) : null; });
  st.cons = cons;
  say(`${label} — 물러남 기억·전 판 안 적음 · 숨긴 첫 판에 구글 판 다시 안 실음 · 갈아탄 화면 보임`, st, !st.fail.length && !st.gasAfterGo.length && !st.cons.some((c) => /안 떴다|못 열었다|다시 연다/.test(c)) && st.vis === 1 && st.apps.some((k) => /STU1/.test(k) || k === 'mine'));   // 첫 판이 정말 열렸어야 시험이 된다
  await ctx.close();
}
const SG = 'S'.repeat(43);
try {
  console.log(`[${BR}] 첫 판이 그리기 전(0.3초)에 갈아탐 · ${Number(process.env.WAIT || 20000) / 1000}초 지켜봄`);
  await run('https://class.ownify.co.kr/?t=STU1&mode=mine&ttok=TT&tsg=' + SG + '&ext=1',
    'https://class.ownify.co.kr/teacher/?mode=hwext&t=STU2&s=h0123456789abcdef0123&ext=1', '① 학생 껍데기(리콜링 카드) → 수업 자료');
  await run('https://class.ownify.co.kr/teacher/?mode=hwext&t=STU1&s=h0123456789abcdef0123&ext=1',
    'https://class.ownify.co.kr/teacher/?mode=hwext&t=STU2&s=h0123456789abcdef0123&ext=1', '② 선생님 껍데기(수업 자료) → 다른 학생 수업 자료');
} catch (e) { bad++; console.log('  ❌ 던짐', e); }
await b.close();
console.log(bad ? `❌ ${bad}개 실패` : '✅ 전부 통과');
process.exit(bad ? 1 : 0);

// 🖥️ 모니터 창 갈아타기 = 문서 그대로(2026-12-02 Peter 「확장 창을 다른 걸로(리콜링 카드 → 수업 자료) · 다른 학생으로 옮기면 왼쪽 위에 작게」)
//   진짜 assets/onf-frame.js(MON · MH) + onf-api.js 를 class.ownify.co.kr 대역 문서에 싣고, 정적 판(app.ownify.co.kr book·mine·hwext)·구글 판(script.google.com)은 가짜 판으로.
//   잰다: go 마다 ① 문서가 그대로인가(표식 — 이 문서에만 단 값 · WebKit timeOrigin 은 바쁠 때 흔들려 못 쓴다) ② 전체 화면 그대로인가 ③ 새 화면이 창을 꽉(겹 액자 rect = 창 · 안쪽 판 innerWidth×innerHeight = 창)
//         ④ 처음 판(#app)은 비움 ⑤ 입장권 없음·정적 확장 판 outFail = 종전대로 주소 옮김.
//   node test/repro/mon-host.mjs [chromium|webkit]
import fs from 'node:fs'; import path from 'node:path';
const HERE = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname)), ROOT = path.join(HERE, '..', '..');
const pw = (await import(process.env.PW || '/Users/peter/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.js')).default;
const BR = process.argv[2] || 'chromium', W = { width: 1366, height: 892 };
let bad = 0; const say = (k, v, ok) => { if (!ok) bad++; console.log((ok ? '  ✅ ' : '  ❌ ') + k + ' = ' + JSON.stringify(v)); };
const SHELL = (app) => `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#222"><iframe id="app" src="${app}" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>
<script src="/assets/onf-frame.js"></script><script src="/assets/onf-api.js"></script>
<script>document.addEventListener('click', function () { var de = document.documentElement; (de.requestFullscreen || de.webkitRequestFullscreen).call(de); });</script>`;
/* 가짜 판 — 제 주소·크기를 글로 · 정적 판 말(outHello · outBoot 받으면 그림 · hwext 는 auth-please → auth 받으면 outDrawn) */
const APP = (kind) => `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#3a5;color:#fff;font:20px sans-serif"><div id="t">${kind}</div><script>
var K = ${JSON.stringify(kind)}; window.__got = []; function say(m) { try { parent.postMessage(m, 'https://class.ownify.co.kr'); } catch (e) {} }
addEventListener('message', function (e) { window.__got.push(e.data); if (e.data && e.data.onf === 'auth') { document.getElementById('t').textContent = K + ' ' + location.search + ' tk=' + e.data.token; say({ onf: 'outDrawn' }); } if (e.data && e.data.onf === 'outBoot') document.getElementById('t').textContent = K + ' ' + e.data.src; });
if (K !== 'gas' && K !== 'old') say({ onf: 'outHello' });
if (K === 'hwext') setTimeout(function () { if (/0124/.test(location.search)) say({ onf: 'outFail', why: 'bridge' }); else say({ onf: 'auth-please' }); }, 50);
</script>`;
const TCH = '<!doctype html><meta charset="utf-8"><script>window.go = function (u) { new BroadcastChannel("onf-mon").postMessage({ k: "go", url: u }); };</script>';
const b = await pw[BR].launch();
const ctx = await b.newContext({ viewport: W });
await ctx.route('https://class.ownify.co.kr/**', (r) => {
  const u = new URL(r.request().url());
  if (u.pathname.startsWith('/assets/')) return r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(process.env.FRAME && u.pathname === '/assets/onf-frame.js' ? process.env.FRAME : path.join(ROOT, u.pathname)) });
  if (u.pathname === '/tch') return r.fulfill({ status: 200, contentType: 'text/html', body: TCH });
  return r.fulfill({ status: 200, contentType: 'text/html', body: SHELL('https://script.google.com/old') });   // 모니터 창 껍데기(교재·과제 판 둘 다 이 대역 — MH 는 onf-frame.js 몫)
});
await ctx.route('https://script.google.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: APP(/\/old$/.test(r.request().url()) ? 'old' : 'gas') }));
await ctx.route('https://app.ownify.co.kr/**', (r) => { const u = new URL(r.request().url()), k = u.pathname.split('/')[1]; if (k === 'v.json') return r.fulfill({ status: 404 }); return r.fulfill({ status: 200, contentType: 'text/html', body: APP(k) }); });
const TK = 'tch.' + 'a'.repeat(20) + '.' + 'b'.repeat(30);
try {
  const tch = await ctx.newPage(); await tch.goto('https://class.ownify.co.kr/tch');
  await tch.evaluate((tk) => localStorage.setItem('onf_tch', JSON.stringify({ tk, x: Math.floor(Date.now() / 1000) + 3600 })), TK);
  const x = await ctx.newPage(); await x.setViewportSize(W);
  const SG43 = 'S'.repeat(43), MINE = 'https://class.ownify.co.kr/?t=STU1&mode=mine&ttok=TT&tas=Peter&tsg=' + SG43 + '&ext=1';
  await x.goto(MINE); await x.waitForTimeout(800);
  await x.click('body', { position: { x: 5, y: 5 } }).catch(() => {}); await x.evaluate(() => { const de = document.documentElement; if (!document.fullscreenElement && de.requestFullscreen) return de.requestFullscreen().catch(() => {}); });
  await x.waitForTimeout(300);
  let t0 = await x.evaluate(() => (window.__keep = Math.random())); const fs0 = await x.evaluate(() => !!(document.fullscreenElement || document.webkitFullscreenElement));
  console.log(`[${BR}] 모니터 창 = 리콜링 카드(내 문장) 확장 · 전체 화면 ${fs0}`);
  const state = async () => {
    const o = await x.evaluate(() => {
      const vis = [...document.querySelectorAll('.onf-monbox')].filter((b) => b.style.visibility !== 'hidden').sort((a, c) => +c.style.zIndex - +a.style.zIndex)[0];
      document.querySelectorAll('.onf-monbox iframe').forEach((f) => { f.toggleAttribute('data-v', !!vis && vis.contains(f)); });
      const r = vis ? vis.getBoundingClientRect() : null;
      let old = null; try { old = document.getElementById('app').contentWindow.location.href; } catch (e) { old = 'x'; } const oldHidden = document.getElementById('app').style.visibility === 'hidden';
      return { keep: window.__keep || 0, url: location.href, fs: !!(document.fullscreenElement || document.webkitFullscreenElement), box: r ? [r.left, r.top, r.width - innerWidth, r.height - innerHeight] : null, nm: !!vis, old, oldHidden, win: [innerWidth, innerHeight] };
    });
    const h = o.nm ? await x.$('.onf-monbox iframe[data-v]') : null, f = h ? await h.contentFrame() : null;
    o.inner = f ? await f.evaluate(() => ({ txt: document.getElementById('t').textContent, wh: [innerWidth, innerHeight] })).catch(() => null) : null;
    return o;
  };
  const go = async (u, ms) => { await tch.evaluate((u) => window.go(u), u); await x.waitForTimeout(ms || 900); return state(); };
  const fill = (s) => s.box && s.box.every((v) => Math.abs(v) <= 0.5) && s.inner && s.inner.wh[0] === s.win[0] && s.inner.wh[1] === s.win[1];
  const HW1 = 'https://class.ownify.co.kr/teacher/?mode=hwext&t=STU1&s=h0123456789abcdef0123&ext=1';
  let s = await go(HW1);
  say('① 카드 → 수업 자료(hwext) = 문서 그대로 · 전체 화면 그대로 · 정적 /hwext/ 겹 액자가 창을 꽉 · 입장권 답 · 처음 판 숨김', s,
    s.keep === t0 && s.fs === fs0 && fill(s) && /^hwext \?t=STU1&s=h0123456789abcdef0123 tk=tch\./.test(s.inner.txt) && s.oldHidden);
  const HW2 = HW1.replace('STU1', 'STU2');
  s = await go(HW2);
  say('② 다른 학생 수업 자료 = 같은 겹 액자에 그 학생 · 문서·전체 화면 그대로', s, s.keep === t0 && s.fs === fs0 && fill(s) && /^hwext \?t=STU2/.test(s.inner.txt));
  const BK = 'https://class.ownify.co.kr/?t=STU2&mode=share&fileId=FILE2&sheetName=E1&ttok=TT&tas=Peter&tsg=SG&ext=1';
  s = await go(BK);
  say('③ 그 학생 교재 = 교재 겹 액자(첫 판과 같은 지금 길 — 선생님 보기 교재는 첫 판도 구글이었다) · 문서·전체 화면 그대로 · 주소 = 지금 화면', s,
    s.keep === t0 && s.fs === fs0 && fill(s) && s.inner.txt === 'gas' && s.url === BK);
  const n0 = await x.evaluate(() => performance.getEntriesByType('resource').filter((e) => /\/hwext\//.test(e.name)).length);
  s = await go(HW2, 400);
  const n1 = await x.evaluate(() => performance.getEntriesByType('resource').filter((e) => /\/hwext\//.test(e.name)).length);
  say('④ 다시 그 수업 자료 = 교재 칸만 걷음(다시 안 읽음 · 바로)', { s, reads: n1 - n0 }, s.keep === t0 && fill(s) && /^hwext \?t=STU2/.test(s.inner.txt) && n1 === n0);
  s = await go(MINE.replace('STU1', 'STU3'));
  say('⑤ 다른 학생 리콜링 카드(내 문장) = 정적 /mine/', s, s.keep === t0 && s.fs === fs0 && fill(s) && /^mine https:\/\/script\.google\.com\/.*mode=mine.*&ext=1$/.test(s.inner.txt));
  /* 새로고침·탭 되살림 = 지금 화면으로(종전 구멍: 주소가 처음 화면 그대로라 옛 학생 화면으로 섰다) */
  say('⑧ 주소 = 지금 화면(전체 화면 그대로 · 새 문서 아님)', s.url, s.keep === t0 && s.url === MINE.replace('STU1', 'STU3'));
  await x.reload(); await x.waitForTimeout(500);
  const r8 = await x.evaluate(() => location.href);
  say('⑨ 새로고침 = 지금 화면 주소로 다시 선다', r8, r8 === MINE.replace('STU1', 'STU3'));
  await x.click('body', { position: { x: 5, y: 5 } }).catch(() => {}); await x.evaluate(() => { const de = document.documentElement; if (!document.fullscreenElement && de.requestFullscreen) return de.requestFullscreen().catch(() => {}); });
  await x.waitForTimeout(300); t0 = await x.evaluate(() => (window.__keep = Math.random()));
  /* 못 여는 때 = 종전대로 옮김 */
  s = await go(HW1.replace('s=h0123456789abcdef0123', 's=h0123456789abcdef0124'), 1200);
  say('⑥ 정적 확장 판 outFail = 종전대로 그 주소로 옮김(전체 화면은 풀린다)', s.url, s.keep !== t0 && /0124/.test(s.url));
  await x.evaluate(() => localStorage.removeItem('onf_tch'));
  await x.waitForTimeout(500);
  s = await go(HW2, 1200);
  say('⑦ 입장권 없음 = 수업 자료는 옮김(선생님 껍데기 로그인 길)', s.url, s.keep !== t0 && s.url === HW2);
} catch (e) { bad++; console.log('  ❌ 던짐', e); }
await b.close();
console.log(bad ? `❌ ${bad}개 실패` : '✅ 전부 통과');
process.exit(bad ? 1 : 0);

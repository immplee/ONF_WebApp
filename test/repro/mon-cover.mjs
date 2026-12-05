// ⏳ 모니터 창 대기 화면 한 지붕(2026-12-05 Peter 「학생이 보면 안 되는 화면 = 갈색 + 가운데 주황 로고 · 다른 학생 자료로 옮기는 동안도」)
//   잰다: 로고 덮개 얼굴(바탕 #1E1611 · 주황 글자 svg) · go 로 새로 읽는 동안 덮개 → 새 판이 그렸다(bookHi·outDrawn)고 하면 걷힘 ·
//         이미 그려 둔 판으로 돌아오면 안 덮음 · 갈아타는 중 idle(준비 모드) = 그려져도 안 걷힘 · 그 덮개는 beat cov 로 안 알림.
//   (아래 틀은 mon-host.mjs 와 같다) 🖥️ 모니터 창 갈아타기 = 문서 그대로(2026-12-02 Peter 「확장 창을 다른 걸로(리콜링 카드 → 수업 자료) · 다른 학생으로 옮기면 왼쪽 위에 작게」)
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
<script src="/assets/onf-load.js" data-lazy></script><script src="/assets/onf-frame.js"></script><script src="/assets/onf-api.js"></script>
<script>document.addEventListener('click', function () { var de = document.documentElement; (de.requestFullscreen || de.webkitRequestFullscreen).call(de); });</script>`;
/* 가짜 판 — 제 주소·크기를 글로 · 정적 판 말(outHello · outBoot 받으면 그림 · hwext 는 auth-please → auth 받으면 outDrawn) */
const APP = (kind) => `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#3a5;color:#fff;font:20px sans-serif"><div id="t">${kind}</div><script>
var K = ${JSON.stringify(kind)}; window.__got = []; function say(m) { try { parent.postMessage(m, 'https://class.ownify.co.kr'); } catch (e) {} }
addEventListener('message', function (e) { window.__got.push(e.data); if (e.data && e.data.onf === 'auth') { document.getElementById('t').textContent = K + ' ' + location.search + ' tk=' + e.data.token; setTimeout(function () { say({ onf: 'outDrawn' }); }, 600); } if (e.data && e.data.onf === 'outBoot') { document.getElementById('t').textContent = K + ' ' + e.data.src; setTimeout(function () { say({ onf: 'bookHi', views: 'line,fb' }); }, 600); } });
if (K === 'gas') { var f = document.createElement('iframe'); f.src = 'https://n-abc-0lu-script.googleusercontent.com/inner' + location.search; document.body.appendChild(f); }   // 구글 판 = 래퍼 안 샌드박스(googleusercontent)가 말한다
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
await ctx.route('https://n-abc-0lu-script.googleusercontent.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><script>setTimeout(function () { window.top.postMessage({ onf: "bookHi", views: "line,fb" }, "https://class.ownify.co.kr"); }, 900);</script>' }));
await ctx.route('https://slow.test/**', (r) => setTimeout(() => r.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64') }), 1500));
await ctx.route(/googleusercontent\.com\/inner.*SLOW/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><script>window.top.postMessage({ onf: "bookHi" }, "https://class.ownify.co.kr")</script><img src="https://slow.test/x.gif">' }));   // 읽는 도중 bookHi · 다 읽힘은 1.5초 뒤(구글 교재 판 꼴)
const TK = 'tch.' + 'a'.repeat(20) + '.' + 'b'.repeat(30);
try {
  const tch = await ctx.newPage(); await tch.goto('https://class.ownify.co.kr/tch');
  await tch.evaluate((tk) => localStorage.setItem('onf_tch', JSON.stringify({ tk, x: Math.floor(Date.now() / 1000) + 3600 })), TK);
  await tch.evaluate(() => { window.__beats = []; new BroadcastChannel('onf-mon').onmessage = (e) => { if (e.data && e.data.k === 'beat') window.__beats.push(e.data); }; });
  const x = await ctx.newPage(); await x.setViewportSize(W);
  const SG43 = 'S'.repeat(43), MINE = 'https://class.ownify.co.kr/?t=STU1&mode=mine&ttok=TT&tas=Peter&tsg=' + SG43 + '&ext=1';
  await x.goto(MINE); await x.waitForTimeout(800);
  const cov = () => x.evaluate(() => { const c = document.getElementById('onfMonIdle'); if (!c) return null; const s = c.querySelector('svg'), r = s && s.getBoundingClientRect();
    return { bg: getComputedStyle(c).backgroundColor, svg: !!s, fill: s ? getComputedStyle(s).fill : '', w: r ? Math.round(r.width) : 0, mid: r ? [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] : null, img: !!c.querySelector('img') }; });
  const send = (o) => tch.evaluate((o) => new BroadcastChannel('onf-mon').postMessage(o), o);
  const key = () => x.evaluate(() => location.href);
  /* ① 로고 화면(idle) 얼굴 */
  await send({ k: 'idle', key: await key().then((u) => new URL(u).pathname + new URL(u).search).catch(() => ''), why: 'prep' });
  // key 꼴은 monKey — beat 에서 받아 쓴다
  await x.waitForTimeout(300); let bk = await tch.evaluate(() => window.__beats.slice(-1)[0]); await send({ k: 'idle', key: bk.key, why: 'prep' });
  await x.waitForTimeout(1900); let c = await cov();
  say('① 로고 화면 = 갈색 바탕 + 가운데 주황 글자(아이콘 아님)', c, c && c.bg === 'rgb(30, 22, 17)' && c.svg && !c.img && c.fill === 'rgb(210, 105, 30)' && c.w === 300 && Math.abs(c.mid[0] - W.width / 2) <= 1 && Math.abs(c.mid[1] - W.height / 2) <= 1);
  /* ② 다른 학생 수업 자료로 = 바로 덮개 · 그렸다(outDrawn) 뒤 걷힘 */
  const HW1 = 'https://class.ownify.co.kr/teacher/?mode=hwext&t=STU1&s=h0123456789abcdef0123&ext=1';
  await tch.evaluate(() => { window.__beats = []; });
  await send({ k: 'go', url: HW1 }); await x.waitForTimeout(120); const c1 = await cov();
  await x.waitForTimeout(300);
  const beatsCov = await tch.evaluate(() => window.__beats.filter((b) => b.cov).length);
  await x.waitForTimeout(1500); const c2 = await cov();
  say('② 다른 화면으로 = 새 판이 그려질 때까지 같은 얼굴 → 그리면 걷힘 · 그 사이 beat cov 없음', { c1, c2, beatsCov }, c1 && c1.svg && c1.bg === 'rgb(30, 22, 17)' && c2 === null && beatsCov === 0);
  /* ③ 교재(구글 판) 도 같은 덮개 → bookHi 에 걷힘 */
  const BK = 'https://class.ownify.co.kr/?t=STU2&mode=share&fileId=FILE2&sheetName=E1&ttok=TT&tas=Peter&tsg=SG&ext=1';
  await send({ k: 'go', url: BK }); await x.waitForTimeout(100); await send({ k: 'go', url: BK }); await x.waitForTimeout(250); const c3 = await cov(); await x.waitForTimeout(1500); const c4 = await cov();   // 같은 go 가 또 와도(선생님 판 되살리기) 그리기 전엔 안 걷힌다
  say('③ 교재 = 덮개(같은 go 가 또 와도 그대로) → bookHi 에 걷힘', { c3: !!c3, c4 }, !!c3 && c4 === null);
  /* ④ 이미 그려 둔 수업 자료로 돌아옴 = 안 덮는다 */
  await send({ k: 'go', url: HW1 }); await x.waitForTimeout(150); const c5 = await cov();
  say('④ 그려 둔 판으로 돌아옴 = 덮개 없음', c5, c5 === null);
  /* ⑤ 갈아타는 중 idle(준비 모드) = 그려져도 안 걷힘 */
  const HW3 = HW1.replace('STU1', 'STU3');
  await send({ k: 'go', url: HW3 }); await x.waitForTimeout(150);
  bk = await tch.evaluate(() => new Promise((res) => { const ch = new BroadcastChannel('onf-mon'); ch.onmessage = (e) => { if (e.data && e.data.k === 'beat') { ch.close(); res(e.data); } }; ch.postMessage({ k: 'who' }); }));
  await send({ k: 'idle', key: bk.key, why: 'prep' }); await x.waitForTimeout(2000); const c6 = await cov();
  say('⑤ 옮기는 중 준비 모드(idle) = 새 판이 그려져도 덮개 그대로', c6, !!c6 && c6.svg);
  /* ⑥ 그 화면 그대로 다시 보임(go 같은 주소) = 걷힘 */
  await send({ k: 'go', url: HW3 }); await x.waitForTimeout(200); const c7 = await cov();
  say('⑥ 선생님이 다시 보여 줌(같은 go) = 걷힘', c7, c7 === null);
  /* ⑦ 15초 안전 시계 — 그렸다는 말이 없는 판 */
  await x.evaluate(() => { window.__sv = window.postMessage; });
  const MINE4 = MINE.replace('STU1', 'STU4') + '&nohi=1';
  await ctx.route('https://app.ownify.co.kr/mine/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><script>parent.postMessage({onf:"outHello"},"https://class.ownify.co.kr")</script>' }));
  await send({ k: 'go', url: MINE4 }); await x.waitForTimeout(400); const c8 = await cov(); await x.waitForTimeout(15200); const c9 = await cov();
  say('⑦ 그렸다는 말이 없어도 15초면 걷힘', { c8: !!c8, c9 }, !!c8 && c9 === null);
  /* ⑧ 읽는 도중 bookHi(구글 교재 판) = 다 읽힐 때까지 덮개 그대로 */
  const BKS = BK.replace('STU2', 'STU5').replace('sheetName=E1', 'sheetName=SLOW');
  await send({ k: 'go', url: BKS }); await x.waitForTimeout(900); const d1 = await cov(); await x.waitForTimeout(1400); const d2 = await cov();
  say('⑧ 읽는 도중 bookHi = 다 읽힐 때(1.5초)까지 덮개 → 그 뒤 걷힘', { d1: !!d1, d2 }, !!d1 && d2 === null);
} catch (e) { bad++; console.log('  ❌ 던짐', e); }
await b.close();
console.log(bad ? `❌ ${bad}개 실패` : '✅ 전부 통과');
process.exit(bad ? 1 : 0);

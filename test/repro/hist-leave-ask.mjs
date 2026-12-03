// 🚪 새로 고침 뒤 안 만지고 누른 뒤로(Peter 2026-12-04 「지난 수업 자료 수정 모드에서 뒤로 = 확인도 없이 구글 첫 화면」) — 진짜 선생님 껍데기 · 크롬 · **진짜 뒤로 단추 길**.
//   ⛔ Playwright goBack·history.back 은 크롬의 「손짓 없는 칸 건너뛰기」를 안 따른다 → 확장(bkext) chrome.tabs.goBack 으로 누른다(뒤로 단추와 같은 NavigationController::GoBack).
//   ⛔ 뒤로 전후로 page.evaluate 금지 — 크롬 Playwright evaluate 는 손짓(사용자 활성)으로 친다 → CDP Runtime.evaluate(EV)로만 읽는다.
//   잰 값(2026-12-04): 종전 = 곧장 밖 · 고친 뒤 = ① 묻기 창 · 취소 = 판 그대로 + 칸 다시(D6) · 뒤로로 판→창→바닥 · 바닥에서 뒤로 = 또 묻기 · 확인 = 밖.
//   PW=<playwright index.js> node test/repro/hist-leave-ask.mjs
import fs from 'node:fs'; import path from 'node:path';
const SHELL = process.env.SHELL_DIR || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..'); const NAME = false, STAY = false;
const pw = (await import(process.env.PW || '/Users/peter/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.js')).default;
const ENG = process.argv[2] || 'chromium', PATCH = process.argv[3] === 'patch';
const sh = fs.readFileSync(path.join(SHELL, 'teacher', 'index.html'), 'utf8'), EXEC = /var EXEC = '([^']+)'/.exec(sh)[1];
const GUC = 'https://n-flashrepro-0lu-script.googleusercontent.com';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const TOK = 'x.' + b64({ exp: Math.floor(Date.now() / 1000) + 3000, hd: 'ownify.co.kr', email: 'peter@ownify.co.kr' }) + '.y';
const HOME = `<!doctype html><body style="margin:0;background:#2ecc40"><h1>HOME</h1><script>
  var T = window.top, again = sessionStorage.getItem('boardWas') === '1';
  addEventListener('click', function () { T.postMessage({ onf: 'hwTap' }, '*'); });
  addEventListener('message', function (e) { var d = e.data; if (!d || d.onf !== 'auth' || window.__got) return; window.__got = 1; console.log('[home] auth');
    T.postMessage({ onf: 'hist', op: 'push', id: 'peek1', state: { onfPeek: 'p' } }, '*');
    setTimeout(function () { T.postMessage(again ? { onf: 'hwbook', t: 'TokFlash01', l: '', rs: 1 } : { onf: 'hwbook', t: 'TokFlash01', l: '' }, '*'); sessionStorage.setItem('boardWas', '1'); }, again ? 1200 : 400); });
  T.postMessage({ onf: 'auth-please' }, '*');<\/script>`;
const BOARD = '<!doctype html><body style="margin:0;background:#ff4136;height:100vh"><h1>BOARD</h1><script>console.log("[board] load");addEventListener("click",function(){top.postMessage({onf:"hwTap"},"*")})<\/script>';
const wrap = (inner) => '<!doctype html><body style="margin:0"><iframe src="' + inner + '" style="border:0;width:100%;height:100vh"></iframe>';
const EXT = path.join(SHELL, 'test', 'repro', 'bkext'); const ctx = await pw.chromium.launchPersistentContext(fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'onf-bk-')),{channel:'chromium',headless:true,viewport:{width:800,height:600},args:['--disable-extensions-except=' + EXT, '--load-extension=' + EXT]}); const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker'); const b = { close: () => ctx.close() };
await ctx.addInitScript((tok) => { if (location.host === 'class.ownify.co.kr') { try { localStorage.setItem('onf_id_tok', tok); localStorage.setItem('onf_tout', '0'); } catch (e) {} } }, TOK);
await ctx.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.host === 'before.test') return route.fulfill({ status: 200, contentType: 'text/html', body: 'before' });
  if (u.host === 'accounts.google.com') return route.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.google={accounts:{id:{initialize(){},renderButton(){},prompt(){},cancel(){},disableAutoSelect(){}}}};' });
  if (u.host === 'class.ownify.co.kr') { const f = path.join(SHELL, u.pathname.replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); let body = fs.readFileSync(f, 'utf8'); if (NAME && /index\.html$/.test(f)) body = body.replace('<head>', '<head><script>(function(){var c=document.createElement.bind(document);document.createElement=function(t){var e=c(t);if(String(t).toLowerCase()==="iframe")e.name="onf"+Math.random().toString(36).slice(2);return e}})()<\/script>'); if (STAY && /onf-hist\.js$/.test(f)) body = body.replace('try { nGo.call(H, -(D + 1)); } catch (e) {}', 'floor = D; try { nRep.call(H, stamp({}, D), ""); } catch (e) {} out = false; return;'); if (PATCH && /onf-hist\.js$/.test(f)) body = body.replace('try { nGo.call(H, -(D + 1)); } catch (e) {}', 'try { nGo.call(H, floor - D); } catch (e) {} out = false; return;'); return route.fulfill({ status: 200, contentType: /\.js$/.test(f) ? 'application/javascript' : /\.css$/.test(f) ? 'text/css' : 'text/html; charset=utf-8', body }); }
  if (u.origin + u.pathname === EXEC) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: wrap(GUC + (u.searchParams.get('mode') === 'hwbook' ? '/board' : '/home')) });
  if (u.origin === GUC) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: u.pathname === '/board' ? BOARD : HOME });
  if (/hwbook/.test(u.href)) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: BOARD });
  return route.fulfill({ status: 204, body: '' });
});
const p = ctx.pages()[0] || await ctx.newPage();
let H = 0, B = 0; p.on('console', (m) => { if (/^\[home\] auth/.test(m.text())) H++; if (/^\[board\] load/.test(m.text())) B++; });
const top = () => p.evaluate(() => { const e = document.elementFromPoint(400, 300); if (!e) return '?'; if (e.closest('.onf-hwcover')) return 'cover'; if (e.closest('.onf-hwbox')) return 'board'; if (e.id === 'app') return 'home'; return e.id || e.tagName; });
await p.goto('https://before.test/'); await p.goto('https://class.ownify.co.kr/teacher/');
for (let i = 0; i < 60 && (await top()) !== 'board'; i++) await p.waitForTimeout(100);
await p.mouse.click(400, 300); await p.waitForTimeout(400);
await p.reload(); await p.waitForTimeout(3500);   // ⛔ evaluate 금지 — 크롬 Playwright evaluate 는 사용자 활성(손짓)으로 친다
const L = () => p.evaluate(() => (window.onfHistL ? window.onfHistL.peek() : null));
console.log('새로 고침 뒤(평가 없이 3.5초) home', H, 'board', B);
const h0 = H, b0 = B;
const cdp = await ctx.newCDPSession(p); const EV = async (x) => { try { const r = await cdp.send('Runtime.evaluate', { expression: x, returnByValue: true }); return r.result.value; } catch (e) { return 'gone'; } };
const BK = async () => { await sw.evaluate(() => self.goBack()); await p.waitForTimeout(1500); };
const dlg = () => EV("!!document.querySelector('.onf-hleave')");
await BK();
console.log('① 손짓 없이 뒤로 →', p.url(), '묻기 창', await dlg(),  '홈 다시 읽힘', H - h0, '판', B - b0);
   // 취소(왼쪽 단추 근처) — 아래에서 좌표 대신 data-a 로 누른다
await p.waitForTimeout(300);
if (await dlg()) { const r = await EV("(function(){var b=document.querySelector('.onf-hleave [data-a=no]').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()"); await p.mouse.click(r[0], r[1]); await p.waitForTimeout(600); }
console.log('③ 취소 →', p.url(), '창', await dlg(),  JSON.stringify(await EV('onfHistL.peek()')), JSON.stringify(await EV('history.state')));
await p.mouse.click(400, 300); await p.waitForTimeout(500);   // 판 한 번 만짐
await BK(); console.log('④ 판 만진 뒤 뒤로 →', p.url(),  '창', await dlg(), JSON.stringify(await EV('history.state')));
for (let i = 0; i < 4 && /ownify/.test(p.url()); i++) { await BK(); const d = await dlg(); console.log('   뒤로 →', p.url(), '창', d, /ownify/.test(p.url()) ? JSON.stringify(await EV('[history.state, onfHistL.peek(), navigator.userActivation.isActive]')) : ''); if (d === true) { const r = await EV("(function(){var b=document.querySelector('.onf-hleave [data-a=yes]').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()"); await p.mouse.click(r[0], r[1]); await p.waitForTimeout(1500); console.log('   확인 →', p.url()); break; } }
await b.close();

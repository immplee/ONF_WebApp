// 🧭 구글 대신 갈 곳 — 선생님 쪽(2026-12-03 · 구글 비우기 D 준비) · 진짜 teacher/index.html + onf-frame.js · 가짜 정적 판·전 판·구글
//   잰다: thome  = 정적 선생님 홈 문서는 섰는데 첫 말(outHello) 없음 → 종전 = 구글 홈 · 새 = 전 판(/prev/teacher/)
//         hwbook = 홈은 정상 · 과제 판 문서는 섰는데 첫 말 없음 → 종전 = 구글 과제 판 · 새 = 전 판(/prev/hwbook/)
//   크롬만(WebKit 은 이 가짜 로그인으로 정적 먼저가 꺼진다 — th-reload-tap.mjs 머리말과 같다)
//   SHELL_DIR=<껍데기> PW=<playwright index.js> node test/repro/nogas-teacher.mjs
import fs from 'node:fs'; import path from 'node:path';
const SHELL = process.env.SHELL_DIR || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const pw = (await import(process.env.PW || '/Users/peter/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.js')).default;
const sh = fs.readFileSync(path.join(SHELL, 'teacher', 'index.html'), 'utf8'), TEXEC = /var EXEC = '([^']+)'/.exec(sh)[1];
const GUC = 'https://n-nogasrepro-0lu-script.googleusercontent.com';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const TOK = 'x.' + b64({ exp: Math.floor(Date.now() / 1000) + 3000, hd: 'ownify.co.kr', email: 'peter@ownify.co.kr' }) + '.y';
const TCH = JSON.stringify({ tk: 'tch.' + 'a'.repeat(20) + '.' + 'b'.repeat(30), x: Math.floor(Date.now() / 1000) + 3000 });
// 정적 선생님 홈 — 첫 말 → outBoot 받으면 그림 + 노크(홈 창 = appWin)
const THOME = (tag) => `<!doctype html><body style="margin:0;background:#2ecc40"><h1>${tag}</h1><script>var T=top;T.postMessage({onf:'outHello'},'*');
  addEventListener('message',function(e){var d=e.data;if(d&&d.onf==='outBoot'){document.title='${tag}-drawn';T.postMessage({onf:'homeDrawn'},'*');T.postMessage({onf:'auth-please'},'*')}});<\/script>`;
const HWB = (tag) => `<!doctype html><body style="margin:0;background:#0074d9"><h1>${tag}</h1><script>var T=top;T.postMessage({onf:'outHello'},'*');setTimeout(function(){document.title='${tag}-drawn';T.postMessage({onf:'auth-please'},'*')},100);<\/script>`;
const DEAD = '<!doctype html><body style="background:#ff4136"><h1>BROKEN</h1>';   // 문서는 서는데 첫 말이 없다
const GAS = (tag) => `<!doctype html><body style="background:#aaa"><h1>${tag}</h1><script>document.title="${tag}"<\/script>`;
const wrap = (inner) => '<!doctype html><body style="margin:0"><iframe src="' + inner + '" style="border:0;width:100%;height:100vh"></iframe>';

async function run(mode) {
  const b = await pw.chromium.launch(), ctx = await b.newContext({ viewport: { width: 1200, height: 800 } });
  const clog = [];
  await ctx.addInitScript(([tok, tch]) => { if (location.host === 'class.ownify.co.kr') { try { localStorage.setItem('onf_id_tok', tok); localStorage.setItem('onf_tout', '1'); localStorage.setItem('onf_tch', tch); localStorage.setItem('onfThSwap', '0'); } catch (e) {} } }, [TOK, TCH]);
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.host === 'accounts.google.com') return r.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.google={accounts:{id:{initialize(){},renderButton(){},prompt(){},cancel(){},disableAutoSelect(){}}}};' });
    if (u.host === 'class.ownify.co.kr') { const f = path.join(SHELL, u.pathname.replace(/\/$/, '/index.html')); return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: /\.js$/.test(f) ? 'application/javascript' : /\.css$/.test(f) ? 'text/css' : 'text/html; charset=utf-8', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }); }
    if (u.origin + u.pathname === TEXEC) return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: wrap(GUC + (u.searchParams.get('mode') === 'hwbook' ? '/hw' : '/home')) });
    if (u.origin === GUC) return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: GAS(u.pathname === '/hw' ? 'GAS-HW' : 'GAS-HOME') });
    if (u.host === 'app.ownify.co.kr' || /workers\.dev$/.test(u.host)) {
      const q = u.pathname, H = { 'access-control-allow-origin': '*' };
      if (/v\.json$/.test(q)) return r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify({ v: 'a'.repeat(16), p: 'b'.repeat(16) }) });
      if (/\/clog$/.test(q)) { try { for (const x of JSON.parse(r.request().postData() || '[]')) clog.push(x.c); } catch (e) {} return r.fulfill({ status: 204, headers: H }); }
      const html = (body) => r.fulfill({ status: 200, contentType: 'text/html', body });
      if (q === '/teacher/') return html(mode === 'thome' ? DEAD : THOME('STATIC-HOME'));
      if (q === '/prev/teacher/') return html(THOME('PREV-HOME'));
      if (q === '/hwbook/') return html(mode === 'hwbook' ? DEAD : HWB('STATIC-HW'));
      if (q === '/prev/hwbook/') return html(HWB('PREV-HW'));
      return r.fulfill({ status: 404, headers: H, body: '' });
    }
    return r.fulfill({ status: 204, body: '' });
  });
  const p = await ctx.newPage(), t0 = Date.now();
  const look = async (re) => { for (let i = 0; i < 200; i++) { const ts = await Promise.all(p.frames().map((f) => f.title().catch(() => ''))); const h = ts.find((x) => re.test(x)); if (h) return [h.replace('-drawn', ''), Date.now()]; await p.waitForTimeout(100); } return ['?', Date.now()]; };
  await p.goto('https://class.ownify.co.kr/teacher/');
  let [where, at] = await look(/^(STATIC-HOME-drawn|PREV-HOME-drawn|GAS-HOME)$/), t1 = t0;
  if (mode === 'hwbook') {
    const hf = p.frames().find((f) => /\/teacher\/$/.test(f.url()) && /app\.ownify/.test(f.url()));
    t1 = Date.now();
    if (hf) await hf.evaluate(() => top.postMessage({ onf: 'hwbook', t: 'STUTOK1' }, '*'));
    [where, at] = hf ? await look(/^(STATIC-HW-drawn|PREV-HW-drawn|GAS-HW)$/) : ['홈 못 엶(' + where + ')', Date.now()];
  }
  await p.waitForTimeout(400); await b.close();
  console.log(`  ${mode}: ${where} @${((at - t1) / 1000).toFixed(1)}s · clog ${JSON.stringify(clog.filter((c) => /fallback|prev/.test(c)))}`);
}
console.log('[chromium] ' + SHELL);
await run('thome');
await run('hwbook');

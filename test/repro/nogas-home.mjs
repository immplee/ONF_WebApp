// 🧭 구글 대신 갈 곳(2026-12-03 · 구글 비우기 D 준비) — 진짜 index.html + onf-frame.js · 가짜 Worker·정적 홈·전 판·구글
//   잰다: ① /home/get 첫 답이 늦음(1.5초 넘김) → 종전 = 구글 · 새 = 한 번 더 물어 정적 홈
//         ② 정적 홈 문서는 섰는데 첫 말(outHello) 없음 → 종전 = 구글 · 새 = 바로 전 판(/prev/home/)
//         ③ /home/get 이 stale → 둘 다 구글(데이터 상태 · 새 쪽은 clog 에 까닭 nodata-stale)
//   SHELL_DIR=<껍데기> PW=<playwright index.js> node test/repro/nogas-home.mjs [chromium|webkit]
import fs from 'node:fs'; import path from 'node:path';
const SHELL = process.env.SHELL_DIR || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const pw = (await import(process.env.PW || '/Users/peter/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.js')).default;
const ENG = process.argv[2] || 'chromium';
const TOK = 'REPROTOKEN0123456789abcdef';
const HANS = { ok: true, api: 3, v: { vars: { a: 1 }, books: { ok: true, books: {} } }, at: 1 };
const GOOD = (tag) => `<!doctype html><body style="margin:0;background:#2ecc40"><h1>${tag}</h1><script>top.postMessage({onf:'outHello'},'*');
  addEventListener('message',function(e){var d=e.data;if(d&&d.onf==='outBoot'){document.title='${tag}-drawn';top.postMessage({onf:'homeDrawn'},'*')}});<\/script>`;
const DEAD = '<!doctype html><body style="background:#ff4136"><h1>BROKEN</h1>';   // 문서는 서는데 첫 말이 없다
const GAS = '<!doctype html><body style="background:#aaa"><h1>GAS</h1><script>document.title="GAS"<\/script>';

async function run(name, { getPlan, home }) {
  const b = await pw[ENG].launch(), ctx = await b.newContext({ viewport: { width: 820, height: 1000 } }), page = await ctx.newPage();
  const clog = [], gets = [];
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.host === 'class.ownify.co.kr') {
      const p = u.pathname.startsWith('/assets/') ? u.pathname : '/index.html', f = path.join(SHELL, p);
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ status: 200, contentType: p.endsWith('.js') ? 'application/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html', body: fs.readFileSync(f) });
    }
    if (u.host === 'app.ownify.co.kr' || /workers\.dev$/.test(u.host)) {
      const q = u.pathname;
      if (q === '/v.json') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ v: 'a'.repeat(16), p: 'b'.repeat(16) }) });
      if (/\/home\/get$/.test(q)) {
        const n = gets.length; gets.push(Date.now());
        const [ms, body] = getPlan[Math.min(n, getPlan.length - 1)];
        await new Promise((res) => setTimeout(res, ms));
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) }).catch(() => {});
      }
      if (/\/clog$/.test(q)) { try { for (const x of JSON.parse(r.request().postData() || '[]')) clog.push(x.c); } catch (e) {} return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }); }
      if (q === '/home/') return r.fulfill({ status: 200, contentType: 'text/html', body: home === 'dead' ? DEAD : GOOD('STATIC') });
      if (q === '/prev/home/') return r.fulfill({ status: 200, contentType: 'text/html', body: GOOD('PREV') });
      return r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' });
    }
    if (u.host === 'script.google.com' || /googleusercontent\.com$/.test(u.host)) return r.fulfill({ status: 200, contentType: 'text/html', body: GAS });
    return r.abort();
  });
  const t0 = Date.now();
  await page.goto('https://class.ownify.co.kr/i/' + TOK);
  let where = '?', at = 0;
  for (let i = 0; i < 160; i++) {
    const titles = await Promise.all(page.frames().map((f) => f.title().catch(() => '')));
    const hit = titles.find((x) => /^(STATIC-drawn|PREV-drawn|GAS)$/.test(x));
    if (hit) { where = hit.replace('-drawn', ''); at = Date.now() - t0; break; }
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(400);
  await b.close();
  console.log(`  ${name}: ${where} @${(at / 1000).toFixed(1)}s · /home/get ${gets.length}번 · clog ${JSON.stringify(clog.filter((c) => /fallback|prev/.test(c)))}`);
  return where;
}

console.log('[' + ENG + '] ' + SHELL);
await run('① 첫 답 2.5초 늦음, 둘째 0.3초', { getPlan: [[2500, HANS], [300, HANS]] });
await run('② 정적 홈 문서는 섰는데 첫 말 없음', { getPlan: [[200, HANS]], home: 'dead' });
await run('③ 명부 낡음(stale)', { getPlan: [[200, { ok: false, why: 'stale' }]] });

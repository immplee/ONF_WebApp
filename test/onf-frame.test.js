/* assets/onf-frame.js 의 출처 자물쇠(_fromOurFrame) 하나만 잰다.
   왜 이것만: 이 판정이 헐거우면 남이 탭 제목을 위조하고, 너무 빡빡하면 **우리 앱의 노크를 놓쳐**
   키보드 보정이 죽는다. 둘 다 조용히 일어나 화면만 보고는 모른다.
   실행: node test/onf-frame.test.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const g = {};
vm.createContext(g);
// 브라우저 전역 최소 대역 — 이 파일이 불러올 때 만지는 것만 세운다.
vm.runInContext('var window = this; var localStorage = null;'
  + ' var location = { search: "", pathname: "/" };'
  + ' var navigator = { userAgent: "node" };'
  + ' var document = { addEventListener: function(){} };', g);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'assets', 'onf-frame.js'), 'utf8'), g,
  { filename: 'onf-frame.js' });
const fromOurFrame = g.ONF.frame._fromOurFrame;
assert.strictEqual(typeof fromOurFrame, 'function', '_fromOurFrame 이 안 나왔다');

// 가짜 창 — parent 사슬만 있으면 된다. 최상위는 자기 자신을 parent 로 갖는다(브라우저와 같게).
function win(name, parent) { const w = { name }; w.parent = parent || w; return w; }

let pass = 0, fail = 0;
function t(label, fn) {
  try { fn(); console.log('  ✅ ' + label); pass++; }
  catch (e) { console.log('  ❌ ' + label + '\n     ' + e.message); fail++; }
}

console.log('[출처 자물쇠 — 우리 프레임에서 온 말만 받는다]');

const top = win('shell');
const appWin = win('exec', top);              // iframe#app = frameEl.contentWindow
const frameEl = { contentWindow: appWin };

t('앱 창 자신(자식)이면 받는다', () => {
  assert.strictEqual(fromOurFrame(appWin, frameEl), true);
});

t('구글 래퍼 한 겹 아래(손자)도 받는다', () => {
  assert.strictEqual(fromOurFrame(win('sandbox', appWin), frameEl), true);
});

t('⛔ 두 겹 아래(증손자)도 받는다 — GAS 겹 수는 보장이 없다', () => {
  const sandbox = win('sandbox', appWin);
  assert.strictEqual(fromOurFrame(win('userHtml', sandbox), frameEl), true);
});

t('⛔ 남의 창은 막는다 — 우리를 감싼 페이지가 띄운 다른 GAS 앱', () => {
  const attacker = win('attackerApp', top);   // 오리진은 같아도 우리 iframe 이 아니다
  assert.strictEqual(fromOurFrame(attacker, frameEl), false);
});

t('⛔ 우리를 감싼 최상위 창 자신도 막는다', () => {
  assert.strictEqual(fromOurFrame(top, frameEl), false);
});

t('사슬이 끊겨도(최상위 자기참조) 멈춘다 — 무한 루프 없음', () => {
  const lone = win('lone');                   // parent === self
  assert.strictEqual(fromOurFrame(lone, frameEl), false);
});

t('parent 를 읽다 던지면 막는다 (교차 출처 예외)', () => {
  const hostile = { name: 'hostile', get parent() { throw new Error('SecurityError'); } };
  assert.strictEqual(fromOurFrame(hostile, frameEl), false);
});

t('빈 값·아직 안 뜬 iframe 이면 막는다', () => {
  assert.strictEqual(fromOurFrame(null, frameEl), false);
  assert.strictEqual(fromOurFrame(appWin, { contentWindow: null }), false);
  assert.strictEqual(fromOurFrame(appWin, null), false);
});

t('⛔ 아주 깊어도 상한에서 멈춘다 (거짓 통과 없음)', () => {
  let w = appWin;
  for (let i = 0; i < 12; i++) w = win('d' + i, w);
  assert.strictEqual(fromOurFrame(w, frameEl), false, '상한을 넘으면 막아야');
});


console.log('\n[아이콘 주소에서 토큰 읽기 — /i/<토큰>]');
/* 왜 재나: iOS 홈 화면 앱은 브라우저와 저장소를 안 나눠 쓴다. 아이콘이 여는 주소가 토큰을
   나르지 못하면 학생이 **잠금 화면만** 본다(2026-09-03 아이폰 실측). 이 판정이 조용히 죽으면
   화면만 보고는 절대 모른다 — 아이콘을 눌러 봐야 안다. */
const fromPath = g.ONF.frame.tokenFromPath;
assert.strictEqual(typeof fromPath, 'function', 'tokenFromPath 가 안 나왔다');
function at(pathname) { g.location.pathname = pathname; return fromPath(); }

t('아이콘 주소에서 토큰을 읽는다', () => {
  assert.strictEqual(at('/i/h6GwGprFBZMU'), 'h6GwGprFBZMU');
});

t('⛔ 끝 슬래시가 붙어도 읽는다 — start_url "." 이 `/i/<토큰>/` 로 풀린다', () => {
  assert.strictEqual(at('/i/h6GwGprFBZMU/'), 'h6GwGprFBZMU');
});

t('⛔ 대소문자를 지킨다 — 낮추면 그 학생을 못 찾는다', () => {
  assert.strictEqual(at('/i/AbCdEfGhIjKl'), 'AbCdEfGhIjKl');
});

t('평소 주소·짧은 주소는 토큰이 아니다', () => {
  assert.strictEqual(at('/'), '');
  assert.strictEqual(at('/thegoodplace-s1-e1-sandy'), '');
  assert.strictEqual(at('/teacher/'), '');
  assert.strictEqual(at('/manifest.json'), '');
});

t('⛔ 더 깊은 경로는 안 받는다 (매니페스트 주소를 토큰으로 읽으면 안 된다)', () => {
  assert.strictEqual(at('/i/h6GwGprFBZMU/manifest.json'), '');
  assert.strictEqual(at('/i/abc/def'), '');
});

t('짧거나 이상한 것은 안 받는다', () => {
  assert.strictEqual(at('/i/abc'), '');          // 6자 미만
  assert.strictEqual(at('/i/'), '');
  assert.strictEqual(at('/i'), '');
  assert.strictEqual(at('/i/has space'), '');
  assert.strictEqual(at('/i/../etc'), '');
});

g.location.pathname = '/';   // 뒷 검사에 안 새게 되돌린다


console.log('\n[여러 깊이로 서빙되는 파일의 자산 경로]');
/* index.html 한 장이 `/` · `/<짧은주소>` · `/i/<토큰>/` 세 깊이로 서빙된다. 상대경로가 하나라도
   남으면 가장 깊은 곳에서 CSS·JS 가 404 가 되고 화면이 글자만 남는다 — **오류도 안 난다.**
   2026-09-03 에 그 상태로 배포했고, 검사가 아니라 스크린샷이 잡았다. 그래서 검사로 못박는다. */
const shellHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
t('⛔ index.html 의 자산 경로는 전부 절대경로다', () => {
  const bad = (shellHtml.match(/(?:href|src)="(?!\/|https?:|data:|#)[^"]+"/g) || [])
    .filter(x => !/manifest\.json/.test(x));   // 매니페스트는 일부러 상대경로다(바로 아래 검사)
  assert.deepStrictEqual(bad, [], '상대경로가 남았다 — /i/<토큰>/ 에서 404 가 된다');
});
t('⛔ 매니페스트만은 **상대경로**다 — 깊이에 맞는 것이 걸려야 한다', () => {
  /* 다른 자산과 규칙이 반대다. `/i/<토큰>/` 에서 `manifest.json` 은 그 학생 매니페스트로
     풀려야 한다 — 절대경로면 공용(start_url "/")이 걸려 아이콘이 잠금 화면을 연다.
     ⛔ JS 로 href 를 갈아 끼우는 길은 안 통한다(아이폰 실측) — 그러니 이 줄이 정본이다. */
  assert.ok(/rel="manifest" href="manifest\.json"/.test(shellHtml),
    '매니페스트는 상대경로여야 한다');
  assert.ok(!/mfEl\.href/.test(shellHtml),
    '⛔ JS 로 매니페스트를 갈아 끼우지 마라 — 안 통하는데 통하는 줄 알게 된다');
});
const teacherHtml = fs.readFileSync(path.join(__dirname, '..', 'teacher', 'index.html'), 'utf8');
t('⛔ 선생님 액자의 매니페스트도 절대경로다 (끝 슬래시 없이도 열린다)', () => {
  assert.ok(/rel="manifest" href="\/teacher\/manifest\.json"/.test(teacherHtml));
});

console.log('\n[액자 → 앱 주소 전달 목록]');
/* 왜 재나: index.html 의 목록에 없는 파라미터는 앱에 **안 전해진다**(조용히 증발 — 오류도 안 난다).
   내 문장의 「📖 교재에서 보기」(line)와 「그 칸으로 열기」(view)가 이 목록에 없어 라이브에서 죽을 뻔했다(2026-10-09).
   목록 글자를 보지 않고 **진짜 코드를 돌려** 주소가 나오는지 본다. */
function forwarded(search) {
  const m = shellHtml.match(/\n  \[('fileId'[^\]]*)\]\.forEach\(function \(k\) \{[\s\S]*?\n  \}\);/);
  assert.ok(m, '전달 목록 코드를 못 찾았다');
  const sb = { URLSearchParams, encodeURIComponent, q: new URLSearchParams(search), extra: [] };
  vm.createContext(sb);
  vm.runInContext(m[0], sb);
  return sb.extra;
}
t('⛔ 교재 줄 점프(line)와 내 문장 칸(view)이 앱까지 전해진다', () => {
  const x = forwarded('?fileId=F1&sheetName=E1_X&mode=share&line=33&view=The%20Good%20Place%20S1');
  assert.ok(x.indexOf('line=33') >= 0, '⛔ line 이 증발한다 — 「교재에서 보기」 점프가 죽는다: ' + x);
  assert.ok(x.indexOf('view=The%20Good%20Place%20S1') >= 0, '⛔ view 가 증발한다 — 내 문장이 첫 칸으로 열린다: ' + x);
});
t('기존 파라미터(fileId·sheetName·mode·back·ttok·tas)는 그대로 전해진다 · 없는 건 안 만든다', () => {
  const x = forwarded('?fileId=F1&sheetName=E1_X&mode=mine&back=E0&ttok=ZZ&tas=Peter&evil=1');
  ['fileId=F1', 'sheetName=E1_X', 'mode=mine', 'back=E0', 'ttok=ZZ', 'tas=Peter'].forEach((p) => assert.ok(x.indexOf(p) >= 0, p + ' 이 빠졌다: ' + x));
  assert.ok(!x.some((p) => /^evil=/.test(p)), '⛔ 목록에 없는 파라미터는 안 전한다(문은 목록)');
  assert.deepStrictEqual(forwarded('?mode=share'), ['mode=share'], '값이 없는 line·view 는 만들지 않는다');
});

t('⛔ 🧱 학생 새 홈 시험 링크(home=v2)는 그 값 하나만 앱에 전해진다 (2026-10-12)', () => {
  const m = shellHtml.match(/\n  if \(q\.get\('home'\) === 'v2'\) extra\.push\('home=v2'\);[^\n]*/);
  assert.ok(m, '⛔ home=v2 전달 줄이 없다 — 시험 링크로 열어도 새 홈이 안 뜬다');
  const run = (search) => { const sb = { URLSearchParams, q: new URLSearchParams(search), extra: [] }; vm.createContext(sb); vm.runInContext(m[0], sb); return sb.extra; };
  assert.deepStrictEqual(run('?t=x&home=v2'), ['home=v2']);
  assert.deepStrictEqual(run('?t=x&home=evil'), [], '⛔ 모르는 값을 통과시켰다');
  assert.deepStrictEqual(run('?t=x'), []);
});

console.log('\n[⏳ hello 시계 helloWait — 문서가 오는 중·숨김·오프라인이면 물러나지 않는다 (2026-11-29 갈래 A)]');
/* 새 vm — 가짜 시계(ms 로 골라 쏜다) · document.visibilityState · navigator.onLine 을 바꿀 수 있게 */
function hwEnv() {
  const T = [], h = { vis: 'visible', on: true };
  const c = { setTimeout: (f, ms) => { T.push({ f, ms, on: true }); return T.length; }, clearTimeout: (i) => { if (T[i - 1]) T[i - 1].on = false; } };
  vm.createContext(c);
  vm.runInContext('var window = this; var localStorage = null; var location = { search: "", pathname: "/" };', c);
  c.navigator = { userAgent: 'node', get onLine() { return h.on; } };
  c.document = { addEventListener() {}, get visibilityState() { return h.vis; } };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'assets', 'onf-frame.js'), 'utf8'), c, { filename: 'onf-frame.js' });
  h.W = c.ONF.frame.helloWait;
  h.fire = (ms) => T.filter((x) => x.on && x.ms === ms).forEach((x) => { x.on = false; x.f(); });
  h.live = () => T.filter((x) => x.on).map((x) => x.ms);
  h.el = () => { const L = []; return { L, addEventListener(k, f) { if (k === 'load') L.push(f); }, removeEventListener(k, f) { const i = L.indexOf(f); if (i >= 0) L.splice(i, 1); }, load() { L.slice().forEach((f) => f()); } }; };
  return h;
}
t('문서가 왔는데(load) hello 없음 → 시한에 물러남(종전 · 깨진 판)', () => {
  const h = hwEnv(), el = h.el(); let n = 0;
  h.W(el, 2500, () => n++); el.load(); h.fire(2500);
  assert.strictEqual(n, 1, '⛔ 문서가 섰는데 hello 가 없는 판을 안 물렸다');
  assert.strictEqual(el.L.length, 0, '⛔ load 듣기를 안 걷었다');
});
t('문서가 아직 안 옴 → 시한에 안 물러나고 7.5초 더 · 그 안에 hello(stop) 오면 끝 · 끝내 없으면 물러남', () => {
  const h = hwEnv(); let n = 0;
  const stop = h.W(h.el(), 2500, () => n++); h.fire(2500);
  assert.strictEqual(n, 0, '⛔ 문서가 오는 중인데 2.5초에 통째 구글 판으로 물러났다(fallback:*:hello)');
  assert.deepStrictEqual(h.live(), [7500]);
  stop(); h.fire(7500);
  assert.strictEqual(n, 0, '⛔ hello 를 받았는데(stop) 물러났다');
  const h2 = hwEnv(); let m = 0;
  h2.W(h2.el(), 2500, () => m++); h2.fire(2500); h2.fire(7500);
  assert.strictEqual(m, 1, '⛔ 10초 넘게 문서가 안 오는데 안 물러났다');
});
t('더 기다리는 중에 문서가 섰는데 hello 없음 → 0.3초 뒤 물러남(7.5초를 다 안 기다린다)', () => {
  const h = hwEnv(), el = h.el(); let n = 0;
  h.W(el, 3000, () => n++); h.fire(3000); el.load(); h.fire(300);
  assert.strictEqual(n, 1, '⛔ 깨진 판을 7.5초나 들고 있었다');
});
t('화면 숨김·오프라인이면 시한이 와도 안 센다 — 돌아온 뒤 시한부터 다시', () => {
  for (const k of ['vis', 'on']) {
    const h = hwEnv(), el = h.el(); let n = 0;
    h.W(el, 3000, () => n++);
    el.load();   // 깨진 판이어도 — 숨김 동안엔 물러나지 않는다(맥 잠 깸 · 탭 멈춤)
    if (k === 'vis') h.vis = 'hidden'; else h.on = false;
    h.fire(3000); h.fire(3000);
    assert.strictEqual(n, 0, '⛔ ' + k + ' — 숨김/오프라인인데 물러났다');
    if (k === 'vis') h.vis = 'visible'; else h.on = true;
    h.fire(3000);
    assert.strictEqual(n, 1, '⛔ ' + k + ' — 돌아온 뒤 시한에 안 물러났다');
  }
});
t('load 를 못 듣는 액자(addEventListener·removeEventListener 없음)는 종전 시한 그대로', () => {
  const h = hwEnv(); let n = 0;
  h.W({}, 2500, () => n++); h.fire(2500);
  assert.strictEqual(n, 1);
});

console.log('\n' + pass + '개 통과, ' + fail + '개 실패');
process.exit(fail ? 1 : 0);

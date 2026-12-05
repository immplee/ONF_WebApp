/* ONF 액자(shell) 공통 — 2026-08-06
 *
 * 이 파일이 하는 일 여섯. 여섯 다 **최상위 창만 할 수 있는 일**이라 여기 있다.
 *   1) 주소의 ?t=<토큰> 을 이 도메인에 저장한다 (다음부턴 주소 없이도 열린다)
 *   2) 구글 앱스스크립트 웹앱을 iframe 으로 띄운다 → "이 애플리케이션은 …" 배너가 안 뜬다
 *   3) 키보드 높이를 재서 iframe 안 앱에 넘긴다 (앱은 iframe 안이라 자기가 못 잰다 — MDN)
 *   4) iOS 가 페이지를 통째로 밀 때(pan) 앱을 화면에 도로 붙인다
 *   5) 안쪽 「뒤로 = 창 닫기」 기록 칸을 이 최상위 문서에 만들어 준다 — 폰 뒤로 스와이프의 하얀 덮개 (mount 안 「기록 칸 다리」)
 *   6) 구글 계정이 여러 개 로그인된 크롬에서 학생 exec 가 구글 오류 화면이면 credentialless 액자로 한 번 더 연다 (openExec · 선생님 판도 쓴다)
 *
 * ⛔ 여기 손대기 전에 반드시 읽을 것:
 *    ONF_Archive/웹-앱/ONF_공유웹앱-모바일-입력창.md 의 "재발 방지 체크리스트 B1~B7".
 *    이 파일의 숫자와 순서는 전부 실기기에서 하나씩 깨져 가며 정해진 값이다.
 */
(function (global) {
  'use strict';

  var TOKEN_KEY = 'onfTok';

  // 브라우저마다 '키보드 윗선' 보고가 다르다 → 실기기로 잰 보정값(+면 화살표가 내려감).
  //   사파리 54 : 윗선을 실제(∧∨✓ 필 상단)보다 그만큼 위로 보고한다
  //   iOS 크롬계 12 : 사파리보다 덜 어긋난다. 0 이면 ~30px 떠 보인다
  //   그 외 0 : 안드로이드는 0 이 맞는 것으로 실기기 확인됨(2026-08-06) — 건드리지 마라
  var isIOS = /iPhone|iPad/.test(navigator.userAgent);
  var isIOSChromeLike = /CriOS|EdgiOS|FxiOS/.test(navigator.userAgent);
  var KB_SLACK = !isIOS ? 0 : (isIOSChromeLike ? 12 : 54);

  var KB_MIN = 60;        // 이보다 작으면 키보드가 아니라 잔값
  var KB_ZERO_HOLD = 300; // "키보드 없음"은 이만큼 유지될 때만 믿는다(아래 B7 참조)

  /** 경로에 실린 토큰 — `/i/<토큰>`. **설치된 홈 화면 아이콘**이 이 모양으로 열린다.
   *
   *   ⛔ 왜 필요한가 (2026-09-03 아이폰 실측 + Apple 1차 출처):
   *     iOS 홈 화면 웹앱은 브라우저와 **저장소를 안 나눠 쓴다**(WWDC23: "separate cookies and
   *     storage from the browser" · WebKit bug 181849 "by design"). 그래서 아이콘으로 처음 열면
   *     `localStorage` 가 비어 있다. 게다가 iOS 11.3 부터 「홈 화면에 추가」는 그때 열려 있던
   *     주소가 아니라 **매니페스트의 `start_url`** 을 아이콘에 박는다 — `start_url` 이 `/` 면
   *     토큰이 통째로 떨어져 나가 아이콘이 잠금 화면만 연다(Peter 가 실물로 잡았다).
   *   → 그래서 매니페스트를 `/i/<토큰>/manifest.json` 로 걸고 그 안에 `start_url: "."` 을 둔다.
   *     iOS 는 `start_url` 을 **매니페스트 주소 기준**으로 풀기 때문에 `/i/<토큰>/` 이 박힌다.
   *     즉 **주소가 토큰을 나른다** — 매니페스트 파일 안에는 토큰이 없다(파일 하나로 전 학생).
   *   ⚠️ 반드시 **원본 pathname** 을 본다. 짧은 주소(slug)쪽은 소문자로 낮춰 쓰는데 토큰은
   *     대소문자를 가린다(`h6GwGprFBZMU`) — 낮추면 그 학생을 못 찾는다.
   *   ⚠️ 평소 브라우징 주소는 그대로 깨끗하다(`/`). 이 모양은 아이콘이 여는 길에만 쓰인다.
   */
  function tokenFromPath() {
    try {
      var m = /^\/i\/([A-Za-z0-9_-]{6,64})\/?$/.exec(location.pathname);
      return m ? m[1] : '';
    } catch (e) { return ''; }
  }

  function getToken() {
    /* 주소가 이긴다: `?t=`(선생님 링크) → `/i/<토큰>`(아이콘) → 저장된 것.
       ⛔ 찾았으면 **저장까지** 한다. 아이콘으로 처음 열린 앱은 저장소가 비어 있으므로,
         여기서 안 넣으면 앱 안에서 새로고침 한 번에 토큰이 사라진다. */
    var q = new URLSearchParams(location.search), t = q.get('t') || tokenFromPath();
    /* 🔒 [2026-11-20 후속 구멍 점검] 선생님 보기 주소(`ttok` 이 실림 — 교재·☰ ⭐ 내 문장 선생님 보기)의 `t` 는 **보는 학생** 토큰이다 —
       기기 토큰(localStorage)에 넣으면 그 선생님 기기에서 나중에 맨 주소·홈 화면 앱을 열 때 그 학생 홈이 열렸다. 이 탭(sessionStorage · 새로고침)만. */
    if (t) { if (!q.get('ttok')) { try { localStorage.setItem(TOKEN_KEY, t); } catch (e) {} } try { sessionStorage.setItem(TOKEN_KEY, t); } catch (e1) {} return t; }
    /* 🗂️ [2026-11-04 Peter 「두 학생 홈을 탭 둘에 열고 먼저 연 탭을 새로고침하면 마지막에 연 학생 홈이 뜬다」]
       localStorage 는 **탭끼리 같이 쓴다** — 주소의 토큰은 위에서 지워지니(hideToken) 새로고침한 탭이 마지막에 연 학생 것을 읽었다.
       → 이 탭이 받은 토큰(sessionStorage · 탭마다 따로 · 새로고침엔 남는다)이 먼저 · 없으면(아이콘으로 다시 연 앱·새 탭) 종전 localStorage. */
    try { var s = sessionStorage.getItem(TOKEN_KEY); if (s) return s; } catch (e2) {}
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }

  /* [2026-08-29 Peter — "주소만 보이되 토큰은 숨겨지게"] 주소창을 지운다.
   *   토큰은 **위에서 이미 이 도메인에 저장**됐다. 주소창에 남겨 둘 이유가 없는데,
   *   남으면 ① 학생이 화면을 찍어 보낼 때 토큰이 같이 나가고 ② 방문기록·공유 미리보기에
   *   그대로 남는다. 토큰은 이 학생의 **비밀번호 자리**다(학생 화면엔 로그인이 없다).
   *   ⛔ `pushState` 가 아니라 `replaceState` 다 — 뒤로가기 한 칸을 만들면 학생이 뒤로 갔을 때
   *     토큰이 든 주소로 되돌아간다.
   *   ⚠️ 주소를 **지우기만** 한다. 앱에 넘기는 값은 이미 다 읽어 둔 뒤다(호출 순서를 지켜라).
   *   ⚠️ 옛 주소(`?fileId=…&sheetName=…`)는 그대로 둔다 — 그게 없으면 새로고침이 홈으로 간다.
   *     짧은 주소(경로)로 들어온 길만 깨끗해진다.
   */
  function hideToken() {
    try {
      var u = new URL(location.href);
      var t = u.searchParams.get('t');
      if (!t) return;
      /* ⛔ **저장이 실제로 됐을 때만** 지운다. 시크릿 모드·저장소 차단이면 setItem 이 조용히
       *   실패하는데, 그 상태에서 주소까지 지우면 새로고침 한 번에 토큰이 증발한다
       *   (「링크로 열어 주세요」로 떨어진다 — 지금은 되던 것이 안 되게 된다). */
      var kept = '', tabKept = '';
      try { kept = localStorage.getItem(TOKEN_KEY) || ''; } catch (e2) { kept = ''; }
      try { tabKept = sessionStorage.getItem(TOKEN_KEY) || ''; } catch (e3) { tabKept = ''; }
      if (kept !== t && tabKept !== t) return;   // 둘 중 하나라도 이 탭 토큰을 쥐고 있어야 지운다(새로고침이 그걸 읽는다)
      u.searchParams.delete('t');
      history.replaceState(null, '', u.pathname + (u.searchParams.toString() ? '?' + u.searchParams : '') + u.hash);
    } catch (e) {}
  }

  function withToken(url) {
    var t = getToken();
    if (!t) return url;
    return url + (url.indexOf('?') < 0 ? '?' : '&') + 't=' + encodeURIComponent(t);
  }

  /* 이 창이 **내가 띄운 그 iframe 안**에서 온 것인가. 부모 사슬을 타고 올라가 찾는다.
   *
   *   ⛔ 깊이를 숫자로 박지 마라. GAS 는 우리 HTML 을 래퍼 안에 다시 감싸는데 그 겹 수가
   *     보장되지 않는다(exec → sandboxFrame → userHtmlFrame 로 두 겹인 경우가 실제로 있다).
   *     선생님 액자는 「자식이거나 손자」로 두 단만 보는데, 그쪽은 **노크를 놓쳐도 덤**이라
   *     괜찮다고 적혀 있다. 학생 액자는 다르다 — 노크를 놓치면 appWin 이 안 잡혀
   *     **키보드 높이 보정이 통째로 죽는다**(폰에서 입력칸이 키보드에 가린다).
   *     그래서 여기서는 겹 수를 안 세고 **끝까지 타고 올라가** 찾는다.
   *   ⚠️ `parent` 는 교차 출처에서도 읽고 비교할 수 있다(HTML 표준 CrossOriginProperties).
   *     최상위에서는 `w.parent === w` 라 그 자리에서 멈춘다(무한 루프 방지).
   *   ⚠️ 상한 8은 안전장치일 뿐이다 — 실제 겹은 1~2다. */
  /* 📄 PDF 저장 이름(Peter 2026-10-23 「Ownify 선생님 → ONF_영어이름(한글이름)_yymmdd(요일)」) — 크롬은 「PDF 로 저장」 이름을 **탭 제목**에서 가져온다.
     교재가 인쇄하는 동안만 이름을 바꿔 달라고 한다(printTitle · t:'' = 되돌림 · 교재 executeIframePrint). 받는 쪽은 홈 액자·보이는 판 둘 다(아래 두 message 자리).
     ⚠️ 첫 바꿈 때의 제목만 적어 둔다 — 인쇄를 두 번 눌러도 되돌릴 곳은 처음 제목이다. */
  var printOld = null;
  function printTitle(t) {
    if (typeof t !== 'string') return;
    t = t.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120);
    if (t) { if (printOld === null) printOld = document.title; document.title = t; }
    else if (printOld !== null) { document.title = printOld; printOld = null; }
  }
  function _fromOurFrame(win, frameEl) {
    var w = win, target = frameEl && frameEl.contentWindow;
    if (!w || !target) return false;
    for (var i = 0; i < 8 && w; i++) {
      if (w === target) return true;
      try { w = (w.parent && w.parent !== w) ? w.parent : null; } catch (e) { return false; }
    }
    return false;
  }
  /* 🔐 이 창이 **우리 액자 아무것의** 후손인가(어느 액자인지는 안 따진다) — 사슬을 타고 올라가 부모가 이 창(맨 위 껍데기)이면 참 · 상한 8(위 _fromOurFrame 과 같다).
     같은 출처의 딴 창(팝업)은 부모 사슬이 이 창에 안 닿는다. 학생 전체 화면 손 · 선생님 왼쪽 끝 쓸기(edgeOurs)가 같은 손 → ONF.frame.inside(2026-12-06) */
  function inside(w) { for (var i = 0; i < 8 && w; i++) { try { if (w.parent === global) return true; if (w.parent === w) return false; w = w.parent; } catch (e) { return false; } } return false; }

  /* ⌨️ 키보드 재기 한 벌(2026-12-06 — 학생 mount sync · 선생님 폰 판 bookKb) — 액자(el)를 화면에 붙이고(①) 키보드 높이·윗선을 잰다(②).
     보내기·「없음」 300ms 유예(B7)는 부른 쪽 몫(받는 창이 다르다). ⛔ 선생님 과제 판 hwKb 는 일부러 따로(KB_SLACK·밀기 없음 — 그 주석).
     ① 붙이기(B4) — iOS 는 키보드가 뜬 동안 페이지 전체를 밀 수 있고, 그러면 앱의 고정 요소(입력창·화살표)가 통째로 화면 밖으로 나간다. 밀린 만큼 되민다.
        ⚠️ 핀치줌(배율 2% 넘게) 중엔 풀어라 — 줌 팬과 싸우면 화면이 손가락을 쫓아다닌다.
        🔍 배율이 1 근처(1~2%)인 핀치에서도 offsetTop 이 생겨 앱 전체가 10~23px 밀렸다(Peter 2026-11-28 「확대·축소할 때 엉뚱한 곳으로 튐」 전수 · a8d1e3b #119 —
           그때 학생 sync 에만 들어가 선생님 bookKb 는 계속 밀었다 → 이 한 벌로) — 미는 건 배율이 거의 정확히 1 이고 키보드가 정말 떠 있을 때(액자 키 − 보이는 칸 × 배율 > KB_MIN)만.
     ② 재기 — ⛔ innerHeight 로 되짚지 마라(B3: 크롬 iOS 는 키보드가 뜨면 주소창을 접어 innerHeight 가 ~120px 커지는데 iframe 높이는 그대로다).
        ⛔ 아래끝(bottom) 기준으로 넘기지 마라(B6: 앱은 구글 래퍼 안 중첩 iframe 이라 아래끝이 ~40px 어긋난다 · **위끝은 어긋나지 않는다**).
        KB_MIN 밑은 키보드가 아니다(B1 — 어림 금지, 실측만) · 윗선 = 액자 위끝에서 잰 px + 브라우저 보정 KB_SLACK. 핀치 중엔 모른다(0).
     → { h: 키보드 높이(0 = 없음·모름), top: 윗선, y: 되민 px(0 = 안 밂) } */
  function kbMeasure(vv, el) {
    var s = vv.scale || 1, still = Math.abs(s - 1) < 0.02, r = el.getBoundingClientRect(), kt, h = 0, top = 0;
    var y = still && Math.abs(s - 1) < 0.001 && (r.bottom - r.top) - vv.height * s > KB_MIN && vv.offsetTop > 0 ? vv.offsetTop : 0;
    el.style.transform = y ? 'translateY(' + y + 'px)' : '';
    if (still) { r = el.getBoundingClientRect(); kt = vv.offsetTop + vv.height; h = Math.round(r.bottom - kt); if (h < KB_MIN) h = 0; top = h > 0 ? Math.round(kt - r.top) + KB_SLACK : 0; }
    return { h: h, top: top, y: y };
  }

  /* ═══ 🧷 두 껍데기 한 지붕 2차(2026-12-06) — 학생 mount 와 선생님 껍데기(teacher/index.html)가 글자까지 같게 두 벌로 갖고 있던 손 ═══
     여기 한 벌 → ONF.frame.theme · sab · bk 로 내보낸다(선생님 쪽 옛 이름은 얇은 별칭 — 검사가 그 이름을 문다). 상태는 테마 묻는 창 목록 하나뿐. */
  /* 🌙 교재(다크 모드 2단계 · 2026-10-13)가 「무슨 색?」(themeAsk) → 지금 틀 색을 답하고, 홈이 색을 바꾸면 물었던 창에도 알린다.
     교재는 따르기만 한다(색을 알리지 않는다) — 선생님 홈처럼 액자 저장소가 다른 곳에서 연 교재도 홈과 같은 색이 된다.
     받는 곳 = 물은 그 창·그 출처(부른 쪽 자물쇠를 지난 창 · '*' 금지) · 최근 넷만 기억. 한 쪽(창)에 한 목록 — 학생 mount·선생님 껍데기 둘 다 이 손. */
  var themeAskers = [];
  function themeNow() { return global.document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function themeAsk(ev) {
    try { ev.source.postMessage({ onf: 'theme', v: themeNow() }, ev.origin); } catch (e) {}
    themeAskers = themeAskers.filter(function (a) { return a.w !== ev.source; }).concat([{ w: ev.source, o: ev.origin }]).slice(-4);
  }
  function themeTell() { themeAskers.forEach(function (a) { try { a.w.postMessage({ onf: 'theme', v: themeNow() }, a.o); } catch (e) {} }); }
  /* 🌙 화면 색 받는 손(안쪽 홈이 알린다) — 틀·판 둘레·「불러오는 중」·📱 상태 막대(theme-color)를 같은 색으로 · 다음에 열 때 머리 스크립트가 그리기 전에 쓴다(onfTheme). 아는 값만.
     ⛔ 머리의 그리기 전 인라인 다크 스크립트(index.html · teacher/index.html)는 따로다 — 이 파일보다 먼저 돈다. */
  function themeSet(v) {
    if (v !== 'dark' && v !== 'light') return;
    var d = global.document; d.documentElement.setAttribute('data-theme', v);
    var tc = d.querySelector('meta[name=theme-color]'); if (tc) tc.setAttribute('content', v === 'dark' ? '#1E1611' : '#fdfbf7');
    try { global.localStorage.setItem('onfTheme', v); } catch (e) {}
    themeTell();
  }
  /* 📐 아이폰 홈 막대(밑 가로줄) 몫 px — 홈은 액자 안이라 env(safe-area-inset-bottom) 가 0 일 수 있다 → 맨 위 창(껍데기)에서 재서 caps 에 sab 로 싣는다(Ownify ONF_Dash_Engine --onf-sab · 아래 탭 막대 · 2026-11-20). 0 이면 칸 없음(종전 글자 그대로) · 학생 mount caps · 선생님 껍데기 caps */
  function sabNow() {
    var d = global.document, gcs = global.getComputedStyle; if (!d || !d.body || typeof gcs !== 'function') return 0;
    var el = d.createElement('div'), v = 0; el.style.cssText = 'position:fixed;left:0;bottom:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-bottom:env(safe-area-inset-bottom,0px)';
    try { d.body.appendChild(el); v = Math.round(parseFloat(gcs(el).paddingBottom) || 0); } catch (e) {} try { d.body.removeChild(el); } catch (e2) {}
    return v > 0 && v <= 60 ? v : 0;
  }
  /* 🔑 창 지문 해시 한 벌(djb2 · xor · 2026-12-06) — 학생 index.html 미리 판 열쇠(preKey 'k'+) · 판 기억 열쇠·토큰 지문(rsFp 'k'+) · 선생님 학생 창 열쇠(rsWin '.s.'+).
     돌려주는 건 36진 글자만 — 앞머리(k · .s.)는 부른 쪽이 붙인다. ⛔ 셈을 바꾸면 이미 저장된 열쇠(sessionStorage·localStorage)를 못 찾는다 — 바꾸지 마라. */
  function fp(x) { x = String(x); for (var i = 0, h = 5381; i < x.length; i++) h = ((h * 33) ^ x.charCodeAt(i)) >>> 0; return h.toString(36); }
  /* 🎚 기기 스위치 읽기 한 손(2026-12-06) — 주소 p=1|0 이면 이 기기에 기억(key) · 없으면 기억값 · 그것도 없으면 def(빼면 켬).
     1 로 켤 때 wipe(그날 물러남 기억 열쇠들)도 지운다(한 번 물러난 기기를 그날 다시 시험하게) · 저장소가 막힌 창이면 주소로 연 그 한 번만. → true = 켬.
     ⛔ 열쇠는 부른 쪽 것 그대로 — 학생 onf* · 선생님 onfTh* 는 일부러 다르다(같은 기기에서 두 껍데기 스위치를 따로). 학생 index.html phonepanel·swap·out · 선생님 BOOK_OUT·LG·PH·SW·HWOUTV */
  function sw(p, key, def, wipe) {
    var v = null, ls = global.localStorage;
    try { v = new URLSearchParams(global.location.search).get(p); if (v === '1' || v === '0') { ls.setItem(key, v); if (v === '1') (wipe || []).forEach(function (k) { ls.removeItem(k); }); } else v = ls.getItem(key); } catch (e) {}
    return v === '1' || v === '0' ? v === '1' : def !== false;
  }
  /* 📖 판 판정 손(상태 없음) — 판 객체(p)·주소·말만 보고 답한다. 학생 mount 와 선생님 껍데기 판(onf-book)이 같은 뜻으로 쓴다 → ONF.frame.bk */
  var HIST_ID = /^[A-Za-z0-9]{1,40}$/;
  function histSmall(st) {                              // JSON 으로 2KB 이하인 평범한 객체인가
    if (!st || Object.prototype.toString.call(st) !== '[object Object]') return false;
    try { return unescape(encodeURIComponent(JSON.stringify(st))).length <= 2048; } catch (e) { return false; }
  }
  function bookOwner(s) { return (s && (s.onfBook || s.b)) || 0; }           // 판 칸·판 안쪽 칸이면 그 판 번호
  function bookAsk(src) { try { var q = new URL(src).searchParams, l = q.get('line') || ''; return { view: q.get('view') || '', line: /^\d{1,7}$/.test(l) ? Number(l) : 0 }; } catch (e) { return { view: '', line: 0 }; } }
  function bookBook(src) {   // 🌤 어느 교재(회차 빼고) — fileId 또는 slug(드라마-시즌-회차-이름)의 회차 뺀 값 · 모르면 ''(같은 교재로 안 친다)
    try { var q = new URL(src).searchParams, f = q.get('fileId'), g = (q.get('slug') || '').split('-'); return f ? 'f:' + f : g.length === 4 ? 's:' + g[0] + '-' + g[1] + '-' + g[3] : ''; } catch (e) { return ''; }
  }
  function bookMine(src) { return /[?&]mode=mine(&|$)/.test(src); }
  function bookCan(p, a) { return !!(p && !p.gone && !p.sw && !(p.out && a.view === 'cards') && (a.view || a.line) && (!a.view || bookCanView(p, a.view)) && (!a.line || p.views.indexOf('line') >= 0)); }   // views 는 노크(bookHi)가 채운다 — 노크 전엔 [] · 🗂️ 카드 덱(view=cards)은 정적 판(p.out)에 절대 안 맡긴다(4-② 최종 검토 — 정적 /book/ 은 views 'line' 만 노크하지만 시간 맞물림에 기대지 않는다 · onfDeckView 가 정적 판에서 O.boot fail) · 📖 자격 내린 판(gone)·갈아 끼우는 중(sw — 아직 옛 교재)엔 「열어」를 안 보낸다
  /* ⭐ 내 문장 드라마 칸(2026-11-16 Peter 「교재 → 메뉴 → 내 문장이 아직도 오래 걸린다 · 어떤 길로 들어가든 같은 지붕」) — 교재 ☰ 「내 문장」·홈 드라마 줄은 주소에 view=<드라마 S시즌> 이 붙는다.
     그 글자는 「열자마자 띄울 창」이 아니라 「어느 칸」이다 — 종전엔 미리 띄운 내 문장 판이 그 글자를 노크에 안 실어 매번 새 판(구글 길)을 통째로 받았다.
     내 문장 판이 노크에 'tab' 을 실으면(Ownify ONF_Share_WebApp_Html bookHi) review·cards 밖의 view 는 그 판이 받는다 → {onf:'bookView', tab: 칸}(view 칸과 안 섞는다 · 칸 이름이 review 여도 안 헷갈리게).
     ⛔ 교재 판은 종전 그대로(노크한 글자와 같아야) · 내 문장 판에 cards 는 절대 안 맡긴다. */
  function bookTabOf(p, v) { return !!(v && v !== 'review' && v !== 'cards' && bookMine(p.src) && p.views.indexOf('tab') >= 0); }
  function bookCanView(p, v) { return (bookMine(p.src) && v !== 'review') ? bookTabOf(p, v) : p.views.indexOf(v) >= 0; }
  function bookCfOk(c) {
    return (c && typeof c === 'object' && typeof c.f === 'string' && /^[A-Za-z0-9_-]{10,200}$/.test(c.f) && typeof c.s === 'string' && c.s.length >= 1 && c.s.length <= 100
      && typeof c.k === 'string' && c.k.length <= 700 && /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(c.k)) ? { f: c.f, s: c.s, k: c.k } : null;
  }
  /* q 가 p 를 (몇 단계 거쳐서든) 열어 준 판인가 — 판 안에서 q 를 여는 게 앞으로 간 건지 돌아간 건지(bookClose 위 앞 판 규칙). 9 = 고리가 생겨도 안 도는 안전 상한. */
  function bookOpener(p, q) { for (var a = p.back, n = 0; a && n < 9; a = a.back, n++) if (a === q) return true; return false; }

  /* ═══ 🔐 구글 계정이 여러 개 로그인된 크롬 — 학생 exec 우회 (2026-10-16 Peter 「우회 주소도 시험해봐」 → 시험 성공) ═══
   *   한 브라우저에 구글 계정이 여럿이면 `/macros/s/<id>/exec` 가 `/macros/u/N/…` 로 튀어 구글 드라이브 오류 화면
   *   (「Sorry, unable to open the file at this time」)이 뜬다 — 우리 앱이 아니라 Apps Script 의 여러 계정 버그다
   *   (`authuser=0`·`/u/0/`·`/u/1/` 도 같은 오류 · 기록 ONF_Archive 웹-앱/ONF_공유웹앱-접근권한 「원인 ②」).
   *   `<iframe credentialless>`(크롬·엣지)는 쿠키 없이 열어 안 튄다 — Peter 의 여러 계정 크롬에서 우리 화면이 떴다(2026-10-16 실측).
   *   · 판별: 다 읽힌 뒤(load) 그 문서의 자식 프레임 수(`contentWindow.length` — 교차 출처여도 읽힌다).
   *     정상 GAS 바깥 문서는 샌드박스 액자(sandboxFrame)를 **HTML 에 박아 두어** 1 · 구글 오류 화면은 0(Peter 실측 · curl 로 박힌 것 확인).
   *     0 이면 CL_GRACE 만큼 더 본다 — 그 사이 그 액자 후손의 말(노크)이 오거나 자식이 생기면 산 화면(구글이 래퍼를 늦게 그리게 바뀌어도 안 속게).
   *   · 막혔으면 같은 주소를 credentialless 로 **한 번** 더 — `location.replace`(src 를 다시 넣으면 기록 칸이 하나 쌓여 기록 다리의 go(-n) 전제가 깨진다).
   *     다시 열기 자체는 늘 한다(구글 일시 오류도 이걸로 구한다).
   *   · 기억은 **「두 번 걸리면」**(반박 검토 🟠1 2026-10-16) — 계정 하나 학생도 구글 일시 오류(동시 실행 한도 등 · 자식 0 화면) 한 번이면 막힌 꼴이다.
   *     그걸로 7일 credentialless 면 아래 대가(오프라인 백업·홈 첫 화면 사본·사전 사본)를 7일 낸다. 그래서
   *       첫 우회 성공 = onfClTry(시각)만 · 다음 열기에서 보통이 **또** 막혀 우회가 되면 그때 onfCl(CL_MS) · 그 사이 보통으로 뜨면 onfClTry 를 지운다(잇달아야 두 번).
   *     기억을 정하는 건 **홈 액자(mount · keep)** 뿐 — 판(숨긴 미리 판 포함)은 읽기만 한다(학생이 안 본 미리 판 하나의 오류로 기기 전체가 바뀌지 않게).
   *     같은 페이지 안에선 홈이든 판이든 우회로 떴으면(clPage · 저장 안 함) 뒤 판은 처음부터 credentialless — 첫 방문 여러 계정 학생·여러 계정 선생님(판만 학생 exec)이
   *     판마다 오류 화면 + 여유를 안 거친다(재확인 T2). 저장을 안 하니 숨긴 판 하나의 일시 오류는 그 페이지에서 끝난다(R3).
   *     기억 시각은 **안 늘린다** — CL_MS 마다 보통으로 다시 재 본다. 기억으로 연 credentialless 가 안 되면 홈은 기억을 버리고 보통으로 한 번(판은 기억을 안 건드리고 보통으로만).
   *   · 그래도 안 되면 구글 영어 오류를 걷고(액자 visibility) 뒤의 「불러오는 중」 자리에 우리 말 — **연결 안내 하나**(원인을 단정하지 않는다):
   *     credentialless 까지 해 봤으면 쿠키를 안 실었으니 여러 계정 탓이 아니고, credentialless 를 모르는 사파리·iOS·파이어폭스는 끼운 액자에 구글 쿠키를
   *     애초에 안 실어(ITP · 쿠키 나눔) 이 버그가 거의 없다(반박 검토 🟡2 — 그 브라우저의 구글 일시 오류에 「여러 계정」은 틀린 말). 시크릿 창은 덤 한 마디.
   *     홈엔 [다시 열기](새로고침) · 판엔 [닫기](교재가 안 떴으니 교재의 ✕ 도 없다) — 못 연 판은 다시 열면 지우고 새로 받는다(bookShow · 🟡4).
   *   ⛔ 대가: credentialless 액자 안 저장소(localStorage·IndexedDB·쿠키)는 **이 페이지가 닫히거나 새로고침되면 사라진다** —
   *     교재 오프라인 백업(저장 못 한 수정)·사전 기기 사본·테마·카드 크기 고름이 안 남는다. 교재 저장 실패 카드는 그 창에선 「닫으면 사라져요」를 말하고
   *     (Ownify `window.credentialless`) · 과제 끝맺음 미룬 것은 이 껍데기 저장소에 맡긴다(아래 mount 의 hwFin). 껍데기 저장소(onfTok·onfTheme·이 기억)는 그대로다.
   *   ⛔ 학생 exec(ONF.api.EXEC)에만 쓴다. 선생님 홈 액자(`/a/macros/ownify.co.kr`)는 구글 로그인이 있어야 열린다 — credentialless 면 쿠키가 없어 문에서 잘린다. */
  var CL_KEY = 'onfCl', CL_TRY = 'onfClTry', CL_MS = 7 * 86400000, CL_GRACE = 1500, clPage = false, APP_MS = 3000;   // APP_MS = 래퍼는 떴는데 앱 프레임이 없을 때 더 기다리는 시간(아래 quiet)
  function clCan() { try { return 'credentialless' in HTMLIFrameElement.prototype; } catch (e) { return false; } }
  function clAt(k) { try { var t = Number(localStorage.getItem(k) || 0); return t > 0 && Date.now() - t < CL_MS; } catch (e) { return false; } }
  function clSet(k, on) { try { if (on) localStorage.setItem(k, String(Date.now())); else localStorage.removeItem(k); } catch (e) {} }
  var CL_SAY = '인터넷 연결을 확인하고 다시 열어 주세요. 계속 안 되면 시크릿(개인정보 보호) 창으로 열어 보세요.';

  /** el 에 학생 exec 주소 src 를 연다(위 「여러 계정 우회」).
   *  @param wait  액자 뒤 「불러오는 중」(.onf-wait) — 못 열면 여기에 우리 말 · 없으면 액자만 걷는다
   *  @param close 판이면 닫는 함수 — 안내에 [닫기] · 없으면(홈) [다시 열기]
   *  @param keep  홈 액자만 true — 이 기기 기억(onfClTry·onfCl)을 정한다 · 판은 읽기만
   *  @param hooks 홈 액자만 — { ok: 산 화면, stuck: 못 엶 } 를 알린다(첫 화면 로고 로딩 onf-load.js · 2026-10-22) · 없으면 종전 그대로
   *  @param navStart true 면 「다시 여는 중」으로 시작 — 아직 정적 홈 이동이 안 선 액자(about:blank 로 읽힘)에 밖으로 3 back() 이 연다(WebKit 이 이 replace 를 버릴 수 있다 · 통합 검사 2026-10-24)
   *  @return { stop: 판정을 그만두고 노크 듣기를 걷는다(판을 지울 때) · stuck: 못 열어 안내를 띄웠나 } */
  function openExec(el, src, wait, close, keep, hooks, navStart) {
    var can = clCan(), cl = can && (clPage || clAt(CL_KEY)), byMemory = cl, tried = {}, done = false, stuck = false, tm = null, re = 0, nav = false;   // re = 다시 연 횟수 · nav = 다시 여는 중(다음 load 전)
    /* 🌤 이미 문서가 든 액자(정적 판이 물러나 같은 액자에 지금 길 · 밖으로 2 검토 고침 1)도 「다시 여는 중」으로 시작 — 구글 응답이 들어설 때까지 옛 문서가 살아
       그 말(hist·제목)을 노크로 치면 판정이 일찍 끝난다(우회·안내를 잃고 onfClTry 를 잘못 지움). 교차 출처라 주소를 못 읽으면 든 것으로 · 새 액자(about:blank)는 종전 그대로. */
    try { var lw = el.contentWindow; nav = !!(lw && lw.location) && lw.location.href !== 'about:blank'; } catch (eN) { nav = true; }
    if (navStart) nav = true;
    function onMsg(ev) { if (!done && !nav && ev && ONF_OUT_ORIGINS.indexOf(String(ev.origin)) < 0 && _fromOurFrame(ev.source, el)) ok(); }   // 🔁 다시 여는 중엔 안 받는다 — replace 는 새 응답까지 옛 문서를 살려 둬 옛 문서의 늦은 말이 올 수 있다(반박 🟠1)   // 노크 — 깊이 무관 · 내 액자 후손의 말이면 산 화면(값은 안 본다 · load 전에 와도 여기서 끝난다)
    function end() { done = true; clearTimeout(tm); global.removeEventListener('message', onMsg); }
    function tell(k) { try { if (hooks && typeof hooks[k] === 'function') hooks[k](); } catch (e) {} }   // 알림이 던져도 열기 판정은 그대로 간다
    function ok() {
      end();
      tell('ok');                                                    // 🟠 로고 로딩 — 막을 걷기 시작한다(아래 기억 판정과 무관 · 먼저 알린다)
      if (re) el.style.visibility = '';                              // 🔁 다시 연 화면이 떴다 — 걷었던 액자를 되돌린다(처음에 뜬 액자는 안 만진다)
      if (cl && tried.norm) clPage = true;                           // 이 페이지의 뒤 판은 처음부터 — 판이 정해도(저장 안 함 · 여러 계정 선생님 판마다 오류 + 1.5초 · 재확인 T2)
      if (!keep) return;                                             // 기기 기억은 홈 액자만 — 판은 읽기만
      if (!cl) return clSet(CL_TRY, false);                          // 보통으로 떴다 — 「한 번 걸림」을 지운다(잇달아야 두 번)
      if (!tried.norm) return;                                       // 기억(또는 이 페이지)으로 처음부터 연 것 — 시각을 안 늘린다
      if (clAt(CL_TRY)) { clSet(CL_KEY, true); clSet(CL_TRY, false); } else clSet(CL_TRY, true);   // 두 번째면 기억 · 첫 번째면 표시만
    }
    function kids() { try { return el.contentWindow.length; } catch (e) { return 0; } }
    function app() { try { var w = el.contentWindow[0]; return w ? w.length : 0; } catch (e) { return 1; } }   // 🔁 래퍼 sandboxFrame 의 자식(userHtmlFrame = 우리 앱) 수 — 교차 출처여도 읽힌다
    function go() {
      re++; nav = true;
      el.style.visibility = 'hidden';                                // 🔁 다시 여는 동안 구글 오류 화면을 걷는다 — 뒤 「불러오는 중」이 보인다(뜨면 ok 가 되돌린다 · 또 실패면 say 가 그대로 둔다)
      if (can) el.credentialless = cl;                               // 다음 탐색부터 먹는다(속성을 비추는 값)
      try { el.contentWindow.location.replace(src); } catch (e) { el.src = src; }
    }
    function fail() {
      tried[cl ? 'cl' : 'norm'] = 1;
      if (cl && byMemory) { clPage = false; if (keep) clSet(CL_KEY, false); byMemory = false; }   // 기억(기기·페이지)으로 연 cl 이 안 됐다 — 페이지 기억은 누구든 버리고 기기 기억은 홈만
      if (tried.quiet) { end(); return say(); }                     // 🔁 노크 없는 화면에서 이미 한 번 다시 열었다 — 판 하나당 다시 열기는 한 번(아래 quiet)
      if (!tried.norm) { cl = false; console.info('[onf] credentialless 로 연 화면이 안 떴다 — 보통으로 한 번 더'); return go(); }
      if (can && !tried.cl) { cl = true; console.info('[onf] 구글 오류 화면(여러 계정?) — credentialless 로 다시 연다'); return go(); }
      /* 🔁 credentialless 를 모르는 브라우저(사파리·iOS·파이어폭스)도 **한 번은** 같은 주소로 다시 연다(2026-10-22 Peter 「A+B」 중 B) —
         구글 일시 오류(Lib 배포 순간 「스토리지에서 읽는 중 서버 오류 INTERNAL」 · 동시 실행 한도)는 다시 열면 뜬다. 크롬은 위 credentialless 가 그 한 번이다.
         ⚠️ 노크 없음 + 자식 0 화면(우리 앱이 아니다)만 여기 온다 — 안 보낸 글이 있을 수 없다 · 두 번째도 실패면 아래 안내(종전). */
      if (!can && !tried.again) { tried.again = 1; console.info('[onf] 구글 오류 화면 — 한 번 더 연다'); return go(); }
      end();
      say();
    }
    /* 🔁 래퍼(자식 프레임)는 떴는데 그 안에 **앱 프레임이 없다**(sandboxFrame 의 자식 userHtmlFrame 0) — 구글이 래퍼 안에 오류를 그린 화면으로 보고
         APP_MS 더 기다려도 없으면 **한 번** 같은 주소로 다시 연다(2026-10-22 Peter 「A+B」 중 B · Lib 배포 순간 「스토리지에서 읽는 중 서버 오류 INTERNAL」 ·
         선생님 홈 판 07:27 — 구글 글이 그대로 남았다 = 자식 0 판정에 안 걸린 꼴로 **추정** · 오류 화면 구조 자체는 못 잼).
       · 판별을 노크 시각이 아니라 **구조**로 한다(반박 🟠3) — 노크는 이웃 긴 작업(같은 출처 액자는 한 렌더러 · 안드로이드는 껍데기까지 한 스레드)에 밀리고
         노크 없는 우리 안내 한 장(Lib _onfNoticePage · PIN 칸)도 있다. 앱 프레임은 **load 때 이미 있다**:
         2026-10-22 헤드리스 실측(사이트 격리 끔 = 한 렌더러) 홈·내 문장·안내 한 장 셋을 한꺼번에 · 보통 9 · CPU×6 9 · CPU×6 + 껍데기 200ms 긴 작업 9 —
         27번 모두 load 처리기 안에서 앱 프레임 1(노크 없는 안내 한 장 포함). 라이브(김가상 홈 3·숨긴 판 3)도 노크 load 뒤 18~43ms.
       · 그래서 정상 길은 load 그 자리에서 끝(시계·호출 0) · 노크가 늦어도·없어도 앱 프레임이 있으면 안 다시 연다.
       · ⛔ 노크한 판은 여기 안 온다(onMsg → ok → end) · 앱 프레임이 없는 문서는 우리 스크립트가 없어 쓴 글이 있을 수 없다.
       · 두 번째도 앱 프레임이 없으면 종전대로 그대로 둔다(ok — 안내 안 띄움 · 기억은 종전 「떴다」). */
    function quiet() {
      if (!el.contentWindow) return end();                           // 그 사이 액자가 지워졌다
      if (app() > 0 || re) return ok();                              // 앱이 생겼다 · 이미 한 번 다시 열었다 — 그대로 둔다
      tried.quiet = 1;
      console.info('[onf] 래퍼는 떴는데 앱 프레임이 없다(구글 오류?) — 한 번 더 연다');
      go();
    }
    function say() {
      console.warn('[onf] 화면을 못 열었다 — 안내로 바꾼다');
      stuck = true;
      tell('stuck');                                                 // 🟠 로고 로딩 막을 바로 걷는다 — 아래 안내가 보여야 한다
      el.style.visibility = 'hidden';                                // 구글 영어 오류를 걷는다 — 뒤(z 0)의 안내가 보이고 눌린다
      if (!wait) return;
      var box = document.createElement('div'), h = document.createElement('b'), p = document.createElement('span'), b = document.createElement('button');
      box.className = 'onf-stuck';
      h.textContent = '화면이 안 열렸어요'; p.textContent = CL_SAY;
      b.type = 'button'; b.textContent = close ? '닫기' : '다시 열기';
      b.onclick = close || function () { rlMark(); location.reload(); };   // 🔭 사람이 누른 「다시 열기」 — 선생님 껍데기 rlLost(RL_KEY)가 브라우저 몫으로 안 세게
      box.appendChild(h); box.appendChild(p); box.appendChild(b);
      wait.textContent = '';                                         // 「불러오는 중」 고리·글을 걷는다(못 연 것을 여는 중처럼 보이지 않게)
      wait.appendChild(box);
    }
    global.addEventListener('message', onMsg);
    el.addEventListener('load', function () {
      if (done) return;
      try { if (el.contentWindow.location.href === 'about:blank') return; } catch (e) {}   // 처음 빈 문서(같은 출처라 읽힌다) — 진짜 화면이 아니다
      nav = false;                                                   // 🔁 새 문서가 섰다 — 이제 노크를 받는다
      clearTimeout(tm);
      if (kids() > 0) { if (app() > 0 || re) return ok(); tm = setTimeout(quiet, APP_MS); return; }   // 🔁 래퍼 + 앱 프레임 = 산 화면(종전처럼 그 자리) · 앱 없으면 아래 quiet
      tm = setTimeout(function () {                                  // 그 사이 노크가 오면 onMsg 가 끝낸다
        if (done) return;
        if (!el.contentWindow) return end();                         // 그 사이 액자가 지워졌다 — 판정하지 않는다(기억을 잘못 버리지 않게)
        if (kids() > 0) quiet(); else fail();                        // 여유 안에 래퍼가 생겼다 — 앱 프레임을 본다(없으면 한 번 · quiet)
      }, CL_GRACE);
    });
    if (can) el.credentialless = cl;
    /* 📱 처음 열기도 replace(2026-10-23 Peter 아이폰 「교재 판에서 뒤로가 홈으로 안 가고 · 그 뒤 ✕ 면 흰 화면 userCodeAppPanel」) —
       이미 문서에 붙은 액자(빈 about:blank)에 `src` 를 넣으면 WebKit(아이폰·아이패드 모든 브라우저)은 그 이동을 **기록 칸 하나로** 쌓는다
       (크롬은 「처음 빈 문서 → replace」라 안 쌓는다). 폰 판은 누르는 순간 판 칸(histBook · pushState)을 넣고 판 액자는 ≈4초 뒤 커밋하니
       그 칸이 **우리 판 칸 위**에 앉는다 → 뒤로 = 판 액자만 빈 문서로 되감김(판 그대로) · ✕ 의 go(-bd) 도 그 칸으로 → 아이폰 크롬은 최상위가 구글 샌드박스 주소로 바뀌어 흰 화면.
       Playwright WebKit(iPhone 13) 라이브 실측: 누른 뒤 history.length 3 이어야 할 것이 5 · 뒤로 = popstate 없음. replace 는 칸을 안 만든다(위 go() 와 같은 이유). */
    try { if (el.isConnected && el.contentWindow) { el.contentWindow.location.replace(src); return { stop: end, stuck: function () { return stuck; } }; } } catch (e) {}
    el.src = src;
    return { stop: end, stuck: function () { return stuck; } };
  }

  /* ═══ 🌤 밖으로 1(2026-10-24) — 홈이 out:1 로 연 교재만 구글 밖 정적 판에 띄운다 ═══
     · 우리 화면 출처 = 구글(GAS 가 앱을 서빙하는 *.googleusercontent.com) **또는** 정적 판 출처(정확히 그 글자) — 자물쇠 여섯 자리가 이 하나만 본다.
       구글 쪽은 https + 하위 이름만(종전 hist hi·bookHi 의 엄한 꼴 — 호스트만 보던 자리는 조금 좁아진다 · 진짜 GAS 는 늘 이 꼴).
     · 정적 판 주소엔 토큰을 안 싣는다 — 판이 outHello(받을 준비)를 하면 그 창·그 출처로 outBoot{tok, src, cf}(hello 마다 — 다시 읽힌 판도 받게).
       OUT_MS 안 hello 가 없거나 outFail 이면 onFail(같은 판에 지금 길 · 아래 mount bookMake). ⛔ 구글 겹 액자 깊이 판단(openExec)은 안 쓴다 — 정적 판은 겹이 없다.
     · 정적 판 주소는 상수 한 줄(시험 땐 Pages 주소). OUT_MS = 문서 받을 준비까지 짐작 — 0단계 실측으로 고친다. */
  /* 🔁 물러남 기억 한 곳(2026-10-30 · 종전 「그날 하루」 → 까닭별) — 정적 판(교재 book · 학생 홈 home · 선생님 홈 thome)이 못 떠 지금 길로 물러날 때
     이 기기가 정적 판을 언제 다시 시도하나. 학생 껍데기(아래 bookMake·첫 판·mainHome)와 선생님 껍데기(teacher/index.html tOutOpen·bookMake)가 **이 셋만** 쓴다.
     · 칸 = 판마다 한 키(FALL_KEY) '<다시 시도할 시각 ms>,<연속 n>' · 옛 값(실패 시각 숫자 하나)은 지난 시각이라 곧 다시 시도 · 성공(교재 hello · 홈 homeDrawn)이면 지운다(fallOk).
     · 까닭(why): 'hello'(hello 시한) · 'paint'(그리기 시한) · 'fail-<판 why>'(그리기 전 outFail) · 'late-<판 why>'(그린 뒤 outFail) · 'nodata'(홈 사본 답 없음) · 'off'(서버 스위치 꺼짐) · 'notch'(입장권 없음)
       slow  = FALL_SLOW(시한 넘김·망 — 배포 뒤 첫 받기 5.2초 같은 것) → 연속 1번째 0(이번만) · 2번째 10분 · 3번째 1시간 · 4번째부터 하루(FALL_STEP)
       skip  = FALL_SKIP(데이터 상태·대조 어긋남 — 종전에도 그날 기록 없음) → 칸 그대로(연속도 그대로)
       api   = 'fail-api'(교재 다리 약속 번호 어긋남 — 대개 구글 배포와 Pages 배포 사이 몇 분 · Peter 2026-10-30) → 1시간(FALL_API) · 연속은 +1
       hard  = 그 밖(판이 스스로 못 그린다고 말함 · 스위치 off …) → 하루(종전 그대로) · 연속은 +1
     · 물러날 때마다 clog 한 줄 {k:'err', c:'fallback:<판>:<까닭>:<연속 n>', d:기기 꼴} — 값(토큰·주소) 없음 · sendBeacon 만.
     ⚠️ 선생님 껍데기 머리 tPre 는 이 파일이 뜨기 전이라 칸 앞 숫자만 직접 읽는다(같은 꼴 · 검사 teacher-tout P1). 저장소가 막힌 창 = 막힘(열 때마다 시한을 안 낸다 · 종전 그대로). */
  var FALL_KEY = { book: 'onfOutFail', home: 'onfOutFailHome', thome: 'onfTOutFail', hwbook: 'onfHwOutFail', hwext: 'onfHwExtOutFail', print: 'onfPrintOutFail' };   // 🖨️ print = 정적 프린트용 교재 판(2026-11-12 · 아래 printOut)   // 🖥️ hwext = 정적 화면 확장 창(2026-11-01 · teacher/index.html tOutExt)   // 📝 hwbook = 정적 과제 판(2026-10-31 · teacher/index.html onf-hwout)
  var FALL_STEP = [0, 600000, 3600000, 86400000], FALL_DAY = 86400000, FALL_API = 3600000;
  var FALL_SLOW_PAN = { book: ['fail-bridge'], thome: ['fail-none', 'fail-stale'], hwbook: ['fail-bridge', 'notch', 'stale'], hwext: ['fail-bridge', 'notch'] };   // 📝 과제 판 다리가 늦음(구글 바닥)·입장권 없음/거절 = 곧 풀리는 것 → 느림 갈래   // 🏫 선생님 홈 사본 없음·낡음 = 5분 틱이 곧 고쳐 놓는 상태 → 느림 갈래(2026-10-31 · 사본은 3시간·날짜마다 다시 짓는다 #155)
  /* 📖 교재 판 다리 늦음(fail-bridge) = 느림(2026-11-05 Peter 「A로 고쳐」 · 2차 검수 8번) — 종전 hard(하루)라 다리가 한 번 늦으면(배포 사이·구글 붐빔)
       그 기기 모든 교재가 하루 동안 구글 판(Peter 맥 실측 첫 열기 9.3초 → 정적 0.26초 · 11/05 01:56 한 번에 11/06 01:56 까지). 홈 판의 fail-bridge 는 그대로 하루. */
  /* 🧯 그리기 전 스크립트 오류(fail-error) = 느림 갈래(Peter 2026-11-16 「?out=1 없이 기존 주소로 자동으로」) — 판 코드 오류는 다음 배포로 고쳐지는 것인데
       종전 hard(하루)라 한 번 나면 그 기기가 고친 뒤에도 하루 동안 구글 판이었다(11-16 학생 홈 피드백 이름 ReferenceError → 「피드백을 못 읽었어요」 · Ownify #849 로 고침).
       1번째 이번만 · 2번째 10분 · 3번째 1시간 · 4번째부터 하루(안 고쳐진 오류는 그대로 하루로 간다). 그린 뒤 오류(late-error)는 종전 그대로 hard. */
  var FALL_SLOW = ['hello', 'hello-dead', 'paint', 'fail-time', 'fail-net', 'fail-error'], FALL_SKIP = ['fail-mismatch', 'late-notice', 'late-stale', 'nodata'];
  /* 🔭 누구 화면인가(2026-11-05 2차 검수 「물러남 줄에 누구·왜가 없다」) — fallback:*·sh:* 줄에 b = SHA-256 앞 8 hex · f = 'S'(학생)|'T'(선생님).
     학생 = mount 의 토큰 → 구글 _onfInkHash8(tok) · 홈 판 homeMismatch 줄의 b 와 같은 값 · 선생님 = 입장권(onf_tch)의 주소 소문자 → 구글 _onfTHomeH 'T:' 뒤 16 hex 의 앞 8.
     ⛔ 토큰·주소·이름은 안 싣는다 · 못 재면(옛 브라우저·저장소 막힘·입장권 없음) '' · 줄은 해시를 기다렸다 나간다(껍데기 문서는 안 떠나니 sendBeacon 이 늦어도 간다). */
  var who = { b: '', r: '', p: null };
  function whoHex(x) {
    try {
      return global.crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(x))).then(function (ab) {
        return Array.prototype.map.call(new Uint8Array(ab).subarray(0, 4), function (n) { return ('0' + n.toString(16)).slice(-2); }).join('');
      }, function () { return ''; });
    } catch (e) { return Promise.resolve(''); }
  }
  function whoSet(x, r) {   // 학생(mount) 이 이긴다 — 선생님 기기에서 학생 화면을 열면 그 학생
    if (r !== 'S' && who.r === 'S') return;
    who.r = r; who.b = '';
    var c = global.crypto;
    if (!c || !c.subtle || typeof TextEncoder !== 'function') { who.p = null; return; }   // 못 잼 = 기다리지 않고 칸 없이(옛 꼴 그대로)
    var p = who.p = whoHex(x).then(function (h) { if (who.p === p) { who.b = h; who.p = null; } });
  }
  (function whoTeacher() {   // 선생님 껍데기 — 입장권 몸통(base64url JSON {e,…})의 주소만 · 학생 껍데기엔 대개 없다
    try {
      var c = JSON.parse(global.localStorage.getItem('onf_tch') || 'null'), m = c && /^tch\.([A-Za-z0-9_-]{10,600})\./.exec(String(c.tk || ''));
      var e = m && /"e":"([^"]{3,200})"/.exec(global.atob(m[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (e) whoSet(e[1].trim().toLowerCase(), 'T');
    } catch (eW) {}
  })();
  function devOf() {   // ONF_Run_Js onfLogDev 와 같은 갈래
    var v = global.navigator, u = (v && v.userAgent) || '';
    return /iPad/.test(u) || (/Macintosh/.test(u) && v.maxTouchPoints > 1) ? 'ipad' : /iPhone|iPod/.test(u) ? 'ios' : /Macintosh/.test(u) ? 'mac' : /Windows/.test(u) ? 'win' : /Android/.test(u) ? 'and' : 'other';
  }
  function whoBeacon(row, now) {   // row 에 b·f·d 를 붙여 /clog 한 줄 · now = 누구 지문을 안 기다린다(곧 다시 읽힐 자리 — 기다리다 줄을 잃지 않게)
    var send = function () {
      try {
        var v = global.navigator;
        if (who.b) { row.b = who.b; row.f = who.r; } row.d = devOf();   // 모르면 칸을 안 싣는다(옛 꼴 그대로)
        if (v && typeof v.sendBeacon === 'function') v.sendBeacon(wBase() + '/clog', JSON.stringify([row]));
      } catch (e) {}
    };
    if (who.p && !now) who.p.then(send, send); else send();
  }
  /* 🔁 스스로 다시 연 자리 한 줄 + 🔭 기록 없이 다시 읽힘(2026-12-05 두 껍데기 한 벌 — 종전 선생님 껍데기 reopenLog·rlMark·rlLost 만 · 학생 홈 튕김 조사 재료).
     reopen(why) = 다시 읽기·옮기기 직전에 부른다: 표시(onfRlAt · 이 탭) + clog {k:'err', c:'reopen:<why>'} · 값(토큰·주소·이름) 없음.
     rlLost(판 기억 열쇠) = 껍데기가 뜰 때 한 번: 판을 연 채(그 열쇠 남음) 표시 없이 다시 떴다 = 브라우저가 다시 읽었다(메모리 부족으로 죽였다 살림 · 사람 ⟳)
       → reopen:lost-<n 새로 열기|r 다시 읽기|b 뒤로·앞으로>-<a 홈 화면 앱|t 브라우저 탭>. ⚠️ 홈 화면 앱엔 ⟳ 단추가 없다 — lost-r-a = 브라우저 몫. */
  var RL_KEY = 'onfRlAt';
  function rlMark() { try { global.sessionStorage.setItem(RL_KEY, String(Date.now())); } catch (e) {} }
  function reopen(why) { rlMark(); if (/^[a-z0-9-]{1,30}$/.test(String(why))) whoBeacon({ k: 'err', c: 'reopen:' + why }, true); }
  function rlLost(rsKey) {
    try {
      var ss = global.sessionStorage, at = Number(ss.getItem(RL_KEY)) || 0, had = !!ss.getItem(rsKey), n = '', app;
      ss.removeItem(RL_KEY);
      if (!had || Date.now() - at < 15000) return;   // 판 없이 홈만 · 우리가 방금 부른 다시 읽기
      try { n = global.performance.getEntriesByType('navigation')[0].type; } catch (e) {}
      app = !!(global.navigator.standalone || (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches));
      whoBeacon({ k: 'err', c: 'reopen:lost-' + (n === 'reload' ? 'r' : n === 'back_forward' ? 'b' : 'n') + '-' + (app ? 'a' : 't') }, true);
    } catch (e) {}
  }
  /* 📐 보이는 키 맞춤(2026-11-16 Peter 「홈을 열면 아래가 잘려 있다 · 한참 뒤에야 한 화면에」 — 아이패드 12.9 크롬 실측 clog vp1/vp2):
       처음        innerHeight 1024 · 문서 키(documentElement.clientHeight) 1024 · visualViewport 1024
       0.15초 뒤   innerHeight  892 · 문서 키 **1024 그대로** · visualViewport 892 · 100dvh·svh·lvh·고정 inset 0 전부 1024
     = 크롬이 주소창(132px)만큼 「보이는 창」만 줄이고 **배치 창(height:100% 의 바탕)은 기기 전체로 둔다.** 껍데기는 html·body·액자를 100% 로 깔아 132px 길었고
     (아래 잘림 · 문서가 132px 굴러감 · 키보드 재기 h 가 132 로 나옴), 크롬이 나중에 배치 창을 고쳐 줄 때까지 그대로였다.
     고친 뒤 같은 기기 실측(01:29): 문서 키 1024 · html·body·액자·고정 inset 0 전부 892 · 0.23초. (실측 덩어리 vpProbe 는 확인 뒤 지웠다 — 다시 잴 땐 ONF_WebApp #86.)
     → 보이는 키(innerHeight — iOS 는 키보드가 떠도 안 준다)가 문서 키보다 작으면 html 키를 그 값으로 못 박는다(body·액자는 100% 라 따라온다).
       고정 요소(교재 판·과제 판 · position:fixed inset 0)는 배치 창(1024)에 붙으니 그동안 body 를 그 바탕으로 삼는다(html.onf-vcut · onf-ui.css · teacher/index.html).
     ⛔ 핀치 중(innerHeight 가 배율 따라 준다)·키보드가 뜬 동안(크롬 iOS 는 주소창을 접어 innerHeight 가 는다 · B3)은 건드리지 않는다 — 그 전 값 그대로.
     ⛔ 아이패드만 — 잰 기기가 그것뿐이다(아이폰은 안 쟀다 · 주소창이 접혔다 펴질 때 액자 키가 같이 움직이는 것은 폰에서 본 적이 없다). 차이가 없으면(사파리·홈 화면 앱·맞은 뒤) 아무것도 안 한다. */
  (function vhFit() {
    try {
      var doc = global.document, root = doc && doc.documentElement, vv = global.visualViewport, cur = 0;
      if (!root || !global.addEventListener || devOf() !== 'ipad') return;
      var fit = function () {
        try {
          var L = root.clientHeight, I = global.innerHeight, V = vv ? vv.height : I;
          if (vv && Math.abs((vv.scale || 1) - 1) >= 0.02) return;   // 핀치 중
          if (I - V > 100) {                                           // 키보드 — 새로 못 박지는 않는다(B3) · 단 못 박은 키가 문서 키보다 크면(키보드를 띄운 채 돌림) 풀어 준다(검수 2026-11-16 ④)
            if (cur && cur > L) { cur = 0; root.style.height = ''; root.classList.toggle('onf-vcut', false); }
            return;
          }
          var cut = L - I, want = (cut >= 20 && cut <= 400 && I >= 300) ? Math.round(I) : 0;
          if (want === cur) return;
          cur = want; root.style.height = want ? want + 'px' : ''; root.classList.toggle('onf-vcut', !!want);
        } catch (e) {}
      };
      /* 🔭 바탕 드러남 재기(2026-12-05 Peter 「홈을 아래로 굴리니 갈색 바탕이 아래에서 올라와 홈이 잘린다」 · 아이패드 크롬) —
           보이는 창 바닥(vv.offsetTop+높이)이 html 바닥보다 2px 넘게 아래면 = 껍데기 바탕이 보인다. 그때 잰 값 한 줄(30초에 하나 · 판당 6줄).
           s 문서 굴림 · o 보이는 창 내려감 · I innerHeight · V vv 높이 · L 배치 창 · h 못 박은 키 · r html 바닥 · a 액자 바닥 */
      var gapN = 0, gapAt = 0, gap = function () {
        try {
          var V = vv ? vv.height : global.innerHeight, o = vv ? vv.offsetTop : 0, r = root.getBoundingClientRect().bottom, now = Date.now();
          if (o + V - r <= 2 || gapN >= 6 || now - gapAt < 30000) return;
          gapN++; gapAt = now;
          var app = doc.getElementById('app'), a = app ? Math.round(app.getBoundingClientRect().bottom) : -1;
          whoBeacon({ k: 'err', c: ('vgap s' + Math.round(global.scrollY || 0) + ' o' + Math.round(o) + ' I' + global.innerHeight + ' V' + Math.round(V) + ' L' + root.clientHeight + ' h' + cur + ' r' + Math.round(r) + ' a' + a).slice(0, 80) });
        } catch (e) {}
      };
      global.addEventListener('scroll', gap, { passive: true }); if (vv) { vv.addEventListener('scroll', gap); vv.addEventListener('resize', gap); }
      fit(); global.addEventListener('resize', fit); global.addEventListener('load', fit); global.addEventListener('pageshow', fit); global.addEventListener('orientationchange', fit);
      if (vv) vv.addEventListener('resize', fit);
      doc.addEventListener('visibilitychange', fit);
      [100, 400, 1500, 4000].forEach(function (t) { global.setTimeout(fit, t); });
    } catch (e) {}
  })();
  /* 🧱 껍데기는 안 움직인다 — 지붕 하나(2026-12-05 Peter 「선생님 홈은 고쳐졌어 · 학생 홈도 약간 아래로 스크롤 · 동일한 지붕을」).
       껍데기 = 화면 전체를 액자 하나로 채운 문서라 굴릴 것이 없다. 그런데 아이패드 크롬에서 두 길로 움직였다:
       ① 고무줄 튕김 — 홈 속 굴림이 끝에 닿은 뒤 더 밀면 껍데기째 튕겨 액자가 261px 올라감(갈색 띠 · 녹화 16:21) → 튕김 끔(html.onf-still · onf-ui.css)
       ② 진짜 굴림 — 배치 창(1024)이 보이는 창(892)보다 커서 그 틈만큼 껍데기가 굴러감(clog vgap 학생 s17 · 선생님 s24) → 튕김 끔으로는 안 막힌다 →
          굴림이 멈추면(0.15초 조용) 제자리(0)로. ⛔ 키보드가 뜬 동안(iOS 가 칸을 보이려 일부러 민다)·핀치 중·액자가 숨은 동안(선생님 로그인 화면)은 안 건드린다.
       부르는 곳 = 두 껍데기(학생 mount · 선생님 teacher/index.html mount)만 — 같은 파일을 쓰는 보통 문서(hw.html·dict.html)는 굴러야 하니 안 부른다.
       ⚠️ 「홈이 통째로 끌려 올라감」(vsnap s658·s730)의 진짜 길은 ③ — 액자 문서가 **아예 안 구르면**(한 화면 홈) iOS 가 그 끌기를 껍데기로 넘기고,
          크롬 iOS 는 맨 바깥의 overscroll-behavior 를 무시한다. 그래서 막는 곳은 여기가 아니라 액자 안(Ownify ONF_Shell_Js 🧱 · #1546·#1550: 액자 문서 늘 2px 구름).
          여기는 넘어왔을 때 제자리 되돌리기 + vsnap 기록만(다시 오면 액자 쪽 구멍). 종전 「탭 돌아올 때 튕김 끔 다시 걸기」(#147)는 그 추정이 틀려 걷었다. */
  var stillOn = false, stillLogs = 0;
  function still() {
    try {
      var doc = global.document, root = doc && doc.documentElement, vv = global.visualViewport, t = 0;
      if (stillOn || !root || !global.addEventListener) return;
      stillOn = true; root.classList.add('onf-still');
      var back = function () {
        t = 0;
        try {
          var I = global.innerHeight, V = vv ? vv.height : I, y = global.scrollY || 0, o = vv ? vv.offsetTop || 0 : 0, app = doc.getElementById('app');
          if (y <= 0 && o <= 0) return;
          if (vv && Math.abs((vv.scale || 1) - 1) >= 0.02) return;   // 핀치 중
          if (I - V > 100) return;                                     // 키보드
          if (app && app.hidden) return;                               // 액자가 숨음(로그인 화면 — 그건 굴러야 한다)
          if (stillLogs < 3) {   // 🔭 되돌린 횟수(판당 3줄) — 되돌리기 **전에** 잰다: H 문서 키 · B html 키 · I·V · 가장 아래로 뻗은 껍데기 요소(둘째 줄 vdeep · 튕김이면 H≈B · 진짜 굴림이면 H 가 크고 f 가 범인)
            stillLogs++;
            var se = doc.scrollingElement || root, deep = '', db = 0;
            [].forEach.call(doc.querySelectorAll('body *'), function (e) { var q = e.getBoundingClientRect(); if (q.height > 0 && q.bottom + y > db) { db = q.bottom + y; deep = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + '.' + String(e.className || '').split(' ')[0] + ' ' + (global.getComputedStyle ? global.getComputedStyle(e).position.slice(0, 3) : ''); } });
            whoBeacon({ k: 'perf', c: 'vsnap s' + Math.round(y) + ' o' + Math.round(o) + ' H' + se.scrollHeight + ' B' + Math.round(root.getBoundingClientRect().height) + ' I' + I + ' V' + Math.round(V) });
            whoBeacon({ k: 'perf', c: ('vdeep ' + Math.round(db) + ' ' + deep).slice(0, 60) });
          }
          global.scrollTo(0, 0);
        } catch (e) {}
      };
      var on = function () { if (t) global.clearTimeout(t); t = global.setTimeout(back, 150); };
      global.addEventListener('scroll', on, { passive: true });
      if (vv) { vv.addEventListener('scroll', on); vv.addEventListener('resize', on); }   // resize = 키보드를 접은 뒤 남은 굴림도
    } catch (e) {}
  }
  /* 🔄 새 코드 알아채기(2026-11-14 Peter 「새로 배포한 코드는 새로 고침을 안 눌러도」) — 학생 껍데기(mount)·선생님 껍데기(teacher/index.html mount)가 한 번씩 부른다.
     잰다: 정적 판 도장 app.ownify.co.kr/v.json {v: 커밋 해시}(Ownify tools/outside-deploy.sh 가 구글 배포 **뒤** 판과 한 번에 올린다 · no-store) +
       껍데기(Vercel) 자기 파일 — 이 문서(page)와 같은 출처 script·stylesheet 의 ETag(HEAD · 내용 해시라 배포마다만 바뀐다 · 2026-11-14 curl 확인).
     때: 처음(= 기준) · 5분마다 · 숨었다 보일 때. 칸마다 처음 읽은 값이 기준 — 못 읽은 칸(망·404)은 이번엔 안 센다(헛 「바뀜」 없음).
     바뀌면 ① onNew 한 번(숨긴 판 내리기 — 보이는 것은 안 건드린다) ② 그 뒤 **30초 넘게 숨었다 돌아올 때만** onBack(껍데기째 다시 읽기 · 당겨서 새로고침과 같은 되살리기).
       ⛔ 보이며 쓰는 중엔 절대 다시 읽지 않는다(숨은 동안엔 칠 수 없다 = 안 보낸 글 없음). 다시 읽기 전 clog 한 줄 reopen:ver(값 없음).
     다시 읽기 전엔 모든 판 액자에 「바쁘냐」 묻는다(아래 safe · 2026-11-14) — 답 없음·바쁨·시한이면 이번엔 안 읽는다. fetch 없는 창(검사 vm)은 아무것도 안 한다. */
  var VER_EVERY_MS = 5 * 60 * 1000, VER_AWAY_MS = 30 * 1000;
  function verWatch(page, onNew, onBack) {
    var doc = global.document, base = {}, isNew = false, told = false, asking = false, hidAt = 0, urls, own, rlSeq = 0;
    try {   // ⛔ 무엇이 던져도(옛 브라우저 · 검사 vm) mount 는 종전 그대로 — 알아채기만 없다
      if (typeof global.fetch !== 'function' || typeof global.setInterval !== 'function' || !doc || !doc.querySelectorAll) return;
      if (/[?&]ext=1(&|$)/.test(String(global.location.search || ''))) return;   // 🖥️ 확장 창은 안 한다(2026-11-14 검토 — 큰 창과 오가기만 해도 확장 창이 스스로 다시 읽혔다 · 확장 창은 큰 창을 따라간다)
      own = global.location.origin + '/'; urls = [ONF_OUT_ORIGINS[0] + '/v.json', global.location.origin + page];
      Array.prototype.forEach.call(doc.querySelectorAll('script[src],link[rel="stylesheet"]'), function (el) { var u = el.src || el.href || ''; if (u.indexOf(own) === 0 && urls.indexOf(u) < 0) urls.push(u); });
    } catch (e0) { return; }
    function one(u, i) {
      return global.fetch(u, i ? { method: 'HEAD', cache: 'no-store' } : { cache: 'no-store' }).then(function (r) {
        if (!r.ok) return null;
        if (i) return String(r.headers.get('etag') || '').replace(/^W\//, '') || null;
        return r.json().then(function (j) { if (j && typeof j.p === 'string' && /^[0-9a-f]{16}$/.test(j.p)) prevV = j.p; return j && typeof j.v === 'string' && j.v ? j.v : null; });   // 🛟 p = 전 판 도장(위 prevGo)
      }).catch(function () { return null; });
    }
    /* 🔒 다시 읽어도 되나(2026-11-14 검토 — 수업 메모 초안·쓰던 댓글이 메모리뿐이라 다시 읽으면 사라졌다) — 우리 판 액자마다 {onf:'canReload'} → 1.5초 안에 모두 busy:false 일 때만.
         답 없음(옛 판·구글 길 액자 — 묻지 못하는 출처)·바쁨·시한 = 이번엔 안 읽는다(다음 돌아올 때 다시 묻는다) · 구글 로그인 단추 액자는 뺀다. */
    function safe(cb) {
      var want = [], id = 'rl' + (++rlSeq), done = false, got = [];
      /* ⛔ 액자 출처를 src 속성으로 보지 않는다(2026-11-14 재검토) — 홈·교재 판은 붙인 뒤 contentWindow.location.replace 로 열어 src 가 끝까지 비어 있다.
           종전엔 빈 src 를 건너뛰어 아무에게도 안 묻고 다시 읽었다(수업 메모 초안이 사라질 길) → 구글 로그인 단추(src 를 단다)만 빼고 **모든 액자**에 묻는다.
           우리 출처마다 보낸다(답은 보낸 창 ev.source 로 가린다) · 답 없는 액자(구글 길·프린트 판·옛 판) = 바쁨. */
      Array.prototype.forEach.call(doc.querySelectorAll('iframe'), function (f) {
        if (/^https:\/\/accounts\.google\.com\//.test(String(f.getAttribute && f.getAttribute('src') || ''))) return;
        if (f.contentWindow) want.push(f.contentWindow);
      });
      if (!want.length) return cb(true);
      var fin = function (ok) { if (done) return; done = true; global.removeEventListener('message', hear); global.clearTimeout(tm); cb(ok); };
      var hear = function (ev) {
        var d = ev && ev.data;
        if (!d || d.onf !== 'canReloadAns' || d.id !== id || want.indexOf(ev.source) < 0) return;
        if (d.busy !== false) return fin(false);
        if (got.indexOf(ev.source) < 0) got.push(ev.source);   // 판마다 한 번(같은 판의 겹친 답을 둘로 세지 않는다)
        if (got.length >= want.length) fin(true);
      };
      var tm = global.setTimeout(function () { fin(false); }, 1500);
      global.addEventListener('message', hear);
      var orgs = ONF_OUT_ORIGINS.concat([global.location.origin]);   // 우리 출처마다 한 번(안 맞는 출처는 브라우저가 버린다 · '*' 안 씀 — 판 출처는 location.replace 라 모른다)
      want.forEach(function (w) { orgs.forEach(function (o) { try { w.postMessage({ onf: 'canReload', id: id }, o); } catch (e) {} }); });
    }
    function back() {
      if (asking) return; asking = true;
      safe(function (ok) { asking = false; if (!ok) return; rlMark(); if (onBack() === false) { try { global.sessionStorage.removeItem(RL_KEY); } catch (e) {} return; } whoBeacon({ k: 'err', c: 'reopen:ver' }, true); });   // onBack 이 false = 안 읽었다(선생님 구글 길) — 헛 기록 없음 · 기록은 다시 읽기를 부른 뒤(같은 틱 · sendBeacon 은 떠나는 문서에서도 간다)
    }
    function look(away) {
      if (isNew) { if (away) back(); return; }
      Promise.all(urls.map(one)).then(function (vs) {
        vs.forEach(function (v, i) { if (v === null) return; if (!(i in base)) base[i] = v; else if (base[i] !== v) isNew = true; });
        if (!isNew) return;
        try { global.localStorage.removeItem(PREV_KEY); } catch (eP) {}   // 🛟 새 배포 — 전 판 기간 끝(다음 판부터 새 판)
        if (!told) { told = true; try { onNew(); } catch (e) {} }   // 한 번만(5분 박자·돌아옴이 겹쳐도 · 2026-11-14 검토)
        if (away) back();
      });
    }
    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) { hidAt = Date.now(); return; }
      var away = hidAt > 0 && Date.now() - hidAt >= VER_AWAY_MS; hidAt = 0;
      look(away);
    });
    global.setInterval(function () { look(false); }, VER_EVERY_MS);
    look(false);
  }
  /* 🔭 통째 구글 화면 세기(2026-11-05 2차 검수 ②) — 물러남 기억에 막혀(fallBlocked) 정적 판을 아예 안 묻고 구글 화면을 연 것 · 첫 판 사본 힌트가 없어(/who 답 없음) 구글로 간 것.
     그 화면엔 gp 갈고리가 없어 안 보였다(막힌 동안 하루 내내 조용히 구글). k:'gp' c:'sh:<판>:<까닭>' — 한 화면(껍데기 문서) 판·까닭마다 한 번(gpLog 처럼 횟수는 실제보다 적다). */
  var shSeen = {};
  function gpSh(pan, why) {
    var key = pan + ':' + why;
    if (shSeen[key]) return;
    shSeen[key] = 1;
    whoBeacon({ k: 'gp', c: 'sh:' + key });
  }
  function fallGet(k) { var v = String(global.localStorage.getItem(k) || '').split(','); return { at: Number(v[0]) || 0, n: Number(v[1]) || 0 }; }
  /* 🧹 한 번 치우기(2026-11-16) — 위 fail-error 가 hard 이던 때 11-16 13:50~15:00(서울) 에 적힌 학생·선생님 홈 하루 막힘(다시 시도 시각 = 적은 때 + 하루)을 지운다.
       그 사이 기록 = 학생 홈 피드백 이름 ReferenceError 하나뿐(clog fallback:home:fail-error · Loki 기기들). ponytail: 11-17 15:00 이 지나면 저절로 할 일 없음 — 그 뒤 지워도 된다. */
  ['home', 'thome'].forEach(function (pan) { try { var hf = fallGet(FALL_KEY[pan]); if (hf.at >= 1794891000000 && hf.at <= 1794895200000) global.localStorage.removeItem(FALL_KEY[pan]); } catch (e) {} });   // 🏫 선생님 홈도(같은 날 iPad thome fail-error 14:22 — 같은 병 · Ownify FbList 순서)
  function fallBlocked(pan) {
    var b; try { b = Date.now() < fallGet(FALL_KEY[pan]).at; } catch (e) { gpSh(pan, 'nostore'); return true; }
    if (b) gpSh(pan, 'blocked');   // 🔭 위 「통째 구글 화면 세기」
    return b;
  }
  function fallOk(pan) { try { global.localStorage.removeItem(FALL_KEY[pan]); } catch (e) {} }
  function fallBack(pan, why) {   // → 막는 ms(skip = -1)
    var k = FALL_KEY[pan], f = { at: 0, n: 0 }, ms = -1;
    why = String(why || 'x').replace(/[^a-z-]/g, '').slice(0, 20) || 'x';
    try { f = fallGet(k); } catch (e) {}
    if (FALL_SKIP.indexOf(why) < 0 && why.indexOf('nodata') !== 0) {   // nodata-<까닭>(2026-12-03 · 아래 mainHome) 도 skip — 데이터 상태라 정적 판 탓이 아니다
      f.n += 1;
      ms = (FALL_SLOW.indexOf(why) >= 0 || (FALL_SLOW_PAN[pan] || []).indexOf(why) >= 0) ? FALL_STEP[Math.min(f.n, FALL_STEP.length) - 1] : why === 'fail-api' ? FALL_API : FALL_DAY;
      try { global.localStorage.setItem(k, (ms ? Date.now() + ms : 0) + ',' + f.n); } catch (e) {}   // 0 = 막지 않음(셈만)
    }
    whoBeacon({ k: 'err', c: 'fallback:' + pan + ':' + why + ':' + f.n });   // 🔭 b·f = 누구 화면(위)
    return ms;
  }
  var ONF_OUT_ORIGINS = ['https://app.ownify.co.kr', 'https://onf-app.pages.dev'];
  var ONF_OUT_BOOK = 'https://app.ownify.co.kr/book/';   // 출처 재기용(OUT_ORG) — 여는 주소는 아래 outUrl('book')(전 판이면 /prev/book/)
  var OUT_MINE_URL = 'https://app.ownify.co.kr/mine/';   // 🌤 밖으로 4-②(2026-10-29) ⭐ 내 문장 정적 판 — Lib 스위치 ONF_OUT_MINE 과 다른 이름 · 새 판 주소(검사가 읽는다) — 여는 주소는 outUrl('mine')
  /* 🛟 전 판으로 물러나기(2026-11-29 · 구글 비우기 2단계 B · Peter 「문제 나면 바로 전 버전으로」) — 정적 판이 **판 코드 탓**으로 못 서면
       구글이 아니라 같은 출처의 바로 전 판(app.ownify.co.kr/prev/<판>/ · Ownify tools/outside-prev.js 가 배포 때 라이브 판을 받아 넣는다)을 연다.
     · 같은 출처라 기기 저장소(안 보낸 쓰기 넘겨주기 · 사본)가 그대로다 — 배포별 주소(<id>.onf-app.pages.dev)는 출처가 달라 거기 남은 쓰기가 갇힌다(그래서 안 씀).
     · 때 = PREV_WHY(판이 스스로 「못 그린다」고 말함 — 부팅 오류·그리기 오류·약속 번호·사본 꼴). 다리 늦음·망·데이터 상태·hello 시한은 전 판도 같으니 종전대로 구글.
       ponytail: hello·paint 시한은 안 탄다(망 느림과 판 고장을 못 가른다 — 판 통째 고장은 배포 직후 연기 시험이 잡아 Pages 를 되돌린다 · outside-smoke.js).
     · 전 판이 있는지 = 라이브 v.json 의 p(전 판 도장 · 아래 verWatch 가 처음 읽을 때 prevV) — 모르면 종전대로 구글(헛 시한 없음).
     · 한 번 전 판으로 가면 이 기기는 PREV_MS 동안 모든 판(교재·홈·선생님 홈·과제 판)을 전 판으로 연다(판끼리 판이 섞이지 않게) · 새 배포(v.json 바뀜)면 바로 끝.
     · 전 판도 못 서면 종전 구글(마지막 그물 — 2단계 D 전까지) · clog 줄: prev:<판>:<까닭>(전 판 열림) · prev:<판>:dead:<까닭>(전 판도 실패 → 구글).
       두 줄은 맥 alive-watch 가 몇 분 안에 #오류_알림 카드 + 고칠 할 일로 올린다(ONF_SlackBot tools/alive-watch.js). */
  var OUT_ORIGIN = 'https://app.ownify.co.kr', PREV_KEY = 'onfOutPrev', PREV_MS = 3600000, prevV = '';
  var PREV_WHY = ['fail-boot', 'fail-error', 'fail-api', 'fail-copy', 'fail-x', 'hello-dead'];   // hello-dead = 문서는 섰는데 첫 말이 없다 = 판 고장(아래 helloWait · 2026-12-03 구글 비우기 D 준비) · ⚠️ 쌍둥이: ONF_SlackBot tools/prev-watch.js CODE_WHY
  function prevOn() { try { return Date.now() < Number(global.localStorage.getItem(PREV_KEY) || 0); } catch (e) { return false; } }
  function outUrl(page) { return OUT_ORIGIN + (prevOn() ? '/prev/' : '/') + page + '/'; }
  function prevGo(pan, why) {   // true = 부른 쪽이 같은 액자에 전 판(outUrl)으로 다시 연다 · false = 종전대로(물러남 기억 + 구글)
    why = String(why || 'x').replace(/[^a-z-]/g, '').slice(0, 20) || 'x';
    if (PREV_WHY.indexOf(why) < 0) return false;
    if (prevOn()) { whoBeacon({ k: 'err', c: 'prev:' + pan + ':dead:' + why }); return false; }   // 전 판도 못 섰다 — 구글(마지막 그물)
    if (!prevV) return false;
    try { global.localStorage.setItem(PREV_KEY, String(Date.now() + PREV_MS)); } catch (e) { return false; }   // 못 적으면 다음 판이 새 판으로 가 판이 섞인다 — 종전대로
    whoBeacon({ k: 'err', c: 'prev:' + pan + ':' + why });
    return true;
  }
  var OUT_MS = 2500;
  /* ⏳ hello 시계 한 곳(2026-11-29 갈래 A — 30일 clog fallback:thome:hello 14 · book:hello 8 · hwbook:hello 4: 판이 시한(2.5~3초) 안에 첫 말을 못 해 통째 구글 판(8~13초)으로 갔다).
       판의 hello 는 문서 맨 앞 스크립트다 → 「문서가 왔는데 hello 가 없다」= 판이 깨졌다 · 「문서가 아직 안 왔다」= 망이 느리다(그러면 구글 판은 더 느리다).
     ⇒ 시한 ms 가 지나도 ① 액자 load 가 아직이면 HELLO_MORE_MS 한 번 더 기다린다(그 사이 load 가 오고 hello 가 없으면 곧 물러남) ② 화면이 숨었거나 오프라인이면(맥 잠 깸·아이패드 탭 멈춤 — 시계는 깨자마자 울리는데 망은 아직)
       셈을 멈췄다가(시한마다 다시 본다) 보이고·망이 돌아오면 처음부터. load 가 왔는데 hello 가 없으면 시한에 물러남(종전) · load 를 못 듣는 액자(옛 브라우저·검사 대역)도 종전.
     답 = stop() — hello 를 받았을 때·물러날 때 부른다(load 듣기도 걷는다). 쓰는 곳: openApp · 프린트 · 학생 홈(mainHome) · 선생님 홈(tOutOpen) · 선생님 과제 판(hwOutArm). */
  var HELLO_MORE_MS = 7500;   // 문서가 아직 오는 중이면 한 번 더 기다리는 몫(2.5초 시한이면 합쳐 10초 · 구글 판 8~13초보다 짧게)
  function helloWait(el, ms, fire) {
    var loaded = true, heard = false, more = false, dead = false, tm = 0;
    function onLoad() { loaded = true; heard = true; if (more && !dead) { clearTimeout(tm); tm = setTimeout(check, 300); } }   // 더 기다리는 중에 문서가 섰는데 hello 가 없다 = 깨진 판 — 곧 물러남
    try { if (el && typeof el.addEventListener === 'function' && typeof el.removeEventListener === 'function') { el.addEventListener('load', onLoad); loaded = false; } } catch (e) {}   // 듣고 걷을 수 있는 액자만(진짜 iframe) — 못 들으면 종전 시한
    function away() { try { return global.document.visibilityState === 'hidden' || global.navigator.onLine === false; } catch (e) { return false; } }
    function check() {
      if (dead) return;
      if (away()) { more = false; tm = setTimeout(check, ms); return; }   // 숨김·오프라인 동안은 안 센다 — 돌아온 뒤 처음부터
      if (!loaded && !more) { more = true; tm = setTimeout(check, HELLO_MORE_MS); return; }
      stop(); fire(heard ? 'dead' : 'slow');   // 🔎 dead = 문서 load 를 들었는데 hello 가 없다(판 고장 — 판의 hello 는 문서 맨 앞 스크립트) · slow = 문서가 아직 오는 중이거나 load 를 못 듣는 액자(종전 'hello') — 부르는 쪽이 helloWhy 로 까닭을 짓는다
    }
    function stop() { if (dead) return; dead = true; clearTimeout(tm); try { el.removeEventListener('load', onLoad); } catch (e) {} }
    tm = setTimeout(check, ms);
    return stop;
  }
  function helloWhy(k) { return k === 'dead' ? 'hello-dead' : 'hello'; }   // ⏳ helloWait 의 kind → 물러남 까닭(hello-dead 는 PREV_WHY — 전 판으로)
  function isAppOrigin(o) { o = String(o); return ONF_OUT_ORIGINS.indexOf(o) >= 0 || /^https:\/\/[^\/:]+\.googleusercontent\.com$/.test(o); }
  function openApp(el, url, src, cf, onFail, tok, hooks, ms) {   // hooks = 첫 판만(밖으로 2 · 로고 막 onf-load.js) — 첫 hello 에 ok · ms = hello 시한(없으면 OUT_MS · 차가운 기기 첫 판 = HOME_PAINT_MS_COLD)
    var org = new URL(url).origin, done = false, booted = false, hw = null;
    function end() { done = true; if (hw) hw(); global.removeEventListener('message', onMsg); }
    function bad(why) { if (done) return; end(); onFail(why); }   // why = 위 fallBack 까닭('hello' | 'fail-<판 why>')
    function onMsg(ev) {
      if (done || !ev || !ev.data || ev.source !== el.contentWindow || ev.origin !== org) return;   // 그 액자 창 · 그 출처만
      if (ev.data.onf === 'outFail') return bad('fail-' + ev.data.why);
      if (ev.data.onf !== 'outHello') return;
      if (!booted) { fallOk('book'); try { if (hooks && typeof hooks.ok === 'function') hooks.ok(); } catch (eH) {} }   // 🔁 정적 교재가 떴다 = 연속 물러남 0(넘겨주기 판·선생님 판도 같은 손)
      booted = true; if (hw) hw();   // 🌤 hello 마다 다시(2026-10-24) — 판이 스스로 다시 읽으면(2시간 · 「다시 열기」) 새 문서가 또 hello · 안 보내면 4초 뒤 outFail 로 지금 길
      var w = ev.source, say = function (c) { if (done) return; try { w.postMessage({ onf: 'outBoot', tok: tok, src: src, cf: c || null }, org); } catch (e) {} };
      if (cf && typeof cf.then === 'function') cf.then(say, function () { say(null); }); else say(cf);   // 📖 cf 가 묻는 중(bookCfFor · /who)이면 답 뒤에 — 판은 outBoot 을 4초 기다린다(WHO_MS 800 안)
    }
    global.addEventListener('message', onMsg);
    hw = helloWait(el, ms || OUT_MS, function (k) { if (!booted) bad(helloWhy(k)); });   // ⏳ 위 hello 시계(문서가 아직 오는 중·숨김·오프라인이면 더 기다린다)
    try { if (el.isConnected && el.contentWindow) el.contentWindow.location.replace(url); else el.src = url; } catch (e) { el.src = url; }   // 📱 replace — openExec 끝 주석(WebKit 기록 칸)
    return { stop: end, stuck: function () { return false; } };
  }
  /** 🌤 교재 판을 정적 판으로 여는 한 함수(2026-10-31 넓히기 · 학생 bookMake · 선생님 bookMake · 선생님 「교재 옆에」 hwBookFrame 이 같이 부른다).
      ⭐ 내 문장 주소(mode=mine)는 /mine/ · 그 밖은 /book/ · 이 기기 정적 판 저장소에 쓰기가 남을 수 있다는 표시(onfOutUsed · 넘겨주기 14일) ·
      안 뜨면(OUT_MS 안 hello 없음 · outFail) 물러남 기억(fallBack 'book' · 까닭별) 뒤 onBack(why) — 부른 쪽이 같은 액자에 지금 길을 연다.
      u = 액자가 열 주소(숨긴 판이면 park=1 까지) · 답 = openApp 과 같은 {stop, stuck}. */
  /* 🖥️ 확장 창 교재도 정적 판(Peter 2026-12-05 「확장 창이 뜨는 속도가 너무 느려 반 이상 줄여」 — 아이패드 clog: 확장 창 교재는 늘 구글 판(bkgas) ·
     같은 교재를 선생님 창은 정적 판으로 연다(teacher/index.html bookMake outWant → outOpen · tok '')). 선생님 보기 교재(mode=share + ttok) = 같은 손 outOpen —
     판 다리가 구글 doGet 과 같은 판정(틀리면 outFail → 같은 액자에 지금 길 + 물러남 기억 'book'). 덤: 선생님 판과 같은 출처라 직통(BroadcastChannel onf-ext)이 바로 닿는다. */
  /* 🔑 확장 창 사본 열쇠(Peter 2026-12-05 「확장 창 새로 고침·불러올 때 너무 오래 — 바로바로」) — 아이패드 clog: 확장 창 정적 판은 늘 open br nocf
     (열쇠 cf 없이 열려 Worker boot 를 못 묻고 구글 다리로만 받았다 · 선생님 창은 같은 교재를 홈이 준 cf 로 Worker 에서). 입장권 k 는 그 교재(f)·기한(e)에만 묶이고 회차엔 안 묶인다(Worker ink.js ticket).
     → 정적 판을 cf 와 함께 열거나 갈아 끼울 때마다 이 출처 기기 저장소에 교재별로 담고(cfKeep) · 확장 창 첫 판(아래 extTchBook 갈래)이 그 교재 것을 꺼내 회차만 주소 것으로(cfKept).
     같은 출처(class.ownify.co.kr — 확장 창도 vercel 307 · #143)라 같은 저장소다. ⛔ 기한 지난 열쇠·꼴 틀린 값은 안 쓴다(없으면 종전 그대로 다리) · 최근 20 교재만. */
  var CF_KEEP = 'onfCfKeep', CF_KEEP_N = 20;
  function cfExp(k) { try { var p = String(k).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return Number(JSON.parse(global.atob(p + '==='.slice((p.length + 3) % 4))).e) || 0; } catch (e) { return 0; } }
  function cfKeep(cf) {
    try {
      if (!cf || typeof cf.f !== 'string' || typeof cf.k !== 'string' || !/^[A-Za-z0-9_-]{10,200}$/.test(cf.f) || !/^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(cf.k) || cf.k.length > 700) return;
      var m = JSON.parse(global.localStorage.getItem(CF_KEEP) || '{}') || {}, now = Date.now(), ks;
      m[cf.f] = { k: cf.k, at: now };
      ks = Object.keys(m).filter(function (f) { return m[f] && cfExp(m[f].k) * 1000 > now; }).sort(function (a, b) { return m[b].at - m[a].at; }).slice(0, CF_KEEP_N);
      var o = {}; ks.forEach(function (f) { o[f] = m[f]; });
      global.localStorage.setItem(CF_KEEP, JSON.stringify(o));
    } catch (e) {}
  }
  function cfKept(src) {
    try {
      var q = new URL(String(src)).searchParams, f = q.get('fileId') || '', s = q.get('sheetName') || '', m = JSON.parse(global.localStorage.getItem(CF_KEEP) || '{}') || {}, x = m[f];
      if (!x || typeof x.k !== 'string' || !(cfExp(x.k) * 1000 > Date.now() + 60000) || s.length < 1 || s.length > 100) return null;   // 1분 넘게 남은 열쇠만(여는 동안 지나지 않게)
      return { f: f, s: s, k: x.k };
    } catch (e) { return null; }
  }
  function extTchBook(src) { return /[?&]mode=share(&|$)/.test(src) && !/[?&]embed=1(&|$)/.test(src) && /[?&]ttok=[^&]/.test(src) && /[?&]ext=1(&|$)/.test(src); }
  function outOpen(el, u, cf, tok, onBack, hooks) {   // hooks = 첫 판의 로고 막(onf-load.js) — 넘기면 hello 에 ok
    cfKeep(cf);   // 🔑 위 확장 창 사본 열쇠
    try { global.localStorage.setItem('onfOutUsed', String(Date.now())); } catch (eU) {}
    var cur, h = { stop: function () { cur.stop(); }, stuck: function () { return cur.stuck(); } };   // 🛟 전 판으로 다시 열어도 부른 쪽 손잡이 하나(stop 이 지금 판을 멈춘다)
    (function go() {
      cur = openApp(el, outUrl(/[?&]mode=mine(&|$)/.test(u) ? 'mine' : 'book'), u, cf, function (why) {
        if (prevGo('book', why)) return go();   // 🛟 위 「전 판으로 물러나기」
        try { console.info('[onf] 정적 판이 안 떴다 — 지금 길로 다시'); } catch (eC) {}
        fallBack('book', why);
        onBack(why);
      }, tok, hooks);
    })();
    return h;
  }
  /* ═══ 🖨️ 프린트용 교재 정적 먼저(2026-11-12 Peter 「아직 구글에 있는 건 전부 구글 밖으로」) ═══
     종전: 프린트용 교재(?fileId=…&mode=print)는 늘 구글 doGet — 열 때마다 스프레드시트를 열어(0.5~2.5초) 서버에서 화면을 지었다.
     이제: 선생님 입장권(tch. — 선생님 껍데기가 **이 출처** 저장소 onf_tch 에 둔 것 · teacher/index.html tchGet 과 같은 꼴 검사 · 여기선 읽기만)이 있으면
       같은 액자에 정적 판(Pages /print/?f&s · Ownify tools/outside/print-boot.js)을 열고, 판 문서와 **나란히** Worker /t/print 첫 값을 미리 받아 outBoot 에 싣는다.
     판 말(그 액자 창 · 그 판 출처만): outHello → outBoot{tk[, d]}(⛔ 입장권은 주소에 안 싣는다 — postMessage 로만 · 몸통으로만) · outDrawn = 섰다 ·
       outFail{why[, s]} = 못 선다·못 잇는다 → onBack(회차) — 부른 쪽(index.html)이 같은 액자에 지금 길(구글 화면)을 연다. 그린 뒤의 outFail 은 보던 회차(s)로.
     안 타는 때(false = 부른 쪽이 바로 지금 길): 스위치 꺼짐(PRINT_ON · 기기 pout=0) · 입장권 없음(로그인 안 한 기기 · script 출처 — vercel.json 이 프린트 주소를 class 로 넘긴다) ·
       파일 값 꼴 아님 · 물러남 기억에 막힘(hello·paint·망 — 느림 갈래: 이번만 → 10분 → 1시간 → 하루). 그 밖 까닭(입장권 거절·프린트 원본 아님·날짜 칸…)은 그 파일·그 순간 일이라
       기억하지 않는다(기록만 fallback:print:<까닭>:0). 🔭 정적 판을 안 탄 까닭도 한 줄(gp sh:print:<까닭>) — 종전엔 프린트 화면이 기록에 안 보였다.
     ponytail: 시한 둘은 짐작(hello = OUT_MS · 첫 표 6초 = Worker 시트 읽기 + 여유) — 라이브 재기로 고친다. */
  var ONF_OUT_PRINT = 'https://app.ownify.co.kr/print/', PRINT_ON = true, PRINT_PAINT_MS = 6000, PRINT_MEM = ['hello', 'paint', 'fail-net'];
  var PRINT_TK = /^tch\.[A-Za-z0-9_-]{10,600}\.[A-Za-z0-9_-]{20,100}$/, PRINT_F = /^[A-Za-z0-9_-]{10,200}$/;
  function printTk() {
    try { var v = JSON.parse(global.localStorage.getItem('onf_tch') || 'null'); return v && typeof v.tk === 'string' && PRINT_TK.test(v.tk) && Number(v.x) > Math.floor(Date.now() / 1000) ? v.tk : ''; } catch (e) { return ''; }
  }
  /** a = {f 파일, s 회차(없으면 ''), sw 주소 pout 값} · onBack(회차 | '') · hooks = 로고 막(첫 표에 ok) → true = 정적 판을 열었다 · false = 안 탄다 */
  function printOut(el, a, onBack, hooks) {
    var f, s, tk, url, org, done = false, drawn = false, tm = 0, hw = null, pre;
    try {   // ⛔ 무엇이 던져도 지금 길(false)
      f = String(a.f || ''); s = String(a.s || '');
      var sw = a.sw;
      try { if (sw === '1' || sw === '0') { global.localStorage.setItem('onfPrintOut', sw); if (sw === '1') global.localStorage.removeItem(FALL_KEY.print); } else sw = global.localStorage.getItem('onfPrintOut'); } catch (eS) {}
      if (!PRINT_F.test(f) || s.length > 100 || typeof global.fetch !== 'function') return false;
      if (!PRINT_ON || sw === '0') { gpSh('print', 'off'); return false; }
      if (!(tk = printTk())) { gpSh('print', 'notch'); return false; }
      if (fallBlocked('print')) return false;
      url = ONF_OUT_PRINT + '?f=' + encodeURIComponent(f) + (s ? '&s=' + encodeURIComponent(s) : ''); org = new URL(ONF_OUT_PRINT).origin;
      pre = global.fetch(wBase() + '/t/print', { method: 'POST', body: JSON.stringify(s ? { tk: tk, f: f, s: s } : { tk: tk, f: f }) })
        .then(function (r) { return r.json(); }).then(function (j) { return j && typeof j === 'object' ? j : null; }, function () { return null; });   // 못 받으면 판이 스스로 묻는다(서울 길 → workers.dev)
    } catch (e) { return false; }
    function back(why, sheet) {
      if (done) return;
      done = true; clearTimeout(tm); if (hw) hw(); global.removeEventListener('message', onMsg);
      why = String(why || 'x').replace(/[^a-z0-9-]/g, '').slice(0, 20) || 'x';
      try { console.info('[onf] 정적 프린트 판이 안 떴다 — 지금 길로 다시'); } catch (eC) {}
      if (PRINT_MEM.indexOf(why) >= 0) fallBack('print', why); else whoBeacon({ k: 'err', c: 'fallback:print:' + why + ':0' });
      onBack(typeof sheet === 'string' && sheet.length <= 100 ? sheet : '');
    }
    function onMsg(ev) {
      var d = ev && ev.data;
      if (done || !d || ev.source !== el.contentWindow || ev.origin !== org) return;   // 그 액자 창 · 정적 판 출처만
      if (d.onf === 'outFail') return back((drawn ? 'late-' : 'fail-') + d.why, drawn ? d.s : '');
      if (d.onf === 'outHello') {   // hello 마다(다시 읽힌 판도 받게)
        var w = ev.source;
        clearTimeout(tm); if (hw) hw();
        if (!drawn) tm = setTimeout(function () { back('paint'); }, PRINT_PAINT_MS);
        pre.then(function (j) { if (done) return; try { w.postMessage(j ? { onf: 'outBoot', tk: tk, d: j } : { onf: 'outBoot', tk: tk }, org); } catch (e) {} });
        return;
      }
      if (d.onf === 'outDrawn' && !drawn) {
        drawn = true; clearTimeout(tm); fallOk('print');
        try { if (hooks && typeof hooks.ok === 'function') hooks.ok(); } catch (eH) {}
      }
    }
    global.addEventListener('message', onMsg);
    hw = helloWait(el, OUT_MS, function (k) { back(helloWhy(k)); });   // ⏳ 위 hello 시계
    try { if (el.isConnected && el.contentWindow) el.contentWindow.location.replace(url); else el.src = url; } catch (e) { el.src = url; }   // 📱 replace — openExec 끝 주석(WebKit 기록 칸)
    return true;
  }
  /* 🌤 밖으로 2(2026-10-24) — 링크 직행 교재(fileId·slug)를 Worker 에 묻는다: q = {f, s?} | {slug} (없는 칸은 안 싣는다 — 빈 글자는 400 bad).
     POST · text/plain 몸통(사전 요청 없음) · 토큰은 몸통에만. WHO_MS 안 답이 없거나 실패·ok:false·api≠2(약속 어긋남) 면 null(지금 길) — 늦은 답은 이미 정해진 Promise 라 버려진다.
     ponytail: 800ms = 짐작 시한 — 실측으로 고친다. */
  /* 🇰🇷 서울 길(2026-10-30) — Worker 주소는 **여기 한 곳**(학생·선생님 껍데기 공용 · teacher/index.html 머리가 쌍둥이를 따로 적고 검사가 같은지 본다).
     ONF_W_EDGE = app.ownify.co.kr/w/*(Pages 함수 → 서비스 바인딩 Worker · 한국에서 ICN) · ONF_W_FB = 종전 workers.dev(LAX). Ownify 정적 판(ONF_WebApp.js ONF_EDGE_CF)과 같은 값·같은 뜻.
     서울 길 응답을 JSON 으로 못 읽으면(정적 404 판·오류 판·끊김) workers.dev 로 **한 번 더** 묻고 이 탭은 sessionStorage onfEdgeDown 으로 workers.dev 만 쓴다(+clog edgeDown).
     시한 넘김(WHO_MS 등)은 고장으로 안 친다 · 다시 묻는 건 읽기(/who·/home/get)뿐 — 쓰기(/t/login)는 안 다시 묻는다. 끄기 = ONF_W_EDGE = ''. */
  var ONF_W_FB = 'https://onf-media.edia--orker.workers.dev', ONF_W_EDGE = 'https://app.ownify.co.kr/w';
  var edgeDown = (function () { try { return !!global.sessionStorage.getItem('onfEdgeDown'); } catch (e) { return false; } })();
  function wBase() { return ONF_W_EDGE && !edgeDown ? ONF_W_EDGE : ONF_W_FB; }
  function edgeFail() {
    if (edgeDown) return;
    edgeDown = true;
    try { global.sessionStorage.setItem('onfEdgeDown', '1'); } catch (e) {}
    try { global.navigator.sendBeacon(ONF_W_FB + '/clog', JSON.stringify([{ k: 'err', c: 'edgeDown', l: 0 }])); } catch (e) {}
  }
  var ONF_WHO = '/who';   // 길만 — 바탕은 wBase()
  var WHO_MS = 800;
  function askPost(path, b, ms, pick, bad, miss) {   // miss(까닭) = 답 못 받음 — 'time'(시한) · 'net'(끊김) · 'http'(JSON 아닌 2xx 밖 답) — 아래 askHome 이 까닭을 기록·다시 묻기에 쓴다   // Worker 에 묻기 — 시한 안 답(pick 이 고른 값) · 아니면 null · bad(상태) = 2xx 아닌 답
    return new Promise(function (ok) {
      var done = false, tm = setTimeout(function () { if (!done && miss) miss('time'); end(null); }, ms);
      function end(x) { if (done) return; done = true; clearTimeout(tm); ok(x); }
      function go(base) {
        try {
          global.fetch(base + path, { method: 'POST', body: JSON.stringify(b) })
            .then(function (r) { if (r.ok) return r.json(); if (bad) bad(r.status); return r.json().then(function () { return null; }); })   // 2xx 아닌 답도 JSON 이면 읽는다(Worker 503 off) — 정적 404 HTML 은 여기서 던져 물러남으로
            .then(function (j) { end(j ? pick(j) : null); },
              function () { if (base === ONF_W_EDGE && !done) { edgeFail(); go(ONF_W_FB); } else { if (!done && miss) miss('net'); end(null); } });
        } catch (e) { if (!done && miss) miss('net'); end(null); }
      }
      go(wBase());
    });
  }
  /** 📖 교재 주소 → /who 몸통(교재 하나) — 공유 교재 주소(fileId(+sheetName) · slug)만 · 선생님(ttok)·다른 화면(mode) = null.
      링크 직행(whoQ)과 판 사본 힌트(bookCfFor)가 같이 쓴다(2026-10-30 「같은 지붕」).
      🗂️ 덱(view=cards)도 받는다(2026-11-29 구글 밖으로 C) — 몸통은 교재·회차뿐(view 안 실음 · /who 는 교재만 안다) · 정적 판이 같은 힌트로 Worker boot + 덱 응용(/book/ep)을 따로 받는다
        (Ownify tools/outside/boot.js epAsk · 밖으로 7 · 2026-11-15). 종전엔 덱 링크 직행·힌트 없는 덱 판이 늘 구글 판이었다(4-② 때 Worker 덱이 없었다). */
  function whoAsk(s) {
    try {
      var q = new URL(s).searchParams, f = q.get('fileId'), g = q.get('slug'), h = q.get('sheetName');
      if ((!f && !g) || q.get('ttok') || (q.get('mode') && q.get('mode') !== 'share')) return null;   // 공유 교재 링크만(최종 검토 F3) — 다른 화면은 /who 가 모른다 · 덱은 위 머리말
      return f ? { f: f, s: h } : { slug: g };
    } catch (e) { return null; }
  }
  function askWho(tok, q) {
    var b = { t: tok };
    for (var k in q) if (q[k]) b[k] = q[k];
    return askPost(ONF_WHO, b, WHO_MS, function (j) { var x = j.ok === true && j.api === 2 && j.books && j.books[0]; return x ? { out: !!x.out, cf: x.cf && typeof x.cf === 'object' ? x.cf : null } : null; });
  }
  /* 🌤 밖으로 3(2026-10-24) — 학생 홈 첫 화면 값(Worker 사본 · 사진 없는 가벼운 답)을 묻는다. 같은 Worker · 몸통 {t} 만(주소에 토큰 X).
     ok·api 3·v 객체일 때만 답 그대로(정적 홈이 outBoot 의 d 로 받는다) · ended·unknown·stale·off·none·실패·늦음 = null(지금 길).
     HOMEGET_MS 1500(2026-10-28 Peter · 실측 /home/get 10회 중 3회 0.80~0.87초 — 첫 연결 0.18~0.2초 · 800 이면 열에 두셋 놓침) · HOME_PAINT_MS 2500 = 짐작(아이폰으로 고친다) · HOME_PAINT_MS_COLD 5000 = 안 쓴 기기(캐시가 비어 첫 그림이 느리다 · 2026-10-29 ③-3). ⚠️ onf-load.js 의 HOME_MS(15초 막 기다림)와 다른 이름. */
  var ONF_OUT_HOME_URL = 'https://app.ownify.co.kr/home/';
  var ONF_HOME_GET = '/home/get';
  var HOMEGET_MS = 1500, HOMEGET_RETRY_MS = 4000, HOME_PAINT_MS = 2500, HOME_PAINT_MS_COLD = 5000, OUT_HOME_ORG = ONF_OUT_HOME_URL.replace(/^(https:\/\/[^\/]+).*$/, '$1');   // 출처 — 모듈 맨 위라 URL 없이(옛 브라우저·검사 하네스)
  /* 스위치 꺼짐(`{ok:false,why:'off'}` · HOME_READ=0 롤백의 HTTP 503) = 그날 이 기기는 더 안 묻는다 — onfOutFailHome 을 적는다(homeQ 가 보고 /home/get·정적 홈 미리 받기 0 · ?out=1 이 지움).
     그 밖의 null(unknown·stale·ended·none·시한·끊김)은 종전 그대로(기록 없음). */
  function homeOff() { fallBack('home', 'off'); }   // 🔁 위 물러남 기억 — hard(하루)
  /* 답 = { a: 답 | null, why: 못 받은 까닭 } — why = Worker 말(stale·unknown·ended·off·none·bad) · 'api'(꼴 다름) · 'http'(JSON 아닌 2xx 밖) · 'time' · 'net'.
     🔎 까닭은 물러남 기록 fallback:home:nodata-<why> 에 싣는다(2026-12-03 — 11-29 밤 nodata 3번이 낡은 명부인지 느린 망인지 못 갈랐다). */
  function askHome(tok, ms) {
    var why = 'none';
    return askPost(ONF_HOME_GET, { t: tok }, ms || HOMEGET_MS, function (j) {
      if (j.ok === false && j.why === 'off') homeOff();
      if (j.ok === true && j.api === 3 && j.v && typeof j.v === 'object') return j;
      why = j.ok === false && typeof j.why === 'string' ? j.why : 'api';
      return null;
    }, function (st) { why = 'http'; if (st === 503) homeOff(); }, function (k) { why = k; }).then(function (a) { return { a: a, why: a ? '' : why }; });
  }

  /* iframe 에 GAS 웹앱을 띄우고, 키보드·팬 보정을 붙인다.
   * @param {HTMLIFrameElement} frameEl
   * @param {string} src  띄울 주소
   * @param {{diag?:boolean}} [opts]
   */
  function mount(frameEl, src, opts) {
    opts = opts || {};
    if (opts.tok) whoSet(opts.tok, 'S');   // 🔭 누구 화면인가(위) — 학생 껍데기
    still();   // 🧱 껍데기는 안 움직인다(위 지붕 · 쌍둥이 = teacher/index.html mount)
    var appWin = null, lastH = -1, lastTop = -1, zeroTimer = null, diagEl = null;

    if (opts.diag) {
      diagEl = document.createElement('div');
      diagEl.style.cssText = 'position:fixed;top:4px;left:4px;z-index:99999;background:#000;' +
        'color:#0f0;font:12px/1.4 monospace;padding:4px 6px;border-radius:4px;pointer-events:none';
      diagEl.textContent = '대기…';
      document.body.appendChild(diagEl);
      setInterval(sync, 300);
    }

    /* 📱 키보드 보정 자리 — 폰 판이 보이면 그 판 액자·그 판 교재 창(판의 frameHello), 아니면 홈 액자·홈 창(2026-10-14 · 교재가 홈 액자째 넘어가던 때와 같은 보정). */
    function kbAt() { var p = phone() ? bookShown() : null; return p ? [p.el, p.kb] : [frameEl, appWin]; }
    var kbEl = frameEl;
    function send(h, top) {
      var w = kbAt()[1];
      if (!w || (h === lastH && top === lastTop)) return;
      lastH = h; lastTop = top;
      try { w.postMessage({ onf: 'kbH', h: h, top: top }, '*'); } catch (e) {}
    }

    function sync() {
      var vv = global.visualViewport;
      if (!vv || !frameEl) return;
      var el = kbAt()[0];
      if (el !== kbEl) { kbEl.style.transform = ''; kbEl = el; lastH = -1; lastTop = -1; }   // 📱 판이 보이거나 숨었다 — 옛 자리 밀림 풀고 새 자리에 다시 알린다

      // ①② 앱을 화면에 붙이고(B4) 키보드를 잰다(B1·B3·B6) — 한 벌 = 위 kbMeasure(선생님 폰 판 bookKb 와 같은 손 · 숫자·까닭 주석은 그쪽)
      var km = kbMeasure(vv, el), h = km.h, kbTopInFrame = km.top;
      if (diagEl) diagEl.style.transform = el.style.transform;
      if (diagEl) {
        diagEl.textContent = 'vvH ' + Math.round(vv.height) + ' / top ' + Math.round(vv.offsetTop)
          + ' / kb ' + h + ' / 선 ' + kbTopInFrame + (appWin ? ' / 연결됨' : ' / 대기');
      }

      // ③ "키보드 없음"(h=0)은 유예를 둔다(B7) — iOS 가 스크롤 중 vv 를 순간적으로 전체
      //    높이로 잘못 보고하는 틈에 0 을 보내면, 앱이 화살표를 우하단(= 아직 떠 있는 키보드
      //    뒤)으로 내려 사라진다. 진짜 접힘만 유예를 통과한다.
      if (h > 0) {
        if (zeroTimer) { clearTimeout(zeroTimer); zeroTimer = null; }
        send(h, kbTopInFrame);
      } else if (lastH !== 0 && !zeroTimer) {
        zeroTimer = setTimeout(function () { zeroTimer = null; send(0, 0); }, KB_ZERO_HOLD);
      }
    }

    // ⚠️ 핸드셰이크는 **앱이 먼저** 쏜다. 부모가 먼저 보내면 구글 래퍼가 자기 origin 이
    //    아니라며 버린다. 앱이 top 으로 쏘면 두 겹을 건너뛰고, 여기서 event.source 로 답한다.
    global.addEventListener('message', function (ev) {
      // ⛔ [2026-08-09] 오리진 검사. 지금 오가는 게 키보드 높이뿐이라 없어도 무해했지만,
      //    검사가 0줄이면 **아무 페이지나** 우리를 iframe 으로 감싸고 appWin 을 가로챌 수 있다.
      //    앱 본문은 googleusercontent.com 에서 온다(GAS 가 앱 HTML 을 거기서 서빙한다).
      //    ⚠️ 이 채널에 비밀(PIN·토큰)을 태우지 마라 — 앱 쪽 발신이 targetOrigin '*' 이라
      //      감싼 쪽이 누구든 같이 받는다. 값을 넘길 거면 iframe src 쿼리를 쓴다.
      /* ⛔ [2026-09-03] **출처 자물쇠 — 오리진 검사 하나로는 못 막는다.**
         `googleusercontent.com` 은 **누구나** GAS 앱을 하나 만들면 받는 도메인이다. 그래서
         오리진만 보면 「구글이 서빙한 아무 앱」이 다 통과한다. 여기서 좁힌다.

         ⚠️ **막는 것과 못 막는 것을 헷갈리지 마라**(2026-09-03 검수에서 이 주석이 한 번 틀렸다).
           · 막는다 — 우리가 **최상위**일 때. 남의 페이지가 `window.open(우리주소,'v')` 로 창을
             열어 두고, 자기 GAS iframe 에서 `window.open('','v')` 로 그 창 손잡이를 얻어
             `{onf:'title'}` 을 쏘는 길. 오리진만 보면 통과하던 자리다.
           · **못 막는다** — 우리가 남의 iframe 안에 있을 때. 그때 탭 제목은 애초에 **감싼 쪽
             문서의 것**이라 우리 title 을 바꿔 봐야 화면에 안 나온다(감싼 쪽은 자기 제목을
             처음부터 마음대로 쓴다). 게다가 그 상태에선 진짜 앱의 말도 우리에게 안 온다 —
             앱은 `onfPostToShell(window.top, …)` 로 보내는데 window.top 이 남의 창이면
             브라우저가 버린다. **감싸기 자체를 막는 것은 이 줄이 아니라 vercel.json 의
             `frame-ancestors 'none'` 이다.** 그쪽을 지우고 이 줄만 믿지 마라.

         ⛔ 선생님 액자(teacher/index.html)에 있는 **「한 번 정한 창은 안 바꾼다」 빗장은 안 넣는다.**
           아래 사슬 검사를 통과하려면 이미 내 iframe 안에서 온 말이어야 하므로 빗장이 더 막는
           것이 **없고**, 대신 안쪽 프레임이 다시 만들어지는 경로에서 새 노크를 영영 버려
           `appWin` 이 죽은 창을 가리킨 채 **키보드 보정이 조용히 죽는다**(오류도 로그도 안 난다). */
      try {
        if (!ev || !ev.data || !ev.source) return;
        if (!_fromOurFrame(ev.source, frameEl)) return;
        if (!isAppOrigin(ev.origin)) return;
      } catch (e) { return; }
      if (homeGone && ev.source === frameEl.contentWindow && ev.origin === OUT_HOME_ORG) return;   // 🌤 물러난 정적 홈(아래 mainHome back) — 구글 응답이 들어설 때까지 살아 있는 옛 문서가 창 손잡이를 다시 가져가지 않게
      if (ev.data.onf === 'hist') { histMsg(ev); return; }   // 기록 칸 다리 — 위 자물쇠를 통과한 말만(아래 블록)
      /* 🔐 프린트용 교재 구글 화면이 입장권을 묻는다(2026-11-12 · Ownify ONF_Print_WebApp_Html onfPrintAskTk · 서버 ONF_WebApp.js _onfPrintCred) — 옛 구글 프린트 화면도 이제
         증거 없이는 안 연다. 그 화면은 정적 판이 못 섰거나(printOut 물러남) 안 탄 때 이 액자에 뜬다 → 정적 판에 주는 그 입장권(printTk)을 준다(없으면 빈 값 = 화면이 안내 한 줄).
         ⛔ 프린트로 연 껍데기(opts.print)만 · 위 자물쇠(내 액자 사슬 + 우리 화면 출처)를 지난 말만 · 받는 곳 = 물은 그 창·그 출처('*' 금지 — 선생님 껍데기 auth 와 같은 수) · 주소엔 안 싣는다. */
      if (ev.data.onf === 'printTkAsk') { if (opts.print) { try { ev.source.postMessage({ onf: 'printTk', tk: printTk() }, ev.origin); } catch (eP) {} } return; }
      if (ev && ev.data && ev.data.onf === 'frameHello') {
        appWin = ev.source; lastH = -1; lastTop = -1; sync();
      }
      /* 📖 홈의 노크(bookHello)에 「홈 안에서 교재 열기」를 할 줄 안다고 답한다(2026-10-12). 홈은 이 답을 받은 뒤에만 교재 링크를 가로챈다 —
         옛 껍데기(답이 없다)면 종전대로 교재 화면으로 넘어간다. ⛔ 키보드 노크(frameHello)와 섞지 않는다(appWin 을 안 바꾼다).
         targetOrigin 은 노크한 출처(브라우저가 채운 값 · 위 자물쇠를 지난 googleusercontent).
         📱 phone:1 = 폰 판(전체 화면 · 뒤로 = 숨김 · 아래 「폰 판」)도 할 줄 안다(2026-10-14) — 홈은 이 칸이 있을 때만 폰에서 가로챈다(옛 껍데기 = 종전대로 넘어감). */
      if (ev.data.onf === 'bookHello' && opts.bookSrc) {   // 📖 swap:1 = 판 한 장(켰을 때만 칸이 있다 — 끔이면 종전 글자 그대로 · 홈은 이때만 미리 넷을 보낸다)
        var cp = { onf: 'caps', book: 1, phone: opts.phone ? 1 : 0 };
        if (BOOK_SW) cp.swap = 1;
        cp.pri = 1;   // 🏷 bookWarm{pri} 몫을 안다(위 bookRoom 한 지붕 · 2026-11-16) — 홈은 이 표시가 있을 때만 pri 를 싣는다
        var sb = sabNow(); if (sb) cp.sab = sb;   // 📐 홈 막대 몫(위 sabNow)
        try { ev.source.postMessage(cp, ev.origin); } catch (eC) {}
        if (TAB0) { try { ev.source.postMessage({ onf: 'homeTab', v: TAB0 }, ev.origin); } catch (eT) {} TAB0 = ''; }   // 🔄 새로고침 전에 고른 홈 탭(아래 TAB0) — 홈이 처음 노크할 때 한 번
        return;
      }
      if (ev.data.onf === 'homeTab') { if (/^[a-z]{1,8}$/.test(String(ev.data.v))) { try { global.sessionStorage.setItem(TAB_KEY, ev.data.v); } catch (eS) {} } return; }   // 🔄 홈이 고른 탭 — 이 탭에 적는다
      if (ev.data.onf === 'openBook' && opts.bookSrc && typeof ev.data.href === 'string') { bookHome = ev.source; bookHomeOrigin = ev.origin; bookOpen(ev.data.href, ev.data.left, ev.data.m, ev.data.r, true, ev.data.cf, ev.data.out === 1); var hp = bookShown(); if (hp) { hp.back = null; hp.home = true; } return; }   // 홈에서 연 판은 앞 판 기억 없음(종전 · 4.4) · 📖 판이 있으면 갈아 끼움 · home = 판 자격(아래 bookBoard)
      /* 홈이 탭을 바꿨다 → 옆 판을 닫는다(2026-10-12 Peter 「창이 켜진 채 탭을 바꾸면 자동으로 꺼져야」) — bookClose 는 판 액자만 말한다(따로 둔 이름) */
      if (ev.data.onf === 'reload') { rsSaveNow(); reopen('pull'); global.location.reload(); return; }   // 🔄 홈의 당겨서 새로고침(Ownify ONF_Shell_Js) — 열린 판은 이 탭에 적힌 채(rsSave) 다시 읽고 되살린다
      if (ev.data.onf === 'bookDismiss') { bookClose(true); return; }   // 메뉴를 눌렀다 = 전부 닫고 홈(앞 판을 보이지 않는다) · 보이는 판만 숨긴다(없으면 아무 일 없음)
      /* 📖 홈이 「첫 교재를 미리 받아 줘」(2026-10-12 · 설계서 §1-5 · 10-13 숨긴 판) — 주소는 판과 같은 거르개(bookSrc — 교재만 · 아는 값만 · embed=1).
         · panel:1(홈이 판을 쓸 넓은 화면이라고 했다) → **숨긴 판**으로 미리 띄운다(아래 bookPre · 교재는 park=1 로 「대기」 — 접속 신호 0).
         · 아니면(폰) 종전대로 그 주소를 **한 번** GET 해 교재 서버 캐시만 데운다(봇 수업 전 데우기와 같은 길 · 쿠키 안 실음 · 한 주소 한 번). */
      if (ev.data.onf === 'bookWarm' && opts.bookSrc && typeof ev.data.href === 'string') {   // 🚀 첫 panel:1 은 다음 열기용으로 기억(아래 preEarly)
        if (ev.data.panel !== 1) { bookWarm(ev.data.href); return; }
        var wout = ev.data.out === 1, wsrc = wout && opts.bookSrc(ev.data.href);   // 🌤 T7 라이브 F2(2026-10-24) — 홈이 미리 받기에도 out:1 을 싣는다 → 숨긴 판도 정적 판 · 기억에 o:1(openBook 과 같은 outSeen)
        if (wsrc) outSeen[wsrc] = 1;
        preSave(ev.data.href); bookPre(ev.data.href, ev.data.left, ev.data.m, ev.data.r, wout, ev.data.cf, typeof ev.data.pri === 'string' ? ev.data.pri : '');   // 📖 cf = 홈이 openBook 과 같은 손(onfSwapCfOf)으로 실은 사본 힌트
        return;
      }
      /* 📐 창 크기가 바뀌었다(2026-10-16 Peter 「B로 가자」 · 설계서 §4.1) — 홈이 다시 잰 메뉴 끝·여백·모서리를 **판 전부**(보이는 판·숨긴 판)에 새로 단다.
         보이기·숨기기·주소는 안 건드린다(다시 안 불러온다) · 위 홈 자물쇠를 지난 말만 — 판 액자 쪽 말은 여기까지 못 온다. */
      if (ev.data.onf === 'bookBox' && opts.bookSrc) { for (var bi = 0; bi < books.length; bi++) bookPlace(books[bi], ev.data.left, ev.data.m, ev.data.r); sync(); return; }
      /* 🌙 화면 색(Peter 2026-10-12 다크 모드) — 안쪽 홈이 알린다 · 틀·판 둘레·「불러오는 중」을 같은 색으로 · 다음에 열 때 머리 스크립트가 그리기 전에 쓴다. 아는 값만. */
      if (ev.data.onf === 'theme') { themeSet(ev.data.v); return; }   // 한 벌 = 위 themeSet(선생님 껍데기 onfShellTheme 도)
      if (ev.data.onf === 'themeAsk') { themeAsk(ev); return; }   // 🌙 폰에선 교재가 홈 액자째 넘어가 이 자리에서 묻는다
      /* 📤 과제 끝맺음 맡기기(반박 검토 🟡3 2026-10-16) — credentialless 창(위 openExec 우회)의 과제 화면은 제 저장소가 페이지와 같이 사라져
         「못 한 끝맺음(이름·도장·「새 과제」)은 다음에 열 때」를 못 지킨다 → 그 창이 이 껍데기 저장소(onfHwFin)에 맡기고(hwFin · sid 로 넣고 뺀다) 열 때 묻는다(hwFinAsk).
         ⛔ 위 홈 자물쇠를 지난 말만 · 답은 물은 그 창·그 출처로('*' 금지) · 한 줄은 JSON 2KB 이하 평범한 객체(histSmall) · 스무 줄까지(오래된 것부터 버림).
         ⚠️ 학생 구분은 안 한다 — 남의 것이면 서버가 gone 으로 답해 그 창이 뺀다(_onfHwUpEnd 는 세션의 토큰을 본다). */
      if (ev.data.onf === 'hwFin') { hwFinKeep(ev.data); return; }
      if (ev.data.onf === 'hwFinAsk') { try { ev.source.postMessage({ onf: 'hwFin', jobs: hwFinList() }, ev.origin); } catch (eH) {} return; }
      /* 🚪 올리다 멈춘 과제 맡기기(Ownify 2026-12-04 Peter 「남은 틈도 막아」) — hwFin 과 같은 까닭: credentialless 창(위 openExec 우회)의 과제 화면은 제 저장소가
         페이지와 같이 사라져 「다음에 열 때 올리다 멈춘 과제 안내」를 못 지킨다 → 그 창이 탭 칸(k = 토큰 꼬리:탭 · e = {at, x, l} 또는 null = 빼기)을 맡기고 열 때 묻는다(hwLeftAsk).
         ⛔ 위 홈 자물쇠를 지난 말만 · 답은 물은 그 창·그 출처로 · 칸 하나는 JSON 2KB 이하 평범한 객체(histSmall) · 스무 칸까지(오래된 at 부터 버림). 닫힌 칸 가르기·꼬리 거르기는 과제 화면 몫. */
      if (ev.data.onf === 'hwLeft') { hwLeftKeep(ev.data); return; }
      /* 🚪 올리는 중(hwBusy) — 과제 화면이 액자 안에서 띄우는 탭 닫기 경고(beforeunload)는 사파리 데스크톱이 「다른 출처 액자」라 막는다(재현 실측 · 크롬은 뜬다) → 이 껍데기가 대신 띄운다. */
      if (ev.data.onf === 'hwBusy') { hwlBusy(ev.data.on === true); return; }
      if (ev.data.onf === 'hwLeftAsk') { try { ev.source.postMessage({ onf: 'hwLeft', all: hwLeftAll() }, ev.origin); } catch (eL) {} return; }
      // 탭 제목 — 앱(=GAS)만 학생 이름을 안다. 보이는 탭 제목은 **이 창**이 정하므로 받아서 세운다.
      //   위 오리진 검사를 이미 통과한 메시지다. 줄바꿈을 지우고 길이를 잘라 그대로 쓴다.
      if (ev && ev.data && ev.data.onf === 'title' && typeof ev.data.t === 'string') {
        var newTitle = ev.data.t.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120);
        if (newTitle) document.title = newTitle;
      }
      if (ev.data.onf === 'printTitle') { printTitle(ev.data.t); return; }   // 📄 위 printTitle — 홈 액자에서 바로 연 교재(폰·옛 길)
    });
    /* ═══ 기록 칸 다리 — 안쪽(GAS iframe)의 「뒤로 = 창 닫기」 기록 칸을 **여기(최상위 문서)** 에 만든다 (Peter 2026-10-01 「학생홈도 고쳐줘」) ═══
       ⛔ 왜: 아이폰 스와이프 뒤로는 이전 기록의 스냅샷을 덮개로 깔고, **메인 프레임**의 같은 문서 이동 신호가 오면 덮개를 걷는다.
         기록 칸을 가장 안쪽 iframe(GAS 샌드박스)에서 만들면 그 pop 이 서브프레임 이동이라 신호가 안 와 덮개(빈 화면)가 **3초 감시 타이머**까지 남았다
         (WebKit ViewGestureController 소스 확인 · 「하얀 화면 → 좀 뒤에 목록」 · **아이폰 실기기로 덮개 자체는 못 쟀다** — 프로토콜만 크롬·맥 Safari 로 봤다).
         선생님 껍데기(teacher/index.html 의 onf-hist 블록 `124496e`)와 **같은 처방·같은 모양**이다 — 거기 주석에 적힌 사고(Map 우회·go(-n) 전제·깊이 재읽기)를 통째로 가져왔다.
       ⛔ 선생님 껍데기와 **다른 점 하나**: 학생 화면엔 로그인 노크(`auth-please`)가 없다. 그래서 켜는 악수가 따로다 —
         안쪽이 먼저 `{onf:'hist', op:'hi'}` 로 자기를 알리고(부모가 먼저 쏘면 구글 래퍼가 버린다 — 위 주석), 여기서 `{onf:'hist-on'}` 으로 답한다.
         안쪽 어댑터는 그 답을 받아야 다리를 켠다(ONF_Shell_Js `_onfHistMsg`). 이 껍데기를 모르는 옛 안쪽은 `hi` 를 안 보내고, `hi` 를 보내도 옛 껍데기는 답이 없다 → 어느 쪽이든 **네이티브(종전)** 다.
       ⛔ 이 블록은 `appWin`·`frameHello` 를 **건드리지 않는다**(키보드 보정 배선 — 별도 변수 `histWin`/`histOrigin`). 받는 말은 위 출처 자물쇠(`_fromOurFrame` + googleusercontent)를 **통과한 뒤**에만 온다.
       ⛔ `hi` 는 **올 때마다** 창을 갈아 끼운다(「한 번 정한 창은 안 바꾼다」 빗장을 일부러 안 둔 위 주석과 같은 이유 — 안쪽이 다시 만들어지면 새 노크를 버려 다리가 죽은 창을 가리킨다).
         그 밖의 말(push·back·hello)은 **그 `hi` 로 정한 창·출처**에서 온 것만 받는다 → 옛 안쪽의 늦은 push 가 새 안쪽 뒤에 도착해도 버려진다.
       ⛔ 보낼 때 targetOrigin 은 `hi` 의 `ev.origin`(브라우저가 채운 값)뿐 — `'*'` 금지(기존 kbH 는 `'*'` 지만 새 말은 아니다).
       ⛔ 값 검증: op 는 hi|push|back|hello · id 는 [A-Za-z0-9]{1,40} · state 는 JSON 2KB 이하의 평범한 객체. 아니면 버린다.
       ⚠️ hello 의 go(-n) 은 「기록 맨 위 n 칸이 전부 우리 칸」이라는 **전제**에 선다 — 안쪽은 칸을 넣은 뒤 문서 이동을 하지 않고(같은 주소의 새로 읽기만) 우리는 우리 칸 밖에는 아무것도 안 쌓는다.
         `hideToken()` 의 replaceState 는 칸을 만들지 않으니 이 전제를 깨지 않는다.
       ⚠️ 알고 받아들인 한계: 껍데기 문서 자체가 다시 읽히면(새로고침·아이폰이 탭을 버렸다 복원) 죽은 칸 하나가 남아 첫 뒤로 1회가 같은 주소로 돌아가 다시 읽는다(종전과 같다 —
         아래 시작 줄은 표식만 지울 수 있고 칸은 못 없앤다). 안쪽만 다시 읽힐 땐 새 안쪽의 `hi`→`hist-on`→`hello` 로 죽은 칸을 치운다. */
    function hwFinList() { try { var a = JSON.parse(localStorage.getItem('onfHwFin') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function hwFinKeep(d) {
      var j = d.job, sid = (j && typeof j.sid === 'string') ? j.sid : '', a;
      if (!/^[A-Za-z0-9-]{1,64}$/.test(sid) || (d.on === true && !histSmall(j))) return;
      a = hwFinList().filter(function (x) { return x && x.sid !== sid; });
      if (d.on === true) a.push(JSON.parse(JSON.stringify(j)));
      a = a.slice(-20);
      try { if (a.length) localStorage.setItem('onfHwFin', JSON.stringify(a)); else localStorage.removeItem('onfHwFin'); } catch (e) {}
    }
    /* 이 껍데기 판(페이지 한 번 열림)의 표 — 맡긴 칸에 붙인다. 껍데기가 닫히면(pagehide) 이 판이 맡은 칸을 「나감(x)」으로 적는다:
       액자 안 과제 화면의 나감 말은 껍데기도 같이 닫히는 중이라 못 닿는다(재현 실측 · 그대로 두면 3분 동안 「살아 있는 탭」으로 읽혀 안내가 늦다). */
    var HWL_PG = Math.random().toString(36).slice(2, 10), HWL_BUSY = false;
    window.addEventListener('pagehide', function () { var o = hwLeftAll(), k, ch = false; for (k in o) if (o[k] && o[k].pg === HWL_PG && !o[k].x) { o[k].x = 1; ch = true; } if (ch) try { localStorage.setItem('onfHwLeft', JSON.stringify(o)); } catch (e) {} });
    /* ⛔ 탭 닫기 경고 처리기는 **올리는 동안에만** 단다 — 늘 달아 두면 bfcache 「뒤로」를 막는다(아래 검사 「unload 처리기 없음」 · 파이어폭스는 beforeunload 만 있어도 bfcache 를 끈다). */
    function hwlBu(e) { e.preventDefault(); e.returnValue = ''; }
    function hwlBusy(on) { if (on === HWL_BUSY) return; HWL_BUSY = on; if (on) window.addEventListener('beforeunload', hwlBu); else window.removeEventListener('beforeunload', hwlBu); }
    function hwLeftAll() { try { var o = JSON.parse(localStorage.getItem('onfHwLeft') || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
    function hwLeftKeep(d) {
      var k = typeof d.k === 'string' ? d.k : '', o, ks;
      if (!/^[A-Za-z0-9_-]{1,12}:[a-z0-9]{1,16}$/.test(k) || (d.e !== null && !histSmall(d.e))) return;
      o = hwLeftAll();
      if (d.e === null) delete o[k]; else { o[k] = JSON.parse(JSON.stringify(d.e)); o[k].pg = HWL_PG; }
      ks = Object.keys(o).sort(function (a, b) { return (+(o[b] && o[b].at) || 0) - (+(o[a] && o[a].at) || 0); });
      ks.slice(20).forEach(function (x) { delete o[x]; });
      try { if (Object.keys(o).length) localStorage.setItem('onfHwLeft', JSON.stringify(o)); else localStorage.removeItem('onfHwLeft'); } catch (e) {}
    }
    var histWin = null, histOrigin = '', histDepth = 0;   // 깊이 = 지금 기록에 쌓인 우리 칸 수(칸 state.n 에서 다시 읽는다)
    /* 🔄 되살린 판 칸 붙잡기(검토 2026-11-12 · ⚠️ 쌍둥이: teacher/index.html rsHoldOn) — rsBoot 가 줄에 세운 판 칸을 홈이 창·탭 칸을 되살리기 끝낼 때까지 손짓에 안 쌓는다
       (기록 층 onfHistL.hold · 그 동안 온 홈 칸은 층이 판 칸 아래로 끼운다). 끝 = 홈 hello 뒤 1.5초 동안 홈 칸이 없음 · 또는 되살린 뒤 6초. 손짓이 왔으면 층이 늦어도 3초 안에 쌓는다. */
    var rsHoldTm = 0, rsHoldCap = 0;
    function rsHoldEnd() { clearTimeout(rsHoldTm); clearTimeout(rsHoldCap); rsHoldTm = rsHoldCap = 0; try { global.onfHistL.hold(false); } catch (e) {} }
    function rsHoldOn() { try { if (!global.onfHistL || !global.onfHistL.hold) return; global.onfHistL.hold(true); } catch (e) { return; } clearTimeout(rsHoldCap); rsHoldCap = setTimeout(rsHoldEnd, 6000); }
    function rsHoldQuiet() { if (!rsHoldCap) return; clearTimeout(rsHoldTm); rsHoldTm = setTimeout(rsHoldEnd, 1500); }
    function histMsg(ev) {
      var d = ev.data, s, n, flat;
      if (d.op === 'hi') {                                // 안쪽이 떴다 — 창을 (갈아) 정하고 다리를 켜라고 답한다
        /* ⛔ 위 기존 자물쇠는 **호스트 이름만** 본다(프로토콜·포트는 안 봄). 이 출처가 곧 hist-on·hist-pop 의 targetOrigin 이 되므로 여기서만 `https://<호스트>` 모양으로 한 번 더 좁힌다
           (검수 2026-10-01 — 구글이 서빙하는 GAS 래퍼 안이라 닿는 길은 없지만 값은 싸다). 기존 자물쇠 자체는 건드리지 않는다(키보드 보정·제목 배선).
           ⚠️ 어댑터를 끼운 창은 **껍데기당 하나**라고 본다 — `hi` 는 올 때마다 다리 창을 갈아 끼우므로 나중에 뜬 쪽이 가져간다(학생 화면은 한 번에 한 안쪽만 뜬다). */
        if (!isAppOrigin(ev.origin)) return;
        histWin = ev.source; histOrigin = ev.origin;
        try { histWin.postMessage({ onf: 'hist-on' }, histOrigin); } catch (e) {}
        return;
      }
      if (!histWin || ev.source !== histWin || ev.origin !== histOrigin) return;   // 우리가 정한 그 창·출처만
      if (d.op === 'hello') {                             // 안쪽이 새로 떴다 — 옛 안쪽이 남긴 죽은 칸을 치운다(같은 문서 안 칸이라 조용히 빠진다)
        rsHoldQuiet();                                    // 🔄 되살린 판 칸 붙잡기 — 홈이 떴다 · 1.5초 조용하면 놓는다(아래 rsHoldOn)
        //   📱 판 칸이 맨 위면 안 치운다 — go(-n) 이 판 칸부터 걷는다(「맨 위 n 칸이 전부 홈 칸」 전제가 깨진다 · 죽은 홈 칸은 남는 한계)
        if (histDepth > 0 && !histRun()) { n = histDepth; histDepth = 0; try { history.go(-n); } catch (e) {} }
        return;
      }
      if ((d.op !== 'push' && d.op !== 'back') || typeof d.id !== 'string' || !HIST_ID.test(d.id)) return;
      if (d.op === 'push') {
        if (!histSmall(d.state)) return;
        /* ⛔ 받은 state 를 **JSON 으로 납작하게 만든 사본**으로만 넣는다 — 「JSON 2KB 이하」 상한이 Map·Set·Date 같은 JSON 으로 안 나오는 타입으로 우회되면
           pushState 의 구조화 복제가 덩어리째 기록 칸에 저장되고 popstate 마다 안쪽으로 되돌려 보낸다(선생님 껍데기 검수 2026-10-01). 평범한 JSON 값만 남긴다. */
        flat = null;
        try { flat = JSON.parse(JSON.stringify(d.state)); } catch (e) { return; }
        if (rsHoldTm) rsHoldQuiet();                      // 🔄 hello 뒤 홈 칸(되살린 창·탭) — 조용함을 다시 센다
        try { history.pushState({ onfHist: d.id, s: flat, n: histDepth + 1 }, ''); histDepth++; } catch (e) {}   // 주소 칸은 비운다
        return;
      }
      s = history.state;                                  // back — 맨 위가 그 id 일 때만(남의 칸 보호 · 📱 판 칸·판 안쪽 칸은 홈 것이 아니다)
      if (s && s.onfHist === d.id && !bookOwner(s)) history.back();
    }
    /* 📱 왼쪽 끝 쓸기 = 앱 뒤로(Peter 2026-10-25 ④⑦ · 정본 = Ownify ONF_Shell_Js ONF_EDGE · ⚠️ 쌍둥이: teacher/index.html onf-edge) —
       아이폰·아이패드 안쪽 화면이 왼쪽 끝 쓸기를 막고(브라우저가 화면을 밀어 내지 않게) 「edge back」 을 보내면 **코드로** history.back() — 움직임 없이 맨 위 칸 주인이 한 칸 되돌린다.
       맨 위가 우리 칸(홈 칸·판 칸)일 때만 · 바닥이면 아무것도 안 한다(앱 밖으로 안 나간다). ask = 안쪽 노크 → edge-on(이 껍데기가 받는다)으로 답해야 안쪽이 켠다. */
    global.addEventListener('message', function (ev) {
      var d = ev && ev.data, s;
      if (!d || d.onf !== 'edge' || !isAppOrigin(ev.origin)) return;
      if (!(_fromOurFrame(ev.source, frameEl) || books.some(function (b) { return b && _fromOurFrame(ev.source, b.el); }))) return;   // 우리 액자(홈·판) 안에서 온 것만(같은 출처 팝업이 뒤로를 못 누르게 · teacher/index.html edgeOurs 와 같은 뜻 · 2026-10-31 전수 검수)
      if (d.op === 'ask') { try { ev.source.postMessage({ onf: 'edge-on' }, ev.origin); } catch (e) {} return; }
      s = history.state;
      if (d.op === 'back' && s && (s.onfHist || s.onfBook)) history.back();
    });
    global.addEventListener('popstate', function () {
      var s = history.state, h = (s && s.onfHist) ? s : null;
      histDepth = (h || bookOwner(s)) ? Math.max(0, Number(s.n) || 0) : 0;   // 📱 판 칸의 n = 그 아래 홈 칸 수
      if (bkOverCatch(s)) return;                         // 🛟 판 안쪽 칸 하나 걷기가 판 칸까지 넘어감 — 판 그대로(아래 bkOverCatch)
      bookPop(s);                                         // 📱 폰 판 — 맨 위 칸 주인 판을 보이거나(판 칸) 숨긴다(홈 칸·바닥)
      if (!histWin || bookOwner(s)) return;               // `hi` 전엔 알릴 안쪽이 없다 · 📱 판 칸이 맨 위면 홈은 안 바뀌었다(폰 판 칸은 늘 홈 칸 위에 쌓인다)
      try { histWin.postMessage({ onf: 'hist-pop', id: h ? h.onfHist : '', s: h ? (h.s || null) : null }, histOrigin); } catch (e) {}   // '*' 금지
    });
    /* ═══ 📖 교재 판(2026-10-12 Peter 홈 리디자인 3단계 · PC) ═══
       홈 액자 옆(오른쪽)에 교재 액자를 **하나 더** 띄운다 — GAS 안 GAS 액자를 만들지 않는다(그건 빈 칸이 된다 · 설계서 §3-1).
       ⛔ 교재 액자의 말은 **그 액자에서 온 것만**(아래 자물쇠) 받는다. 홈 액자 자물쇠(위 frameEl)는 그대로라 교재 액자의 기록 다리(hist)·제목(title)·노크(frameHello)는 **홈 것으로는 안 받는다**
          (홈 다리 histWin·키보드 창 appWin 을 안 바꾼다). 📱 폰 판(아래)만 판마다 따로 받는다 — 판 안쪽 기록 다리(p.hw) · 키보드 창(p.kb). 제목은 늘 홈 것.
       ⛔ unload 처리기를 달지 마라(bfcache 「뒤로」를 막는다).
       ⚠️ 주소를 만드는 일(아는 값만 · embed=1)은 index.html 의 opts.bookSrc 가 한다 — 못 만들면 null(안 연다).
       ═══ 숨긴 판(2026-10-13 Peter 「닫았다가 열면 또 불러오고 … 미리 불러와서 기다리는 시간이 아예 없게」) ═══ ⚠️ 쌍둥이: teacher/index.html onf-book 블록
       · 닫으면(✕ · Esc · 홈 탭 바꿈) 지우지 않고 **숨긴다**(.park = visibility:hidden — 초점·누르기도 안 간다). 같은 주소를 다시 열면 그 판을 그대로 보인다(0초 · 전체 화면이었으면 그대로).
       · 다른 주소(다른 회차·교재 · 판 안 교재↔⭐ 내 문장)는 **새 판** — 보이던 판은 숨긴다(돌아가면 0초).
         ponytail: 숨긴 판에 「그 회차로 바꿔」는 안 한다(짧은 주소→회차를 껍데기가 모른다) — 다른 회차는 새로 받는다.
         단 view(review · cards)만 다른 주소는 그 view 를 할 줄 아는 판이면 같은 판에 「열어」만 보낸다(10-14 · 아래 bookLike · bookView).
       · 홈이 bookWarm 에 panel:1 을 실으면 그 교재를 **숨긴 판으로 미리** 띄운다(bookPre · 주소에 park=1). 자리가 차면 가장 오래 안 쓴 **숨긴** 판을 비키고 띄운다(10-14 · 보이는 판은 안 건드린다 · 종전엔 안 띄웠다).
       ⛔ 숨긴 판의 교재는 「대기」 — 접속 표시·옛 메모 이관·요약본 다시 짓기를 안 보낸다(Ownify ONF_PARK). 보일 때 {onf:'bookPark', on:false} · 숨길 때 {on:true}.
          말은 교재가 먼저 건 bookHi 의 그 창·그 출처로만('*' 금지 · 부모가 먼저 쏘면 구글 래퍼가 버린다). bookHi 가 늦게 오면 그때 지금 상태를 답한다.
          bookHi 를 안 한 판(옛 교재 · 아직 뜨는 중)은 숨기지 않고 **지운다** — 대기를 못 알아듣는 교재를 숨겨 두면 선생님 화면에 접속 표시가 남는다.
       ⛔ 숨긴 판은 아무 말도 못 가로챈다 — bookClose·bookFull·openBook 은 **보이는 판**에서 온 것만 · Esc·bookDismiss 는 보이는 판만 숨긴다. themeAsk 는 숨긴 판도 답한다(보일 때 색이 맞게).
       ⚠️ 판은 BOOK_MAX(3 · 10-14 Peter 「미리 띄우는 교재 셋」 · 보이는 판 하나 + 숨긴 판 둘) 개까지 — 넘으면 가장 오래 안 쓴 숨긴 판부터 지운다(bookRoom) · 숨긴 채 BOOK_IDLE_MS 지나면 지운다(메모리). 지울 땐 액자째(종전 닫기와 같다). */
    var BOOK_MAX = 3, BOOK_IDLE_MS = 30 * 60 * 1000;
    var PRE_LS = 'onfPreBook', PRE_AGE_MS = 14 * 86400000, preSaved = false, preP = null, preH = '';   // 🚀 첫 교재 처음부터(아래 preEarly) · preH = 기억한 첫 교재 주소(🌤 o:1 을 나중에 붙인다)
    var books = [], bookHome = null, bookHomeOrigin = '';   // books = 판들(오래 안 쓴 것이 앞) · { box, el, src, key, parked, win, origin, views, kb, hw, ho, idle, left }
    var warmed = {};
    /* 📖 판 한 장 스위치(2단계 · 아래 「교재 판 한 장」) — index.html 이 주소 swap=1|0 을 기기에 기억해 넘긴다(학생 키 onfSwap · 기본 끔). 끔이면 bookBoard 가 늘 null 이라 모든 길이 종전 그대로다(caps 에도 swap 칸이 없다). */
    var BOOK_SW = !!opts.swap, BOOK_PERF = !!opts.perf;
    var BOOK_SWAP_MS = 14000, bookSwapN = 0, BOOK_AGE_MS = 2 * 60 * 60 * 1000;   // 갈아 끼우기 답 시한(판의 맺음 8초와 받기 10초는 같이 돈다 + 여유 4초) · 번호(나중 것이 이긴다) · 판 나이(판 ONF_BOOK_AGE_MS 와 같다 · D3)
    var bookQ = [], BOOK_Q_MAX = 6, BOOK_HI_MS = 60 * 1000;                       // 노크 전 판 줄(아래 bookCand)
    /* ═══ 📱 폰 판(2026-10-14 Peter 「메모리를 잡아먹지 않으면서 미리 불러와서 로딩 전혀 없이 열고 되돌리고」 → 「폰 숨긴 판 1개」) ═══
       폰 = 홈의 onfBookWide 가 아닌 화면 — **같은 물음**(BOOK_WIDE_Q · Ownify ONF_Home_Html onfBookWide 와 같이 고쳐라). 홈 액자가 화면 폭 그대로라 둘이 같은 답을 낸다.
       종전 폰은 판 0 — 교재 링크를 누르면 껍데기째 교재 주소로 넘어가 매번 구글 doGet(≈2~3초)을 기다렸다. 이제 홈이 caps phone:1 을 받으면 폰에서도 openBook 을 보낸다.
       · 판은 늘 **전체 화면**(<html class="onf-ph"> · onf-ui.css) — 홈 액자와 같은 상자라 안전 영역(노치·홈 막대)은 안쪽 교재가 종전(홈 액자째 넘어갈 때)대로 맞춘다. 「창 모드」(.full)는 안 먹는다.
       · 판을 보이면 **최상위** 기록에 판 칸 {onfBook: 번호, n: 그 아래 홈 칸 수, bd: 판 칸 줄 깊이} 하나(histBook · 맨 위가 이미 그 판 칸이면 안 넣음).
         뒤로(안드로이드)·스와이프(아이폰)로 그 칸이 빠지면 popstate → 판을 **숨긴다**(지우지 않음 · 다시 누르면 0초). 판 안에서 다른 교재·내 문장을 열면 그 위에 새 판 칸 — 뒤로 = 앞 판(종전 폰의 「뒤로」와 같은 차례).
         ✕·홈 링크(bookClose)는 숨기고 판 칸 줄을 history.go(-bd) 로 걷는다(기록이 안 쌓이게) — bd 는 맨 위에서 이어진 판 칸만 센다 → 홈 칸(기록 다리 onfHist)은 안 걷는다.
       · 판 안 창(카드·퍼즐·복습·💡 응용 — Ownify onfHistWin)의 「뒤로 = 창 닫기」 칸도 **최상위**에 — 판마다 따로 다리(p.hw · 홈 다리 histWin 은 안 바꾼다).
         ⛔ 액자 안 pushState 에 기대지 마라 — 아이폰 스와이프가 액자 안 칸을 되돌리면 3초 덮개가 남는다(위 기록 칸 다리 주석). 판 안쪽 칸 = {onfHist, s, n, b: 판 번호, bd}.
         다리는 노크(hist hi) 때 켠다 — 🖥 2026-10-24 부터 PC 도(판 칸·다리·뒤로 = 숨김 · 그 전 PC 는 액자 안 기록이라 판 없이 뒤로 = 앱째 떠남). 숨긴 판은 칸을 못 민다(보이지 않는 칸이 뒤로를 먹는다).
       · 판 번호 = bookSrcs 자리(1부터) — 기록 칸엔 판 주소(토큰이 든다)를 안 넣는다. 지운 판(30분 · 자리)의 칸으로 돌아오면 그 주소로 다시 받는다.
       · 판 자리 2(BOOK_PHONE — 보이는 판 하나 + 숨긴 판 하나 · 숨긴 판 ≈15~20MB) · 키보드 높이·밀림 보정은 보이는 판에(kbAt).
       · 폭이 바뀌어 폰↔PC 가 바뀌면 보이는 판은 그대로 두고 모양만 바꾼다 — PC→폰이면 판 칸을 넣는다(뒤로 = 숨김) · 폰→PC 도 판 칸 그대로(PC 도 뒤로 = 숨김 · 2026-10-24).
       ⚠️ 알고 받아들인 한계: 판 액자가 스스로 다시 읽히면(새 안쪽의 hello) 옛 판 안쪽 칸은 안 치운다 — 그 칸으로 돌아오면 모르는 칸(안쪽 어댑터가 맨 위로만 쥔다) · 뒤로 한 번이 헛돈다.
          Chrome 길게 누른 뒤로 목록처럼 여러 칸을 한 번에 건너면 중간 판의 안쪽 창은 안 닫힐 수 있다(그 판을 다시 보이면 창이 떠 있다). */
    var BOOK_PHONE = 2, BOOK_WIDE_Q = '(min-width:1100px) and (hover:hover) and (pointer:fine)';
    var wideMq = null, bookSrcs = [];
    try { wideMq = global.matchMedia ? global.matchMedia(BOOK_WIDE_Q) : null; } catch (eM) {}
    /* ⛔ opts.phone(index.html 스위치 · 2026-10-16 기본 켬 · 주소 phonepanel=0 → 그 기기에서 끔)이 없으면 폰 판 전부 안 켠다.
       꺼져 있으면 caps 에 phone 0 → 홈이 폰에서 안 가로챈다(종전). */
    function phone() { return !!(opts.phone && wideMq && !wideMq.matches); }   // matchMedia 가 없으면 PC(종전)
    function bookMax() { return phone() ? BOOK_PHONE : BOOK_MAX; }
    function bookKey(src) { var i = bookSrcs.indexOf(src); if (i < 0) i = bookSrcs.push(src) - 1; return i + 1; }
    function histTop() { try { return history.state; } catch (e) { return null; } }
    var rsRun = [];   // 🔙 판 칸 줄 거울(아래 rsLow · ⚠️ 쌍둥이: teacher/index.html histPush) — rsRun[bd-1] = 그 깊이 칸의 판 번호 · 판 칸을 미는 세 자리(histBook·histGuard·bookHist)가 runAt 으로 적는다
    function runAt(st) { rsRun.length = Math.max(0, st.bd - 1); rsRun.push(bookOwner(st)); return st; }
    function histRun() { var t = histTop(); return bookOwner(t) ? Math.max(0, Number(t.bd) || 0) : 0; }   // 맨 위에서 이어진 판 칸 수
    function histBook(p) {
      if (bookOwner(histTop()) === p.key) return;      // 맨 위가 이미 이 판 칸(뒤로로 돌아온 판 · 판 안 창 칸 위)
      p.hb = histRun();                                // 🖥 이 판 칸 밑에 이어진 판 칸 수 — PC ✕ 가 제 칸만 걷는다(아래 bookClose 앞 판 규칙)
      try { history.pushState(runAt({ onfBook: p.key, n: histDepth, bd: histRun() + 1 }), ''); } catch (e) {}   // 주소 칸은 비운다
    }
    /* 「홈으로 나갈까요?」 칸 {onfBook, lg:1} — 껍데기가 판 칸 바로 위에 민다(Peter 2026-10-24 「스와이프하면 밀려나는 교재 밑에도 같은 교재가 보여 이상하다」).
       아이폰은 뒤로 스와이프 때 밑에 **그 칸을 떠날 때 찍어 둔 화면**을 깐다 — 교재가 뜬 뒤에 이 칸을 밀면(종전: 교재 쪽 onfLeave) 밑그림이 같은 교재였다.
       → 판을 보이기 **전에**(bookShow 의 park 걷기 앞 · 같은 일 안이라 아직 홈이 그려져 있다) 판 칸과 함께 민다 = 밑그림이 홈.
       칸이 빠지면(bookPop) 교재에 bookLeaveAsk — 교재가 가운데 되묻기를 띄우고 확인 = bookClose · 취소 = bookLeaveKeep(되묻기가 떠 있는 채 다시 민다 → 다음 밑그림 = 되묻기 뜬 교재 · 이어지는 화면).
       옛 교재(노크에 lg:1 없음)엔 안 민다(물음을 못 알아들어 뒤로가 한 번 헛돈다). 아직 노크 전인 새 판은 새 교재로 본다. */
    var lgPop = false;   // bookPop 이 보이는 중 — 뒤로로 돌아온 판엔 물음 칸을 다시 안 민다(방금 빠진 그 칸이다 · 묻기는 bookPop 몫)
    function histGuard(p) {
      if (!opts.lg || lgPop || (p.win && !p.lg)) return;   // opts.lg = index.html 이 켠다(검사 대역·옛 마운트는 종전 — 교재가 제 onfLeave 칸을 민다)
      var t = histTop();
      if (t && t.lg && bookOwner(t) === p.key) return;   // 맨 위가 이미 이 판의 물음 칸
      if (bookOwner(t) !== p.key) return;               // 판 칸 위에만(판 안 창 칸이 위에 있으면 그 칸이 먼저 빠진다 — 물음 칸은 이미 그 밑에 있다)
      try { history.pushState(runAt({ onfBook: p.key, n: histDepth, bd: histRun() + 1, lg: 1 }), ''); p.lgOn = true; } catch (e) {}
    }
    /* 판 안쪽 기록 다리(폰) — 홈 다리(histMsg)와 같은 약속·같은 검증(op · id · 2KB · JSON 사본). hello 는 안 받는다(위 한계). */
    function bookHist(p, ev) {
      var d = ev.data, t, flat;
      if (d.op === 'hi') {
        if (!isAppOrigin(ev.origin)) return;             // 🖥 PC 도 켠다(Peter 2026-10-24 「컴퓨터에서도 뒤로 = 홈으로 나갈까요?」 — 판 안 창·「나갈까요?」 칸이 최상위에)
        p.hw = ev.source; p.ho = ev.origin;
        try { p.hw.postMessage(opts.lg ? { onf: 'hist-on', lg: 1 } : { onf: 'hist-on' }, p.ho); } catch (e) {}   // lg:1 = 「나갈까요?」 칸은 껍데기가 민다(교재는 제 onfLeave 칸을 안 민다)
        return;
      }
      if (!p.hw || ev.source !== p.hw || ev.origin !== p.ho || typeof d.id !== 'string' || !HIST_ID.test(d.id)) return;
      t = histTop();
      if (d.op === 'push' && !p.parked && histSmall(d.state)) {
        try { flat = JSON.parse(JSON.stringify(d.state)); history.pushState(runAt({ onfHist: d.id, s: flat, n: histDepth, b: p.key, bd: histRun() + 1 }), ''); } catch (e) {}
      } else if (d.op === 'back' && t && t.onfHist === d.id && t.b === p.key) { bkOverArm(t); history.back(); }   // 맨 위가 이 판의 그 칸일 때만(남의 칸 보호) · 🛟 넘어감 지킴(bkOverCatch)
    }
    /* 기록 칸이 빠졌다(뒤로·앞으로) — 폰이면 맨 위 칸 주인 판을 보이고(없어졌으면 다시 받음) · 홈 칸·바닥이면 보이는 판을 숨긴다.
       판 안쪽엔 그 판 맨 위 칸을 알린다(판 칸이면 '' = 안쪽 칸 없음) · 홈 칸·바닥이면 다리 있는 판 전부에 '' (판 칸은 늘 홈 칸 위라 남은 판 칸이 없다). 🖥 PC 도 같다(2026-10-24). */
    function bookPop(s) {
      var k = bookOwner(s), src = k ? bookSrcs[k - 1] : '', p = src ? bookFind(src) : null;
      {   // 🖥 PC 도 같다(2026-10-24) — 종전 PC 는 판 칸이 없어 뒤로가 앱째 떠났다
        if (src && !p) { p = bookBoardFor(src); if (p) { bookSwapTo(p, src); p = bookShown(); } else p = bookMake(src, false); }   // 📖 판이 있으면 그 주소로 갈아 끼운다(새 액자 대신) · 보인 판을 다시 집는다 — 판이 늙었으면 bookSwapTo 안 bookShow 가 새 판으로 바꿨다(옛 p 로 또 보이면 고아 액자 · 2단계 반박 🟡)
        if (p) { lgPop = true; try { bookShow(p); } finally { lgPop = false; } if (bookShown() && !rsH[bookShown().key] && rsH[k]) rsH[bookShown().key] = rsH[k]; rsSave(bookShown()); } else bookHide();   // 🔙 뒤로로 보인 판(밑 판)이 이제 열린 판(⚠️ 쌍둥이: teacher bookPop)
      }
      (p ? [p] : k ? [] : books).forEach(function (q) {
        if (q.hw) { try { q.hw.postMessage({ onf: 'hist-pop', id: p && s.onfHist ? s.onfHist : '', s: p && s.onfHist ? (s.s || null) : null }, q.ho); } catch (e) {} }
      });
      if (p && p.lgOn && s && s.onfBook === p.key && !s.lg) {   // 물음 칸이 빠졌다(뒤로·스와이프) — 판은 그대로 보이고 교재가 묻는다(위 histGuard)
        p.lgOn = false;
        if (p.win && p.lg) { try { p.win.postMessage({ onf: 'bookLeaveAsk' }, p.origin); } catch (e) {} } else bookClose(false);   // 물을 교재가 없다(노크 전 · 옛 교재) = 닫기(뒤로가 헛돌지 않게)   // 노크 전(아직 뜨는 중) — 물을 교재가 없다 = 닫기
      }
    }
    function bookWarm(href) {
      var src = opts.bookSrc(href);
      if (!src || warmed[src] || typeof global.fetch !== 'function') return;
      warmed[src] = 1;
      try { global.fetch(src, { mode: 'no-cors', credentials: 'omit', cache: 'no-store' }).catch(function () {}); } catch (e) {}
    }
    function bookShown() { for (var i = 0; i < books.length; i++) if (!books[i].parked) return books[i]; return null; }
    /* 🛟 판 안쪽 칸 하나 걷기가 판 칸까지 넘어감(Peter 2026-11-28 아이패드 · ⚠️ 쌍둥이 정본 주석 = teacher/index.html bkOverCatch) — back() 직후 1.5초 안 내려앉은 칸이
       그 칸 바로 밑(bd-1)보다 깊으면 판을 숨기지 않고 판 칸·물음 칸을 다시 쌓고 clog 한 줄(bkover). */
    var bkOver = null;
    function bkOverArm(t) { bkOver = { at: Date.now(), k: bookOwner(t), bd: Number(t.bd) || 0 }; }
    function bkOverCatch(s) {
      var o = bkOver; bkOver = null;
      if (!o || Date.now() - o.at > 1500 || o.bd < 2) return false;
      var got = bookOwner(s) === o.k ? (Number(s.bd) || 0) : 0, p = bookShown();
      if (got >= o.bd - 1 || !p || p.key !== o.k) return false;
      whoBeacon({ k: 'err', c: 'bkover ' + (s ? (s.lg ? 'lg' : s.onfBook ? 'bk' : s.onfHist ? 'h' : 'x') : '0') + ' ' + got + '/' + (o.bd - 1) });
      histBook(p); histGuard(p);
      if (p.hw) { try { p.hw.postMessage({ onf: 'hist-pop', id: '', s: null }, p.ho); } catch (e) {} }
      return true;
    }
    function bookFind(src) { for (var i = 0; i < books.length; i++) if (books[i].src === src && !books[i].gone) return books[i]; return null; }   // 📖 gone = 내용과 주소가 어긋날 수 있는 판(아래 bookRetire)
    /* ⚠️ 쌍둥이: teacher/index.html bookAsk·bookLike·bookCan·bookTabOf·bookCanView·bookOutLike(2026-11-16 — 선생님 껍데기도 같은 지붕 · 한쪽을 고치면 다른 쪽도).
       📖 view 만 다른 주소는 같은 판에서 연다(2026-10-14 Peter 「미리 띄워 둔 내 문장 판에 '복습/카드 열어'를 전달해서, 다시 안 불러오고 바로 열기」).
       view 는 「열자마자 무엇을 띄울까」뿐이다 — 홈 [복습 시작] = ⭐ 내 문장 view=review(🔁 오늘 복습) · 「카드 시작」 = 교재 view=cards(🗂️ 회차 덱).
       종전엔 주소가 달라 판을 하나 새로 받았다(라이브 [복습 시작] ≈4.4초 — 미리 띄운 내 문장 판이 옆에 숨어 있는데도).
       · 그 view 를 할 줄 안다고 노크(bookHi views)한 판이 있으면 그 판을 보이고 {onf:'bookView', view} 를 보낸다(새로 안 받음 · 페이지가 view 로 연 것과 같은 길로 연다).
         주소까지 같은 판에도 보낸다 — 닫아 둔 복습을 [복습 시작]으로 다시 누르면 판만 보이고 복습은 안 열렸다(복습이 떠 있으면 페이지가 그대로 둔다).
       · 할 줄 아는 판이 없으면(옛 교재 · 노크 전 · 미리 띄운 판이 아닌 교재) 종전대로 그 주소로 새 판.
       ⛔ views 는 그 판 교재가 노크로 말한 값 그대로(글자 하나하나 같아야 맞다 · 페이지는 review·cards·line 만 안다) · bookView 는 bookHi 의 그 창·그 출처로만('*' 금지 — bookPark 와 같다).
       📖 line 도 같은 길(검수 A3-5 2026-10-16) — 홈 「교재」 블럭 대사 줄·오늘의 표현·선생님 댓글·내 문장 「교재에서 보기」는 같은 교재 주소에 line=N 만 붙는다.
         종전엔 주소가 달라 새 판을 받았고, 판이 넷이 되어 가장 오래 숨긴 판 = **미리 띄운 그 교재**가 쫓겨났다(기다림 = 교재 통째).
         'line' 을 할 줄 안다고 노크한 판이면 그 판에 {onf:'bookView', line: N} — 교재가 &line= 으로 연 것과 같은 길(onfJumpOnce)로 굴린다. 줄은 숫자만(아니면 줄로 안 친다 = 종전 새 판). */
    function bookBase(src) { try { var u = new URL(src); u.searchParams.delete('view'); u.searchParams.delete('line'); return u.href; } catch (e) { return src; } }
    /* 아무것도 안 묻는 열기([이어서 하기])도 **줄 링크로 연 판**(view 없음)이면 그 판(반박 검토 🟡4) — 판은 이미 그 교재다 · 할 말이 없으니 보이기만.
       ⛔ view 로 연 판(덱·복습)은 안 맡긴다 — 열자마자 그 창을 띄운 판이다(위 「view 없는 보통 열기」 검사). */
    function bookLike(src, a, out) {
      var b = bookBase(src), q;
      for (var i = 0; i < books.length; i++) { q = books[i]; if (q.gone || q.sw || bookAged(q) || !outSame(q, src, out)) continue; if (bookBase(q.src) === b && (bookCan(q, a) || (!a.view && !a.line && (!bookAsk(q.src).view || bookTabOf(q, bookAsk(q.src).view))))) return q; }   // 📖 늙은 판(bookAged)은 bookShow 가 그 주소로 새로 띄워 view·line 을 잃는다 — 갈아 끼우기(→ stale → 새 판)로 · 🌤 정적 판·지금 길 판은 서로 안 맡는다(검토 고침 1)
      return null;
    }
    /* left = 홈 왼쪽 메뉴의 오른쪽 끝(px · 홈이 잰다) — 있으면 판이 그 오른쪽부터 덮는다(2026-10-12 Peter 「창 모드일 때는 맨 왼쪽 탭만 보이게」).
       없으면(옛 홈 · 판 안에서 갈아 끼울 때) 종전 자리 그대로. ⚠️ 숫자·화면 폭 60% 안만 믿는다(남의 값으로 판이 화면 밖으로 가지 않게). */
    function bookPlace(p, left, m, r) {
      if (typeof left !== 'number' || !isFinite(left)) return;
      var okL = left > 0 && left < (global.innerWidth || 0) * 0.6;
      p.left = left;
      p.box.classList.toggle('beside', okL);
      if (okL) p.box.style.setProperty('--bl', Math.round(left) + 'px');
      /* 🅱 칸 안 여백(m)·판 모서리(r) — 홈이 잰 값(2026-10-16 Peter 「B로 가자」: 판이 메뉴 옆 빈 칸을 채우고 둘레는 홈 바탕색 · 모서리는 메뉴와 같은 말).
         숫자이고 0~40 일 때만 믿는다(남의 값으로 판이 찌그러지지 않게) — 아니면 변수를 지워 CSS 기본값(16px·28px). */
      p.m = bookPx(p, '--bm', m);
      p.r = bookPx(p, '--br', r);
    }
    function bookPx(p, name, v) {
      var ok = typeof v === 'number' && isFinite(v) && v >= 0 && v <= 40;
      if (ok) p.box.style.setProperty(name, Math.round(v) + 'px'); else p.box.style.removeProperty(name);
      return ok ? v : null;
    }
    /* 🌤 밖으로 1(2026-10-24 · 위 openApp) — 이 판을 정적 판으로 띄우나: 기기 스위치(index.html out · onfOut) · 토큰 · 물러남 기억에 안 막힘(위 fallBlocked 'book' · 까닭별) ·
       ⭐ 내 문장 선생님 보기(ttok)는 이름 서명(tsg)이 실렸을 때만(아래 mineTchOk · 2026-11-20) — 아니면 지금 길(4-② 2026-10-29) — 내 문장·🗂️ 카드 덱은 홈이 out:1(학생별 스위치)일 때만 여기 온다.
       outSeen = 홈이 out:1 로 연 판 주소(아래 preWrite 의 o:1). */
    var outSeen = {};
    /* 🧑🏻‍🏫 선생님 보기 내 문장은 이름 서명(tsg)이 실린 주소만 정적 /mine/(2026-11-20 Peter 「둘 다 고쳐」 — 선생님이 교재를 **주소로 바로**(봇 링크·새 탭) 연 창에서
       ☰ 「⭐ 내 문장」을 누르면 맨 위 창이 이 껍데기로 넘어오는데, 종전엔 ttok 이면 다 걸러 늘 구글 판(7~12초)이었다. 선생님 홈 판(teacher/index.html outOk)과 같은 정적 판 ·
       사본 먼저 읽기만(tv · Ownify #1099) · 다리가 구글과 같은 판정(틀린 자격 = bad_arg → outFail → 지금 길). 교재 ☰ ⭐ 는 서버가 tsg 를 확인한 이름에만 주소를 짓는다(Ownify #1103).
       ttok 만(tsg 없음) = 종전 그대로 지금 길 — 확인 안 된 이름엔 정적 판을 안 연다. 꼴 = Ownify _onfBookMineTUrl 과 같은 거름. */
    function mineTchOk(src) { return /[?&]tsg=[A-Za-z0-9_%-]{43,}(&|$)/.test(src); }
    function outOk(src) {
      if (!opts.out || !opts.tok || (bookMine(src) && /[?&]ttok=/.test(src) && !mineTchOk(src))) return false;
      return !fallBlocked('book');   // 🔁 위 물러남 기억(까닭별 · 저장소가 막힌 창 = 막힘 — 실패를 못 기억하니 열 때마다 2.5초를 안 낸다)
    }
    /* 🌤 이 열기가 정적 판으로 갈 판인가 · 판 p 가 같은 길인가(검토 고침 1 · 2026-10-24) — 정적 판도 지금 교재와 같은 bookHi swap:1 로 판(board)이 된다.
       길이 다른 판엔 갈아 끼우기(bookBoardFor)·「열어」(bookLike)·줄 선 미리 주소(bookQ)를 안 보낸다 → 켠 교재만 정적 판 · ⭐ 내 문장·🗂️ 카드 덱도 out:1 일 때만 정적 판(4-②) · 선생님 보기 내 문장(ttok · outOk 거짓)은 늘 지금 길 판. */
    function outWant(src, out) { return !!out && outOk(src); }
    function outSame(p, src, out) { return !!p.out === outWant(src, out); }
    /* 🧺 남은 쓰기 넘겨주기(밖으로 1 Task 6 · 2026-10-24) — 정적 판에서 못 보낸 쓰기는 그 출처(app.ownify.co.kr) 기기 저장소에 남고 정적 판이 다시 열려야 나간다
       (안정성 보강 3 「다시 열면 기기 대기열 자동 보냄」). 서버 스위치를 끄거나 그날 물러나면 그 교재는 지금 길로만 열려 영영 안 나간다 →
       지금 길로 교재를 열 때 아래가 다 맞으면 정적 판을 **숨긴 판으로 한 번** 띄우고 outFlushed 를 받으면 닫는다.
       · 남은 쓰기가 있다 — 그 교재(회차 주소 bookBase)의 정적 판이 outQueue{n} 으로 알린 마지막 값이 n>0(onfOutPending:<주소> · 아래 outPend) · 14일 안에 정적 판을 띄웠다(onfOutUsed · 위 bookMake)
         (검토 고침 2a — 남은 게 없는데 기기마다 교재마다 1.9MB 판 + 다리를 띄우지 않게 · 2차 — 표시는 회차마다: 넘겨주기가 연 회차 하나만 보내니 전역 표시면 A 를 넘겨준 뒤 B 를 잃는다)
       · 보이는 정적 판을 새로 만들면 살아 있는 넘겨주기 판을 먼저 닫는다(위 bookMake · 검토 고침 2차) — 한 출처에 정적 판 둘이 같은 대기열을 보내지 않게 · 못 보낸 것은 기기에 남고 새 판이 보낸다
       · 살아 있는 정적 판이 없다 — 자격 내린 판(gone)도 액자는 살아 같은 출처 저장소를 이미 보낸다 · 둘이 같은 대기열을 보내면 두 번 갈 수 있다(검토 고침 1)
       · 보이는 판이 뜬 뒤(첫 노크 · 노크가 없으면 FLUSH_WAIT_MS) 한가할 때(requestIdleCallback) — 보이는 판과 같은 박자에 안 겨룬다(검토 고침 2b)
       · books 밖 — 판 규칙(판·「열어」·자리 셈)과 노크(아래 판 말 받이는 books 만 본다)에 안 섞인다 · 주소는 view·line 뗀 교재(bookBase) + park=1(접속 신호 0)
       · 사본 힌트는 안 넘긴다 — 사본 표는 확인 전이라 못 보낸 칸을 저절로 안 보낸다(Ownify onfBkGated) · 다리 값으로 그린다
       · 안 뜸·outFail·상한(FLUSH_MS)도 닫는다 — 그날 실패(onfOutFail)는 안 적는다(보이는 판이 아니다) · 남은 것은 기기에 그대로(다음 열기에 또)
       · 기기 끔·토큰 없음·그날 실패는 안 한다(위 outOk) · ⭐ 내 문장도 안 한다(쓰기가 칸 대기열이 아니다 · 4-②) · 덱은 bookBase 가 view 를 떼어 교재 그대로 · 한 화면에 교재마다 한 번.
       ponytail: 60초 = 저장 재시도 몇 번 · 15초 = 지금 길 첫 그림 넉넉히 — 실측으로 고친다. */
    var mainOut = false, OUT_USED = 'onfOutUsed', OUT_USED_MS = 14 * 86400000, OUT_PEND = 'onfOutPending:', FLUSH_MS = 60000, FLUSH_WAIT_MS = 15000, flushed = {}, flushLive = [], OUT_ORG = new URL(ONF_OUT_BOOK).origin;
    function outPend(b, n) { try { if (typeof n === 'number' && n > 0) global.localStorage.setItem(OUT_PEND + b, '1'); else if (n === 0) global.localStorage.removeItem(OUT_PEND + b); } catch (e) {} }   // b = bookBase(회차 주소)
    function flushWorth(b) {
      if (flushed[b] || bookMine(b) || !outOk(b) || mainOut || books.some(function (q) { return q.out; })) return false;   // mainOut = 첫 판(큰 화면)이 정적 판(아래 mount 끝 · 밖으로 2)   // q.out = 정적 판 액자가 산다(gone 이어도 · 지금 길로 물러난 판은 false)
      try { return global.localStorage.getItem(OUT_PEND + b) === '1' && Date.now() - Number(global.localStorage.getItem(OUT_USED) || 0) < OUT_USED_MS; } catch (e) { return false; }
    }
    /* 판 하나에 기다리는 교재 목록(p.flushQ) — 노크 전에 두 번 걸려도 앞 것을 잃지 않는다(검토 고침 2차) */
    function bookFlushSoon(p, src) {
      var b = bookBase(src);
      if (!p || !flushWorth(b)) return;   // 싼 거르개 먼저 — 시계도 안 건다
      if (!p.flushQ) p.flushQ = [];
      if (p.flushQ.indexOf(b) < 0) p.flushQ.push(b);
      if (!p.flushGo) {
        var t = 0, go = function () {
          if (p.flushGo !== go) return;
          var q = p.flushQ; p.flushGo = null; p.flushQ = []; clearTimeout(t);
          var f = function () { q.forEach(bookFlush); };
          if (typeof global.requestIdleCallback === 'function') global.requestIdleCallback(f, { timeout: 3000 }); else setTimeout(f, 0);
        };
        p.flushGo = go;   // 아래 판 노크(bookHi)가 부른다
        if (!p.win) t = setTimeout(go, FLUSH_WAIT_MS);
      }
      if (p.win) p.flushGo();   // 이미 뜬 판(다시 보임·갈아 끼우기)이면 한가할 때 바로
    }
    function flushStop() { flushLive.slice().forEach(function (f) { f(); }); }   // 살아 있는 넘겨주기 판 전부 닫기(위 bookMake)
    function bookFlush(b) {
      var box, el, oe, tm;
      if (!flushWorth(b)) return;   // 기다리는 사이 바뀌었을 수 있다(정적 판이 떴다 · 다 보냈다)
      flushed[b] = 1;
      box = document.createElement('div'); el = document.createElement('iframe');
      box.className = 'onf-bookpanel'; box.classList.add('park');
      el.setAttribute('title', '교재'); el.setAttribute('tabindex', '-1'); el.setAttribute('aria-hidden', 'true');
      box.appendChild(el); document.body.appendChild(box);
      function done() {
        if (!box) return;
        flushLive.splice(flushLive.indexOf(done), 1);
        clearTimeout(tm); global.removeEventListener('message', onMsg); if (oe) oe.stop();
        if (box.parentNode) box.parentNode.removeChild(box);
        box = null;
      }
      function onMsg(ev) {   // 그 액자 창 · 그 출처만
        if (!ev || !ev.data || ev.source !== el.contentWindow || ev.origin !== OUT_ORG) return;
        if (ev.data.onf === 'outQueue') outPend(b, ev.data.n);
        else if (ev.data.onf === 'outFlushed') { outPend(b, 0); done(); }   // 이 판이 연 교재 표시만
      }
      flushLive.push(done);
      global.addEventListener('message', onMsg);
      oe = openApp(el, outUrl('book'), b + (b.indexOf('?') < 0 ? '?' : '&') + 'park=1', null, done, opts.tok);
      tm = setTimeout(done, FLUSH_MS);
    }
    function bookMake(src, parked, out, cf) {
      var p = { box: document.createElement('div'), el: document.createElement('iframe'), src: src, key: bookKey(src), parked: parked, win: null, origin: '', views: [], kb: null, hw: null, ho: '', idle: null, left: null, m: null, r: null, back: null,   // back = 나를 열어 준 판(하나만 · 없으면 null) — 아래 「앞 판 규칙」
        swap: false, load: src, real: src, sw: null, ask: {}, born: Date.now(), gone: false, home: false };   // 📖 아래 「교재 판 한 장」 — swap = 노크 swap:1 · load = 액자가 처음 연 주소 · real = 판이 실제로 든 교재 · sw = 기다리는 갈아 끼우기 · ask = 보낸 번호 → 주소 · born = 만든 때 · gone = 주소로 못 찾음 · home = 홈에서 연 판(bookBoard)
      p.box.className = 'onf-bookpanel';
      if (parked) p.box.classList.add('park');
      p.el.setAttribute('allow', 'clipboard-write; microphone; autoplay *');
      p.el.setAttribute('title', '교재');
      p.box.appendChild(p.el);
      /* 액자 뒤에 「불러오는 중」(2026-10-12 · 홈 첫 화면 .onf-wait 와 같은 것) — 구글이 화면을 그리면 액자가 덮는다.
         없으면 판이 9~12초 흰 빈칸이었다(라이브 내 문장 실측). ⚠️ 액자가 kids[0] 이어야 한다(검사). */
      var wait = document.createElement('div');
      wait.className = 'onf-wait';
      wait.innerHTML = '<div class="onf-spin"></div><span>불러오는 중</span>';
      p.box.appendChild(wait);
      document.body.appendChild(p.box);
      if (parked) p.idle = setTimeout(function () { bookIdle(p); }, BOOK_IDLE_MS);
      function exec() { p.out = false; p.oe = openExec(p.el, parked ? src + (src.indexOf('?') < 0 ? '?' : '&') + 'park=1' : src, wait, bookClose); }   // 🔐 여러 계정 우회(위) — 못 열면 이 판 「불러오는 중」 자리에 안내 + [닫기] · 기억은 읽기만
      /* 🌤 켠 교재(위 outOk)면 정적 판 — 판 열쇠는 그대로 src(exec 주소)이고 정적 판도 같은 주소(숨긴 판은 park=1 까지)를 outBoot 으로 받는다.
         안 뜨면 같은 판에 지금 길(exec) · 물러남 기억(위 fallBack 'book' · 까닭별). ⚠️ 위 exec 줄 모양은 multilogin.test.js 가 본다.
         ⭐ 내 문장은 /mine/(4-② 2026-10-29 · 같은 outBoot · 판 한 장 후보 아님 = bookMine 거름 그대로) · 그 밖(🗂️ 덱 포함)은 /book/. */
      if (out && outOk(src)) {
        p.out = true;
        flushStop();   // 🧺 한 출처에 정적 판 둘 금지(위 넘겨주기) — 넘겨주던 판의 못 보낸 것은 기기에 남고 이 판이 다시 열 때 보낸다
        //   🧺 아래 bookFlush — onfOutUsed(이 기기 정적 판 저장소에 쓰기가 남을 수 있다) · /mine/·/book/ 고르기 · 물러남 기억은 위 outOpen 한 곳(선생님 껍데기와 같은 함수)
        p.oe = outOpen(p.el, parked ? src + (src.indexOf('?') < 0 ? '?' : '&') + 'park=1' : src, bookCfOk(cf) || bookCfFor(src, null), opts.tok, function () {   // 📖 홈이 힌트를 안 실은 판(미리 띄우기 preEarly · 옛 홈)도 /who 로 — 링크 직행과 같은 손
          /* 검토 고침 3 — hello·노크 뒤 outFail 이면 판 창·출처·views·swap·기록 다리·키보드 창이 정적 판을 가리킨다 → 새 판처럼 비운다(죽은 창을 판으로 쳐 갈아 끼우기가 14초 기다렸다).
             기다리던 갈아 끼우기(sw)는 지금 길 노크(bookHi)가 종전대로 끝낸다. */
          p.win = null; p.origin = ''; p.views = []; p.swap = false; p.hw = null; p.ho = ''; p.kb = null;
          p.real = p.src = p.load; p.key = bookKey(p.load);
          exec();
        });
      } else exec();
      books.push(p);
      return p;
    }
    function bookDrop(p) {
      var i = books.indexOf(p);
      if (i < 0) return;
      books.splice(i, 1);
      if (p.idle) clearTimeout(p.idle);
      if (p.sw) clearTimeout(p.sw.tm);                    // 📖 지운 판의 갈아 끼우기 시한은 걷는다
      if (p.oe) p.oe.stop();                              // 🔐 load 전에 지우는 판 — 노크 듣기를 걷는다
      if (p.box.parentNode) p.box.parentNode.removeChild(p.box);
    }
    function bookTell(p) { if (p.win) { try { p.win.postMessage({ onf: 'bookPark', on: p.parked }, p.origin); } catch (e) {} } }
    function bookPark(p, on) {
      if (on && !p.win) { bookDrop(p); return; }   // 대기를 모르는 판(옛 교재 · 아직 뜨는 중)은 숨기지 않는다
      p.parked = on;
      p.box.classList.toggle('park', on);
      if (p.idle) { clearTimeout(p.idle); p.idle = null; }
      if (on) { p.idle = setTimeout(function () { bookIdle(p); }, BOOK_IDLE_MS); try { p.el.blur(); } catch (e) {} }
      bookTell(p);
    }
    /* 숨긴 채 30분 — 지운다. 📖 판(bookBoard)은 빼 준다(하루 종일 한 판 · 판 나이 2시간은 판이 stale 로 말한다). */
    function bookIdle(p) { p.idle = null; if (p !== bookBoard(false) && p !== bookBoard(true)) bookDrop(p); }   // 🌤 정적 판(첫 교재)·지금 길 판 둘 다 하루 판
    /* p 를 보이고 보이던 판은 숨긴다 · 폰이면 판 칸(histBook) · 키보드 보정 자리(sync). ⚠️ 새 판(bookMake 가 보이게 만든)이면 books 끝이라 bookShown 은 보이던 옛 판을 먼저 찾는다. */
    function bookShow(p, left, m, r) {
      if (p.oe && p.oe.stuck()) { var op = p.pri; bookDrop(p); p = bookMake(p.src, false); p.pri = op; }   // 🏷 몫은 그대로(구멍 검수 SF9) · 🔐 못 연 판(안내) — 지우고 새로 받는다(반박 검토 🟡4 · 종전: 안내 그대로 · [닫기] 해야 새로)
      if (bookAged(p)) { var old = p; p = bookMake(old.src, false); p.home = old.home; p.pri = old.pri; bookRetire(old); }   // 📖 2시간 넘은 숨긴 판(판은 30분 지우기에서 빠진다) — 옛 코드 그대로 안 띄우고 새로 · 옛 판은 저장 중일 수 있어 안 지운다
      var cur = bookShown();
      if (cur && cur !== p) bookPark(cur, true);
      if (typeof left === 'number') bookPlace(p, left, m, r);
      else bookPlace(p, cur ? cur.left : null, cur ? cur.m : null, cur ? cur.r : null);   // 판 안 갈아 끼우기(left 없음)는 보이던 판 자리·칸 값(left·m·r) 그대로
      histBook(p); histGuard(p);   // 🖥 PC 도 판 칸(2026-10-24 · 뒤로 = 판 숨김) · 📱 물음 칸 — ⛔ 판을 보이기(park 걷기) **전에**: 아이폰 스와이프 밑그림이 홈이 되게(위 histGuard)
      if (p.parked) bookPark(p, false);
      if (p.rs && p.win) setTimeout(function () { rsTell(p); }, 0);   // 🔙 숨긴 채 노크한 밑 판(아래 rsLowOpen) — 보일 때 되살릴 상태(노크 전이면 bookHi 가 보낸다)
      books.splice(books.indexOf(p), 1); books.push(p);   // 가장 최근
      if ((p.pri || 0) < BOOK_PRI.seen) p.pri = BOOK_PRI.seen;   // 🏷 사람이 본 판(위 bookRoom)
      bookRoom(bookMax());
      sync();
    }
    /* 🌤 판 안에서 온 openBook 의 길(2026-11-16 Peter 「같은 페이지·창에 들어가는 링크는 전부 한 지붕으로」) — 판 안 링크(교재 ☰ 「내 문장」 · 내 문장 「📖 교재에서 보기」)는 out 을 안 싣는다.
       종전엔 그래서 정적 판(p.out · 홈이 out:1 로 미리 띄운 내 문장·켠 교재)과 늘 길이 달라(outSame) 미리 띄운 판을 못 쓰고 구글 새 판을 통째로 받았다.
       이제 같은 판(주소 bookBase) 또는 같은 교재(bookBook — 다른 회차)의 판이 떠 있고(숨긴 판 포함) 그 판이 정적 판이면 그 길을 따른다.
       ponytail: 그런 판이 이미 쫓겨났으면 종전 지금 길 — 홈 out:1 기억(outSeen)까지 보려면 그때 넓힌다.
       ⛔ 길만 정한다 — 정적 판을 실제로 여는지는 종전대로 outWant(서버 스위치 opts.out · 물러남 기억)가 다시 본다. 아무것도 모르면 false(종전 그대로 지금 길). */
    function bookOutLike(href) {
      var src = opts.bookSrc(href), b, i, q;
      if (!src) return false;
      b = bookBook(src);
      var same = function (x) { return bookBase(x) === bookBase(src) || (!!b && bookBook(x) === b); };
      for (i = 0; i < books.length; i++) { q = books[i]; if (q && !q.gone && q.out && same(q.src)) return true; }
      return false;
    }
    /* home === true = 홈에서 온 openBook — 📖 같은 주소·할 줄 아는 판(bookLike)이 없고 판(bookBoard)이 있으면 새 판 대신 갈아 끼운다(아래 「교재 판 한 장」).
       ⛔ 판 안에서 온 openBook(⭐ → 「교재에서 보기」 · 판 안 링크)은 종전 새 판(창 B안 앞 판 0초). */
    function bookOpen(href, left, bm, br, home, cf, out) {   // ⚠️ 칸 값 m·r 은 이 안의 지역 m(bookView 말)과 겹쳐 bm·br 로 받는다 · cf = 📖 ☁️ 홈이 실은 사본 힌트(홈 openBook 만) · out = 🌤 홈이 out:1 로 연 교재(위 outOk)
      var src = opts.bookSrc(href), b;
      if (!src) return;
      var fl = !outWant(src, out);   // 🧺 지금 길로 여는 교재 — 이 기기 정적 판 저장소에 남은 쓰기를 숨긴 판으로 한 번 넘겨준다(아래 bookFlushSoon · 보이는 판이 뜬 뒤)
      if (out) { outSeen[src] = 1; if (preH && opts.bookSrc(preH) === src) preWrite(); }   // 🌤 기억한 첫 교재가 켠 교재였다 — o:1(아래 preEarly)
      var a = bookAsk(src), p = bookFind(src), m = { onf: 'bookView' };
      if (p && !outSame(p, src, out)) { bookRetire(p); p = null; }   // 🌤 길이 다른 판 — 자격 내리고 그 길 새 판: 정적 판 + out 없는 누름(검토 고침 2 — 서버 스위치를 끈 뒤 낡은 o:1 기억) · 지금 길 판 + out:1 누름(T7 F2 — out 모르는 옛 홈 미리 받기 · o 없는 기억)
      p = p || bookLike(src, a, out);   // 📖 view·line 만 다른 판이 할 줄 알면 그 판(위 bookLike) — 갈아 끼우기보다 **먼저**(0초 길)
      if (!p && home && (b = bookBoardFor(src, out))) { bookSwapTo(b, src, left, bm, br, cf); if (fl) bookFlushSoon(b, src); rsMark(bookShown(), href, out); return; }
      p = p || bookMake(src, false, out, cf);
      bookShow(p, left, bm, br);   // 🔐 못 연 판이면 bookShow 가 새 판으로 바꾼다 — 새 판은 노크 전이라 아래 bookCan 이 거짓(말 안 보냄)
      if (fl) bookFlushSoon(bookShown(), src);
      if (a.view) { if (bookTabOf(p, a.view)) m.tab = a.view; else m.view = a.view; }   // ⭐ 내 문장 드라마 칸은 tab 칸으로(위 bookTabOf)
      if (a.line) m.line = a.line;
      if (bookCan(p, a)) { try { p.win.postMessage(m, p.origin); } catch (e) {} }   // 보인다(bookPark) 다음에 — 페이지가 「보임」 손질 뒤 연다
      rsMark(bookShown(), href, out);
    }
    /* ═══ 🔄 새로고침 = 열린 창 그대로(Peter 2026-10-24 「새로고침하면 열려 있는 창 그대로 · 모바일·컴퓨터·태블릿」) ═══
       보이는 판의 연 주소(href · 자리 left·m·r · 길 out)와 교재가 알린 상태(bookState — 회차 · 굴린 자리 · 옆 창)를 **이 탭에만**(sessionStorage) 적는다.
       다시 읽히면(새로고침 · 당겨서 새로고침 reload) 그 주소로 다시 열고, 교재가 노크하면 bookRestore 로 상태를 돌려준다. 닫으면(bookHide) 지운다.
       ⛔ 상태는 2KB 안 JSON 사본만(기록 칸과 같은 거르개 histSmall) · 12시간 넘은 기억은 버린다 · 다른 탭엔 안 간다(sessionStorage). */
    /* 🪟·🔐 창·학생마다(2026-11-11 Peter 「남은 것 하나도 빠짐없이」 · ⚠️ 쌍둥이: teacher/index.html rsWin · idNow) — 기억은 같은 탭 sessionStorage 라
       ① 같은 탭에서 다른 학생 링크로 넘어오면(토큰 바뀜 · 형제 둘 · 선생님이 링크 시험) 앞 학생이 연 교재가 새 학생 토큰으로 되살아났다 → 적을 때 토큰 지문(e)을 같이 · 다르거나 모르면 버린다(토큰은 안 적는다).
       ② 홈 ↔ 주소로 연 교재(짧은 주소 · ?fileId= · mode=…)를 같은 탭에서 오가면 한 열쇠를 나눠 써 서로의 판을 열었다 → 홈 아닌 창(opts.home === false)은 열쇠 끝에 그 주소 지문. */
    function rsFp(x) { return 'k' + fp(x); }   // 한 벌 = 위 fp
    var RS_KEY = 'onfOpenBook' + (opts.home === false ? '.w.' + rsFp(String((global.location && global.location.pathname + global.location.search) || '')) : ''), RS_MS = 12 * 3600 * 1000, RS_E = rsFp(String(opts.tok || ''));
    rlLost(RS_KEY);   // 🔭 위 rlLost — 판을 연 채 표시 없이 다시 떴나(선생님 껍데기와 한 벌)
    /* 홈 탭도 같다(Peter 2026-10-24 「탭을 고르고 새로고침하면 무조건 홈」) — 홈이 탭을 바꿀 때 homeTab 으로 알리면 이 탭에 적고, 다시 읽히면 홈의 첫 노크(bookHello)에 돌려준다.
       ⛔ 돌려줄 값은 **읽힐 때 한 번** 잡아 둔다(TAB0) — 홈이 뜨자마자 처음 그린 탭(오늘)을 먼저 알리면 적힌 값이 그걸로 덮인다. */
    var TAB_KEY = 'onfHomeTab', TAB0 = (function () { try { return global.sessionStorage.getItem(TAB_KEY) || ''; } catch (e) { return ''; } })();
    function rsMark(p, href, out) { if (!p) return; p.href = href; p.hout = out ? 1 : 0; rsH[p.key] = { h: href, o: p.hout }; rsSave(p); }
    /* 🔙 판 사슬(2026-11-11 Peter 「뒤로는 켠 순서 역순으로 하나씩」 · ⚠️ 쌍둥이: teacher/index.html rsLow — 정본 주석은 그쪽) — 보이는 판 밑 판들(u · 아래 것부터 · 상한 BOOK_MAX-1)도 적는다.
       차례 = 기록 칸 그대로(rsRun) · 주소 = 그 판 번호로 연 링크(rsH) · b = 내 back 이 바로 밑 판. 맨 위가 이 판 줄이 아니면 앞서 적은 사슬(p.rsU) 그대로. */
    var rsH = {};
    function rsLow(p) {
      var run = rsRun.slice(0, histRun()), ks = [], ps, u = [], i;
      if (!run.length || run[run.length - 1] !== p.key) return null;
      for (i = 0; i < run.length; i++) if (run[i] && run[i] !== ks[ks.length - 1]) ks.push(run[i]);
      ks.pop(); ks = ks.slice(-(BOOK_MAX - 1));
      while (ks.some(function (k) { return !rsH[k]; })) ks.shift();
      ps = ks.map(function (k) { return bookFind(bookSrcs[k - 1]); });
      ks.forEach(function (k, j) { u.push({ h: rsH[k].h, o: rsH[k].o || 0, st: (ps[j] && ps[j].st) || null, b: j && ps[j] && ps[j].back && ps[j].back === ps[j - 1] ? 1 : 0 }); });
      return { u: u, b: ps.length && p.back && p.back === ps[ps.length - 1] ? 1 : 0 };
    }
    function rsSave(p) {
      var k = p && (rsH[p.key] || (p.href ? { h: p.href, o: p.hout || 0 } : null)), lw;
      if (!k) return;
      lw = rsLow(p); if (lw) p.rsU = lw;
      try { global.sessionStorage.setItem(RS_KEY, JSON.stringify({ h: k.h, l: p.left, m: p.m, r: p.r, o: k.o || 0, st: p.st || null, u: p.rsU ? p.rsU.u : [], b: p.rsU ? p.rsU.b : 0, e: RS_E, at: Date.now() })); } catch (e) {}
    }
    function rsSaveNow() { var p = bookShown(); if (p) rsSave(p); }
    function rsDrop() { try { global.sessionStorage.removeItem(RS_KEY); } catch (e) {} }
    function rsTell(p) { if (!p || !p.rs || !p.win) return; var st = p.rs; p.rs = null; try { p.win.postMessage({ onf: 'bookRestore', st: st }, p.origin); } catch (e) {} }
    /* 🔄 2차(Peter 2026-11-08 「새로 고침 빨리」) — 되살릴 주소를 교재가 알린 회차(st.sheet)로 고친다 → 첫 받기부터 그 회차(종전: 연 회차를 먼저 그리고 bookRestore 로 한 번 더 받아 회차가 튀었다).
       slug 주소 = 경로의 -eN-(서버가 slug 로 회차를 고른다) · fileId 주소 = sheetName · 줄(line)·바로 열기(view)는 연 회차 몫이라 뺀다 · 회차 없음·모르는 꼴·이미 같으면 그대로(교재가 종전대로 옮긴다). */
    function rsHref(h, sn) {
      try {
        var u = new URL(h, (global.location && global.location.href) || undefined), m = /^[Ee](\d+)/.exec(sn || ''), p;
        if (!sn) return h;   // 내 문장 판은 회차를 안 알린다(sheet '')
        if (u.searchParams.get('fileId')) { if (u.searchParams.get('sheetName') === sn) return h; u.searchParams.set('sheetName', sn); }
        else { if (!m) return h; p = u.pathname.replace(/-e\d+-(?=[a-z0-9]+\/?$)/i, '-e' + Number(m[1]) + '-'); if (p === u.pathname) return h; u.pathname = p; }
        u.searchParams.delete('line'); u.searchParams.delete('view');   // 줄·바로 열기(🗂️ 카드 view=cards)는 연 회차 몫 — 떠 있던 창은 교재가 st.win 으로 되살린다
        return u.toString();
      } catch (e) { return h; }
    }
    /** 🔄 교재가 상태를 알린 기억이면(st 있음) 주소의 한 번 쓰는 말(줄 line · 바로 열기 view)을 뺀다 — 굴린 자리·떠 있던 창은 교재가 st 로 되살린다
     *  (종전: 닫은 🗂️ 카드가 새로 고침마다 view=cards 로 다시 열리고 · line 건너뛰기가 되살린 굴림과 다퉜다 · 2차 재검토). 상태 없는 옛 기억은 그대로. */
    function rsOnce(h, st) { if (!st || typeof st !== 'object') return h; try { var u = new URL(h, (global.location && global.location.href) || undefined); if (!u.searchParams.has('line') && !u.searchParams.has('view')) return h; u.searchParams.delete('line'); u.searchParams.delete('view'); return u.toString(); } catch (e) { return h; } }   // ⚠️ 쌍둥이: teacher/index.html rsOnce
    function rsBoot() {
      var v = null;
      try { v = JSON.parse(global.sessionStorage.getItem(RS_KEY) || 'null'); } catch (e) { v = null; }
      if (!v || typeof v.h !== 'string' || !(Date.now() - Number(v.at) < RS_MS)) return;
      if (v.e !== RS_E) { rsDrop(); return; }   // 🔐 다른 학생 토큰·모름(옛 기억 e 없음) — 앞 학생 교재를 안 연다(위 RS_E)
      var low = null;   // 🔙 밑 판 사슬(위 rsLow) — 아래 것부터 숨긴 판으로 · 그 칸을 차례로 민다
      (Array.isArray(v.u) ? v.u.slice(-(bookMax() - 1)) : []).forEach(function (x) { low = rsLowOpen(x, low); });
      bookOpen(rsOne(v), typeof v.l === 'number' ? v.l : undefined, v.m, v.r, true, null, v.o === 1);   // ⚠️ 쌍둥이: teacher/index.html rsHref
      var p = bookShown(); if (!p) return;
      rsHoldOn();   // 🔄 방금 민 판 칸을 홈이 되살리기 끝낼 때까지 붙잡는다(위 rsHoldOn · 검토 2026-11-12)
      if (v.b === 1 && low && low !== p && !phone()) p.back = low;   // 🅱 앞 판 규칙 그대로(✕ 한 단계)
      p.st = v.st && typeof v.st === 'object' ? v.st : null; p.rs = p.st; rsTell(p);   // 노크 전이면 노크 때(bookHi) 보낸다
      rsSave(p);   // 위 bookOpen(rsMark)이 상태·back 없이 덮어썼다(⚠️ 쌍둥이: teacher rsBoot)
    }
    function rsOne(x) { return rsOnce(rsHref(x.h, x.st && typeof x.st.sheet === 'string' ? x.st.sheet : ''), x.st); }
    /** 밑 판 하나 — 숨긴 판(park=1 · bookPre 와 같은 길)으로 만들고 그 판 칸·물음 칸을 민다(뒤로가 이 판을 보인다 = bookPop) · 꼴이 틀리면 건너뛴다(⚠️ 쌍둥이: teacher rsLowOpen) */
    function rsLowOpen(x, below) {
      if (!x || typeof x.h !== 'string') return below;
      var h = rsOne(x), src = opts.bookSrc(h), p;
      if (!src) return below;
      p = bookFind(src) || bookMake(src, true, x.o === 1, null);
      p.href = h; p.hout = x.o === 1 ? 1 : 0; rsH[p.key] = { h: h, o: p.hout };
      p.st = x.st && typeof x.st === 'object' && histSmall(x.st) ? x.st : null; p.rs = p.st;
      if (x.b === 1 && below && below !== p && !phone()) p.back = below;
      histBook(p); histGuard(p);
      return p;
    }
    /* 판이 n 개를 넘으면 가장 오래 안 쓴 **숨긴** 판부터 지운다 — 보이는 판·📖 판(bookBoard)·📖 노크 전 판 후보(bookCand)은 안 건드린다 · ⭐ 내 문장 판은 정적 판이 있는 넓은 화면에서만 맨 나중(아래 pin · [복습 시작] 0초)(books 는 오래 안 쓴 것이 앞). */
    /* ⛔ 자격 내린 판(gone — 늙음·stale·답 없음)은 **세지도 지우지도 않는다**(2단계 반박 🟠 2026-10-17) — 맺음(안 보낸 칸·실패 카드·오프라인 백업)이 끝나기 전에 지우면 그 글이 사라진다 · 30분 지우기(bookIdle)가 치운다. */
    /* 🏷 판 몫 — 비키기 한 지붕(2026-11-16 Peter 「학생 껍데기도 몫 방식으로」 · ⚠️ 쌍둥이: teacher/index.html BOOK_PRI·bookRank·bookRoom 이 정본 주석).
       종전엔 「가장 오래 안 쓴 숨긴 판」 + ⭐ 예외(pin) 하나였다 → 판이 찬 뒤 다른 교재를 누르면 첫 교재가 밀려 ⭐ 안 「교재에서 보기」가 새 판이었다(SF1).
       몫: 홈 bookWarm{pri} — list 0(다음 회차·둘째 교재) · focus 4(첫 교재·⭐) · 사람이 본 판 seen 1 · 보이는 판의 앞 판 사슬 5. 미리 띄우기는 제 몫 이하만 비키고 자리 없으면 안 띄운다.
       사람이 누른 열기(pri 없음)는 무엇이든 비킨다 — 낮은 몫 → 오래 안 쓴 것 차례. pin(정적 판 있는 넓은 화면 · ⭐ 맨 나중)은 몫 없는 판에만 덧붙인다(몫 없는 옛 홈 = 종전 차례).
       ⛔ 새 미리 띄우기는 몫을 고르고 test/book-panel.test.js 「학생 흐름 표」(SF~)에 한 줄 더한다. */
    /* ⛔ 자격 내린 판(gone — 늙음·stale·답 없음)은 **세지도 지우지도 않는다**(2단계 반박 🟠 2026-10-17) — 맺음(안 보낸 칸·실패 카드·오프라인 백업)이 끝나기 전에 지우면 그 글이 사라진다 · 30분 지우기(bookIdle)가 치운다. */
    var BOOK_PRI = { list: 0, seen: 1, intent: 2, now: 3, focus: 4 };
    function bookRank(q, cur, pin) { if (cur && bookOpener(cur, q)) return 5; var r = q.pri || 0; return pin && bookMine(q.src) && r < BOOK_PRI.intent ? r + 2 : r; }   // pin = ⭐ 은 몫 없는 판 중 맨 나중(종전 두 바퀴와 같은 차례)
    function bookRoom(n, pri) {
      var bd = bookBoard(false) || bookBoard(true), cur = bookShown(), pin = !phone() && books.some(function (x) { return x.out && !x.gone; }), c = 0, i, q, best;   // 🌤 pin = 정적 판이 있는 넓은 화면만(통제자 판정 2026-10-24)
      if (typeof pri !== 'number') pri = Infinity;
      for (i = 0; i < books.length; i++) if (!books[i].gone) c++;
      while (c > n) {
        best = null;
        for (i = 0; i < books.length; i++) { q = books[i]; if (q.parked && q !== bd && !q.gone && !bookCand(q) && bookRank(q, cur, pin) <= pri && (!best || bookRank(q, cur, pin) < bookRank(best, cur, pin))) best = q; }
        if (!best) return false;
        bookDrop(best); c--;
      }
      return true;
    }
    function bookPre(href, left, m, r, out, cf, pri) {   // cf = 홈 사본 힌트(없으면 bookMake 가 /who · bookCfFor) · pri = 🏷 몫 이름(위 BOOK_PRI)
      var src = opts.bookSrc(href), b, ex, pr = BOOK_PRI[pri] || 0;
      if (!src) return;
      ex = bookFind(src) || books.filter(function (q) { return !q.gone && !q.sw && bookBase(q.src) === bookBase(src) && outSame(q, src, out); })[0];   // 🏷 줄·보기 칸만 다른 판도 같은 판(구멍 검수 SF8 — 같은 교재 판 둘)
      if (ex) { if (pr > (ex.pri || 0)) ex.pri = pr; if (ex.parked) bookPlace(ex, left, m, r); return; }   // 🏷 높은 몫으로 또 부르면 몫만 올린다   // 🚀 이미 있는 숨긴 판(미리 띄운 판 · 자리값 없이 만든 것)에 홈이 잰 자리를 단다(반박 🟡2 — 보일 때 폭이 바뀌어 다시 그리던 것)
      b = bookBoardFor(src, out);
      if (b) { bookFetch(b, src); return; }   // 📖 판이 값만 받아 둔다(새 판 0 · 접속 표시 0 · 판이 차례를 맡는다)
      /* 🌤 둘째 교재 고침(2026-10-24 · 검토 고침 1 의 「버림」을 걷음) — 첫 교재가 정적 판이면 안 켠 교재 몫 판이 따로 있어야 한다(정적 판은 판으로 안 쓴다 · I1).
         첫 지금 길 미리 받기(다음 회차든 둘째 교재든)가 숨긴 지금 길 판 하나를 띄우고 나머지는 그 뒤 줄 → 노크하면 값만 받는다(아래 bookCand · bookHi) →
         판 [정적 첫 교재, 지금 길 판, ⭐ 내 문장] = BOOK_MAX 3 · 둘째 교재 누름 = 갈아 끼우기(≈1~2초 · 버리던 땐 새 판 ≈5초). 정적 판이 없는 학생은 이 길이 종전 그대로다.
         ⛔ 정적 판이 든 **그 교재**의 다른 회차(다음 회차)는 안 띄운다(통제자 판정 2026-10-24) — 정적 판이 Worker 사본으로 회차를 ≈0.1~0.2초에 바꾼다 · 띄우면 헛 GAS(홈도 안 보낸다 · 이건 옛 홈 몫). */
      if (!outWant(src, out) && bookBook(src) && books.some(function (q) { return q.out && !q.gone && bookBook(q.src) === bookBook(src); })) return;
      if (!bookMine(src) && !outWant(src, out) && books.some(function (q) { return bookCand(q) && !q.out; })) { if (bookQ.length < BOOK_Q_MAX && bookQ.indexOf(src) < 0) bookQ.push(src); return; }   // 📖 곧 판이 될 판이 노크 전 — 줄에 세운다(아래 bookCand) · 🌤 정적 판 후보 뒤엔 안 선다(그 판엔 흘리지 않는다 — 바로 지금 길 숨긴 판)
      //   ⚠️ 선생님 껍데기의 D1(폰은 미리 판 없음)은 안 가져온다 — 학생 폰은 숨긴 미리 판 하나가 종전 그대로다(설계 §7.2 · 그 판이 곧 판이 된다)
      if (!bookRoom(bookMax() - 1, pri ? pr : BOOK_PRI.now) && pr < BOOK_PRI.focus) return;   // 🏷 몫 없는 옛 홈은 종전처럼 본 판까지 비킨다(SF6) · focus(첫 교재·⭐)는 자리를 못 내도 띄운다(종전처럼 · SF7)   // 자리가 차면 몫 낮은 → 오래 안 쓴 숨긴 판을 비킨다(2026-10-14 Peter 「미리 띄우는 교재 셋」 · 📱 폰은 자리 2) · 🏷 내 몫 이하로 자리를 못 내면 안 띄운다
      var np = bookMake(src, true, out, cf); np.home = true; np.pri = pr;   // 📖 홈이 미리 띄운 판 — 노크하면 판이 된다
      bookPlace(np, left, m, r);
    }
    /* ═══ 📖 교재 판 한 장 2단계(학생 · 2026-10-17 · 설계 ONF_SlackBot docs/2026-10-15-교재판-한장-설계.md §5.2 · §7.2 갈래 표 4) ═══
       ⚠️ 쌍둥이: teacher/index.html 「📖 교재 판 한 장 1d」 블록이 정본이다 — 같은 반박 검토 교훈(stale·14초는 자격만 내림 · 진 번호 시한 걷기 · 실패면 주소 되돌리고 새 판 · 2시간 숨긴 판은 보일 때 새로 ·
          노크 전 판 줄 · bookRoom 이 후보를 안 지움)을 그대로 옮겼다 · 까닭 주석은 거기. 판 쪽 약속은 Ownify ONF_Share_WebApp_Html onfBookSwap.
       홈에서 연 판 하나(판)가 다른 교재로 **갈아 끼운다** — 새 판(GAS doGet ≈5초) 대신 판이 값만 받아 표를 바꾼다(받아 둔 값 ≤0.5초 · 서버 ≈2.5~3.2초).
       학생만의 점: ① (2026-11-16 부터 선생님 껍데기도 같다 — teacher/index.html bookLike) view·line 만 다른 주소는 bookLike → bookView 를 먼저(위 bookOpen) ② 폰도 숨긴 미리 판 하나는 종전(위 bookPre) ③ 2시간 나이는 판 자격 있는 판만(⭐ 내 문장 판은 종전 — bookAged).
         ④ 판 = **홈에서 연 판(home)** — 선생님 껍데기는 back === null **또는 home**(2026-11-16 · ⭐ 「교재에서 보기」가 bookLike 로 판을 다시 보이게 되어 같은 함정). 학생은 ⭐ 판 안 「교재에서 보기」가 bookLike 로 판을 그대로 다시 보이며 back = ⭐ 를 단다(✕ = ⭐ 0초 · 종전 앞 판 규칙) —
            back 으로 보면 판이 자격을 잃어 다음 홈 [열기]가 새 판이 되고 판 셋 넘침이 그 판(안 보낸 글)을 쫓아냈다(크롬 실측 2026-10-17). 판 안에서 처음 연 판은 home 이 없어 종전대로 판이 아니다.
       ⛔ 학생 토큰은 판 주소(src — 판의 fetch 주소)에만 있다. 기록 칸엔 판 번호(key)뿐이다(histBook). */
    function bookBoard(o) {   // 🌤 o = 정적 판(p.out) 쪽 판 · 아니면 지금 길 판 — 정적 판이 없는 학생은 bookBoard(false) 가 종전 판 그대로
      var b = null, p, i;
      if (!BOOK_SW) return null;
      for (i = 0; i < books.length; i++) { p = books[i]; if (p.swap && p.win && p.home && !!p.out === !!o) { if (!p.parked) return p; b = p; } }
      return b;
    }
    function bookBoardFor(src, out) { var b = bookMine(src) ? null : bookBoard(false); return b && outSame(b, src, out) ? b : null; }   // 🌤 길이 다른 판엔 안 끼운다(위 outSame) · 정적 판(p.out)엔 아예 안 끼운다(2026-10-24 최종 검토 — 그 판 다리는 첫 교재에 묶여 O.boot 가 바로 fail → 지금 길 새 판 ≈5초로 물러났다 · out:1 누름은 새 정적 판이 사본 겨루기로 더 빠르다)   // ⭐ 내 문장 주소는 교재 판에 안 끼운다(설계 §5.4 — 내 문장 판은 따로)
    function bookFetch(b, src) { try { b.win.postMessage({ onf: 'bookFetch', src: src }, b.origin); } catch (e) {} }
    /* 노크 전 판 후보 = 홈에서 연·미리 띄운 판(home) · 아직 노크 전(!win) · 내 문장 아님 · 만든 지 1분 안. 있으면 미리(교재) 주소는 줄에 선다 — 학생 홈은 2초 뒤 넷을 한꺼번에 보낸다(첫 교재 판은 그때 노크 전).
       그 판이 swap:1 로 노크해 판이 되면 줄을 bookFetch 로 흘린다(아래 bookHi) · swap 없이 끝나면 안 흘린다. ponytail: 1분 = 노크 기다림 짐작(선생님 껍데기와 같다). */
    function bookCand(p) { return BOOK_SW && p.home && !p.win && !bookMine(p.src) && Date.now() - p.born < BOOK_HI_MS; }
    function bookAged(p) { return BOOK_SW && p.home && p.swap && p.parked && Date.now() - p.born > BOOK_AGE_MS; }   // 홈 판만(판 안에서 연 판은 30분 지우기가 있어 종전 · 2단계 반박 🟡)
    /* 📖 ☁️ 사본 힌트 꼴(2026-10-21 · ⚠️ 쌍둥이: teacher/index.html bookCfOk 가 정본 · 판 쪽 Ownify onfSwapCfHint 가 같은 꼴을 다시 본다) — 맞으면 세 칸 그대로 · 틀리면 뺀다 */
    /** 📖 판 사본 힌트 한 지붕(2026-10-30 · 밖으로 4-③-4b-2 라이브 「홈에서 미리 띄운 숨긴 교재는 cf 가 없어 Worker boot 0 · 다리 2.9~4.3초」).
        given = 홈이 실은 힌트(openBook·bookWarm — 홈 onfSwapCfOf) → 그것 · 없으면 /who(교재 하나 · 링크 직행과 같은 askWho) → Promise(cf | null).
        물을 수 없는 주소(내 문장·덱·선생님 · 토큰 없음)는 null(곧장 · 종전 그대로 cf 없음). q = 이미 뽑은 /who 몸통(링크 직행). */
    function bookCfFor(src, given, q) {
      var c = bookCfOk(given);
      if (c) return Promise.resolve(c);
      q = q || whoAsk(src);
      if (!q || !opts.tok) return null;
      return askWho(opts.tok, q).then(function (a) { return a && a.cf ? bookCfOk(a.cf) : null; });
    }
    function bookSwapTo(p, src, left, m, r, cf) {
      var id = ++bookSwapN, sw, i, msg = { onf: 'bookSwap', id: id, src: src, cur: p.real }, c = bookCfOk(cf);
      if (p.sw) clearTimeout(p.sw.tm);
      p.ask[id] = src;
      if (c) msg.cf = c;
      try { p.win.postMessage(msg, p.origin); } catch (e) {}   // cur = 판이 지금 든 주소 — 판이 떠나기 전 지금 표를 그 열쇠로 담는다(Ownify onfBootsKeep · A→B→A 의 A 가 서버를 안 기다린다)
      sw = p.sw = { id: id, src: src, left: left, m: m, r: r, t0: Date.now(), tm: 0 };
      sw.tm = setTimeout(function () { if (p.sw === sw) bookSwapEnd(p, sw, false, 'time', ''); }, BOOK_SWAP_MS);
      p.src = src; p.key = bookKey(src);
      for (i = 0; i < books.length; i++) if (books[i].back === p) books[i].back = null;   // 그 판은 이제 다른 교재다
      bookShow(p, left, m, r);
    }
    function bookSwapped(p, d) {   // 판의 답 — 이 판에 보낸 번호만
      var src = p.ask[d.id];
      if (typeof src !== 'string') return;
      delete p.ask[d.id];
      if (d.ok === true && p.sw && !p.gone) p.real = src;   // 📖 ☁️ 반박: 마지막 갈아 끼우기가 끝나(주소 되돌림 · 자격 내림) 뒤 늦은 ok 는 주소를 안 바꾼다 — 기다리는 동안 온 것만 real
      if (p.sw && p.sw.id === d.id && typeof d.vis === 'number' && isFinite(d.vis) && d.vis >= 0) p.sw.vis = Math.round(d.vis);
      if (p.sw && p.sw.id === d.id) bookSwapEnd(p, p.sw, d.ok === true, String(d.why || 'fail'), d.from);
    }
    function bookSwapEnd(p, sw, ok, why, from) {
      var shown = !p.parked;
      clearTimeout(sw.tm); p.sw = null;
      bookPerf(sw, ok ? String(from || '') : 'new', ok ? '' : why);
      if (ok) return;
      p.src = p.real; p.key = bookKey(p.real);
      if (why === 'stale' || why === 'time') bookRetire(p);   // ⛔ 지우지 않는다 — 안 보낸 글·저장 중일 수 있다
      if (shown) { var np = bookMake(sw.src, false); np.home = true; bookShow(np, sw.left, sw.m, sw.r); }   // 종전 길 그대로(판은 숨김 — bookShow 가 숨긴다) · 그 사이 사람이 닫았으면 안 띄운다 · 홈에서 연 것이라 다음 판
    }
    function bookRetire(p) { p.swap = false; p.gone = true; if (p.parked) bookPark(p, true); }   // 판 자격만 내린다 — 액자는 안 지운다 · 숨긴 판이면 30분 시계를 다시 건다
    function bookPerf(sw, from, why) {   // perf=1 — 「판 갈아 끼움 Nms(받아 둔 값|서버)」 · 물러남은 from:'new'(why) · 콘솔 한 줄 + 홈에 bookPerf(모르는 홈은 버린다)
      if (!BOOK_PERF) return;
      var ms = Date.now() - sw.t0;
      try { console.log('[onf 속도] 판 갈아 끼움 ' + ms + 'ms(' + (from === 'cache' ? '받아 둔 값' : from === 'server' ? '서버' : from === 'cf' ? '사본 · 보임 ' + sw.vis + 'ms' : '물러남 → 새 판 · ' + why) + ')'); } catch (e) {}
      var pm = { onf: 'bookPerf', ms: ms, from: from, why: why };
      if (typeof sw.vis === 'number') pm.vis = sw.vis;   // 📖 ☁️ 사본으로 보인 ms
      if (bookHome && bookHomeOrigin) { try { bookHome.postMessage(pm, bookHomeOrigin); } catch (e2) {} }
    }
    /* 닫으면(숨기면) 판을 연 홈에 「닫혔다」를 알린다(2026-10-12) — 홈이 교재 카드 「% 채움」을 다시 읽는다(교재에서 쓴 만큼).
       ⚠️ 받는 곳 = openBook 을 보낸 그 창 · 그 출처(위 자물쇠를 지난 googleusercontent) — '*' 금지. 옛 홈은 이 말을 모르니 그냥 버린다. */
    function bookHide() {
      var p = bookShown();
      if (!p) return false;
      rsDrop();   // 🔄 닫았다 — 새로고침해도 다시 안 연다
      bookPark(p, true);
      if (bookHome && bookHomeOrigin) { try { bookHome.postMessage({ onf: 'bookClosed' }, bookHomeOrigin); } catch (e) {} }
      sync();
      return true;
    }
    /* ✕·Esc·홈 링크·홈 탭 바꿈 — 숨기고, 📱 맨 위에 판 칸 줄이 있으면 걷는다(뒤로로 닫은 것과 같은 기록 · 뒤따르는 popstate 는 숨길 판이 없어 알림만). PC 는 판 칸이 없다(폰에서 넓힌 창만).
       🅱 앞 판 규칙(2026-10-16 Peter 「B로 가자」 · 설계 4.4) — 판 안에서 연 판(교재 → ⭐ 내 문장)의 ✕·Esc 는 한 단계: 나를 열어 준 판(back)이 아직 살아 있으면 그 판을 보인다
       (숨긴 판 보이기 = CSS 한 번 · 0초 · 액자·src 그대로). 이미 지워졌으면(30분 안 씀 · 판 셋 넘침) 새로 안 받고 홈으로 — 기억된 판이라고 지우기(bookRoom·BOOK_IDLE_MS)에서 빼 주지 않는다(홈이 미리 띄운 판을 밀어내면 안 된다). 폰은 종전(판 칸 기록을 걷고 홈).
       「열어 준 판」은 한 줄로만 이어진다 — 판 안에서 q 를 열 때 q 가 이미 p 를 (몇 단계 거쳐서든) 열어 준 판이면(bookOpener) 앞으로 간 게 아니라 **돌아간 것**이라 q.back 을 안 바꾼다
       (교재 → 내 문장 → 「교재에서 보기」 → 교재 가 서로를 가리키면 ✕ 가 끝없이 돈다 · 한 단계 위(p.back === q)만 보면 교재 → E2 → 내 문장 → 교재 에서 고리가 생긴다).
       all === true 만 전부 닫기(교재 「홈」 bookClose{all:1} · 홈 메뉴 bookDismiss) — ⚠️ 엄격 비교: 못 연 판 안내의 [닫기] 가 이 함수를 onclick 으로 받아 이벤트가 인자로 온다. */
    function bookClose(all) {
      var cur = bookShown(), b = cur && cur.back;
      if (all !== true && !phone() && b && books.indexOf(b) >= 0) {   // left·m·r 없이 부르면 보이던 판 칸 값 그대로(위 bookShow)
        var own = bookOwner(histTop()) === cur.key ? histRun() - (cur.hb || 0) : 0;   // 🖥 이 판 칸만 걷는다 → popstate 의 bookPop 이 밑의 앞 판을 보인다(기록과 화면이 같은 차례 · 2026-10-24)
        if (own > 0) { try { history.go(-own); return; } catch (e) {} }
        bookShow(b); return;
      }
      if (!bookHide()) return;
      var r = histRun();
      if (r > 0) { try { history.go(-r); } catch (e) {} }
    }
    global.addEventListener('message', function (ev) {
      var p = null, i;
      try {
        if (!ev || !ev.data || !ev.source) return;
        for (i = 0; i < books.length && !p; i++) if (_fromOurFrame(ev.source, books[i].el)) p = books[i];
        if (!p) return;
        if (!isAppOrigin(ev.origin)) return;
      } catch (e) { return; }
      var d = ev.data;
      /* 교재의 노크 — 이 판의 교재 창·출처를 적고 지금 상태(숨김/보임)를 답한다. 출처는 hist 다리와 같은 모양으로 한 번 더 좁힌다(답의 targetOrigin 이 된다). */
      if (d.onf === 'bookHi') {
        if (!isAppOrigin(ev.origin)) return;
        p.win = ev.source; p.origin = ev.origin;
        p.views = typeof d.views === 'string' ? d.views.split(',') : [];   // 📖 할 줄 아는 view(위 bookLike) — 옛 교재는 안 싣는다 = 없음
        p.lg = d.lg === 1;   // 📱 「나갈까요?」 물음(bookLeaveAsk)을 알아듣는 교재(위 histGuard)
        if (p.rs && !p.parked) setTimeout(function () { rsTell(p); }, 0);   // 🔄 되살릴 상태 — 노크 답(bookTell 「보임」) 뒤에
        p.swap = d.swap === 1;   // 📖 swap:1 은 둘째 노크에 온다 — 첫 노크(없음)가 다시 오면 판이 다시 읽힌 것
        if (p.flushGo) p.flushGo();   // 🧺 보이는 판이 떴다 — 기다리던 넘겨주기(위 bookFlushSoon)
        if (p.real !== p.load || p.sw) { p.real = p.load; if (p.sw) bookSwapEnd(p, p.sw, false, 'fail', ''); p.src = p.load; p.key = bookKey(p.load); }   // 다시 읽힌 판 = 처음 주소
        bookTell(p);
        var bd = bookBoard(false), bq = bookQ;   // 📖 판이 생겼다 — 노크 전에 줄 선 미리 주소를 흘린다(위 bookCand)
        if (bd && bq.length) { bookQ = []; bq.forEach(function (x) { if (!bookFind(x)) bookFetch(bd, x); }); }   // 🌤 줄 선 주소는 지금 길 것뿐(위 bookPre) — 정적 판엔 안 흘린다
        return;
      }
      if (d.onf === 'outQueue') { if (p.out && ev.source === p.el.contentWindow && ev.origin === OUT_ORG) outPend(bookBase(p.real), d.n); return; }   // p.real = 판이 지금 든 교재(판 안 갈아 끼우기 뒤도)   // 🧺 정적 판의 기기 대기열 수(위 outPend) — 숨긴 판도
      if (d.onf === 'bookSwapped') { bookSwapped(p, d); return; }   // 📖 판의 답 — 숨긴 판도(답을 기다리는 사이 사람이 닫을 수 있다)
      if (d.onf === 'themeAsk') { themeAsk(ev); return; }   // 🌙 판 안 교재가 묻는다(2단계) — 숨긴 판도(보일 때 색이 맞게)
      /* 📱 판 안쪽 기록 다리(폰 · 위 bookHist — 숨긴 판의 노크도 받는다: 미리 띄운 판은 숨긴 채 뜬다) · 키보드 노크 = 이 판의 키보드 높이 받는 창(kbAt) */
      if (d.onf === 'hist') { bookHist(p, ev); return; }
      if (d.onf === 'frameHello') { p.kb = ev.source; lastH = -1; lastTop = -1; sync(); return; }
      if (d.onf === 'reload') { rsSaveNow(); reopen('pullbook'); global.location.reload(); return; }   // 🔄 교재의 당겨서 새로고침 — 숨긴 판도(당기는 사이 판이 숨어도 뗌은 그 판으로 간다 · ⚠️ 쌍둥이: teacher) · 기억은 보이는 판으로
      if (p.parked) return;                                 // ⛔ 숨긴 판은 닫기·전체·갈아 끼우기를 못 부른다
      if (d.onf === 'printTitle') { printTitle(d.t); return; }   // 📄 판 안 교재의 PDF 저장 이름(위 printTitle) — 보이는 판만
      if (d.onf === 'bookState') { if (histSmall(d.st)) { try { p.st = JSON.parse(JSON.stringify(d.st)); } catch (e) { return; } rsSave(p); } return; }   // 🔄 보이는 판의 지금 상태(위 rsSave)
      if (d.onf === 'bookLeaveKeep') { histGuard(p); try { p.win.postMessage({ onf: 'bookLeaveKept' }, p.origin); } catch (e) {} return; }   // 📱 「나갈까요?」 취소 — 물음 칸을 다시(되묻기가 떠 있는 채 · 위 histGuard) · 교재는 답을 받고 되묻기를 걷는다
      if (d.onf === 'bookClose') bookClose(d.all === 1);   // all:1 = 교재 머리줄 「홈」 — 앞 판 없이 전부 닫기
      else if (d.onf === 'bookFull') p.box.classList.toggle('full', !!d.on);
      /* 판 안에서 교재 ↔ ⭐ 내 문장을 오갈 때(2026-10-12) — 판만 바꾼다(홈째 넘어가면 「뒤로」에 홈을 다시 읽는다) · 10-13 부터 보이던 판은 숨기고 새 판(돌아가면 0초).
         ⚠️ 주소는 홈에서 온 것과 같은 거르개(opts.bookSrc)를 지난다 — 못 만들면 그대로 둔다. */
      else if (d.onf === 'openBook' && typeof d.href === 'string') {
        bookOpen(d.href, undefined, undefined, undefined, false, null, d.out === 1 || bookOutLike(d.href));   // 🌤 판 안 링크도 그 교재·내 문장의 길(정적 판)을 따른다(아래 bookOutLike)
        var q = bookShown();                                  // 🅱 앞 판 규칙(위 bookClose) — 새로 보이게 된 판 q 의 「나를 열어 준 판」을 p 로 · 돌아간 것이면 그대로 · 폰은 종전
        if (q && q !== p && !phone() && !bookOpener(p, q)) { q.back = p; rsSave(q); }   // 🔙 앞 판(b)도 기억에(위 bookOpen 의 rsMark 는 back 전이었다)
      }
    });
    global.addEventListener('keydown', function (e) { if (e.key === 'Escape') bookClose(false); });   // 껍데기에 초점이 있을 때만 닿는다(액자 안 키는 [✕]) · 보이는 판만(숨긴 판은 Esc 를 안 먹는다)

    /* 껍데기가 다시 읽힌 채 남은 표식만 지운다. ⚠️ `hideToken()`(index.html 이 mount 보다 먼저 부른다)의 `replaceState(null, …)` 가 **주소에 ?t= 가 있던 때**는 이미 state 를 null 로 만들었다 —
       그땐 아래가 할 일이 없고(표식이 없다), 표식이 남은 것은 ?t= 가 없는 다시 읽기(새로고침)뿐이다. 둘은 겹치지 않는다. url 인자를 안 주므로 hideToken 이 지운 주소를 되돌리지도 않는다. */
    try { if (history.state && (history.state.onfHist || history.state.onfBook)) history.replaceState(null, ''); } catch (e) {}

    /* 📱 폰 ↔ PC(폭이 바뀜 · 위 「폰 판」) — 모양(<html class="onf-ph">)·자리 수를 맞추고, 폰이 되면 보이는 판에 판 칸(뒤로 = 숨김). 옛 사파리는 addListener 뿐. */
    function bookMode() {
      try { document.documentElement.classList.toggle('onf-ph', phone()); } catch (e) {}
      var p = bookShown();
      if (p) histBook(p);
      bookRoom(bookMax());
      sync();
    }
    if (wideMq) {
      bookMode();
      try { wideMq.addEventListener('change', bookMode); } catch (e) { try { wideMq.addListener(bookMode); } catch (e2) {} }
    }

    if (global.visualViewport) {
      global.visualViewport.addEventListener('resize', sync);
      global.visualViewport.addEventListener('scroll', sync);
    }
    global.addEventListener('resize', sync);

    /* 🚀 첫 교재를 처음부터(2026-10-22 Peter 「홈 들어가자마자 교재를 딱 열면 로딩이 길다」) — 홈은 다 그린 **뒤** 2초에 첫 교재 bookWarm(panel:1)을 보낸다.
       그래서 들어가자마자 누르면 숨긴 판이 아직 없거나 받는 중이라 교재를 통째로 기다렸다(실측 학생 홈 뜨자마자 누름 4.5~5.4초 · 15초 뒤 누름 0.03초).
       → 이 기기에서 **지난번 첫 panel:1 주소**를 기억해 두고(preSave · 키 onfPreBook), 다음에 홈을 띄우는 **그 순간** 같은 숨긴 판을 띄운다(preEarly · bookPre).
         홈이 2초 뒤 같은 주소를 보내면 bookPre 가 이미 있는 판이라 버린다 · 회차가 바뀌었으면 그 주소는 노크 전 판 줄(bookCand)에 섰다가 판이 받아 둔다(종전 길 그대로).
       ⛔ 홈 주소로 열 때만(index.html 이 opts.preKey = 토큰 꼬리 해시를 넘길 때만) · 같은 학생(키)·같은 기기 꼴(폰/PC)·14일 안 · 교재 거르개(bookSrc)를 다시 지난다.
       ⚠️ 끄기: index.html PREBOOK_ON = false(모두) · 주소 prebook=0(이 기기 기억). 대가: 홈만 보고 교재를 안 여는 날은 GAS 교재 받기 한 번이 헛일(판은 30분 뒤 지운다). */
    function preSave(href) {
      if (!opts.preKey || preSaved) return;
      preSaved = true;
      /* 반박 검토 🟠1 — 홈의 오늘 첫 교재가 기억과 다르고(회차가 바뀜) 미리 띄운 판이 아직 노크 전이면 지운다:
         노크를 못 하는 판(옮긴·막힌 교재 · 못 연 판)이면 오늘 교재가 그 판 줄(bookCand → bookQ)에 섰다가 버려져 누를 때 통째로 기다렸다(종전 0.03초). 지우면 종전 길 그대로. */
      if (preP && !preP.win && books.indexOf(preP) >= 0 && preP.src !== opts.bookSrc(href)) bookDrop(preP);
      preP = null;
      preH = String(href).slice(0, 2000);
      preWrite();
    }
    /* 🌤 o:1 = 홈이 그 교재를 out:1 로 열었거나 미리 받았다(새 홈은 bookWarm 에도 싣는다 · 옛 홈은 누르기 전이든 뒤든 openBook 이 알려 준다) · 아니면 칸 없음(옛 꼴 그대로) */
    function preWrite() { try { global.localStorage.setItem(PRE_LS, JSON.stringify({ k: opts.preKey, h: preH, ph: phone() ? 1 : 0, t: Date.now(), o: outSeen[opts.bookSrc(preH)] ? 1 : undefined })); } catch (e) {} }
    function preEarly() {
      if (!opts.preKey || !opts.bookSrc) return;
      var v = null;
      try { v = JSON.parse(global.localStorage.getItem(PRE_LS) || 'null'); } catch (e) { v = null; }
      if (!v || v.k !== opts.preKey || typeof v.h !== 'string' || v.ph !== (phone() ? 1 : 0) || !(Date.now() - Number(v.t) < PRE_AGE_MS)) return;
      /* 🔄 바로 뒤 rsBoot 가 같은 교재를 (다른 회차로 고친 주소로) 다시 열면 숨긴 판을 또 띄우지 않는다 — 두 판이 한꺼번에 받았다(2026-11-08 2차 검토)
         밑 판 사슬(u)도 본다 · 사슬이 자리를 다 쓰면(맨 위 + 밑 판 + 미리 판 > 판 수) 안 띄운다 — 갓 띄운 미리 판은 bookRoom 이 못 비켜(bookCand) **밑 판**이 지워졌다
         (뒤로 = 없는 판 칸 · 검토 2026-11-12 vm 실측: PC 사슬 셋·폰 사슬 둘 · 같은 교재든 다른 교재든) */
      var rv = null; try { rv = JSON.parse(global.sessionStorage.getItem(RS_KEY) || 'null'); } catch (e) { rv = null; }
      if (rv && typeof rv.h === 'string' && Date.now() - Number(rv.at) < RS_MS && rv.e === RS_E) {
        var ru = (Array.isArray(rv.u) ? rv.u.slice(-(bookMax() - 1)) : []).filter(function (x) { return x && typeof x.h === 'string'; });
        if (ru.length + 2 > bookMax()) return;
        var pb = bookBook(opts.bookSrc(v.h) || '');
        if (pb && [rv].concat(ru).some(function (x) { return bookBook(opts.bookSrc(x.h) || '') === pb; })) return;
      }
      bookPre(v.h, undefined, undefined, undefined, v.o === 1, undefined, 'focus');   // 🌤 o 없는 옛 기억은 지금 길 · 🏷 기억한 첫 교재 = focus(홈 warmAt 첫 교재와 같은 몫)
      preP = bookFind(opts.bookSrc(v.h));   // 🚀 미리 띄운 판(위 preSave 가 오늘 주소와 견준다)
    }
    /* 🌤 밖으로 2(2026-10-24 · 판정 2·5) — 링크 직행 교재(fileId·slug)면 /who 를 WHO_MS 안 묻고 cf 가 오면 첫 판을 정적 판(openApp)으로.
       묻는 때만(아래 whoQ): 토큰 · 기기 out · 물러남 기억에 안 막힘 · ⭐ 내 문장(mode)·🗂️ 카드 덱(view) 아님 · ttok 아님 — 아니면 종전 그대로(요청·기다림 0).
       차가운 기기(onfOutUsed 없음·14일 넘음)도 묻는다 — 첫 판 hello 시한만 HOME_PAINT_MS_COLD(2026-11-01 · 종전엔 그 기기를 뺐다).
       안 뜨면(outFail·hello 없음) 같은 액자에 종전 openExec(여러 계정 우회·로고 신호 그대로) · 물러남 기억(위 fallBack 'book'). 정적 판은 src 의 embed 를 따른다(링크 직행 = 판 단추 없음 · boot.js). */
    function mainExec(navStart) { openExec(frameEl, src, opts.wait || null, null, true, opts.hooks || null, navStart === true); }
    function whoQ(s) {   // 🗂️ 덱 링크 직행도 정적 판(2026-11-29 · 위 whoAsk 머리말)
      try {
        var a = whoAsk(s);
        if (!a || !outOk(s)) return null;
        return a;   // ☁️ 차가운 기기(14일 안 정적 판을 안 쓴 기기 · 카톡 인앱 브라우저처럼 저장소가 따로인 곳)도 묻는다 — 첫 판 hello 시한만 HOME_PAINT_MS_COLD(홈 ③-3 과 같다 · 밖으로 5단계 ④ 2026-11-01). 종전엔 그 기기는 늘 구글 교재(4~6초).
      } catch (e) { return null; }
    }
    /* 🧺 첫 판 교재의 남은 쓰기 표시 열쇠 — 판과 같은 교재 주소(bookSrc 꼴 · bookBase)라야 다음에 지금 길 판으로 열 때 넘겨주기(flushWorth)가 찾는다(검토 고침 1).
       bookSrc 가 못 읽는 주소면 첫 판 주소 그대로(못 찾지만 해는 없다). */
    function mainBook(s) {
      try {
        var q = new URL(s).searchParams, g = q.get('slug'), u = new URL('/' + (q.get('fileId') || !g ? '' : g), 'https://class.ownify.co.kr');
        ['fileId', 'sheetName', 'mode', 'back', 'line', 'view'].forEach(function (k) { if (q.get(k)) u.searchParams.set(k, q.get(k)); });
        return bookBase((opts.bookSrc && opts.bookSrc(u.href)) || s);
      } catch (e) { return bookBase(s); }
    }
    /* 🌤 밖으로 3(2026-10-24 · 판정 R4·R10~R14·R18) — 켠 학생 홈: /home/get 과 정적 홈(ONF_OUT_HOME_URL)을 **같이** 시작한다.
       묻는 때만(homeQ): index.html 의 홈 표시(opts.home — PREBOOK 끔이면 preKey 가 비어 따로 받는다) · 토큰 · 기기 out ·
       홈 물러남 기억에 안 막힘(fallBlocked 'home' = onfOutFailHome — 교재 onfOutFail 과 따로: 홈이 물러나도 정적 교재는 그대로) — 아니면 종전 그대로(요청·기다림 0).
       · 안 쓴 기기(onfOutUsed 없음·14일 넘음 = cold · ③-3 2026-10-29)도 묻는다 — 첫 그림 시한만 HOME_PAINT_MS_COLD 5000.
       · 기록은 위 「물러남 기억 한 곳」(fallBack 'home') — 시한(hello 없음 'hello' · outBoot 뒤 그리기 'paint')은 slow(연속 1번째 0 · 쓴 기기든 cold 든 · 종전 coldMissKill 을 대신한다) ·
         그리기 전 outFail = 'fail-<why>'(mismatch 만 skip — 비용은 /home/get 한 번 · 그 밖 hard) · 그린 뒤 outFail = 'late-<why>'(notice = 끝난 학생 안내 · stale = 다리가 안 와 낡은 교재 — 데이터 상태라 skip · 그 밖 hard).
       · 답(d)이 와야 hello 에 outBoot{src, tok, d} · 답 없음 = 정적 손잡이를 **먼저** 걷고(end) 지금 길 — 'nodata' skip(정적 시계가 두 번째 물러남을 못 한다).
       · 로고 막 ok 와 onfOutUsed 는 homeDrawn 에(첫 hello 가 아니다) · 물러나면 죽은 정적 창(키보드·기록 다리·판을 연 홈)을 비운다 — 지금 길 노크가 다시 정한다.
       ⚠️ flushWorth 는 안 막는다 — 정적 홈은 교재 대기열을 안 든다(그래서 mainOut 을 안 쓴다). */
    var homeGone = false;   // homeGone = 정적 홈이 물러났다(위 홈 자물쇠가 그 창·그 출처 말을 버린다)
    function homeQ() { return !!(opts.home && opts.out && opts.tok) && !fallBlocked('home'); }
    function homeCold() { try { return !(Date.now() - Number(global.localStorage.getItem(OUT_USED) || 0) < OUT_USED_MS); } catch (e) { return true; } }   // 14일 안에 정적 판을 쓰지 않은 기기
    function mainHome() {
      var org = OUT_HOME_ORG, d = null, dAt = 0, drawn = false, done = false, pend = null, tm, hw = null, cold = homeCold(), paintMs = cold ? HOME_PAINT_MS_COLD : HOME_PAINT_MS;
      function end() { done = true; clearTimeout(tm); if (hw) hw(); global.removeEventListener('message', onMsg); }
      function back(why) {
        if (done) return;
        end();
        if (prevGo('home', why)) return mainHome();   // 🛟 위 「전 판으로 물러나기」 — 같은 액자에 전 판 홈(사본은 다시 묻는다 · ≈0.1초)
        homeGone = true;
        console.info('[onf] 정적 홈이 안 떴다 — 지금 길로 다시');
        fallBack('home', why);   // 🔁 위 물러남 기억(까닭별)
        appWin = null; histWin = null; histOrigin = ''; bookHome = null; bookHomeOrigin = '';
        mainExec(true);   // 정적 홈 이동이 아직 안 섰을 수 있다 — 「이동 중」으로 열어 load 가 올 때까지 정적 홈 말·옛 문서 말을 노크로 안 받는다(정적 홈이 커밋되면 자식 0 → 다시 연다)
      }
      function aged() {   // 답을 받은 뒤 흐른 시간만큼 칸 나이를 올린 사본(원본 d 는 안 건드린다) — 정적 홈이 몇 시간 뒤 다시 읽혀 hello 하면 낡은 나이가 새것처럼 가지 않게
        var el = Date.now() - dAt, pre = d.pre;
        if (!(el > 0) || !pre || typeof pre !== 'object') return d;
        var c = {}, np = {}, k, x, y;
        for (k in d) c[k] = d[k];
        for (k in pre) { x = pre[k]; if (x && typeof x === 'object' && typeof x.age === 'number') { y = {}; for (var f in x) y[f] = x[f]; y.age = x.age + el; np[k] = y; } else np[k] = x; }
        c.pre = np; return c;
      }
      function boot(w) {
        try { w.postMessage({ onf: 'outBoot', src: src, tok: opts.tok, d: aged() }, org); } catch (e) {}
        if (!drawn) { clearTimeout(tm); tm = setTimeout(function () { back('paint'); }, paintMs); }
      }
      function onMsg(ev) {
        if (done || !ev || !ev.data || ev.source !== frameEl.contentWindow || ev.origin !== org) return;   // 그 액자 창 · 정적 홈 출처만
        var k = ev.data.onf;
        if (k === 'outFail') return back((drawn ? 'late-' : 'fail-') + ev.data.why);   // 그리기 전 mismatch 만 skip(③-3 로더가 그리기 전에 대조 · 다음 열기에 다시) · 그린 뒤 mismatch(readCf 없는 학생의 boot 대조)는 종전대로 hard(사본이 굳은 학생이 열 때마다 깜빡이지 않게) — 표는 위 FALL_SKIP
        if (k === 'outHello') { clearTimeout(tm); if (hw) hw(); if (d) boot(ev.source); else pend = ev.source; return; }   // hello 마다(다시 읽힌 홈도 받게 · openApp 과 같다)
        if (k === 'homeDrawn' && d && !drawn) {
          drawn = true; clearTimeout(tm);
          try { global.localStorage.setItem(OUT_USED, String(Date.now())); } catch (eU) {}
          fallOk('home');   // 🔁 그렸다 = 연속 물러남 0
          try { if (opts.hooks && typeof opts.hooks.ok === 'function') opts.hooks.ok(); } catch (eH) {}
        }
      }
      global.addEventListener('message', onMsg);
      /* 🔁 답 없음이 느림·끊김(time·net)이면 한 번 더 — 시한 HOMEGET_RETRY_MS(2026-12-03 구글 비우기 D 준비: 11-29 밤 아이폰 blk:*:time 과 같은 때 nodata — 1.5초는 폰 망에 짧다).
         정적 홈은 그동안 그대로 뜨고(hello 는 pend 에 기다린다) · 두 번째도 없으면 지금 길(D 전까지 마지막 그물 · 기록 nodata-<까닭>). 데이터 상태(stale·none·ended·unknown)는 다시 물어도 같다 — 바로. */
      (function ask(n) {
        askHome(opts.tok, n ? HOMEGET_RETRY_MS : HOMEGET_MS).then(function (r) {
          if (done) return;
          if (!r.a && !n && (r.why === 'time' || r.why === 'net')) return ask(1);
          if (!r.a) return back('nodata-' + r.why);
          d = r.a; dAt = Date.now();
          if (pend) boot(pend);
        });
      })(0);
      hw = helloWait(frameEl, OUT_MS, function (k) { back(helloWhy(k)); });   // hello 없음 — 정적 홈이 안 실렸다(slow) · ⏳ 위 hello 시계
      var hu = outUrl('home');   // 🛟 전 판이면 /prev/home/
      try { if (frameEl.isConnected && frameEl.contentWindow) frameEl.contentWindow.location.replace(hu); else frameEl.src = hu; } catch (e) { frameEl.src = hu; }   // 📱 replace — openExec 끝 주석
    }
    var wq = whoQ(src);
    /* ⭐ 첫 판이 내 문장 주소(?mode=mine · 학생 토큰)면 판(bookMake)과 같은 정적 /mine/ 먼저(들어가는 길 점검 2026-11-20) — 종전엔 이 갈래가 없어 늘 구글 판이었다:
       홈 판으로 열면 0.07~0.5초인데, 주소로 바로 열면(교재 ☰ 「⭐ 내 문장」을 교재를 바로 연 창에서 · 새 탭·북마크) 구글 doGet 9~12초(헤드리스 · 구글 부름 7).
       선생님 보기(ttok)는 tsg 가 실렸을 때만(outOk mineTchOk · 2026-11-20 — 교재를 주소로 바로 연 선생님 창의 ☰ ⭐) · 아니면 지금 길 · 안 뜨면(hello 시한·outFail — 끝난 학생 안내 등) 같은 액자에 지금 길 + 물러남 기억(판과 같은 'book').
       mainOut = 정적 판이 첫 판이다(넘겨주기 판을 안 띄운다 — 판 갈래 p.out 과 같은 까닭) · 교재 쓰기 대기열 손(onQ)은 교재 첫 판 몫이라 안 단다. */
    function mainMine() {
      var cold = homeCold();   // ⛔ 아래에서 onfOutUsed 를 지금으로 적기 **전에** 잰다(교재 첫 판 갈래와 같다)
      mainOut = true; flushStop();
      try { global.localStorage.setItem(OUT_USED, String(Date.now())); } catch (eU) {}
      (function go() { openApp(frameEl, outUrl('mine'), src, null, function (why) {
        if (prevGo('book', why)) return go();   // 🛟 위 「전 판으로 물러나기」
        console.info('[onf] 첫 판 정적 내 문장이 안 떴다 — 지금 길로 다시');
        fallBack('book', why);
        mainOut = false; appWin = null; histWin = null; histOrigin = '';
        mainExec();
      }, opts.tok, opts.hooks || null, cold ? HOME_PAINT_MS_COLD : 0); })();
    }
    /* 🖨️ 프린트용 교재(opts.print — index.html 이 mode=print 일 때만 넘긴다 · 위 printOut) — 정적 판을 열었으면 여기서 끝 · 못 서면 같은 액자에 지금 길(mainExec).
       그린 뒤 물러나면(정적 판에서만 못 여는 회차) 보던 회차로 연다 — 주소의 sheetName 만 바꾼다. */
    function printBack(sheet) {
      if (sheet) { try { var pu = new URL(src); pu.searchParams.set('sheetName', sheet); src = pu.href; } catch (eP) {} }
      mainExec(true);   // 정적 판 이동이 아직 안 섰을 수 있다(hello 시한) — 정적 홈 물러남과 같이 「이동 중」으로 연다(load 가 올 때까지 옛 문서 말을 노크로 안 받는다 · 안 뜨면 openExec 가 한 번 더 연다)
    }
    if (opts.print && printOut(frameEl, opts.print, printBack, opts.hooks || null)) { /* 정적 프린트 판이 열렸다 */ }
    else if (homeQ()) mainHome();   // 홈 표시면 교재 주소가 없어 whoQ 는 늘 null
    else if (bookMine(src) && outOk(src)) mainMine();   // ⭐ 위 mainMine — 교재 주소가 아니라 whoQ 는 null
    else if (extTchBook(src) && outOk(src)) {   // 🖥️ 확장 창 첫 판 = 선생님 보기 교재(ttok)도 정적 /book/(아래 extTchBook)
      mainOut = true; flushStop();
      var xcf = cfKept(src);   // 🔑 위 확장 창 사본 열쇠 — 선생님 창이 담아 둔 그 교재 열쇠로 Worker 에서(없으면 종전 다리 · 판이 bk:boot:nocf 를 남긴다)
      outOpen(frameEl, src, xcf, '', function () { mainOut = false; appWin = null; histWin = null; histOrigin = ''; mainExec(); }, opts.hooks || null);   // ⏳ 로고 막에 ok(Peter 2026-12-05 「로고가 항상 중간에서 멈춰」 — hooks 가 빠져 막이 60%에서 30초 기다렸다)
    }
    else if (wq) (bookCfFor(src, null, wq) || Promise.resolve(null)).then(function (cf) {   // 📖 판 사본 힌트와 한 지붕(bookCfFor)
      if (!cf) { gpSh('book', 'nocf'); return mainExec(); }   // 🔭 첫 판 사본 힌트 없음 → 통째 구글(위 gpSh)
      var mk = mainBook(src), cold = homeCold();   // ⛔ 아래에서 onfOutUsed 를 지금으로 적기 **전에** 잰다
      function onQ(ev) { if (mainOut && ev && ev.data && ev.data.onf === 'outQueue' && ev.source === frameEl.contentWindow && ev.origin === OUT_ORG) outPend(mk, ev.data.n); }   // 🧺 그 액자 창 · 정적 판 출처만
      try { global.localStorage.setItem(OUT_USED, String(Date.now())); } catch (eU) {}
      mainOut = true; flushStop(); global.addEventListener('message', onQ);
      (function go() { openApp(frameEl, outUrl('book'), src, cf, function (why) {
        if (prevGo('book', why)) return go();   // 🛟 위 「전 판으로 물러나기」
        console.info('[onf] 첫 판 정적 판이 안 떴다 — 지금 길로 다시');
        fallBack('book', why);   // 🔁 위 물러남 기억(까닭별)
        mainOut = false; global.removeEventListener('message', onQ);
        appWin = null; histWin = null; histOrigin = '';   // 죽은 정적 창을 가리키지 않게(판 물러남과 같게 · 지금 길 노크가 다시 정한다)
        mainExec();
      }, opts.tok, opts.hooks || null, cold ? HOME_PAINT_MS_COLD : 0); })();
    });
    else mainExec();   // 🟠 hooks = 첫 화면 로고 로딩(index.html · onf-load.js) · 🔐 여러 계정 우회(위) — 못 열면 index.html 의 「불러오는 중」 자리에 안내 · 기억은 홈 액자만 정한다
    preEarly();   // 🚀 홈 요청이 먼저 나간 **뒤** — 홈이 더 중요하다(둘이 같이 받는다)
    /* 🔄 새 코드(위 verWatch) — 숨긴 판은 바로 내린다(bookRetire · 안 보낸 글이 있을 수 있어 지우지 않는다 · 30분 bookIdle 이 치운다 · 다음 열기는 새 판) · 돌아오면 당겨서 새로고침과 같은 길. */
    verWatch('/index.html', function () { books.slice().forEach(function (p) { if (p.parked) bookRetire(p); }); }, function () { if (opts.home !== true || bookShown()) return false; rsSaveNow(); global.location.reload(); });   // 🏠 홈만 보일 때만(홈 튕김 지붕 2026-12-05 · 쌍둥이 teacher/index.html) — 판이 보이거나 주소로 연 교재 창이면 안 읽는다
    if (opts.bookSrc) rsBoot();   // 🔄 새로고침 전에 열려 있던 판을 그대로(위 rsBoot) — 미리 띄운 판이 같은 교재면 그 판을 보인다
    return { _books: books, _drop: bookDrop };   // 검사용으로만(test/book-panel.test.js 가 판 자격·back 을 본다) — 화면 코드에서 쓰지 마라
  }

  /* ⛶ 전체 화면 대신 켜기(2026-10-29 Peter 「추천하는 대로」) — 교재는 액자 겹 안이라 스스로 못 켠다(액자마다 allow 가 없다 · 구글 액자는 우리가 못 단다).
     교재 ☰ 「⛶ 전체 화면」·「🖥️ 화면 미러링」이 {onf:'fullscreen', on} 을 맨 위(이 껍데기)로 보내면 여기서 켠다 — 누른 손길(사용자 활성)은 조상 창에도 인정된다.
     켜짐·꺼짐은 {onf:'fsState', on} 으로 물어본 창들에 알린다(☰ 줄 이름 · ⌃⌘F·Esc 로 바뀐 것도). 출처 = 우리 교재 출처(isAppOrigin) · 이 창 안 액자에서 온 말만. 선생님·학생 껍데기 같다. */
  (function () {
    var doc = global.document, asked = [];
    if (!doc || typeof doc.addEventListener !== 'function' || typeof global.addEventListener !== 'function') return;   // 검사용 가짜 창
    function fsEl() { return doc.fullscreenElement || doc.webkitFullscreenElement || null; }
    function tell() {
      var on = !!fsEl();
      asked.forEach(function (a) { try { a.win.postMessage({ onf: 'fsState', on: on }, a.origin); } catch (e) {} });
    }
    function onFs(ev) {
      var d = ev && ev.data;
      if (!d || d.onf !== 'fullscreen' || !ev.source || !isAppOrigin(ev.origin) || !inside(ev.source)) return;
      if (!asked.some(function (a) { return a.win === ev.source; })) asked.push({ win: ev.source, origin: ev.origin });
      var on = typeof d.on === 'boolean' ? d.on : !fsEl(), de = doc.documentElement, p = null;
      try {
        if (on && !fsEl()) p = de.requestFullscreen ? de.requestFullscreen() : (de.webkitRequestFullscreen ? de.webkitRequestFullscreen() : null);
        else if (!on && fsEl()) p = doc.exitFullscreen ? doc.exitFullscreen() : (doc.webkitExitFullscreen ? doc.webkitExitFullscreen() : null);
        else tell();
      } catch (e) { tell(); }
      if (p && typeof p.catch === 'function') p.catch(function () { tell(); });   // 못 켬(손길 없음 등) — 지금 상태를 다시 알린다
    }
    onFs._onfFs = true;   // 늘 듣는 귀 — 검사(multilogin)가 「노크 듣기를 걷었나」를 셀 때 뺀다
    global.addEventListener('message', onFs);
    doc.addEventListener('fullscreenchange', tell);
    doc.addEventListener('webkitfullscreenchange', tell);

    /* 🖥️ 모니터 연결 알림 · 확장 창 열기(2026-10-29 · ONF_Archive 웹-앱/2026-10-29-목요일_교재-시스템_화면확장-미러링-구현계획.md 3단계)
       ▸ {onf:'monitorHello'} = 선생님 교재가 「모니터가 붙으면 알려 줘」 — 지금 상태를 바로 답하고, 바뀔 때마다 {onf:'monitor', on}(크롬 screen.isExtended · change).
         screen.isExtended 를 모르는 브라우저(사파리)는 can:false — 교재는 알림 없이 ☰ 줄만.
       ▸ {onf:'extPend', url} = 📱 아이패드(2026-11-02 Peter 「꾹 메뉴 맨 위 링크가 지저분 — https://class.ownify.co.kr/ 만」) — 교재 「화면 확장」 링크는 맨 주소(/)만 단다.
         꾹 누를 때 긴 확장 주소를 여기 맡기면(30초) 「새 윈도우에서 열기」로 뜬 새 창의 index.html 머리가 한 번 꺼내 그 주소로 간다 · 지운다.
       ▸ {onf:'extOpen', url} = 확장 창을 이 맨 위 창이 연다 — 모니터가 붙어 있으면 그 모니터 자리·크기로(getScreenDetails · 처음 한 번 크롬이 「창 관리」 허락을 묻는다).
         주소는 우리 책 껍데기(script·class.ownify.co.kr)의 ext=1 주소만. 열림·닫힘(1초마다 봄)은 {onf:'extState', on, why} · {onf:'extClose'} = 닫기.
         ⚠️ 허락을 묻는 사이 누른 손길이 식으면 창이 막힐 수 있다 → why:'blocked' — 교재가 「한 번 더 눌러 주세요」(허락은 남아 다음엔 바로). */
    var EXT_PEND = 'onfExtPend';   // ⛔ 이름을 바꾸면 index.html 머리 꺼내기도 같이
    var mon = [], scr = global.screen, xw = null, xOwner = null, xIv = 0, xLone = 0, LONE_MS = 10 * 60 * 1000;   // xLone = 주인 없는 확장 창 닫기 시계(10분)
    function canMon() { return !!scr && typeof scr.isExtended === 'boolean'; }
    function xOrphan() { return !!(xw && !xw.closed && !xOwner); }   // 🖥️ 교재를 닫거나 다른 교재로 갔다 — 창은 남겨 다음 판이 이어 쓴다(Peter 2026-10-29)
    function monTell(a) { var m = { onf: 'monitor', on: canMon() && scr.isExtended, can: canMon(), ext: xOrphan() }; (a ? [a] : mon).forEach(function (x) { try { x.win.postMessage(m, x.origin); } catch (e) {} }); }
    function xTell(on, why) { if (!xOwner) return; try { xOwner.win.postMessage({ onf: 'extState', on: !!on, why: why || '' }, xOwner.origin); } catch (e) {} }
    function xEnd() { clearInterval(xIv); xIv = 0; clearTimeout(xLone); xLone = 0; var w = xw; xw = null; if (w && !w.closed) try { w.close(); } catch (e) {} xTell(false); }
    function extOk(u) { try { var x = new URL(String(u)); return /^https:\/\/(script|class)\.ownify\.co\.kr$/.test(x.origin) && x.searchParams.get('ext') === '1'; } catch (e) { return false; } }
    function xOpen(url, feat) {
      var w = null;
      try { w = global.open(url, 'onfExt', 'popup=yes,' + feat); } catch (e) {}
      if (!w) return xTell(false, 'blocked');
      xw = w; xTell(true);
      clearInterval(xIv); xIv = setInterval(function () { if (!xw || xw.closed) xEnd(); }, 1000);
    }
    function onMon(ev) {
      var d = ev && ev.data;
      if (!d || (d.onf !== 'monitorHello' && d.onf !== 'extOpen' && d.onf !== 'extClose' && d.onf !== 'extRelease' && d.onf !== 'extPend' && d.onf !== 'monHello' && d.onf !== 'monGo' && d.onf !== 'monIdle' && d.onf !== 'xbOut') || !ev.source || !isAppOrigin(ev.origin) || !inside(ev.source)) return;
      if (d.onf === 'monHello' || d.onf === 'monGo' || d.onf === 'monIdle') { monMsg(d, ev); return; }
      if (d.onf === 'xbOut') { xbOut(d, ev); return; }   // 🔁 판 직통 다리(아래 XB)   // 🖥️ 모니터 창 이어 쓰기(아래 MON)
      if (d.onf === 'extPend') {   // 📱 아이패드 꾹 = 「새 윈도우에서 열기」 링크가 이 껍데기 맨 주소(/)다 — 긴 확장 주소는 30초 맡겨 두고 새 창 index.html 머리가 꺼내 간다(EXT_PEND) · 빈 url = 짧게 눌렀다(지움)
        try { if (d.url === '') global.localStorage.removeItem(EXT_PEND); else if (extOk(d.url)) global.localStorage.setItem(EXT_PEND, JSON.stringify({ u: String(d.url), t: Date.now() })); } catch (e) {}
        return;
      }
      var a = { win: ev.source, origin: ev.origin };
      if (d.onf === 'monitorHello') { if (!mon.some(function (x) { return x.win === ev.source; })) mon.push(a); monTell(a); monMsg({ onf: 'monHello' }, ev); return; }   // 🖥️ 같은 말로 모니터 창 소리(monState)도 받는다(아래 MON)
      if (d.onf === 'extClose') { if (xOwner && xOwner.win === ev.source) xEnd(); return; }
      if (d.onf === 'extRelease') {   // 주인 판이 떠난다(pagehide) — 창은 두고 주인만 비운다 · 다음 판이 monitor.ext 를 보고 이어 쓴다 · 10분 안 쓰면 닫는다
        if (!xOwner || xOwner.win !== ev.source) return;
        xOwner = null; clearTimeout(xLone); xLone = setTimeout(function () { if (xOrphan()) xEnd(); }, LONE_MS);
        return;
      }
      if (!extOk(d.url)) return;
      if (xw && !xw.closed) { clearTimeout(xLone); xLone = 0; if (xOwner && xOwner.win !== ev.source) xTell(false); xOwner = a; try { if (MCH && xw.location.origin === global.location.origin) monPost({ k: 'go', url: String(d.url) }); else xw.location.href = d.url; xw.focus(); } catch (e) { try { xw.location.href = d.url; } catch (e2) {} } xTell(true); return; }   // 이미 열림 — 그 창에서 새 교재로 · 🖥️ 같은 출처면 go(아래 MH — 창 문서 그대로라 전체 화면 유지 · 2026-12-02) · 다른 출처는 읽기가 던진다 = 종전
      xOwner = a;
      var plain = 'width=1280,height=800';
      if (!canMon() || !scr.isExtended || typeof global.getScreenDetails !== 'function') return xOpen(d.url, plain);
      global.getScreenDetails().then(function (sd) {
        var cur = sd.currentScreen, other = (sd.screens || []).filter(function (s) { return s !== cur; })[0];
        xOpen(d.url, other ? 'left=' + other.availLeft + ',top=' + other.availTop + ',width=' + other.availWidth + ',height=' + other.availHeight : plain);
      }, function () { xOpen(d.url, plain); });   // 허락 안 함 — 이 화면에 연다(옮기는 건 사람이)
    }
    /* 🖥️ 모니터 창 이어 쓰기(2026-11-05 Peter 「확장 창을 매번 꾹·새 윈도우·모니터로 — 하루에 한 번만 띄워 두고 계속」 · 📱 아이패드 몫)
       아이패드는 링크로 연 창을 판이 못 잡는다(opener 없음 · iOS 는 다른 창 조종 불가) → 같은 출처 맨 위 창끼리 BroadcastChannel 'onf-mon' 으로 말한다
       (선생님 껍데기 class.ownify.co.kr/teacher · 확장 창 class.ownify.co.kr/?…ext=1 — script.ownify.co.kr 주소도 class 로 307 이라 같은 출처).
       ▸ 확장 창(맨 위 주소 ext=1): 2초마다 {k:'beat', key}(key = 무엇을 보이나 · mode|fileId 또는 s|t) · {k:'go', url} = 다른 화면이면 그 주소로 갈아탄다(창은 그 모니터 그대로) ·
         {k:'idle', key} = 지금 보이는 화면의 선생님 판이 떠났다 → 1.5초 뒤 로고만(쉬는 시간에 학생 교재가 모니터에 남지 않게 · 그 사이 go 가 오면 안 덮음).
       ▸ 선생님 껍데기: beat 를 들으면 monHello 한 판들에 {onf:'monState', key} · 판의 monGo/monIdle 을 채널로 옮긴다(주소 검사 extOk).
         어느 판이 언제 갈아타기를 부를지는 판(Ownify ONF_Present_Html _monTick)이 정한다 — 여기는 나르기만. */
    var MCH = null, monIs = !!(global.location && /[?&]ext=1(&|$)/.test(global.location.search)), monFr = [], monAt = 0, monK = '', monCov = false, monLogs = 0;
    function monKey(u) { try { var p = new URL(String(u), global.location ? global.location.href : 'https://class.ownify.co.kr/').searchParams; return [p.get('mode') || 'book', p.get('fileId') || p.get('s') || '', p.get('t') || ''].join('|'); } catch (e) { return ''; } }
    function monPost(o) { try { if (MCH) MCH.postMessage(o); } catch (e) {} }
    function monTellFr(a) { if (!monAt || Date.now() - monAt > 6000) return; var m = monCov ? { onf: 'monState', key: monK, cov: 1 } : { onf: 'monState', key: monK }; (a ? [a] : monFr).forEach(function (x) { try { x.win.postMessage(m, x.origin); } catch (e) {} }); }   // cov = 창이 그 화면 그대로 로고에 덮여 있다(판이 앞에 보이면 걷는다 · ONF_Present _monHeal)
    function monLog(c) { if (monLogs >= 8) return; monLogs++; whoBeacon({ k: 'perf', c: String(c).slice(0, 60) }); }   // 🔭 누가 로고를 씌웠나(2026-11-25 Peter 「원본 창을 켜면 확장 창에 로고만」 — 실기기에서만 난다) · 한 창 8줄
    function monMsg(d, ev) {
      if (d.onf === 'monHello') { var a = { win: ev.source, origin: ev.origin }; if (!monFr.some(function (x) { return x.win === ev.source; })) monFr.push(a); monTellFr(a); return; }
      if (!extOk(d.url)) return;
      if (d.onf === 'monGo') monPost({ k: 'go', url: String(d.url) });
      else monPost({ k: 'idle', key: monKey(d.url), why: String(d.why || '?').slice(0, 12) });
    }
    try { if (typeof BroadcastChannel === 'function') MCH = new BroadcastChannel('onf-mon'); } catch (e) {}
    /* 🔁 판 직통 다리(Ownify ONF_ShareView _xbShell · Peter 2026-11-26 「근본적으로」) — 판끼리 직통(BroadcastChannel 'onf-ext')은 같은 출처 판끼리만 닿는다.
       선생님 판(정적 app.ownify.co.kr)과 확장 창 판(구글 googleusercontent)처럼 출처가 갈리면 카드·장면이 영영 안 갔다 → 맨 위 껍데기끼리(늘 같은 출처) 'onf-mon' 으로 나른다.
       ▸ 판 {onf:'xbOut', m} = 이 판을 다리 손님으로(m 없는 인사도) · m 이 있으면 다른 창 껍데기로 {k:'xb', m}
       ▸ {k:'xb', m} 을 들으면 손님 판 전부에 {onf:'xbIn', m}(출처 = 그 판이 말을 걸어 온 출처 · ⛔ '*' 금지). 무엇을 받을지(교재 id·확장 창 여부)는 판이 가른다 — 여기는 나르기만.
       손님 판은 닫힌 창을 걸러 낸다(최대 8 · 오래된 것부터). */
    var xbFr = [];
    function xbOut(d, ev) {
      xbFr = xbFr.filter(function (x) { try { return x.win !== ev.source && !x.win.closed; } catch (e) { return false; } });
      xbFr.push({ win: ev.source, origin: ev.origin }); if (xbFr.length > 8) xbFr.shift();
      if (d.m && typeof d.m === 'object') monPost({ k: 'xb', m: d.m });
    }
    if (MCH && typeof MCH.addEventListener === 'function') MCH.addEventListener('message', function (e) {
      var o = e && e.data; if (!o || o.k !== 'xb' || !o.m || typeof o.m !== 'object') return;
      xbFr.forEach(function (x) { try { x.win.postMessage({ onf: 'xbIn', m: o.m }, x.origin); } catch (er) {} });
    });
    /* 🖥️ 모니터 창 갈아타기 = 이 문서 그대로 · 겹 액자만 바꾼다(2026-12-02 Peter 「확장 창을 열고 다른 걸로 옮기거나(리콜링 카드 → 수업 자료) 다른 학생 창으로 옮기면
       화면이 왼쪽 위에 작게 — 처음처럼 정가운데 크게」).
       원인(실기기 clog hwvp 12-02 18:16·18:50·18:52): go 때마다 맨 위 문서를 location.replace 했다 → 새 문서는 늘 「창 1366×892 · 전체 화면 0」(아이패드 창 크기)으로 섰고
       사람이 덮개를 누른 뒤에야 「3008×1560 · 전체 화면 1」. 브라우저는 문서가 바뀌면 전체 화면을 끄고, 다시 켜는 건 사람 손길만 된다(처음 열 때 「크게」도 그 한 번 누름이었다).
       → 갈아탈 땐 이 문서(전체 화면 그대로)를 두고 화면을 꽉 채운 겹 액자에 새 화면을 연다:
         교재·⭐ 내 문장(리콜링 카드) = 정적 판 먼저(outOpen) · 안 서면 같은 액자에 구글 판(openExec) — 첫 판(index.html mount)과 같은 앱 주소(ext=1).
         수업 자료 확장(mode=hwext) = 정적 /hwext/(입장권 노크 auth-please 는 여기서 답 — 이 출처 저장소 onf_tch · 프린트 판 printTk 와 같은 값) ·
           그 판이 「교재 옆에」를 부르면(extBook·extBookPre) 교재 겹 액자로.
         못 여는 때(입장권 없음 · 정적 확장 판이 안 섬·outFail · 모르는 꼴) = 종전대로 주소를 옮긴다(전체 화면은 풀린다 — 덮개 한 번 누름).
       처음 판(#app)은 첫 갈아타기에 비운다(안 보이는 채 옛 학생을 따라가며 일하지 않게 · 선생님 껍데기 교재 칸 .onf-extbk 도 숨김).
       겹 액자에 .onf-extbk 를 단다 — 선생님 껍데기 mode=hwext 의 보이는 칸 맞춤(hwx · TV 위 띠)이 같은 이름을 잡는다. ⛔ 말은 이 겹 액자 창·우리 판 출처만 받는다. */
    var MH_BLANK_MS = 90000;   // 처음 판 비우기 유예(아래 mhOld)
    var MH = { bk: null, hx: null, old: false, side: '', fresh: false };   // side = 수업 자료 판이 마지막으로 보이게 한 옆 교재('' = 숨김) — go 로 다른 화면에 갔다 돌아와도 그대로(그 판은 다시 안 읽어 extBook 을 다시 안 보낸다) · fresh = 이번 go 가 판을 새로 읽기 시작했다(갈아타는 중 덮개 · MON)
    function mhBox(z) {
      var box = doc.createElement('div'), el = doc.createElement('iframe');
      box.className = 'onf-extbk onf-monbox'; box.style.cssText = 'position:fixed;inset:0;z-index:' + z + ';background:var(--bg,#1d1712);visibility:hidden';
      el.setAttribute('allow', 'fullscreen; autoplay *; clipboard-write; microphone');
      el.style.cssText = 'display:block;width:100%;height:100%;border:0;background:transparent';
      box.appendChild(el); (doc.body || doc.documentElement).appendChild(box);
      return { box: box, el: el, src: '', h: null, by: '' };
    }
    function mhVis(b, on) { if (b) b.box.style.visibility = on ? '' : 'hidden'; }   // 숨김 = 자리는 잡고 안 보임(display:none 이면 판이 크기 0 으로 그려진다 — extBook 과 같다)
    function mhOld() {
      if (MH.old) return; MH.old = true;
      var fr = doc.getElementById('app');
      /* ⏳ 비우기는 첫 판 감시 시계가 다 끝난 뒤(2026-12-03 Peter 「고치지 않은 한계 고쳐줘」) — 그리기 전에 바로 비우면 첫 판 감시(onf-frame.js helloWait·openExec ·
         선생님 껍데기 tOutOpen back·watch)가 빈 문서를 「안 떴다」로 판정했다: 학생 껍데기 = 물러남 기억(onfOutFail — 그 뒤 이 기기 정적 판이 구글 길로) + 숨긴 액자에 구글 판 두 번 ·
         선생님 껍데기 = 「지금 길로」(로그인 문) — test/repro/mon-early.mjs. 숨김은 바로(보이지 않게) · 그 사이 판은 제 판정을 제대로 마친다(그린다 · 진짜 실패면 진짜 물러남).
         ponytail: 고정 유예 — 감시 시계 최장(구글 없는 기기 ×3: hello 9초 + 더 기다림 7.5초 + 첫 보기 45초 ≈ 62초)보다 길게. 시계를 늘리면 이것도 같이. */
      if (fr) { fr.style.visibility = 'hidden'; setTimeout(function () { try { fr.contentWindow.location.replace('about:blank'); } catch (e) {} }, MH_BLANK_MS); }
      Array.prototype.forEach.call(doc.querySelectorAll('.onf-extbk:not(.onf-monbox)'), function (x) { x.style.display = 'none'; });
    }
    /** 교재·내 문장 확장 주소 → 앱 주소(index.html mount 의 첫 판과 같은 값만 · ext=1) · 모르는 꼴 = '' · embed = 「교재 옆에」 칸(선생님 껍데기 teacherBookSrc 와 같은 embed=1) */
    function mhBkSrc(url, embed) {
      try {
        var u = new URL(String(url)), q = u.searchParams, ex = [], api = global.ONF && global.ONF.api;
        var p = decodeURIComponent(u.pathname.replace(/^\/+|\/+$/g, '')).toLowerCase(), slug = /^[a-z0-9]+-s\d+-e\d+-[a-z0-9]+$/.test(p), md = q.get('mode');
        if (!api || !api.EXEC || !/^(class|script)\.ownify\.co\.kr$/.test(u.hostname) || (md !== 'share' && md !== 'mine' && !slug) || !/^[A-Za-z0-9_-]{1,40}$/.test(q.get('t') || '')) return '';
        ['t', 'fileId', 'sheetName', 'mode', 'back', 'ttok', 'tas', 'osg', 'tsg', 'line', 'view'].forEach(function (k) { if (q.get(k)) ex.push(k + '=' + encodeURIComponent(q.get(k))); });
        if (!q.get('fileId') && slug) ex.push('slug=' + encodeURIComponent(p));
        return api.EXEC + '?' + ex.concat(embed ? ['embed=1', 'ext=1'] : ['ext=1']).join('&');
      } catch (e) { return ''; }
    }
    /* 정적 판은 첫 판(index.html mount)이 정적으로 열던 것만(구멍 점검 2026-12-02) — ⭐ 내 문장(학생 · 선생님은 이름 서명 tsg 가 실린 것 · mount outOk mineTchOk)뿐.
       교재(선생님 보기 ttok)는 첫 판도 늘 지금 길(whoAsk 가 ttok 을 거른다)이었고 선생님 껍데기 「교재 옆에」(extBook)도 지금 길 — 같게 둔다.
       이 기기 out=0 · 물러남 기억(fallBlocked)이면 지금 길(안 그러면 갈아탈 때마다 정적 판 hello 시한만큼 빈 화면). */
    function mhStatic(src) {
      var o = ''; try { o = global.localStorage.getItem('onfOut') || ''; } catch (e) {}
      return (/[?&]mode=mine(&|$)/.test(src) && (!/[?&]ttok=/.test(src) || /[?&]tsg=[A-Za-z0-9_%-]{43,}(&|$)/.test(src)) || extTchBook(src)) && o !== '0' && !fallBlocked('book');
    }
    function mhBook(src, by, show) {
      var b = MH.bk || (MH.bk = mhBox(62));
      b.by = by; mhVis(b, show);
      if (b.src === src) return;
      b.src = src; MH.fresh = true; if (b.h) try { b.h.stop(); } catch (e) {}
      b.h = mhStatic(src) ? outOpen(b.el, src, cfKept(src), '', function () { if (b.src === src) b.h = openExec(b.el, src, null, null); }) : openExec(b.el, src, null, null);
    }
    /** 수업 자료 확장 주소 → 정적 /hwext/ 를 겹 액자에 · fail(까닭) = 못 섰다(부른 쪽이 주소를 옮긴다) · false = 이 꼴·이 기기는 못 연다 */
    function mhHw(url, fail) {
      var u, q, t, s;
      try { u = new URL(String(url)); q = u.searchParams; t = q.get('t') || ''; s = q.get('s') || ''; } catch (e) { return false; }
      if (!/^\/teacher\/?$/.test(u.pathname) || q.get('mode') !== 'hwext' || !/^[A-Za-z0-9_-]{1,40}$/.test(t) || !/^h[0-9a-f]{20}$/.test(s) || !printTk()) return false;
      var b = MH.hx || (MH.hx = mhBox(61)), src = outUrl('hwext') + '?t=' + encodeURIComponent(t) + '&s=' + encodeURIComponent(s);
      mhVis(b, true);
      if (b.src === src && !b.dead) { if (MH.side) mhBook(MH.side, 'hx', true); else if (MH.bk) { mhVis(MH.bk, false); MH.bk.by = ''; } return true; }   // 같은 판으로 돌아옴 — 옆 교재도 떠날 때 그대로
      MH.side = ''; if (MH.bk) { mhVis(MH.bk, false); MH.bk.by = ''; }
      if (b.h) b.h();
      b.src = src; MH.fresh = true; b.dead = false; b.hi = false; b.drawn = false; b.fail = fail;
      b.h = helloWait(b.el, OUT_MS, function () { mhHwFail(b, 'hello'); });
      b.tm = 0;
      try { if (b.el.isConnected && b.el.contentWindow) b.el.contentWindow.location.replace(src); else b.el.src = src; } catch (e) { b.el.src = src; }   // 📱 replace — openExec 끝 주석(WebKit 기록 칸)
      return true;
    }
    function mhHwFail(b, why) { if (b.dead || b.drawn) return; b.dead = true; clearTimeout(b.tm); if (b.h) b.h(); monLog('monhost hw-' + why); if (b.fail) b.fail(why); }
    function mhMsg(ev) {
      var d = ev && ev.data, b = MH.hx, w = b && b.el.contentWindow;
      if (d && d.onf === 'themeAsk' && isAppOrigin(ev.origin) && [MH.hx, MH.bk].some(function (x) { return x && _fromOurFrame(ev.source, x.el); })) {   // 🌙 겹 액자 판도 이 창 색(확장 창 색 = 내 화면 따라 · 처음 판과 같다)
        try { ev.source.postMessage({ onf: 'theme', v: themeNow() }, ev.origin); } catch (e) {}
        return;
      }
      if (!d || typeof d !== 'object' || !w || ev.source !== w || !isAppOrigin(ev.origin) || b.dead) return;
      if (d.onf === 'outHello') { b.hi = true; if (b.h) b.h(); clearTimeout(b.tm); b.tm = setTimeout(function () { mhHwFail(b, 'paint'); }, 12000); return; }   // 첫 보기 답까지(Worker 4초 + 다리 8초 — 선생님 껍데기 TOUT_EXT 와 같은 몫)
      if (d.onf === 'outDrawn') { b.drawn = true; clearTimeout(b.tm); return; }
      if (d.onf === 'outFail') { mhHwFail(b, 'fail'); return; }
      if (d.onf === 'auth-please') {   // 🔐 입장권 — 그 창·그 출처로만('*' 금지) · 거절됐으면(stale) 여기선 새로 못 받는다 = 선생님 껍데기로 옮긴다(로그인 길)
        var tk = printTk();
        if (!tk || d.stale) { b.drawn = false; mhHwFail(b, tk ? 'stale' : 'notch'); return; }
        try { w.postMessage({ onf: 'auth', token: tk, hist: 0 }, ev.origin); } catch (e) {}
        return;
      }
      if (d.onf === 'extBook' || d.onf === 'extBookPre') {   // 📖 「교재 옆에」 — 겹 교재 칸 · ⚠️ 쌍둥이: 선생님 껍데기 extBook(빈 주소 = 숨김 · 모르는 꼴 = 그대로 · 보이는 칸은 미리 띄우기가 안 건드린다)
        var pre = d.onf === 'extBookPre', href = typeof d.href === 'string' ? d.href : '', src = href ? mhBkSrc(href, true) : '';
        if (!src && (href || pre)) return;
        if (!pre) MH.side = src;
        if (MH.bk && MH.bk.by === 'go') return;   // go 로 연 교재 위엔 손 안 댄다(기억만 — 수업 자료로 돌아오면 mhHw 가 편다)
        if (!src) { if (MH.bk && MH.bk.by === 'hx') mhVis(MH.bk, false); return; }
        if (pre && MH.bk && MH.bk.by === 'hx' && MH.bk.box.style.visibility !== 'hidden') return;
        mhBook(src, 'hx', !pre);
      }
    }
    /** go 를 이 문서 안에서 — true = 겹 액자에 열었다 · false = 못 연다(부른 쪽이 주소를 옮긴다) */
    function mhGo(url, away) {
      if (!global.ONF || typeof outOpen !== 'function') return false;
      if (mhHw(url, away)) { mhOld(); return true; }
      var src = mhBkSrc(url); if (!src) return false;
      mhBook(src, 'go', true); mhOld(); return true;
    }
    if (monIs) global.addEventListener('message', mhMsg);
    if (MCH && monIs) {
      /* 🔑 이 창 열쇠의 학생 토큰(t) — 주소창 토큰은 hideToken 이 이미 지웠다(이 탭 sessionStorage 에만 남음) → 그대로 읽으면 열쇠가 「share|파일|」(빈 t)이라
         선생님 판이 보내는 idle·go 열쇠(「share|파일|학생」)와 영영 안 맞았다: 갈아 끼우는 동안 대기(swap)·같은 학생 go 가 헛돌았다(Peter 2026-12-05 실측 — 맥 크롬 beat 가 빈 t).
         ⛔ localStorage 는 안 본다(탭끼리 같이 쓴다 — 마지막에 연 다른 학생일 수 있다). */
      var selfUrl = function () { var h = String(global.location.href || ''); try { var u = new URL(h); if (!u.searchParams.get('t')) { var tk = ''; try { tk = global.sessionStorage.getItem(TOKEN_KEY) || ''; } catch (e2) {} if (tk) { u.searchParams.set('t', tk); h = u.href; } } } catch (e) {} return h; };
      var myKey = monKey(selfUrl()), cov = null, covT = 0, covGo = 0;
      /* ⏳ 덮개 얼굴 = 대기 화면 한 지붕(onf-load.js ONF.load.face — 홈페이지 로딩과 같은 갈색·주황 글자 · Peter 2026-12-05) · 그 파일이 안 실린 문서는 종전 아이콘 */
      var covMake = function () {
        var c = doc.createElement('div'); c.id = 'onfMonIdle';
        c.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#1E1611;display:flex;align-items:center;justify-content:center;pointer-events:none';
        if (global.ONF && global.ONF.load && typeof global.ONF.load.face === 'function') global.ONF.load.face(c);
        else c.innerHTML = '<img src="/assets/icon/onf-512.png" alt="" style="width:128px;height:128px;border-radius:28px;opacity:.9">';
        (doc.body || doc.documentElement).appendChild(c); return c;
      };
      /* 🔀 갈아타는 동안도 같은 덮개(Peter 2026-12-05 「다른 학생 자료로 이동하는 과정에는 그 화면이 대기 화면으로」) — 새 판이 그려졌다고 말할 때까지
         (교재·카드 = bookHi · 수업 자료 = outDrawn · 제목 title) 덮고 0.3초 뒤 걷는다 · 15초면 무슨 일이 있어도 걷는다.
         ⚠️ 이 덮개는 beat 의 cov 로 알리지 않는다 — 알리면 선생님 판이 「갇혔다」(_monHeal)로 읽고 같은 go 를 다시 보내 그리기 전에 걷혔다. */
      var GO_COV_MS = 15000;
      var covOn = function (why) { clearTimeout(covT); covT = 0; if (!cov) cov = covMake(); monLog('moncov ' + why); };
      /* ⚠️ 말(bookHi·title)만으로는 안 걷는다 — 구글 교재 판은 그 말을 **읽는 도중**(그리기 전)에 보낸다(구멍 점검 2026-12-05) →
         그 액자가 다 읽혔다(load · 안 문서 onload 그리기가 끝난 뒤 온다)까지 둘 다 와야 0.3초 뒤 걷는다. covSig = 말 · covLd = 다 읽힘. */
      var covSig = false, covLd = false;
      var covVis = function (x) { return x && x.box.style.visibility !== 'hidden'; };
      var covTry = function () { if (covGo && covSig && covLd) { clearTimeout(covGo); covGo = setTimeout(function () { covGo = 0; uncover(); }, 300); } };
      var goCover = function () {
        covOn('go'); covSig = covLd = false; clearTimeout(covGo); covGo = setTimeout(function () { covGo = 0; uncover(); }, GO_COV_MS);
        [MH.bk, MH.hx].forEach(function (x) { if (x && x.el && !x.covL) { x.covL = 1; x.el.addEventListener('load', function () { if (covGo && covVis(x)) { covLd = true; covTry(); } }); } });
      };
      global.addEventListener('message', function (ev) {
        var d = ev && ev.data; if (!covGo || !d || typeof d !== 'object' || !isAppOrigin(ev.origin)) return;
        if (d.onf !== 'bookHi' && d.onf !== 'outDrawn' && d.onf !== 'title') return;
        if (![MH.bk, MH.hx].some(function (x) { return covVis(x) && _fromOurFrame(ev.source, x.el); })) return;
        covSig = true; covTry();
      });
      var beat = function () { monPost(cov && !covGo ? { k: 'beat', key: myKey, cov: 1 } : { k: 'beat', key: myKey }); };   // cov = 로고에 덮여 있다 — 이 화면 판이 앞에 보이면 걷어 간다(갇힘 되살리기 · 2026-11-25)
      var uncover = function () { clearTimeout(covT); covT = 0; clearTimeout(covGo); covGo = 0; if (cov) { try { cov.remove(); } catch (e) {} cov = null; monLog('monuncov'); } };   // ⚠️ 못 걷어도 go 는 계속(던지면 갈아타기를 통째로 잃는다)
      MCH.onmessage = function (e) {
        var o = e && e.data; if (!o || typeof o !== 'object') return;
        if (o.k === 'who') { beat(); return; }
        if (o.k === 'go' && extOk(o.url)) {
          if (monKey(o.url) === myKey) { if (!covGo) uncover(); beat(); return; }   // 같은 화면 — 갈아타는 중 덮개는 그 판이 그렸다고 할 때까지 둔다
          uncover();
          var to = String(o.url), move = function () { rlMark(); try { global.location.replace(to); } catch (x) {} };
          MH.fresh = false;
          if (mhGo(to, function () { if (myKey === monKey(to)) { uncover(); move(); } })) {
            myKey = monKey(to); if (MH.fresh) goCover(); beat();   // 새로 읽는 판만 — 이미 그려 둔 판으로 돌아오면(같은 주소) 덮을 까닭이 없다
            try { var nu = new URL(to); global.history.replaceState(global.history.state, '', nu.pathname + nu.search + nu.hash); } catch (x) {}   // 🔄 새로고침·탭 되살림(아이패드가 숨은 탭을 내렸다 다시 읽음)도 지금 화면으로 — 종전엔 옛 화면(다른 학생일 수도)으로 섰다 · 경로만(script 주소는 class 로 넘어온다 — vercel.json)
          } else move();   // 🖥️ 위 MH — 전체 화면 그대로 · 못 서면 그때 옮김(그 사이 또 갈아탔으면 안 옮김)
          return;
        }
        if (o.k === 'idle' && o.key === myKey && covGo) { clearTimeout(covGo); covGo = 0; monLog('moncov idle'); beat(); return; }   // 갈아타는 중 덮개가 곧 로고 화면 덮개 — 새 판이 그려져도 걷지 않는다(준비 모드 등)
        if (o.k === 'idle' && o.key === myKey && !cov && covT && o.why === 'home') { clearTimeout(covT); covT = 0; }   // 🏠 판이 먼저 보낸 idle(park·end · 1.5초 기다리는 중) 뒤에 홈이 오면 기다림을 끊고 바로(아래)
        if (o.k === 'idle' && o.key === myKey && !cov && !covT) { var why = String(o.why || '?').slice(0, 12); covT = setTimeout(function () {
          covT = 0; cov = covMake();
          monLog('moncov ' + why); beat();   // 바로 알린다 — 판이 앞에 보이면 2초 박자를 안 기다리고 걷는다
        }, why === 'home' ? 0 : 1500); }   // 🏠 홈 = 바로(Peter 2026-12-05 「홈으로 나가면 대기 창이 너무 느려」 — 선생님 껍데기가 판 갈아 끼우는 한순간엔 home 을 안 보낸다 · teacher focusTopHome) · 판이 보낸 idle 은 종전 1.5초
      };
      beat(); global.setInterval(beat, 2000);
    } else if (MCH) {
      MCH.onmessage = function (e) { var o = e && e.data; if (!o || o.k !== 'beat') return; monAt = Date.now(); monK = String(o.key || ''); monCov = !!o.cov; monTellFr(); };
      monPost({ k: 'who' });
    }
    /* 🖥️ 맨 위 화면이 바뀜(Peter 2026-11-23 「확장 창이 모든 페이지를 따라다니되 보이면 안 되는 페이지는 로고만」) — 선생님 껍데기 focusTop 이 부른다.
       win = 새 맨 위 판(교재·과제 판) → 그 판에 {onf:'monTop'}(판이 보여도 되면 monGo · 로고 화면이면 monIdle — 판 몫 ONF_Present _monTick) ·
       win 없음 = 선생님 홈이 맨 위 → 모니터 창이 지금 보이는 화면(beat key)을 로고로(idle). 모니터 창 소리가 6초 안에 없으면 아무것도 안 한다. */
    global.onfMonTop = function (win) {
      if (!MCH || monIs || !monAt || Date.now() - monAt > 6000) return;
      if (win) { var a = monFr.filter(function (x) { return x.win === win; })[0]; if (a) try { a.win.postMessage({ onf: 'monTop' }, a.origin); } catch (e) {} return; }   // 출처 = 그 판이 monHello 로 알린 것(⛔ '*' 발신 금지 — 출처 자물쇠)
      if (monK) monPost({ k: 'idle', key: monK, why: 'home' });
    };
    onMon._onfFs = true;   // 늘 듣는 귀(위 onFs 와 같다)
    global.addEventListener('message', onMon);
    if (canMon() && typeof scr.addEventListener === 'function') scr.addEventListener('change', function () { monTell(); });
    global.addEventListener('pagehide', function () { if (xw) xEnd(); });
  })();

  global.ONF = global.ONF || {};
  global.ONF.frame = {
    hideToken: hideToken, mount: mount, getToken: getToken, withToken: withToken, TOKEN_KEY: TOKEN_KEY,
    tokenFromPath: tokenFromPath,
    openExec: openExec,   // 🔐 선생님 껍데기 판도 쓴다(teacher/index.html bookMake)
    openApp: openApp, get OUT_BOOK() { return outUrl('book'); },   // 🌤 선생님 껍데기 정적 판도 같은 손·같은 주소(밖으로 4-① 2026-10-28 · teacher/index.html bookMake) · 🛟 전 판이면 /prev/book/ — 다른 판은 '../teacher/' 처럼 이 주소에 붙여 짓는다
    prevGo: prevGo,   // 🛟 전 판으로 물러나기(위) — 선생님 껍데기 정적 홈·과제 판·확장 창도 이 하나
    printOut: printOut,   // 🖨️ 프린트용 교재 정적 먼저(2026-11-12 · index.html 이 mode=print 일 때만 부른다)
    cfKeep: cfKeep, cfKept: cfKept,   // 🔑 확장 창 사본 열쇠(위) — 선생님 껍데기 판 갈아 끼우기도 담는다
    outOpen: outOpen,   // 🌤 교재 판을 정적 판으로 여는 한 함수(학생·선생님 bookMake · 선생님 「교재 옆에」 · 2026-10-31 넓히기)
    fallBack: fallBack, fallBlocked: fallBlocked, fallOk: fallOk, helloWait: helloWait, helloWhy: helloWhy,   // 🔁 물러남 기억 한 곳(위 FALL_KEY) — 선생님 껍데기 정적 홈·정적 교재도 이 셋만
    get WORKER() { return wBase(); },   // 🏫 Worker 바탕 주소(밖으로 4-④-2c 2026-10-30 · 선생님 껍데기 /t/login·/clog) — 위 wBase() 한 곳에서(서울 길 · 물러나면 workers.dev)
    beacon: whoBeacon, dev: devOf,   // 📮 clog 한 줄·기기 꼴 한 벌(2026-12-05 — 선생님 껍데기 tbook·bkover·hwvp 도)
    reopen: reopen, rlMark: rlMark, rlLost: rlLost,   // 🔁🔭 위 — 선생님 껍데기 reopenLog 도 이 하나
    still: still,   // 🧱 껍데기는 안 움직인다(2026-12-05 · 학생 mount · 선생님 껍데기 mount)
    verWatch: verWatch,   // 🔄 새 코드 알아채기(2026-11-14 · 선생님 껍데기 mount 도 같은 함수)
    printTitle: printTitle,   // 📄 선생님 껍데기(teacher/index.html) 판도 같은 함수
    theme: { now: themeNow, ask: themeAsk, tell: themeTell, set: themeSet },   // 🌙 화면 색 한 벌(2026-12-06 · 선생님 onfShellTheme·themeAsk 도)
    sab: sabNow,   // 📐 아이폰 홈 막대 몫(2026-12-06 · 선생님 caps 도)
    bk: { owner: bookOwner, ask: bookAsk, book: bookBook, mine: bookMine, can: bookCan, tabOf: bookTabOf, canView: bookCanView, cfOk: bookCfOk, opener: bookOpener, histSmall: histSmall, HIST_ID: HIST_ID },   // 📖 판 판정 손(상태 없음 · 2026-12-06 · 선생님 판도)
    /* 검사용으로만 낸다 — 순수 판정 함수라 창 없이 잴 수 있다. 화면 코드에서 부르지 마라. */
    _fromOurFrame: _fromOurFrame,
    kbMeasure: kbMeasure,   // ⌨️ 키보드 재기 한 벌(2026-12-06 · 선생님 폰 판 bookKb 도 — #119 배율 규칙이 학생에만 있던 것)
    fp: fp, sw: sw,   // 🔑 창 지문 해시 · 🎚 기기 스위치 읽기(2026-12-06 · 학생 index.html·선생님 껍데기)
    ours: _fromOurFrame, inside: inside,   // 🔐 출처 자물쇠 공개 이름(2026-12-06) — ours(창, 액자) = 그 액자 후손 · inside(창) = 우리 액자 아무것의 후손(선생님 edgeOurs)
    isAppOrigin: isAppOrigin };   // 🌤 onf-load.js 도 같은 자물쇠
})(window);

/* 🖥️ 확장 창 = 보이는 칸에 딱(hwxFit · 2026-12-05 teacher/index.html 에서 옮김 — 선생님·학생 확장 창 한 벌 · Peter 2026-11-04 TV 사진 「좌우상하 여백이 일정하지 않고 아래 여백이 없어 — 정가운데로」).
   재현기는 16:9·4:3·세로 모두 위아래 12px 로 가운데 — 어긋남은 실기기(아이패드 크롬 창을 모니터로 옮겨 전체 화면)에서만 난다.
   추정: 껍데기 높이(100% = innerHeight)가 실제로 보이는 칸(visualViewport · 안전 영역)보다 커서 안쪽 「가운데」가 화면 밖까지 셌다.
   → 액자(#app)·교재 칸(.onf-extbk)을 보이는 칸(visualViewport 자리·크기 − 안전 영역)에 둔다 · 크기·전체 화면이 바뀔 때마다 ·
   숫자가 바뀌면 한 줄 기록(clog perf 'hwvp:W,H,vw,vh,vt,안전 위,아래,왼,오,전체 화면' · 한 창 8줄까지) — 추정이 틀렸으면 이 숫자로 다시 본다.
   ⛔ 확대(pinch · scale≠1)는 안 따른다 — 그건 보이는 칸이 아니라 돋보기다. */
if (window.top === window && /[?&](?:mode=hwext|ext=1)(?:&|$)/.test(location.search)) (function () { try {   // 선생님 과제 판 확장 창(mode=hwext) · 학생·선생님 교재·카드 확장 창(ext=1 · extOk)   // ⛔ 무엇이 던져도 껍데기는 그대로(맞춤만 빠진다 = 종전 100%)
  var de = document.documentElement, pr = null, last = '', n = 0, tm = 0;
  function px(v) { return Math.round(parseFloat(v) || 0); }
  function fit() { try {
    if (!pr && document.body) { pr = document.createElement('div'); pr.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(pr); }
    var cs = pr ? getComputedStyle(pr) : null, st = cs ? px(cs.paddingTop) : 0, sr = cs ? px(cs.paddingRight) : 0, sb = cs ? px(cs.paddingBottom) : 0, sl = cs ? px(cs.paddingLeft) : 0;
    var W = window.innerWidth || 0, H = window.innerHeight || 0, vv = window.visualViewport, z1 = !vv || Math.abs((vv.scale || 1) - 1) < 0.01;
    var vw = vv && z1 ? Math.min(W, Math.round(vv.width)) : W, vh = vv && z1 ? Math.min(H, Math.round(vv.height)) : H, vt = vv && z1 ? Math.max(0, Math.round(vv.offsetTop)) : 0, vl = vv && z1 ? Math.max(0, Math.round(vv.offsetLeft)) : 0;
    /* ⛔ 보이는 칸이 창보다 15% 넘게 작으면 안 믿는다(Peter 2026-11-25 「확장 화면이 반으로 잘려 위쪽에만 작게 뜨고 아래에 불러오는 중」) — 모니터에 옮긴 아이패드 창이
       보이는 칸 높이를 394·669·892(창 1560)로 잘못 알렸다(clog hwvp 11-18·11-25) · 액자가 그 높이로 줄어 위에만 그려지고 아래로 껍데기 「불러오는 중」이 비쳤다.
       실기기 기록 61줄 중 맞는 차이는 0 — 확장 창엔 키보드도 없다. ponytail: 85% 문턱 — 맞는 큰 차이가 생기면 그때 다시. */
    var ok = vw >= W * 0.85 && vh >= H * 0.85, fw = ok ? vw : W, fh = ok ? vh : H, ft = ok ? vt : 0, fl = ok ? vl : 0;   // 기록(hwvp)엔 받은 값 그대로
    de.style.setProperty('--hwx-l', (fl + sl) + 'px'); de.style.setProperty('--hwx-t', (ft + st) + 'px');
    var fs = document.fullscreenElement || document.webkitFullscreenElement ? 1 : 0, band = tvBand(W, H, fs);
    de.style.setProperty('--hwx-w', Math.max(0, fw - sl - sr) + 'px'); de.style.setProperty('--hwx-h', Math.max(0, fh - st - sb - band) + 'px');
    var sc = window.screen || {}, k = [W, H, vw, vh, vt, st, sb, sl, sr, fs, sc.width || 0, sc.height || 0, window.screenY || 0, band].join(',');
    if (k !== last && n < 8) { last = k; clearTimeout(tm); tm = setTimeout(function () { n++; hwvpLog(k); }, 800); }
    de.classList.add('onf-hwx');   // 값을 다 단 뒤에 켠다(반쯤 단 값으로 액자가 0 이 되지 않게)
  } catch (e) {} }
  /* 📺 TV 위 띠(Peter 2026-11-04 두 번째 TV 사진 「아래 여백은 생겼는데 위가 아직 한참 넓어」) — 기록 hwvp:3008,1560,…,전체 화면 1:
     아이패드 창을 모니터로 옮겨 전체 화면이어도 창 위쪽 ~130px 는 아이패드 상태 줄 자리라 창이 TV 보다 낮다(3008÷1560 = 1.93 > 16:9).
     창 안 가운데 = TV 로 보면 그 띠만큼 아래로 쏠림 → 그 띠만큼 아래를 비워 TV 전체 기준 가운데로.
     띠 = 화면 크기를 알려 주면(screen.width 가 창 폭과 같고 더 높으면) 그 차 · 모르면 16:9 화면으로 셈 · 아이패드·전체 화면만 · 창 높이의 15% 넘으면(21:9 등) 안 함 */
  function tvBand(W, H, fs) {
    if (!fs || devKind() !== 'ipad' || !(W > 0 && H > 0)) return 0;
    var sc = window.screen || {}, sw = sc.width || 0, sh = sc.height || 0, b = Math.abs(sw - W) <= 2 && sh > H ? sh - H : W / H > 16 / 9 + 0.02 ? Math.round(W * 9 / 16 - H) : 0;
    return b > 0 && b <= H * 0.15 ? Math.round(b) : 0;
  }
  function hwvpLog(k) {
    try { ONF.frame.beacon({ k: 'perf', c: 'hwvp:' + k }); } catch (e) {}   // 공용 한 줄(기기 d·누구 b 를 붙인다)
  }
  function devKind() { return ONF.frame.dev(); }
  window.addEventListener('resize', fit);
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', fit); window.visualViewport.addEventListener('scroll', fit); }
  document.addEventListener('fullscreenchange', function () { fit(); setTimeout(fit, 300); });
  document.addEventListener('webkitfullscreenchange', function () { fit(); setTimeout(fit, 300); });
  if (document.body) fit(); else document.addEventListener('DOMContentLoaded', fit);
  window.onfHwxFit = fit;   // 검사용
} catch (e0) {} })();

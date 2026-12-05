/* 검사 흉내용 — 진짜 assets/onf-frame.js 를 한 번 더 싣고 공용 손(ONF.frame)을 꺼낸다(2026-12-06 두 껍데기 한 지붕 2차).
   선생님 껍데기 조각을 vm 에서 돌리는 검사들은 ONF 를 { frame: { WORKER } } 정도로만 흉내 낸다 — 껍데기가 이제 onf-frame.js 의
   theme·sab·bk·… 를 부르므로 그 흉내에 진짜 손을 넣는다.
   share(g) = g(검사의 가짜 창)를 바탕으로 한 창에 onf-frame.js 를 싣는다 — document·localStorage·location 은 g 것을 그대로(지금 값을 늦게) 읽고,
   듣는 손(addEventListener)·ONF 는 따로라 g 의 흉내를 건드리지 않는다. 실행: require('./frame-share')(g) → 2차 공용 손만 담은 평범한 객체
   ⛔ 다른 손(openApp·outOpen·isAppOrigin·WORKER …)은 안 담는다 — 「onf-frame.js 를 못 받았으면 종전 길」을 재는 검사의 흉내를 안 바꾼다. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'assets', 'onf-frame.js'), 'utf8');
const PICK = ['theme', 'sab', 'bk'];
module.exports = function share(g, src) {
  const c = Object.create(g || {});
  c.window = c; c.ONF = {}; c.addEventListener = () => {}; c.removeEventListener = () => {};
  if (!('navigator' in c)) c.navigator = { userAgent: 'node' };
  if (!('URL' in c)) { c.URL = URL; c.URLSearchParams = URLSearchParams; }   // 브라우저엔 늘 있다(vm 창엔 없다)
  vm.createContext(c); vm.runInContext(src || SRC, c, { filename: 'onf-frame.js' });
  const out = {};
  PICK.forEach((k) => { if (k in c.ONF.frame) out[k] = c.ONF.frame[k]; });
  return out;
};
module.exports.PICK = PICK;

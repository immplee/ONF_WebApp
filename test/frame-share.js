/* 검사 흉내용 — 진짜 assets/onf-frame.js 를 한 번 더 싣고 공용 손(ONF.frame)을 꺼낸다(2026-12-06 두 껍데기 한 지붕 2차).
   선생님 껍데기 조각을 vm 에서 돌리는 검사들은 ONF 를 { frame: { WORKER } } 정도로만 흉내 낸다 — 껍데기가 이제 onf-frame.js 의
   theme·sab·bk·… 를 부르므로 그 흉내에 진짜 손을 넣는다.
   share(g) = g(검사의 가짜 창)를 그 파일의 window 로 onf-frame.js 를 싣는다 — document·localStorage·location 은 g 것을 그대로(지금 값을 늦게) 읽고,
   싣는 동안만 ONF·듣는 손을 비켜 두어 g 의 흉내를 건드리지 않는다. 실행: require('./frame-share')(g) → 2차 공용 손만 담은 평범한 객체
   ⛔ 다른 손(openApp·outOpen·openExec·WORKER·OUT_BOOK …)은 안 담는다 — 「onf-frame.js 를 못 받았으면 종전 길」을 재는 검사의 흉내를 안 바꾼다. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'assets', 'onf-frame.js'), 'utf8');
const PICK = ['theme', 'sab', 'bk', 'ours', 'inside', 'isAppOrigin', 'fp', 'sw', 'kbMeasure'];
module.exports = function share(g, src) {
  g = g || {};
  const W = vm.isContext(g) ? vm.runInContext('globalThis', g) : g;   // 이미 vm 창이면 그 창 자체(검사 조각이 보는 window 와 같은 것 — vm 은 창 안에서 바탕 객체 대신 이걸 준다)
  /* global(= 그 파일의 window) 은 g 그대로 — 「우리 창 안인가」(inside·ours)가 g 와 같은 창으로 잰다.
     싣는 동안만 g 의 ONF·듣는 손을 비켜 둔다(파일 끝의 ONF.frame = … · 맨 위 듣는 손이 g 흉내를 안 건드리게) → 싣고 나서 되돌린다. */
  const keep = ['ONF', 'addEventListener', 'removeEventListener'].map((k) => [k, Object.prototype.hasOwnProperty.call(g, k), g[k]]);
  const c = Object.create(g);
  c.window = W; g.ONF = {}; g.addEventListener = () => {}; g.removeEventListener = () => {};
  if (!('navigator' in g)) c.navigator = { userAgent: 'node' };
  if (!('URL' in g)) { c.URL = URL; c.URLSearchParams = URLSearchParams; }   // 브라우저엔 늘 있다(vm 창엔 없다)
  let fr;
  try { vm.createContext(c); vm.runInContext(src || SRC, c, { filename: 'onf-frame.js' }); fr = g.ONF.frame; }
  finally { keep.forEach(([k, own, v]) => { if (own) g[k] = v; else delete g[k]; }); }
  const out = {};
  PICK.forEach((k) => { if (k in fr) out[k] = fr[k]; });
  return out;
};
module.exports.PICK = PICK;

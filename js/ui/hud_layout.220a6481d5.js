// tric crac js/ui/hud_layout.js — 時間ゲージ・塗り率シャッター・画面の大きさ合わせ layout(v0.35 の UI スクリプト 5022〜5196 行目を機械的に切り出し。docs/architecture.md 参照)
'use strict';
/* ===== v0.33 時間ゲージ・塗り率シャッター演出(暫定値・実機確認後に調整可能) =====
   ・時間ゲージ: 実際の設定試合時間(S.rules.time)を 100% とし、残り時間に応じて右から左へ滑らかに減少(終了時 0%)
   ・シャッター(案A): 現行の非表示ルール S.rules.hide(標準20秒、DEBUG可変)に連動し、hide+leadSec(標準25秒)から降り始め hide(標準20秒)で完全閉鎖 */
const HUD_FX = {
  time: {
    heightPc: 12,
    heightLand: 9,
    warnSec: 20,
    dangerSec: 10,
    colorGreen: '#2ed573',
    colorYellow: '#f5c52b',
    colorRed: '#ff4757',
  },
  shutter: {
    leadSec: 5,
    slamAmp: 2.5,
    slamDurMs: 220,
    seVol: 0.65,
  },
};
let shutterClosed = false, shutterSeBuf = null, shutterSePromise = null;
function applyHudFxStyle() {
  const r = $('app');
  if (!r) return;
  r.style.setProperty('--time-h', HUD_FX.time.heightPc + 'px');
  r.style.setProperty('--time-h-land', HUD_FX.time.heightLand + 'px');
  r.style.setProperty('--slam-amp', HUD_FX.shutter.slamAmp + 'px');
  r.style.setProperty('--slam-dur', HUD_FX.shutter.slamDurMs + 'ms');
}
function preloadShutterSe() {
  const url = ASSETS.se && ASSETS.se.shutterClose;
  if (!url || !actx || RULES.sound !== 'on' || shutterSeBuf || shutterSePromise) return;
  shutterSePromise = fetch(url)
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
    .then(ab => actx.decodeAudioData(ab))
    .then(b => { shutterSeBuf = b; shutterSePromise = null; return b; })
    .catch(() => { shutterSePromise = null; return null; });
}
function playShutterCloseSe() {
  const url = ASSETS.se && ASSETS.se.shutterClose;
  if (!url || RULES.sound !== 'on' || !audioCanRun() || isLabOpen() || document.hidden) return;
  const playBuf = b => {
    if (!b || RULES.sound !== 'on' || !audioCanRun() || isLabOpen() || document.hidden) return;
    try {
      const s = actx.createBufferSource(), g = actx.createGain(), t = actx.currentTime;
      s.buffer = b; s.loop = false;
      g.gain.setValueAtTime(HUD_FX.shutter.seVol, t);
      s.connect(g).connect(audioOutput('sound'));
      s.onended = () => { try { s.disconnect(); g.disconnect(); } catch (_) {} };
      s.start(t, 0);
    } catch (_) {}
  };
  if (shutterSeBuf) { playBuf(shutterSeBuf); return; }
  preloadShutterSe();
  if (shutterSePromise) shutterSePromise.then(b => playBuf(b));
}
function timeGaugeState(st = S) {
  const total = Math.max(1, (st && st.rules && st.rules.time) || 90);
  const left = st ? Math.max(0, Math.min(total, st.timeLeft)) : total;
  const ratio = left / total;
  const zone = left <= HUD_FX.time.dangerSec ? 'red' : left <= HUD_FX.time.warnSec ? 'yellow' : 'green';
  const color = zone === 'red' ? HUD_FX.time.colorRed : zone === 'yellow' ? HUD_FX.time.colorYellow : HUD_FX.time.colorGreen;
  return { total, left, ratio, pct: Math.round(ratio * 100), zone, color };
}
function shutterProgress(st = S) {
  const h = st && st.rules && st.rules.hide;
  if (h === undefined || h === 'off' || !(h > 0)) return 0;
  if (phase === 'play') {
    const startAt = h + HUD_FX.shutter.leadSec;
    if (st.timeLeft >= startAt) return 0;
    if (st.timeLeft <= h) return 1;
    return Math.max(0, Math.min(1, (startAt - st.timeLeft) / Math.max(0.001, HUD_FX.shutter.leadSec)));
  }
  if (phase === 'finish') return !(rs && rs.revealed) && st.timeLeft <= h ? 1 : 0;
  return 0;
}
function updateHUD() {
  applyHudFxStyle();
  $('app').classList.toggle('calm', calm());
  const cs = counts(S), n = cs.length, pc = cs.map(c => c / S.paintable * 100); // チーム戦は cs がチームごと(2つ)
  const tg = timeGaugeState(S);
  const tf = $('timeFill'), tEl = $('timeGauge');
  tf.style.transform = `scaleX(${tg.ratio.toFixed(5)})`;
  tf.style.backgroundColor = tg.color;
  tEl.setAttribute('aria-valuenow', String(tg.pct));
  const hide = scoreHidden();
  const sp = shutterProgress(S);
  const shEl = $('gShutter'), gEl = $('gauge');
  shEl.style.transform = `translateY(${((sp - 1) * 100).toFixed(2)}%)`;
  if (phase === 'play' && sp >= 1 && !shutterClosed) {
    shutterClosed = true;
    if (!calm()) { gEl.classList.remove('slam'); void gEl.offsetWidth; gEl.classList.add('slam'); }
    playShutterCloseSe();
  } else if (sp < 1) {
    shutterClosed = false;
    gEl.classList.remove('slam');
  }
  gEl.classList.toggle('secret', hide);
  gEl.classList.toggle('hurry', phase === 'play' && hurryOn); // v0.38 残り11秒から TIME OVER! まで HURRY UP!
  if (hide) { // 長さ・色の割合・数字・順位を出さない(v0.34 顔アイコン対応・フォールバックは推しマーク)
    $('gBt').innerHTML = charInlineIconHtml(TSTYLE[0].id, TSTYLE[0].main);
    $('gPt').innerHTML = TSTYLE.slice(1).map(s => charInlineIconHtml(s.id, s.main)).join('');
  } else {
    pc.forEach((p, k) => { const el = $('gS' + k); if (el) el.style.width = p + '%'; });
    // チーム戦は1対1と同じ形(左=あなたのチーム、右=あいてのチーム。アイコンはリーダーのキャラ)
    $('gBt').innerHTML = `${charInlineIconHtml(TSTYLE[0].id, TSTYLE[0].main)} ${Math.round(pc[0])}%`;
    $('gPt').innerHTML = n === 2 ? `${Math.round(pc[1])}% ${charInlineIconHtml(TSTYLE[1].id, TSTYLE[1].main)}` : `${ranksOf(cs)[0]}位/${n}人`;
  }
  updatePadUI();
}
window.__hudFx = {
  HUD_FX, timeGaugeState, shutterProgress, playShutterCloseSe, preloadShutterSe,
  getState: () => ({
    time: timeGaugeState(S),
    shutter: shutterProgress(S),
    shutterClosed,
    hide: scoreHidden(),
    secretClass: $('gauge').classList.contains('secret'),
    slamClass: $('gauge').classList.contains('slam'),
    shutterTransform: $('gShutter').style.transform,
    fillTransform: $('timeFill').style.transform,
    fillColor: $('timeFill').style.backgroundColor,
    gBt: $('gBt').textContent,
    gPt: $('gPt').textContent,
  }),
};
const isLandscapeMobile = () => window.innerWidth >= 560 && window.innerHeight <= 520;
function layout() {
  const land = isLandscapeMobile();
  $('app').classList.toggle('land', land);
  if (land) {
    // v0.31 スマホ横画面: 左=移動・中央=盤面最大化・右=花火ボタン(縦積みの -130 を撤廃し盤面を最大化)
    const hudH = $('hud').offsetHeight || 48;
    $('app').style.setProperty('--hud-h', hudH + 'px');
    const sideMin = window.innerWidth >= 700 ? 132 : 114;
    const availW = window.innerWidth - sideMin * 2 - 12;
    const availH = window.innerHeight - hudH - 8;
    W = Math.max(160, Math.floor(Math.min(availW, availH, 640))); DPR = window.devicePixelRatio || 1;
    itemBarMode = 'side';
    $('itemBar').style.maxHeight = Math.max(88, W - 118) + 'px';
    $('stageWrap').style.marginTop = '2px';
    $('itemBar').classList.add('atSide'); $('itemBar').classList.remove('atTop');
  } else {
    const hudH = $('hud').offsetHeight + 6;
    const availW = Math.min(window.innerWidth, 640) - 12; let availH = window.innerHeight - hudH - 130;
    W = Math.max(160, Math.floor(Math.min(availW, availH))); DPR = window.devicePixelRatio || 1;
    // v0.20 効果の一覧の置き場所:横長で盤面の右に幅が足りれば右、そうでなければ盤面の上(その分の高さを先に空けておく。効果の有無で盤面が動かないように)
    // 盤面の高さに7種類が収まらなければ列を増やす(縦に長くはみ出さない)。その列の数の幅が右に要る
    const perCol = Math.max(1, Math.floor((W + 4) / (ITEM_VFX.barH + 4))), cols = Math.ceil(ITEM_KINDS.length / perCol);
    itemBarMode = window.innerWidth > window.innerHeight && (window.innerWidth - W) / 2 >= ITEM_VFX.sideRoom * cols ? 'side' : 'top';
    $('itemBar').style.maxHeight = itemBarMode === 'side' ? W + 'px' : '';
    if (itemBarMode === 'top') { availH -= ITEM_VFX.barH + 4; W = Math.max(160, Math.floor(Math.min(availW, availH))); }
    $('stageWrap').style.marginTop = itemBarMode === 'top' ? (ITEM_VFX.barH + 6) + 'px' : '6px';
    $('itemBar').classList.toggle('atSide', itemBarMode === 'side'); $('itemBar').classList.toggle('atTop', itemBarMode === 'top');
  }
  cv.width = W * DPR; cv.height = W * DPR; cv.style.width = W + 'px'; cv.style.height = W + 'px';
  fxTop.width = W * DPR; fxTop.height = W * DPR; fxTop.style.width = W + 'px'; fxTop.style.height = W + 'px';
  fxLines.width = W * DPR; fxLines.height = W * DPR; fxLines.style.width = W + 'px'; fxLines.style.height = W + 'px'; resFx.dirty = true;
  if ((phase === 'finish' || phase === 'result') && rs && rs.revealed && rs.shape) drawHero(rs.shape.heroes, rs.shape.crown, true); // v0.31 リザルト表示中の画面回転・リサイズ時に勝者画像を再計算・再描画
  CS = W / VIEW;
}
function baseView() { return RULES.view === 'cam' ? Math.min(13, S.N) : S.N; }
// カメラとズーム。補間は経過時間に合わせる(端末のフレームレートで追従の速さが変わらないように)
function updateCam(dt) {
  const N = S.N;
  if (peekT > 0) peekT = Math.max(0, peekT - dt);
  targetView = peekT > 0 || showAll ? N : baseView();
  if (showAll && calm()) VIEW = targetView; // 控えめ:ズームせずに切り替える
  const kz = 1 - Math.pow(0.004, dt); VIEW += (targetView - VIEW) * kz; if (Math.abs(targetView - VIEW) < 0.01) VIEW = targetView;
  CS = W / VIEW;
  const p = S.players[0], tx = Math.max(0, Math.min(N - VIEW, p.x - VIEW / 2)), ty = Math.max(0, Math.min(N - VIEW, p.y - VIEW / 2));
  const k = 1 - Math.pow(1.5e-6, dt); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  if (VIEW >= N - 0.01) { cam.x = 0; cam.y = 0; }
}
window.addEventListener('resize', layout);
// v0.38 HURRY UP! の画像が読めないときは文字で出す(進行は止めない)
(() => {
  const box = $('gHurry'), im = box && box.querySelector('img');
  if (!im) return;
  const fail = () => box.classList.add('noImg');
  im.addEventListener('error', fail);
  if (ASSETS.ui.hurryUp && !im.getAttribute('src')) im.src = ASSETS.ui.hurryUp;
  if (im.complete && !im.naturalWidth) fail();
})();

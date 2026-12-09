// tric crac js/loop.js — 毎フレームのループ・画面離脱と復帰(v0.35 の UI スクリプト 7382〜7492 行目を機械的に切り出し。docs/architecture.md 参照)
'use strict';
// ===== ループ & 復帰ライフサイクル(v0.34 別ウィンドウ・アプリ復帰時の rAF 停止/例外耐性・連続例外上限・AudioContext/入力復旧) =====
let last = performance.now(), clock = 0, acc = 0, rafId = 0, lastLoopAt = performance.now();
let loopErrors = 0, loopConsecErrors = 0, loopHalted = false, loopLastError = null, appSuspended = false, resumeCount = 0;
function scheduleLoop() {
  if (rafId || loopHalted) return;
  rafId = requestAnimationFrame(loop);
}
function resetLoopGuard() {
  const wasHalted = loopHalted;
  loopHalted = false; loopConsecErrors = 0;
  if (wasHalted) { last = performance.now(); acc = 0; scheduleLoop(); }
}
function ensureLoop(force = false) {
  if (loopHalted && !force) return;
  if (force && loopHalted) { loopHalted = false; loopConsecErrors = 0; }
  const now = performance.now();
  if (force || !rafId || now - lastLoopAt > 250) {
    if (rafId) { try { cancelAnimationFrame(rafId); } catch (_) {} rafId = 0; }
    last = now; acc = 0;
    scheduleLoop();
  }
}
function ensureHowLoop() {
  if (howLoopHalted || !howDemo || !howDemo.list || !howDemo.list.length) return;
  if (howDemo.raf) { try { cancelAnimationFrame(howDemo.raf); } catch (_) {} howDemo.raf = 0; }
  howDemo.last = performance.now();
  howDemo.raf = requestAnimationFrame(howLoop);
}
function onAppSuspend(reason = '') {
  appSuspended = true;
  releaseInputs(); downKeys.clear();
  acc = 0;
  bgmVisible(false);
}
function onAppResume(reason = '') {
  if (document.hidden) return;
  resumeCount++;
  const wasSuspended = appSuspended;
  appSuspended = false;
  if (wasSuspended) { releaseInputs(); downKeys.clear(); }
  last = performance.now(); acc = 0;
  if (!isMenu(phase)) { try { layout(); } catch (_) {} }
  if (!loopHalted) ensureLoop(true);
  ensureHowLoop();
  ensureAudio();
  bgmVisible(true);
  if (!loopHalted && !settingsOpen() && !isMenu(phase) && S) {
    try { updateHUD(); render(S, clock); drawResFx(); } catch (err) {
      try { console.error('[tric-crac resume render]', err); } catch (_) {}
    }
  }
}
function loop(now) {
  rafId = 0;
  const tNow = Number.isFinite(now) ? now : performance.now();
  lastLoopAt = performance.now();
  const dt = Math.max(0, Math.min(.1, (tNow - last) / 1000)); last = tNow; // 最初のフレームの時刻が少し前になることがあるので負にしない
  try {
    if (document.hidden) {
      acc = 0;
    } else if (!settingsOpen() && !isMenu(phase)) {
      clock += dt;
      updatePhase(dt);
      acc += dt;
      while (acc >= FIXED) { // ルール処理は固定時間刻み、描画は端末のフレームに合わせる
        if (phase === 'play' && S.started && !S.ended) {
          const inputs = [humanInput(S, FIXED), ...cpus.map(c => c.input(S, FIXED))];
          step(S, inputs, FIXED); humanAfterStep(S, FIXED);
        }
        acc -= FIXED;
      }
      consumeEvents(S); updateFx(dt); updateCam(dt); updateHUD(); updateItemUI(dt); // updateItemUI(v0.20)
      render(S, clock); updateResFx(dt); drawResFx();
    } else {
      clock += dt;
      acc = 0;
    }
    loopConsecErrors = 0;
  } catch (err) {
    loopErrors++;
    loopConsecErrors++;
    loopLastError = {
      name: err && err.name ? String(err.name) : 'Error',
      message: err && err.message ? String(err.message) : String(err),
      at: performance.now(),
      count: loopErrors,
    };
    acc = 0;
    try { console.error('[tric-crac loop]', err); } catch (_) {}
    if (loopConsecErrors >= LOOP_MAX_CONSEC_ERR) {
      loopHalted = true;
      releaseInputs(); downKeys.clear();
      try { console.error('[tric-crac loop] 連続例外上限到達のためメインループを一時停止しました', loopLastError); } catch (_) {}
    }
  } finally {
    if (!loopHalted) scheduleLoop();
  }
}
window.__lifecycle = {
  LOOP_MAX_CONSEC_ERR, ensureLoop, ensureHowLoop, resetLoopGuard, onAppSuspend, onAppResume,
  getState: () => ({
    rafId, lastLoopAt, clock, acc, appSuspended, resumeCount,
    loopErrors, loopConsecErrors, loopHalted, loopLastError: loopLastError ? { ...loopLastError } : null,
    howLoopErrors, howLoopConsecErrors, howLoopHalted, howLoopLastError: howLoopLastError ? { ...howLoopLastError } : null,
    hidden: document.hidden,
    audioState: actx ? actx.state : 'none',
    phase,
    howRaf: howDemo ? howDemo.raf : 0,
  }),
};


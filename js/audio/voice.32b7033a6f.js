// tric crac js/audio/voice.js — カウントダウンボイス(v0.35 の UI スクリプト 7242〜7381 行目を機械的に切り出し。docs/architecture.md 参照)
'use strict';
// ===== v0.33 開始・終了カウントダウンボイス(試験実装・BGM/ジングルとは別管理) =====
/* ・3・2・1・START!・FINISH! の各演出タイミングで 1 回再生(進行を止めない・既存カウントダウン時間/BGM/終了処理を変えない)
   ・BGM/ジングルとは独立したキャッシュ・世代番号・設定(OPTIONS.voice、既定 ON)で管理し、差し替え・音量調整・無効化が容易
   ・再戦・タイトル復帰・画面遷移・設定中断・#lab では即停止＆遅延読み込みを無効化し、別試合・別画面への混入を防ぐ */
const VOICE = {
  enabled: true,         // 一括無効化フラグ
  vol: 0.65,             // ボイス基準音量(実機確認後に調整可能)
  playSeWithVoice: true, // ボイス ON 時も既存 SE(cd/go/end)を鳴らすか(後で切替可能)
  stopOnReveal: false,   // 勝敗公開(stageReveal)時に再生中の FINISH ボイスを止めるか(重なり調整用)
  stopFade: 0.04,        // 中断時の短いフェードアウト(秒)
  maxDelayMs: 350,       // 非同期読み込みが遅れすぎた場合にズレ再生を避ける上限(ms)
  trackVol: {
    3: 1.00,
    2: 1.08,
    1: 0.95,
    start: 0.95,
    finish: 1.20,
  },
};
const voiceCache = new Map(); // url -> { buf, loading, promise }
let voiceSeq = 0, voiceMatchId = 0, voiceActive = null;
function voiceIsOn() { return !!(VOICE.enabled && OPTIONS.voice === 'on'); }
function voiceShouldPlaySe() { return !!(VOICE.playSeWithVoice || !voiceIsOn()); }
function voiceVolFor(key) { return VOICE.vol * (VOICE.trackVol[key] ?? 1); }
let voiceLoadSeq = 0;
function voiceLoadUrl(url) {
  if (!url || !actx) return Promise.resolve(null);
  let e = voiceCache.get(url);
  if (e && e.buf) return Promise.resolve(e);
  if (e && e.promise) return e.promise;
  if (!e) { e = { buf: null, loading: false, promise: null, loadId: 0 }; voiceCache.set(url, e); }
  const ctx = actx;
  const loadId = ++voiceLoadSeq;
  e.loading = true; e.loadId = loadId;
  let p = null;
  const isCurrent = () => voiceCache.get(url) === e && e.loadId === loadId && e.promise === p;
  p = fetch(url)
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
    .then(ab => {
      if (!isCurrent()) return null;
      if (!ctx || ctx.state === 'closed' || actx !== ctx) throw new Error('AudioContext closed');
      return ctx.decodeAudioData(ab);
    })
    .then(b => {
      if (!isCurrent()) return null;
      if (!b || !ctx || ctx.state === 'closed' || actx !== ctx) throw new Error('AudioContext closed');
      e.buf = b; e.loading = false; e.promise = null;
      return e;
    })
    .catch(() => {
      if (!isCurrent()) return null;
      e.loading = false; e.promise = null;
      if (!e.buf) voiceCache.delete(url);
      return null;
    });
  e.promise = p;
  return p;
}
function voicePreloadAll() {
  if (!voiceIsOn() || !actx || isLabOpen()) return;
  for (const url of Object.values(ASSETS.voice || {})) if (url) voiceLoadUrl(url);
}
function voiceDisconnect(rec) {
  if (!rec) return;
  try { rec.src.onended = null; } catch (_) {}
  try { rec.src.disconnect(); } catch (_) {}
  try { rec.gain.disconnect(); } catch (_) {}
}
function voiceStopActive() {
  const rec = voiceActive;
  voiceActive = null;
  if (!rec) return;
  try {
    rec.src.onended = () => voiceDisconnect(rec);
    if (actx && actx.state === 'running') {
      const t = actx.currentTime, f = Math.max(0.01, VOICE.stopFade || 0.04);
      rec.gain.gain.cancelScheduledValues(t);
      rec.gain.gain.setValueAtTime(rec.gain.gain.value, t);
      rec.gain.gain.linearRampToValueAtTime(0, t + f);
      rec.src.stop(t + f + 0.02);
    } else {
      rec.src.stop();
      voiceDisconnect(rec);
    }
  } catch (_) { voiceDisconnect(rec); }
}
function voiceStop() {
  voiceSeq++;
  voiceMatchId++;
  voiceStopActive();
}
function voicePhaseValid(key) {
  if (isLabOpen() || settingsOpen()) return false;
  if (key === '3' || key === '2' || key === '1') return phase === 'countdown';
  if (key === 'start') return phase === 'play';
  if (key === 'finish') return (phase === 'finish' || phase === 'result') && !(VOICE.stopOnReveal && rs && rs.revealed);
  return false;
}
function voicePlay(key) {
  if (!voiceIsOn() || isLabOpen() || document.hidden) return;
  const url = ASSETS.voice && ASSETS.voice[key];
  if (!url || !audioCanRun()) return; // 自動再生制限下・未解禁時は例外を出さず安全にスキップ
  const seq = ++voiceSeq, matchId = voiceMatchId, reqAt = performance.now();
  const startBuf = (e, asyncLoaded) => {
    if (seq !== voiceSeq || matchId !== voiceMatchId) return;
    if (!e || !e.buf || !voiceIsOn() || !audioCanRun() || document.hidden) return;
    if (!voicePhaseValid(key)) return;
    if (asyncLoaded && performance.now() - reqAt > (VOICE.maxDelayMs || 350)) return;
    voiceStopActive();
    try {
      const s = actx.createBufferSource(), g = actx.createGain(), t = actx.currentTime;
      s.buffer = e.buf; s.loop = false;
      g.gain.setValueAtTime(voiceVolFor(key), t);
      s.connect(g).connect(audioOutput('voice'));
      const rec = { src: s, gain: g, key, seq, matchId };
      voiceActive = rec;
      s.onended = () => {
        if (voiceActive === rec) voiceActive = null;
        voiceDisconnect(rec);
      };
      s.start(t, 0);
    } catch (_) { voiceActive = null; }
  };
  const cached = voiceCache.get(url);
  if (cached && cached.buf) { startBuf(cached, false); return; }
  voiceLoadUrl(url).then(loaded => startBuf(loaded, true));
}
window.__voice = {
  VOICE, voiceCache, voiceLoadUrl, voicePlay, voiceStop, voiceStopActive, voicePreloadAll, voiceIsOn, voiceShouldPlaySe,
  getState: () => ({
    enabled: VOICE.enabled,
    opt: OPTIONS.voice,
    active: voiceActive ? { key: voiceActive.key, seq: voiceActive.seq, matchId: voiceActive.matchId } : null,
    cachedKeys: Object.keys(ASSETS.voice || {}).filter(k => voiceCache.get(ASSETS.voice[k])?.buf),
    matchId: voiceMatchId,
    seq: voiceSeq,
  }),
};
function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (_) {} }


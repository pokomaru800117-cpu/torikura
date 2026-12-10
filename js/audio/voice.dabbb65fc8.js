// tric crac js/audio/voice.js — カウントダウンボイス(v0.35 の UI スクリプト 7242〜7381 行目を機械的に切り出し。docs/architecture.md 参照)
'use strict';
// ===== v0.33 開始・終了カウントダウンボイス(BGM/ジングルとは別管理) =====
/* v0.38 アナウンスボイスを Kenney「Voiceover Pack #1」に差し替え。女性・男性を OPTIONS.voiceType で選ぶ(既定は女性)。
   READY!・3・2・1・GO!(開始)、HURRY UP!(残り11秒)・3・2・1(残り3〜1秒)、TIME OVER!(終了)。
   演出音の優先順位(voiceCue):VOICE ON → ボイスだけ／VOICE OFF・SE ON → 既存の SE だけ／両方 OFF・一括ミュート中 → 無音。
   v0.38 2-1:「VOICE OFF」は、ボイスの個別ミュートか音量 0%。「SE OFF」は、SE の個別ミュート(出力 0)。
   ボイスの読み込みに失敗した(または失敗が分かっている)ときは既存の SE で代わりに鳴らす。進行は止めない */
/* ・3・2・1・START!・FINISH! の各演出タイミングで 1 回再生(進行を止めない・既存カウントダウン時間/BGM/終了処理を変えない)
   ・BGM/ジングルとは独立したキャッシュ・世代番号・設定(OPTIONS.voice、既定 ON)で管理し、差し替え・音量調整・無効化が容易
   ・再戦・タイトル復帰・画面遷移・設定中断・#lab では即停止＆遅延読み込みを無効化し、別試合・別画面への混入を防ぐ */
const VOICE = {
  enabled: true,         // 一括無効化フラグ
  vol: 0.65,             // ボイス基準音量(実機確認後に調整可能)
  playSeWithVoice: false, // v0.38 ボイス ON のときは、対応する既存 SE(cd/go/end/tick)を鳴らさない(ボイスだけ)
  stopOnReveal: false,   // 勝敗公開(stageReveal)時に再生中の FINISH ボイスを止めるか(重なり調整用)
  stopFade: 0.04,        // 中断時の短いフェードアウト(秒)
  maxDelayMs: 350,       // 非同期読み込みが遅れすぎた場合にズレ再生を避ける上限(ms)
  trackVol: { // v0.38 Kenney のボイスはどれも同じ扱い(1.00)。実機で聞いて調整できる
    ready: 1.00,
    3: 1.00,
    2: 1.00,
    1: 1.00,
    go: 1.00,
    hurry_up: 1.00,
    time_over: 1.00,
  },
};
const VOICE_TYPES = ['female', 'male']; // v0.38 アナウンスボイスの声(オプション「アナウンスボイス」)
function voiceGender() { return OPTIONS.voiceType === 'male' ? 'male' : 'female'; }
function voiceUrl(key, g = voiceGender()) { const set = ASSETS.voice && ASSETS.voice[g]; return (set && set[key]) || null; }
const voiceFailed = new Set(); // v0.38 読み込み・デコードに失敗した URL(SE で代わりに鳴らす。次に読み込めたら消す)
const voiceCache = new Map(); // url -> { buf, loading, promise }
let voiceSeq = 0, voiceMatchId = 0, voiceActive = null;
// v0.38 2-1 ボイスを個別ミュートしたとき・音量 0% のときは、旧「ボイスなし」と同じく既存の SE で知らせる(開発者決定)。
// 一括ミュート中はボイスのまま(出力が 0 なので無音)
function voiceIsOn() { return !!(VOICE.enabled && OPTIONS.voice === 'on' && !OPTIONS.voiceMuted && OPTIONS.voiceVolume > 0); }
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
      voiceFailed.delete(url);
      return e;
    })
    .catch(() => {
      if (!isCurrent()) return null;
      e.loading = false; e.promise = null;
      if (!e.buf) { voiceCache.delete(url); voiceFailed.add(url); }
      return null;
    });
  e.promise = p;
  return p;
}
function voicePreloadAll() {
  if (!voiceIsOn() || !actx || isLabOpen()) return;
  const set = (ASSETS.voice && ASSETS.voice[voiceGender()]) || {}; // v0.38 選んでいる声だけ先読みする
  for (const url of Object.values(set)) if (url) voiceLoadUrl(url);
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
  if (key === 'ready') return phase === 'countdown';
  if (key === '3' || key === '2' || key === '1') return phase === 'countdown' || phase === 'play'; // v0.38 残り3〜1秒でも使う
  if (key === 'go' || key === 'hurry_up') return phase === 'play';
  if (key === 'time_over') return (phase === 'finish' || phase === 'result') && !(VOICE.stopOnReveal && rs && rs.revealed);
  return false;
}
// v0.38 seFallback:読み込みに失敗したとき(遅れすぎていなければ)代わりに鳴らす既存 SE の種類
function voicePlay(key, seFallback = null) {
  if (!voiceIsOn() || isLabOpen() || document.hidden) return;
  const url = voiceUrl(key);
  if (!url || !audioCanRun()) return; // 自動再生制限下・未解禁時は例外を出さず安全にスキップ
  const seq = ++voiceSeq, matchId = voiceMatchId, reqAt = performance.now();
  const startBuf = (e, asyncLoaded) => {
    if (seq !== voiceSeq || matchId !== voiceMatchId) return;
    if (asyncLoaded && performance.now() - reqAt > (VOICE.maxDelayMs || 350)) return;
    if (!voicePhaseValid(key) || document.hidden) return;
    if (!e || !e.buf) { if (seFallback) sfx(seFallback); return; } // 読み込み失敗 → 既存 SE
    if (!voiceIsOn() || !audioCanRun()) return;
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
// v0.38 演出音を1つ鳴らす:VOICE ON ならボイスだけ(失敗が分かっている素材なら SE)、VOICE OFF なら既存 SE だけ。
// sfx は SE OFF なら鳴らない。一括ミュート中は出力が 0 なので無音。戻り値は 'voice' | 'se' | 'none'(テスト用)
let voiceCueLog = [];
function voiceCue(key, seKind = null) {
  let how = 'none';
  const url = voiceUrl(key);
  if (voiceIsOn() && url && !voiceFailed.has(url)) { voicePlay(key, seKind); how = 'voice'; }
  else if (seKind) { sfx(seKind); how = 'se'; }
  voiceCueLog.push({ key, se: seKind, how, phase, at: performance.now() });
  if (voiceCueLog.length > 60) voiceCueLog.shift();
  return how;
}
window.__voice = {
  VOICE, voiceCache, voiceFailed, voiceLoadUrl, voicePlay, voiceCue, voiceStop, voiceStopActive, voicePreloadAll, voiceIsOn, voiceShouldPlaySe, voiceUrl, voiceGender,
  cueLog: () => voiceCueLog.slice(), clearCueLog: () => { voiceCueLog = []; },
  getState: () => ({
    enabled: VOICE.enabled,
    opt: OPTIONS.voice,
    type: voiceGender(),
    active: voiceActive ? { key: voiceActive.key, seq: voiceActive.seq, matchId: voiceActive.matchId } : null,
    cachedKeys: Object.keys(ASSETS.voice[voiceGender()] || {}).filter(k => voiceCache.get(voiceUrl(k))?.buf),
    matchId: voiceMatchId,
    seq: voiceSeq,
  }),
};
function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (_) {} }


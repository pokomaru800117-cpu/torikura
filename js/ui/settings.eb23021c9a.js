// tric crac js/ui/settings.js — オプション画面(表示・操作・サウンドの3タブ)(v0.35 の UI スクリプト 6359〜6471 行目を機械的に切り出し。docs/architecture.md 参照)
'use strict';
// ===== 設定画面(v0.35 3タブ構成＋不要表示設定の廃止) =====
/* v0.12/v0.35 設定画面(オプション)。表示・操作・サウンドの3タブでいつでも変えられる(通常の対戦とDEBUG対戦で共通)。
   DEBUG対戦の最中だけ「ルール(DEBUG)」タブを追加し、詳細ルール(と人数・試合時間・盤面)も変えられる */
const SHOW_FONT_LAB = true;
const SET_TABS_BASE = [
  { id: 'general', label: '一般', groups: ['display', 'control'] },
  { id: 'sound', label: 'サウンド', groups: ['sound'] },
  { id: 'tracks', label: 'サントラ', groups: [] },
];
let setTab = 'general';
function getSetTabs() {
  const tabs = SET_TABS_BASE.slice();
  if (SHOW_FONT_LAB) tabs.push({ id: 'fonts', label: '検証', groups: [] });
  if (DEBUG.on && setFrom === 'battle') tabs[0] = { ...tabs[0], groups: [...tabs[0].groups, 'match', 'game'] };
  return tabs;
}
function selectSettingsTab(tabId, { focusTab = false } = {}) {
  const tabs = getSetTabs();
  const next = tabs.some(t => t.id === tabId) ? tabId : 'general';
  const changed = setTab !== next;
  if (changed && setTab === 'tracks') stopTrackPreview();
  setTab = next;
  buildSettings({ focusTabId: focusTab ? next : null });
  if (changed && $('setBody')) $('setBody').scrollTop = 0;
}
function buildSettings({ focusTabId = null } = {}) {
  const root = $('settings'), tabBox = $('setTabs'), box = $('setRows'), body = $('setBody');
  const tabs = getSetTabs();
  if (!tabs.some(t => t.id === setTab)) setTab = 'general';
  const curTab = tabs.find(t => t.id === setTab) || tabs[0];
  let focusSel = focusTabId ? `.setTab[data-tab="${focusTabId}"]` : null;
  if (!focusSel && root) {
    const ae = document.activeElement;
    if (ae && root.contains(ae)) {
      if (ae.classList.contains('setTab') && ae.dataset.tab) focusSel = `.setTab[data-tab="${ae.dataset.tab}"]`;
      else if (ae.classList.contains('opt') && ae.dataset.key != null && ae.dataset.val != null) focusSel = `.opt[data-key="${ae.dataset.key}"][data-val="${ae.dataset.val}"]`;
      else if (ae.tagName === 'SELECT' && ae.dataset.key) focusSel = `select[data-key="${ae.dataset.key}"]`;
    }
  }
  if (fontObserver) { fontObserver.disconnect(); fontObserver = null; }
  tabBox.innerHTML = '';
  for (let i = 0; i < tabs.length; i++) {
    const t = tabs[i], active = t.id === curTab.id;
    const tb = document.createElement('button');
    tb.type = 'button';
    tb.className = 'setTab' + (active ? ' on' : '');
    tb.id = 'setTab_' + t.id;
    tb.dataset.tab = t.id;
    tb.setAttribute('role', 'tab');
    tb.setAttribute('aria-selected', String(active));
    tb.setAttribute('aria-controls', 'setBody');
    tb.tabIndex = active ? 0 : -1;
    tb.textContent = t.label;
    tb.onclick = () => selectSettingsTab(t.id, { focusTab: true });
    tb.onkeydown = e => {
      let idx = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') idx = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') idx = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') idx = 0;
      else if (e.key === 'End') idx = tabs.length - 1;
      if (idx >= 0) { e.preventDefault(); selectSettingsTab(tabs[idx].id, { focusTab: true }); }
    };
    tabBox.appendChild(tb);
  }
  if (body) body.setAttribute('aria-labelledby', 'setTab_' + curTab.id);

  box.innerHTML = '';
  const dbgRules = DEBUG.on && setFrom === 'battle';
  const groups = curTab.groups;
  for (const d of [...SET_DEF, ...UI_SET_EXTRA]) {
    if (!groups.includes(d.g) || (dbgRules && d.key === 'cpu')) continue; // DEBUGのCPUの強さはCPUごとの設定を使う
    if (d.key && FIXED_OPTION_KEYS.has(d.key)) continue; // v0.35 廃止済み表示設定は出さない
    if (d.h) {
      if (dbgRules && ['game', 'match'].includes(d.g)) { const h = document.createElement('h3'); h.textContent = `${d.h}(DEBUG)`; box.appendChild(h); }
      continue;
    }
    const isOpt = OPTION_KEYS.includes(d.key) || UI_EXTRA_KEYS.includes(d.key), cur = isOpt ? OPTIONS[d.key] : DEBUG.cfg.rules[d.key];
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = `<label>${d.label}</label><div class="opts"></div>` + (d.note ? `<div class="note">${d.note}</div>` : '');
    if (d.stage) { box.appendChild(stageRow(cur, v => { DEBUG.cfg.rules[d.key] = v; dbgSave(); syncRules(); buildSettings(); })); continue; } // v0.14 ステージは一覧の画面で選ぶ
    if (d.sel) { // 選択肢の多い項目(v0.13 被弾の秒数)はリストで選ぶ
      const s = document.createElement('select'); s.className = 'optSel'; s.dataset.key = d.key;
      for (const [v, t] of d.opts) s.appendChild(new Option(t, String(v), false, v === cur));
      s.onchange = () => { DEBUG.cfg.rules[d.key] = +s.value; dbgSave(); syncRules(); buildSettings(); };
      row.querySelector('.opts').appendChild(s); box.appendChild(row); continue;
    }
    for (const [v, t] of d.opts) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'opt' + (cur === v ? ' on' : ''); b.textContent = optText(d, v, t);
      b.dataset.key = d.key; b.dataset.val = String(v);
      b.setAttribute('aria-pressed', String(cur === v));
      b.onclick = () => { if (isOpt) setOption(d.key, v); else { DEBUG.cfg.rules[d.key] = v; dbgSave(); syncRules(); } buildSettings(); };
      row.querySelector('.opts').appendChild(b);
    }
    box.appendChild(row);
  }
  if (setTab === 'sound') buildMixControls(box);
  if (setTab === 'tracks') buildTrackList(box);
  if (setTab === 'fonts') buildFontLab(box);
  if (!storageOK) { const n = document.createElement('div'); n.className = 'note'; n.textContent = 'この開き方では端末に保存できません(ページを閉じると元に戻ります)。'; box.appendChild(n); }
  if (focusSel && root) {
    const target = root.querySelector(focusSel);
    if (target) target.focus({ preventScroll: true });
  }
}
// from: 'title'(閉じるとタイトルへ) / 'battle'(対戦は一時停止。閉じると盤面をリセットし、カウントダウンからやり直す)
function openSettings(from) {
  if (from === 'battle') { jingleStop(); voiceStop(); bgmStop(0.3); } // v0.24/v0.32/v0.33 対戦中に設定を開いたときは停止。タイトル・DEBUGからはOP曲を継続
  setFrom = from; setTab = 'general'; releaseInputs(); buildSettings();
  const dbg = DEBUG.on && from === 'battle';
  $('setTitle').textContent = dbg ? 'オプション・ルール(DEBUG)' : 'オプション';
  $('setNote').textContent = (from === 'battle' ? '対戦は一時停止中です。閉じると最初からやり直します(カウントダウンから)。' : '') +
    (dbg ? 'DEBUG対戦なので詳細ルールも変えられます(通常の対戦には影響しません)。' : '') + '★は初期設定です。';
  $('setToTitle').style.display = from === 'battle' ? 'block' : 'none';
  $('settings').style.display = 'block';
  if ($('setBody')) $('setBody').scrollTop = 0;
}
$('btnSet').onclick = () => { if (!isMenu(phase)) openSettings('battle'); };
$('closeSet').onclick = () => { stopTrackPreview(); $('settings').style.display = 'none'; if (setFrom === 'battle') newMatch(); else if (setFrom === 'debug') buildDebug(); else showScreen('title'); };
$('setToTitle').onclick = () => { stopTrackPreview(); $('settings').style.display = 'none'; showScreen('title'); };
$('btnReset').onclick = () => { ensureAudio(); if (!isMenu(phase)) newMatch(); };


function settingsButton(text, run) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'opt';
  button.textContent = text;
  button.onclick = run;
  return button;
}
function buildMixControls(box) {
  // v0.38 2-1 各音量の百分率の右に、スピーカーの個別ミュートボタン(ON=消音 🔇 ／ OFF=消音解除 🔊)。押しても音量の値は変えない。
  // 一括ミュートとは独立(一括ミュートを解いても、個別ミュートはそのまま)
  for (const [ch, title] of [['bgm','BGM'], ['sound','SE'], ['voice','VOICE']]) {
    const key = ch + 'Volume', muteKey = ch + 'Muted';
    const row = document.createElement('div');
    row.className = 'mixRow';
    row.dataset.mix = ch;
    const label = document.createElement('label');
    label.htmlFor = 'mixVol_' + ch;
    label.textContent = title + '音量';
    const input = document.createElement('input');
    input.type = 'range'; input.min = 0; input.max = 100; input.step = 5; input.value = OPTIONS[key];
    input.id = 'mixVol_' + ch;
    const output = document.createElement('output');
    output.htmlFor = input.id;
    const update = () => { output.value = input.value + '%'; };
    input.oninput = () => { saveMix({ [key]: Number(input.value) }); update(); };
    update();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mixMute';
    btn.dataset.mixMute = ch;
    const showBtn = () => {
      const m = OPTIONS[muteKey];
      btn.textContent = m ? '🔇' : '🔊';
      btn.classList.toggle('on', m);
      btn.setAttribute('aria-pressed', String(m));
      btn.setAttribute('aria-label', title + 'の個別ミュート');
      btn.title = title + (m ? '：消音中（押すと消音を解除）' : '：押すと消音');
    };
    btn.onclick = () => { saveMix({ [muteKey]: !OPTIONS[muteKey] }); showBtn(); };
    showBtn();
    row.append(label, input, output, btn);
    box.append(row);
  }
  const mixNote = document.createElement('div');
  mixNote.className = 'note';
  mixNote.textContent = 'VOICE を消音にするか 0% にすると、対戦の開始・終盤・終了は効果音で知らせます。';
  box.append(mixNote);
  // v0.37 レビュー対応:ON/OFF を色だけでなく文字でも示す
  const showMute = () => {
    mute.textContent = '一括ミュート：' + (OPTIONS.muted ? 'ON（すべて消音中）' : 'OFF');
    mute.setAttribute('aria-pressed', OPTIONS.muted);
    mute.classList.toggle('on', OPTIONS.muted);
  };
  const mute = settingsButton('', () => { saveMix({ muted: !OPTIONS.muted }); showMute(); });
  mute.dataset.mix = 'mute';
  showMute();
  // v0.38 アナウンスボイスの声(女性)もいっしょに初期化する
  box.append(mute, settingsButton('音量・ミュート・アナウンスボイスを初期化', () => { saveMix(MIX_DEFAULT); setOption('voiceType', VOICE_TYPE_DEFAULT); buildSettings({ focusTabId: 'sound' }); }));
}
function buildTrackList(box) {
  const status = document.createElement('p');
  status.id = 'previewStatus'; status.setAttribute('role', 'status'); status.textContent = trackPreviewText(); // v0.37 レビュー対応:同じタブを選び直して作り直しても、いまの再生状態を出す
  box.append(status, settingsButton('停止', () => stopTrackPreview()));
  const tracks = [
    { id: 'op', name: 'とりっくくらっくオープニング', url: ASSETS.bgm.op },
    { id: 'select', name: 'とりっくくらっくキャラセレクト', url: ASSETS.bgm.select },
    { id: 'result', name: 'とりっくくらっくリザルト', url: ASSETS.bgm.result },
    ...ASSETS.bgm.battleList,
  ];
  for (const track of tracks) box.append(settingsButton('▶ ' + track.name, () => playTrackPreview(track)));
}

// v0.38 2-1 BIZ UDGothic を標準フォントに正式採用(css/00_base_battle.css の TricBIZUDGothic)。
// 検証タブは残す:0 = 旧標準(端末のフォント)、1 = BIZ UDGothic(標準)、2 = M PLUS 1 Code(採用していない比較用)
const SYSTEM_FONT_FAMILY = 'system-ui, -apple-system, "Hiragino Sans", "Noto Sans JP", sans-serif';
const STD_FONT_FAMILY = 'TricBIZUDGothic, ' + SYSTEM_FONT_FAMILY;
const STD_FONT_INDEX = 1;
const fontChoices = ['端末のフォント（v0.38 第一弾までの標準）', 'BIZ UDGothic（標準）', 'M PLUS 1 Code'];
const labFaces = new Map();
let canvasFontFamily = STD_FONT_FAMILY; // キャンバスに描く文字も標準フォント(検証タブで一時的に替えられる)
let appliedFontIndex = STD_FONT_INDEX;
function loadLabFont(i) {
  if (!labFaces.has(i)) {
    if (!document.fonts) return Promise.resolve(false);
    const loads = [400, 700].map(weight => document.fonts.load(weight + ' 16px TrialFont' + i, '花火'));
    labFaces.set(i, Promise.all(loads).then(sets => sets.every(set => set.length > 0)).catch(() => false));
  }
  return labFaces.get(i);
}
function buildFontLab(box) {
  box.innerHTML = '<div class="fontControls"><label>文字サイズ <input type="number" min="10" max="48" value="16"></label><label>太さ <select><option>400</option><option>700</option></select></label><label>文字数 <input type="number" min="1" max="160" value="24"></label><label>文字の種類 <select></select></label><label>表示幅（px） <input type="number" min="80" max="480" value="240"></label></div>';
  const [size, weight, count, kind, width] = box.querySelectorAll('input,select');
  const samples = ['はなびのいろがひろがる', 'ハナビノイロガヒロガル', '花火点火範囲拡大', 'Burst123ABC', '花火を3マス先でBurst！'];
  ['ひらがな', 'カタカナ', '漢字', '英数字', '混合文'].forEach((v,i) => kind.add(new Option(v, i)));
  kind.value = 4;
  const baseFamily = SYSTEM_FONT_FAMILY;
  const renderers = fontChoices.map((name, i) => {
    const panel = document.createElement('section');
    panel.className = 'fontPanel';
    panel.innerHTML = '<h3></h3><div class="fontFrame"><b>能力名</b><div class="fontDesc"></div><small>消費コスト 12</small></div><p></p>';
    panel.querySelector('h3').textContent = name;
    const frame = panel.querySelector('.fontFrame'), desc = panel.querySelector('.fontDesc');
    const family = i ? '"TrialFont' + i + '", ' + baseFamily : baseFamily;
    frame.style.setProperty('--sample-family', family);
    let state = i ? '読み込み中' : '';
    const isStd = i === STD_FONT_INDEX;
    const apply = settingsButton(isStd ? '標準フォントに戻す' : 'ゲーム全体に一時適用', () => {
      canvasFontFamily = isStd ? STD_FONT_FAMILY : family;
      appliedFontIndex = i;
      document.documentElement.classList.toggle('trialFont', !isStd);
      document.documentElement.style.setProperty('--trial-family', family);
      refresh();
    });
    apply.disabled = !!i;
    panel.append(apply);
    box.append(panel);
    function render() {
      const n = Math.max(1, Math.min(160, Number(count.value) || 1));
      desc.textContent = samples[kind.value].repeat(n).slice(0, n);
      frame.style.fontSize = Math.max(10, Math.min(48, Number(size.value))) + 'px';
      frame.style.fontWeight = weight.value;
      frame.style.width = Math.max(80, Math.min(480, Number(width.value))) + 'px';
      const lineHeight = parseFloat(getComputedStyle(desc).lineHeight);
      const lines = Math.round(desc.getBoundingClientRect().height / lineHeight) || 0;
      const overflow = frame.scrollWidth > frame.clientWidth || frame.scrollHeight > frame.clientHeight;
      panel.querySelector('p').textContent = [state, frame.clientWidth + 'px', '説明 ' + lines + '行', overflow ? 'はみ出しあり' : '枠内'].filter(Boolean).join(' ／ ');
      apply.setAttribute('aria-pressed', String(appliedFontIndex === i));
    }
    if (i) loadLabFont(i).then(ok => {
      state = ok ? '読み込み済み' : '取得できないため現行フォントで表示';
      apply.disabled = !ok;
      if (panel.isConnected) render();
    });
    return render;
  });
  function refresh() { renderers.forEach(fn => fn()); }
  box.querySelector('.fontControls').oninput = refresh;
  requestAnimationFrame(refresh);
  if (fontObserver) fontObserver.disconnect();
  fontObserver = new ResizeObserver(refresh);
  fontObserver.observe(box);
}
let fontObserver = null;

// tric crac js/ui/settings.js — オプション画面(表示・操作・サウンドの3タブ)(v0.35 の UI スクリプト 6359〜6471 行目を機械的に切り出し。docs/architecture.md 参照)
'use strict';
// ===== 設定画面(v0.35 3タブ構成＋不要表示設定の廃止) =====
/* v0.12/v0.35 設定画面(オプション)。表示・操作・サウンドの3タブでいつでも変えられる(通常の対戦とDEBUG対戦で共通)。
   DEBUG対戦の最中だけ「ルール(DEBUG)」タブを追加し、詳細ルール(と人数・試合時間・盤面)も変えられる */
const SET_TABS_BASE = [
  { id: 'display', label: '表示', groups: ['display'] },
  { id: 'control', label: '操作', groups: ['control'] },
  { id: 'sound', label: 'サウンド', groups: ['sound'] },
];
let setTab = 'display';
function getSetTabs() {
  const dbgRules = DEBUG.on && setFrom === 'battle';
  return dbgRules ? [...SET_TABS_BASE, { id: 'debug', label: 'ルール(DEBUG)', groups: ['match', 'game'] }] : SET_TABS_BASE;
}
function selectSettingsTab(tabId, { focusTab = false } = {}) {
  const tabs = getSetTabs();
  const next = tabs.some(t => t.id === tabId) ? tabId : 'display';
  const changed = setTab !== next;
  setTab = next;
  buildSettings({ focusTabId: focusTab ? next : null });
  if (changed && $('setBody')) $('setBody').scrollTop = 0;
}
function buildSettings({ focusTabId = null } = {}) {
  const root = $('settings'), tabBox = $('setTabs'), box = $('setRows'), body = $('setBody');
  const tabs = getSetTabs();
  if (!tabs.some(t => t.id === setTab)) setTab = 'display';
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
      if (curTab.id === 'debug') { const h = document.createElement('h3'); h.textContent = `${d.h}(DEBUG)`; box.appendChild(h); }
      continue;
    }
    const isOpt = OPTION_KEYS.includes(d.key) || d.key === 'voice', cur = isOpt ? OPTIONS[d.key] : DEBUG.cfg.rules[d.key];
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
  if (!storageOK) { const n = document.createElement('div'); n.className = 'note'; n.textContent = 'この開き方では端末に保存できません(ページを閉じると元に戻ります)。'; box.appendChild(n); }
  if (focusSel && root) {
    const target = root.querySelector(focusSel);
    if (target) target.focus({ preventScroll: true });
  }
}
// from: 'title'(閉じるとタイトルへ) / 'battle'(対戦は一時停止。閉じると盤面をリセットし、カウントダウンからやり直す)
function openSettings(from) {
  if (from === 'battle') { jingleStop(); voiceStop(); bgmStop(0.3); } // v0.24/v0.32/v0.33 対戦中に設定を開いたときは停止。タイトル・DEBUGからはOP曲を継続
  setFrom = from; setTab = 'display'; releaseInputs(); buildSettings();
  const dbg = DEBUG.on && from === 'battle';
  $('setTitle').textContent = dbg ? 'オプション・ルール(DEBUG)' : 'オプション';
  $('setNote').textContent = (from === 'battle' ? '対戦は一時停止中です。閉じると最初からやり直します(カウントダウンから)。' : '') +
    (dbg ? 'DEBUG対戦なので詳細ルールも変えられます(通常の対戦には影響しません)。' : '表示・操作・サウンドの設定です。ゲームのルールは標準ルール(スタンダード)で固定です。') + '★は初期設定です。';
  $('setToTitle').style.display = from === 'battle' ? 'block' : 'none';
  $('settings').style.display = 'block';
  if ($('setBody')) $('setBody').scrollTop = 0;
}
$('btnSet').onclick = () => { if (!isMenu(phase)) openSettings('battle'); };
$('closeSet').onclick = () => { $('settings').style.display = 'none'; if (setFrom === 'battle') newMatch(); else if (setFrom === 'debug') buildDebug(); else showScreen('title'); };
$('setToTitle').onclick = () => { $('settings').style.display = 'none'; showScreen('title'); };
$('btnReset').onclick = () => { ensureAudio(); if (!isMenu(phase)) newMatch(); };


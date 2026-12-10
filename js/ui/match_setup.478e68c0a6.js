// tric crac js/ui/match_setup.js — 対戦モード・キャラ選択・対戦設定(v0.35 の UI スクリプト 5274〜5668 行目を機械的に切り出し。docs/architecture.md 参照)
'use strict';
// ===== v0.33 対戦準備フロー状態管理(表示と選択状態・内部処理を分離) =====
let selSlot = 0; // 現在編集中の参加枠インデックス(0=1P, 1..3=CPU1..CPU3)
const MATCH_SETUP_STATE = {
  getMode: () => modeById(modeId),
  getTeamFormat: () => teamFormatOf(RULES),
  getSlotCount: () => nPlayers(),
  getActiveSlot: () => { const n = nPlayers(); if (selSlot < 0 || selSlot >= n) selSlot = 0; return selSlot; },
  selectSlot(slot) {
    const n = nPlayers();
    selSlot = Math.max(0, Math.min(n - 1, slot | 0));
    return selSlot;
  },
  getCharOwner(charId) {
    const n = nPlayers();
    return selection.slice(0, n).indexOf(charId);
  },
  // キャラ選択UIでは全モード(2人・4人・チーム)で重複選択不可
  ensureNoDuplicates() {
    const n = nPlayers();
    for (let k = 1; k < n; k++) {
      const before = selection.slice(0, k);
      if (!before.includes(selection[k])) continue;
      const alt = CHARACTERS.map(c => c.id).find(id => !before.includes(id) && !selection.slice(k + 1, n).includes(id));
      if (alt) selection[k] = alt;
    }
  },
  // 一括選択方式: 選択中枠へ即時反映。使用中キャラを選んだ場合は枠同士で入れ替え(重複不可)
  assignCharToSlot(slot, charId) {
    const n = nPlayers();
    if (slot < 0 || slot >= n) return false;
    if (!CHARACTERS.some(c => c.id === charId)) return false;
    const owner = selection.slice(0, n).indexOf(charId);
    if (owner === slot) return false;
    if (owner >= 0) {
      const prev = selection[slot];
      selection[owner] = prev;
    }
    selection[slot] = charId;
    this.ensureNoDuplicates();
    return true;
  },
  getSelectSlots() {
    this.ensureNoDuplicates();
    const n = nPlayers(), tf = teamFormatOf(RULES);
    const t0Size = tf ? tf.sizes[0] : 0;
    const lead0 = tf ? charById(selection[0]).color : null;
    const lead1 = tf ? charById(selection[t0Size]).color : null;
    return Array.from({ length: n }, (_, slot) => {
      const teamIndex = tf ? (slot < t0Size ? 0 : 1) : -1;
      const isLeader = tf ? (slot === 0 || slot === t0Size) : false;
      return {
        slot,
        isHuman: slot === 0,
        shortLabel: slot === 0 ? '1P' : 'CPU' + slot,
        label: slot === 0 ? '1P (あなた)' : 'CPU' + slot,
        charId: selection[slot],
        char: charById(selection[slot]),
        teamIndex,
        teamLabel: teamIndex === 0 ? 'あなたのチーム' : teamIndex === 1 ? 'あいてのチーム' : '',
        teamColor: teamIndex === 0 ? lead0 : teamIndex === 1 ? lead1 : null,
        isLeader,
      };
    });
  },
  setTeamRatio(fmt) {
    const teamMode = modeById('team');
    if (teamMode.teamFormats && teamMode.teamFormats.includes(fmt)) {
      teamFmtSel = fmt;
      if (modeId === 'team') syncRules();
    }
  },
  enterMode(id) {
    const m = modeById(id);
    if (m.disabled) return false;
    setMode(m.id, !!m.teamFormats);
    if (selSlot >= nPlayers()) selSlot = 0;
    this.ensureNoDuplicates();
    return true;
  },
  setDifficulty(v) { setNormal('cpu', v); },
  setStage(id) { setNormal('map', id); },
  cycleStage(dir) {
    const all = [...STAGE_IDS, STAGE_RANDOM];
    const idx = Math.max(0, all.indexOf(NORMAL.map));
    const next = all[(idx + dir + all.length) % all.length];
    setNormal('map', next);
    return next;
  },
};
const charMarkOf = ch => USE_EMOJI_MARK ? ch.mark : ch.markAlt;
const teamRatioText = fmt => fmt === '3v1' ? '3 : 1' : fmt === '2v2' ? '2 : 2' : fmt === '1v3' ? '1 : 3' : (TEAM_FORMATS[fmt] ? TEAM_FORMATS[fmt].label : fmt);
function segs(n) { let s = ''; for (let k = 1; k <= 5; k++) s += `<i class="${k <= n ? 'on' : ''}"></i>`; return s; }

// 対戦モード選択(v0.12追加改修 / v0.33再構成:チーム人数比率もここで指定)
function buildMode() {
  const list = $('modeList');
  let focusSel = null;
  const ae = document.activeElement;
  if (ae && list.contains(ae)) {
    const c = ae.closest('.modeCard'), md = c && c.dataset.mode;
    if (md) {
      if (ae.classList.contains('teamFmtBtn') && ae.dataset.fmt) focusSel = `.modeCard[data-mode="${md}"] .teamFmtBtn[data-fmt="${ae.dataset.fmt}"]`;
      else if (ae.classList.contains('modeTeamGo')) focusSel = `.modeCard[data-mode="${md}"] .modeTeamGo`;
      else if (ae === c) focusSel = `.modeCard[data-mode="${md}"]`;
    }
  }
  list.innerHTML = '';
  for (const m of MATCH_MODES) {
    const n = m.match.players, dot = c => {
      const ic = charIconImg(c.id);
      return `<i data-char-icon="${c.id}" style="background-color:${c.color}">${ic ? `<img src="${ic.src}" alt="">` : ''}</i>`;
    };
    let icon;
    if (m.icon === 'team') {
      const [a, b2, c, d] = CHARACTERS.slice(0, 4), tm = (x, y) => `<span class="tm" style="background:${x.color}33">${dot(x)}${dot(y)}</span>`;
      icon = `<span class="dots team">${tm(a, b2)}<span class="vs">VS</span>${tm(c, d)}</span>`;
    } else if (m.icon === 'story') icon = '<span class="dots story">📖</span>';
    else { const dots = CHARACTERS.slice(0, n).map(dot); if (n === 2) dots.splice(1, 0, '<span class="vs">VS</span>'); icon = `<span class="dots n${n}">${dots.join('')}</span>`; }
    const card = document.createElement('div');
    card.className = 'modeCard' + (m.disabled ? ' soon' : '') + (!m.disabled && modeId === m.id ? ' cur' : '');
    card.dataset.mode = m.id;
    if (!m.disabled) { card.setAttribute('role', 'button'); card.tabIndex = 0; }
    else card.setAttribute('aria-disabled', 'true');
    card.innerHTML =
      `<div class="modeCardTop">` +
        `<span class="modeIcon" aria-hidden="true">${icon}</span>` +
        `<span class="modeText"><span class="nm">${m.label}${m.disabled ? '<span class="soonTag">準備中</span>' : ''}</span><span class="ds">${m.desc}</span>${m.cast ? `<span class="cast">${m.cast}</span>` : ''}</span>` +
      `</div>`;
    if (m.teamFormats) {
      const bar = document.createElement('div'); bar.className = 'modeTeamBar';
      bar.innerHTML = `<span class="modeTeamLbl">チーム編成</span><div class="modeTeamBtns"></div>`;
      const btns = bar.querySelector('.modeTeamBtns');
      for (const fmt of m.teamFormats) {
        const fb = document.createElement('button');
        fb.type = 'button';
        fb.className = 'teamFmtBtn' + (teamFmtSel === fmt ? ' on' : '');
        fb.dataset.fmt = fmt;
        fb.textContent = teamRatioText(fmt);
        fb.setAttribute('aria-pressed', String(teamFmtSel === fmt));
        fb.onclick = e => {
          e.stopPropagation();
          ensureAudio();
          MATCH_SETUP_STATE.setTeamRatio(fmt);
          buildMode();
        };
        btns.appendChild(fb);
      }
      const goBtn = document.createElement('button');
      goBtn.type = 'button'; goBtn.className = 'modeTeamGo'; goBtn.textContent = 'この編成でえらぶ ≫';
      goBtn.onclick = e => {
        e.stopPropagation();
        ensureAudio();
        if (MATCH_SETUP_STATE.enterMode(m.id)) showScreen('select');
      };
      bar.appendChild(goBtn);
      card.appendChild(bar);
    }
    if (!m.disabled) {
      const go = () => { ensureAudio(); if (MATCH_SETUP_STATE.enterMode(m.id)) showScreen('select'); };
      card.onclick = go;
      card.onkeydown = e => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(); } };
    }
    list.appendChild(card);
  }
  if (focusSel) {
    const target = list.querySelector(focusSel);
    if (target) target.focus({ preventScroll: true });
  }
}

// キャラクター選択画面(v0.33 再構成:一括選択方式・PC/スマホ縦/スマホ横3レイアウト・将来拡張対応)
function buildSelect() {
  const selRoot = $('select');
  let focusSel = null;
  const ae = document.activeElement;
  if (ae && selRoot && selRoot.contains(ae)) {
    if (ae.classList.contains('sSlot') && ae.dataset.slot != null) focusSel = `.sSlot[data-slot="${ae.dataset.slot}"]`;
    else if (ae.classList.contains('rCard') && ae.dataset.char) focusSel = `.rCard[data-char="${ae.dataset.char}"]`;
  }
  const slots = MATCH_SETUP_STATE.getSelectSlots();
  const activeIdx = MATCH_SETUP_STATE.getActiveSlot();
  const activeSlot = slots[activeIdx];
  const cur = activeSlot.char;
  const mode = MATCH_SETUP_STATE.getMode();
  const tf = MATCH_SETUP_STATE.getTeamFormat();

  $('selMode').innerHTML = tf
    ? `<span>${mode.label}</span><b>${TEAM_FORMATS[RULES.team].label}</b>`
    : `<b>${mode.label}</b>`;

  // チーム戦時のスマホ縦用チーム凡例
  const leg = $('selTeamLegend');
  if (tf) {
    const t0Col = slots[0].teamColor, t1Col = slots[tf.sizes[0]].teamColor;
    leg.hidden = false;
    leg.innerHTML =
      `<span class="tChip"><span class="tDot" style="background:${t0Col};color:${t0Col}"></span>あなたチーム(${tf.sizes[0]}人)</span>` +
      `<span class="tChip"><span class="tDot" style="background:${t1Col};color:${t1Col}"></span>あいてチーム(${tf.sizes[1]}人)</span>`;
  } else {
    leg.hidden = true; leg.innerHTML = '';
  }

  // 参加枠一覧
  const slotsBox = $('selSlots');
  slotsBox.innerHTML = '';
  slotsBox.style.setProperty('--slot-n', String(slots.length));
  for (const s of slots) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sSlot' + (s.slot === activeIdx ? ' active' : '') + (tf ? ' hasTeam' : '');
    b.dataset.slot = String(s.slot);
    b.style.setProperty('--cc', s.char.color);
    if (tf && s.teamColor) b.style.setProperty('--tc', s.teamColor);
    b.setAttribute('aria-pressed', String(s.slot === activeIdx));
    const dispName = charDisplayName(s.charId);
    b.setAttribute('aria-label', `${s.label} ${dispName}${s.isLeader ? ' リーダー' : ''}`);
    const mk = charMarkOf(s.char), ic = charIconImg(s.charId);
    b.innerHTML =
      (s.isLeader ? `<span class="sSlotCrown" title="チームリーダー">${CROWN()}</span>` : '') +
      `<span class="sSlotAv${ic ? ' hasFace' : ''}" data-char-face="${s.charId}" aria-hidden="true">${ic ? `<img class="charFaceImg" src="${ic.src}" alt="">` : ''}<span>${mk}</span></span>` +
      `<span class="sSlotTx">` +
        `<span class="sSlotWho">${s.shortLabel}</span>` +
        `<span class="sSlotNm">${dispName}</span>` +
        (tf ? `<span class="sSlotTeam" style="background:${s.teamColor}">${s.teamIndex === 0 ? 'あなた側' : 'あいて側'}</span>` : '') +
      `</span>`;
    b.onclick = () => { MATCH_SETUP_STATE.selectSlot(s.slot); buildSelect(); };
    slotsBox.appendChild(b);
  }

  // 中央: 選択中キャラクター大表示(正面全身ドット絵・読み込み失敗時は丸アバターへフォールバック。将来 desc / skill / passive 拡張対応)
  const stage = $('selStage');
  stage.style.setProperty('--cc', cur.color);
  const mk = charMarkOf(cur), curName = charDisplayName(cur.id), vis = charVisualOf(cur.id);
  const frontSpr = vis ? charSpriteImg(cur.id, 'front') : null;
  const heroScale = vis ? (vis.scale * (frontSpr ? frontSpr.naturalHeight / CHAR_DRAW.refSpriteH : 1)) : 1;
  const [heroAx, heroAy] = (vis && vis.anchors && vis.anchors.front) || [0.5, 0.99];
  const visHtml = cur.img
    ? `<img class="selHeroImg" src="${cur.img}" alt="${curName}">`
    : frontSpr
    ? `<img class="selHeroSprite" src="${frontSpr.src}" alt="${curName}" style="--ax:${heroAx};--ay:${heroAy};--hs:${heroScale.toFixed(4)}">`
    : `<div class="selHeroOrb" aria-hidden="true"><span class="mk">${mk}</span></div>`;
  const extraParts = [];
  if (cur.desc) extraParts.push(`<p class="selHeroDesc">${cur.desc}</p>`);
  if (cur.skill) extraParts.push(`<div class="charSkill"><b>${cur.skill.name}</b>${cur.skill.desc || ''}</div>`);
  if (cur.passive) extraParts.push(`<div class="charSkill"><b>${cur.passive.name}</b>${cur.passive.desc || ''}</div>`);
  stage.innerHTML =
    `<div class="selHeroVis" data-char-hero="${cur.id}">${visHtml}<div class="selHeroGlow" aria-hidden="true"></div></div>` +
    `<div class="selHeroInfo">` +
      `<div class="selHeroTags">` +
        `<span class="selSlotPill${activeSlot.isHuman ? ' p1' : ''}">${activeSlot.label}</span>` +
        (tf ? `<span class="selTeamPill" style="background:${activeSlot.teamColor}">${activeSlot.teamLabel}</span>` : '') +
        (activeSlot.isLeader ? `<span class="leaderTag">${CROWN()} リーダー</span>` : '') +
      `</div>` +
      `<div class="selHeroName"><span>${curName}</span></div>` +
      `<div class="selHeroExtra">${extraParts.join('')}</div>` +
    `</div>`;

  // 基本性能4項目(速度・爆破範囲・耐久・配置数)
  const statsEl = $('selStats');
  statsEl.style.setProperty('--cc', cur.color);
  statsEl.innerHTML = STAT_LABELS.map(([k, l]) => {
    const val = (cur.stats && cur.stats[k]) || 3;
    return `<span class="stLbl">${l}</span><span class="segs">${segs(val)}</span><span class="stVal">${val}/5</span>`;
  }).join('');

  // キャラクター一覧(空き枠や未実装項目は表示しない。スクロール位置は維持)
  const rosterScroll = $('selRosterScroll');
  const prevScrollTop = rosterScroll ? rosterScroll.scrollTop : 0;
  const roster = $('selRoster');
  roster.innerHTML = '';
  for (const ch of CHARACTERS) {
    const owner = MATCH_SETUP_STATE.getCharOwner(ch.id);
    const isCur = ch.id === cur.id;
    const ownerSlot = owner >= 0 ? slots[owner] : null;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rCard' + (isCur ? ' on' : '') + (owner >= 0 && !isCur ? ' used' : '');
    b.dataset.char = ch.id;
    b.style.setProperty('--cc', ch.color);
    b.setAttribute('aria-pressed', String(isCur));
    const cmk = charMarkOf(ch), cic = charIconImg(ch.id), cname = charDisplayName(ch.id);
    b.setAttribute('aria-label', cname + (ownerSlot ? '（' + ownerSlot.shortLabel + '）' : '')); // v0.38 2-1 一覧には名前(略称も)を出さない。読み上げ用の名前だけ残す
    const ownerStyle = ownerSlot && tf && ownerSlot.teamColor && !isCur ? ` style="background:${ownerSlot.teamColor}"` : '';
    b.innerHTML =
      (ownerSlot ? `<span class="ownerTag"${ownerStyle}>${ownerSlot.shortLabel}${ownerSlot.isLeader ? CROWN() : ''}</span>` : '') +
      `<span class="miniAv${cic ? ' hasFace' : ''}" data-char-face="${ch.id}" aria-hidden="true">${cic ? `<img class="charFaceImg" src="${cic.src}" alt="">` : ''}<span class="mk">${cmk}</span></span>` +
      `<span class="bar"></span>`; // v0.38 2-1 キャラクター一覧の名前表示を廃止(詳細欄・参加者一覧の名前はそのまま)
    b.onclick = () => {
      if (MATCH_SETUP_STATE.assignCharToSlot(activeIdx, ch.id)) buildSelect();
    };
    roster.appendChild(b);
  }
  if (rosterScroll) rosterScroll.scrollTop = prevScrollTop;

  $('selNote').textContent = tf
    ? '陣地・花火は各チームリーダーの色になります。使用中キャラを選ぶと枠同士で入れ替わります。'
    : '参加枠を選んでキャラをクリック・タップすると変更できます（使用中キャラは入れ替え）。';
  if (focusSel && selRoot) {
    const target = selRoot.querySelector(focusSel);
    if (target) target.focus({ preventScroll: true });
  }
}

// 対戦設定画面(v0.33 新設:モード・チーム・参加キャラ確認＋CPU難易度・ステージ・試合時間90秒固定)
function buildSetup() {
  const setupRoot = $('setup');
  let focusSel = null;
  const ae = document.activeElement;
  if (ae && setupRoot && setupRoot.contains(ae)) {
    if (ae.classList.contains('diffBtn') && ae.dataset.diff) focusSel = `.diffBtn[data-diff="${ae.dataset.diff}"]`;
    else if (ae.id === 'setupStagePickBtn') focusSel = '#setupStagePickBtn';
    else if (ae.classList.contains('setupArrow')) focusSel = `.setupArrow[aria-label="${ae.getAttribute('aria-label')}"]`;
  }
  const slots = MATCH_SETUP_STATE.getSelectSlots();
  const mode = MATCH_SETUP_STATE.getMode();
  const tf = MATCH_SETUP_STATE.getTeamFormat();

  // 対戦モード・チーム編成の確認表示(変更不可)
  $('setupModeVal').innerHTML = tf
    ? `<span class="setupModeName">${mode.label}</span><span class="setupModeSub">チーム編成 ${TEAM_FORMATS[RULES.team].label}</span>`
    : `<span class="setupModeName">${mode.label}</span><span class="setupModeSub">${mode.cast}</span>`;

  // 参加キャラクターの確認表示(変更不可)
  const castBox = $('setupCast');
  const mkChip = s => {
    const mk = charMarkOf(s.char), ic = charIconImg(s.charId), cname = charDisplayName(s.charId);
    return `<div class="setupCastChip" style="--cc:${s.char.color}">` +
      `<span class="cAv${ic ? ' hasFace' : ''}" data-char-face="${s.charId}" aria-hidden="true">${ic ? `<img class="charFaceImg" src="${ic.src}" alt="">` : ''}<span>${mk}</span></span>` +
      `<span class="cTx"><span class="cWho">${s.shortLabel}${s.isLeader ? ' ' + CROWN() : ''}</span><span class="cNm">${cname}</span></span>` +
    `</div>`;
  };
  if (tf) {
    const t0 = slots.filter(s => s.teamIndex === 0);
    const t1 = slots.filter(s => s.teamIndex === 1);
    castBox.innerHTML = `<div class="setupTeamWrap">` +
      `<div class="setupTeamRow" style="--tc:${t0[0].teamColor}"><div class="setupTeamHd"><span>あなたのチーム</span><span>${t0.length}人</span></div><div class="setupCastList">${t0.map(mkChip).join('')}</div></div>` +
      `<div class="setupTeamRow" style="--tc:${t1[0].teamColor}"><div class="setupTeamHd"><span>あいてのチーム</span><span>${t1.length}人</span></div><div class="setupCastList">${t1.map(mkChip).join('')}</div></div>` +
    `</div>`;
  } else {
    castBox.innerHTML = `<div class="setupCastList">${slots.map(mkChip).join('')}</div>`;
  }

  // CPU難易度選択(EASY / NORMAL / HARD / MASTER)
  const diffBox = $('setupDiff');
  diffBox.innerHTML = '';
  const cpuDef = SET_BY_KEY.cpu;
  for (const [v, t] of cpuDef.opts) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'diffBtn' + (NORMAL.cpu === v ? ' on' : '');
    b.dataset.diff = v;
    b.textContent = t;
    b.setAttribute('aria-pressed', String(NORMAL.cpu === v));
    b.onclick = () => { MATCH_SETUP_STATE.setDifficulty(v); buildSetup(); };
    diffBox.appendChild(b);
  }

  // ステージ選択・既存ステージプレビュー(前後切替 + 既存一覧モーダル)
  const stBox = $('setupStage');
  stBox.innerHTML = '';
  const curId = NORMAL.map;
  const m = MAPS[curId];
  const prevBtn = document.createElement('button');
  prevBtn.type = 'button'; prevBtn.className = 'setupArrow'; prevBtn.setAttribute('aria-label', '前のステージ'); prevBtn.textContent = '‹';
  prevBtn.onclick = () => { MATCH_SETUP_STATE.cycleStage(-1); buildSetup(); };
  const nextBtn = document.createElement('button');
  nextBtn.type = 'button'; nextBtn.className = 'setupArrow'; nextBtn.setAttribute('aria-label', '次のステージ'); nextBtn.textContent = '›';
  nextBtn.onclick = () => { MATCH_SETUP_STATE.cycleStage(1); buildSetup(); };
  const card = document.createElement('button');
  card.type = 'button'; card.className = 'setupStageCard'; card.id = 'setupStagePickBtn';
  card.innerHTML =
    (m ? '<canvas></canvas>' : '<div class="stRnd">?</div>') +
    `<div class="setupStageInfo">` +
      `<div class="setupStageNm">${stageName(curId)}</div>` +
      `<div class="setupStageMeta">${m ? `${m.N}×${m.N}・塗れるマス ${m.floor + (m.breakable || 0)}` : `全${STAGE_IDS.length}ステージから毎回ランダム`}</div>` +
      `<div class="setupStagePickLbl">タップして一覧からえらぶ ▸</div>` +
    `</div>`;
  if (m) drawStagePreview(card.querySelector('canvas'), curId, 72);
  card.onclick = () => openStagePick(NORMAL.map, v => { MATCH_SETUP_STATE.setStage(v); buildSetup(); });
  stBox.append(prevBtn, card, nextBtn);

  if (focusSel && setupRoot) {
    const target = setupRoot.querySelector(focusSel);
    if (target) target.focus({ preventScroll: true });
  }
}
window.__uiFlow = {
  state: MATCH_SETUP_STATE,
  buildMode, buildSelect, buildSetup,
  getSnapshot: () => ({
    phase, modeId, teamFmtSel, selSlot,
    selection: selection.slice(0, nPlayers()),
    normal: { ...NORMAL },
    rules: { players: RULES.players, team: RULES.team, cpu: RULES.cpu, map: RULES.map, time: RULES.time },
  }),
};

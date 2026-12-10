// tric crac js/dev/lab.js — #lab 性能検証(Web Worker)(v0.35 の UI スクリプト 7806〜8145 行目を機械的に切り出し。docs/architecture.md 参照)
'use strict';
// ===== 性能検証画面(v0.10。URLの末尾に #lab を付けたときだけ開く) =====
// v0.14 ステージの選択肢:both=事務所(大)と(小)(v0.13 までの 24×24 と 18×18)、all=全ステージ、各ステージ、おまかせ(試合ごとに乱数の種から選ぶ)
(() => { const sel = $('labMap'); sel.appendChild(new Option(`${stageName('office_large')}と${stageName('office_small')}`, 'both'));
  sel.appendChild(new Option('全ステージ', 'all')); for (const id of STAGE_IDS) sel.appendChild(new Option(`${stageName(id)}(${MAPS[id].N}×${MAPS[id].N})`, id));
  sel.appendChild(new Option('おまかせ(試合ごと)', STAGE_RANDOM)); sel.value = 'both'; })();
const lab = { running: false, workers: [], queue: [], rows: [], meta: new Map(), done: 0, total: 0, jobSeq: 0, conds: [], t0: 0, renderAt: 0 };
const labCpuEntry = () => ({ cpu: $('labCpu').value, ...($('labStyle').value !== 'legacy' ? { style: $('labStyle').value } : {}), ...($('labInv').checked ? { useInv: true } : {}) });
const LAB_PATTERNS = ['legacy', 'cautious', 'territory', 'balance', 'invader', 'harass', 'chain', 'reckless', 'innocent', 'bold', 'unyielding', 'rational']; // v0.21
const LAB_EVALS = ['evalGain', 'evalTime', 'evalRate', 'evalEnemy', 'evalSafe', 'evalAttack', 'evalChain'];
const labMapsSel = () => $('labMap').value === 'both' ? ['office_large', 'office_small'] : $('labMap').value === 'all' ? STAGE_IDS.slice() : [$('labMap').value];
const labLvText = lv => { const ks = Object.keys(lv || {}).filter(k => lv[k] !== 3); return ks.length ? ks.map(k => `${PERF[k].label}Lv${lv[k]}`).join('+') : '基準(全Lv3)'; };
function labCond(name, map, entries, extra = {}) {
  const ce = labCpuEntry();
  return { name: `${name} ${stageName(map)}`, map, rules: {}, games: +$('labGames').value || 100, seed: +$('labSeed').value || 1000, rotate: true,
    entries: entries.map(e => ({ ...ce, ...e })), ...extra };
}
const labSingle = (k, lv) => [{ label: `${PERF[k].label}Lv${lv}`, lv: { [k]: lv } }, { label: '基準', lv: {} }];
const LAB_PRESETS = {
  // 開始位置の偏りを見るため、検証Aは位置を入れ替えない(枠1=開始位置1)
  A: () => labMapsSel().map(m => labCond('A 基準同士', m, [{ label: '開始位置1', lv: {} }, { label: '開始位置2', lv: {} }], { rotate: false })),
  B: () => { const out = []; for (const m of labMapsSel()) for (const k of PERF_KEYS) for (const lv of [1, 2, 4, 5]) out.push(labCond(`B ${PERF[k].label}Lv${lv}`, m, labSingle(k, lv))); return out; },
  B1: () => { const k = $('labStat').value, out = []; for (const m of labMapsSel()) for (const lv of [1, 2, 4, 5]) out.push(labCond(`B ${PERF[k].label}Lv${lv}`, m, labSingle(k, lv))); return out; },
  C: () => { const combos = [{ enemy: 5, radius: 1 }, { speed: 1, radius: 5 }, { fuse: 1, maxFw: 5 }], out = [];
    for (const m of labMapsSel()) for (const lv of combos) out.push(labCond(`C ${labLvText(lv)}`, m, [{ label: labLvText(lv), lv }, { label: '基準', lv: {} }])); return out; },
  D: () => labMapsSel().map(m => labCond('D 4人 速度Lv5', m, [{ label: '移動速度Lv5', lv: { speed: 5 } }, { label: '基準A', lv: {} }, { label: '基準B', lv: {} }, { label: '基準C', lv: {} }])),
  // 行動パターン総当たり(性能は全員Lv.3。難易度は画面の選択。同じパターン同士も含める)
  RR: () => { const out = [], cpu = $('labCpu').value, inv = $('labInv').checked ? { useInv: true } : {};
    const ent = s => ({ label: styleName(s), cpu, ...(s !== 'legacy' ? { style: s } : {}), ...inv, lv: {} });
    for (const m of labMapsSel()) for (let a = 0; a < LAB_PATTERNS.length; a++) for (let b = a; b < LAB_PATTERNS.length; b++) {
      const A = LAB_PATTERNS[a], B = LAB_PATTERNS[b], ea = ent(A), eb = ent(B); if (a === b) { ea.label += '(A)'; eb.label += '(B)'; }
      out.push({ ...labCond(`RR ${styleName(A)} 対 ${styleName(B)}`, m, []), entries: [ea, eb] });
    } return out; },
  // 評価方式ごとに、既存CPU(同じ難易度)と対戦
  Eval: () => { const out = [], cpu = $('labCpu').value;
    for (const m of labMapsSel()) for (const s of LAB_EVALS) out.push({ ...labCond(`評価 ${styleName(s)}`, m, []), entries: [{ label: styleName(s), cpu, style: s, lv: {} }, { label: '基準(既存CPU)', cpu, lv: {} }] });
    return out; },
  // v0.13 チーム戦:3つの形式を同じCPU(画面の難易度・行動パターン)で。開始位置を入れ替えた2試合で1組
  Team: (pen = 'standard') => { const out = []; for (const m of labMapsSel()) for (const [k, f] of Object.entries(TEAM_FORMATS)) {
      const ent = [0, 1, 2, 3].map(id => ({ label: `${id < f.sizes[0] ? 'A' : 'B'}${id === 0 || id === f.sizes[0] ? '(リーダー)' : ''} P${id + 1}`, lv: {} }));
      out.push({ ...labCond(`チーム ${f.label} ${PEN_PRESET_LABEL[pen]}`, m, ent), team: k, penalty: pen });
    } return out; },
  TeamPen: () => [...LAB_PRESETS.Team('standard'), ...LAB_PRESETS.Team('legacy')],
  // v0.17 アイテムあり・なしの比較(2人・4人・2 VS 2 を、同じ種・同じCPUで items だけ変えて回す)
  Items: () => { const out = [], cpu = $('labCpu').value, st = $('labStyle').value;
    const ent = s => ({ label: styleName(s), cpu, ...(s !== 'legacy' ? { style: s } : {}), lv: {} });
    const fmts = [['2人', null, [st, 'legacy']], ['4人', null, ['territory', 'harass', 'chain', 'innocent']], ['2v2', '2v2', ['territory', 'harass', 'chain', 'innocent']]];
    for (const m of labMapsSel()) for (const [fn, team, pats] of fmts) for (const it of ['on', 'off']) {
      const es = pats.map(ent); if (pats[0] === pats[1]) { es[0].label += '(A)'; es[1].label += '(B)'; }
      out.push({ ...labCond(`アイテム${it === 'on' ? 'あり' : 'なし'} ${fn}`, m, []), rules: { items: it }, ...(team ? { team } : {}), entries: es });
    } return out; },
  // v0.13 個人戦(2人):パターンごとに、既存CPUとの対戦を 新標準 と 旧標準 で比べる
  Pen: () => { const out = [], cpu = $('labCpu').value;
    for (const m of labMapsSel()) for (const sk of ['legacy', 'reckless', 'cautious', 'territory', 'balance', 'harass', 'chain']) for (const pen of ['standard', 'legacy']) {
      const e = { label: styleName(sk) + (sk === 'legacy' ? '(A)' : ''), cpu, ...(sk !== 'legacy' ? { style: sk } : {}), lv: {} };
      out.push({ ...labCond(`${PEN_PRESET_LABEL[pen]} ${styleName(sk)} 対 既存`, m, []), penalty: pen, entries: [e, { label: '基準(既存CPU)', cpu, lv: {} }] });
    } return out; },
  // 移動速度を表の値で直接指定(±2%〜±10%)。相手は標準
  Speed: () => { const out = []; for (const m of labMapsSel()) for (const p of [-10, -8, -6, -4, -2, 2, 4, 6, 8, 10]) {
      const v = Math.round((1 + p / 100) * 100) / 100; out.push(labCond(`速度${p > 0 ? '+' : ''}${p}%`, m, [{ label: `移動速度${p > 0 ? '+' : ''}${p}%`, lv: { raw: { speed: v } } }, { label: '基準', lv: {} }]));
    } return out; },
};
function labSetConds(list) { $('labConds').value = JSON.stringify(list, null, 1).replace(/\n\s+(?=[\]}"\d-])/g, ' ').replace(/\[\s+/g, '[').replace(/\{\s+/g, '{ '); }
// 95%信頼区間(ウィルソン法)
function wilson(k, n, z = 1.96) {
  if (!n) return [0, 0];
  const p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}
const LAB_AVG = ['share', 'diff', 'rank', 'unpainted', 'hitTaken', 'hitDealt', 'selfHit', 'stunT', 'placed', 'maxConc', 'capHits', 'denyFull', 'chainStart', 'chained',
  'dist', 'enemyT', 'repaint', 'walkPaint', 'invT', 'invDist', 'invPaint', 'invPlace', 'invBlock', 'ms',
  'burstPaint', 'invGain', 'gainRate', 'cellsRate', 'gap', 'goalDist', 'goalT', 'seekT', 'fleeT', 'walkT',
  'allyHitTaken', 'allyHitDealt', 'stunEnemyT', 'stunAllyT', 'stunSelfT', 'lockT', 'denyInv', 'atkT', 'breakN', 'objHit', // v0.13 被弾原因別 / v0.15 atkT / v0.16 壊せる物
  'itemGet', 'itemT', 'kicks', 'itemSeekT', 'itemSpawn', 'itemExpired', ...ITEM_KINDS.flatMap(k => ['ig_' + k, 'it_' + k, 'is_' + k])]; // v0.17 アイテム
function labAggregate() {
  const g = new Map();
  for (const r of lab.rows) {
    const key = r.cond + '\u0001' + r.entry;
    let a = g.get(key);
    if (!a) { a = { cond: r.cond, entry: r.entry, label: r.label, lv: r.lv, raw: r.raw, style: r.style, cpu: r.cpu, useInv: r.useInv, map: r.map, players: r.players, n: 0, W: 0, L: 0, D: 0, maxConcMax: 0, conc: [0, 0, 0, 0, 0, 0], sum: {} }; for (const k of LAB_AVG) a.sum[k] = 0; g.set(key, a); }
    if (a.map !== r.map) a.map = STAGE_RANDOM; // v0.14 おまかせで試合ごとにステージが違うとき
    a.n++; if (r.result === '勝') a.W++; else if (r.result === '負') a.L++; else a.D++;
    for (const k of LAB_AVG) a.sum[k] += r[k];
    a.maxConcMax = Math.max(a.maxConcMax, r.maxConc); r.conc.forEach((c, k) => { a.conc[k] += c; });
  }
  const out = [];
  for (const a of g.values()) {
    const avg = {}; for (const k of LAB_AVG) avg[k] = a.sum[k] / a.n;
    const [lo, hi] = wilson(a.W, a.n), m = lab.meta.get(a.cond) || {};
    out.push({ ...a, avg, conc: a.conc.map(c => c / a.n), winRate: a.W / a.n, lo, hi, seedFrom: m.seedFrom, seedTo: m.seedTo, wall: m.wall || 0, cpuSec: m.cpuSec || 0, cond_: m.cond });
  }
  const order = new Map(lab.conds.map((c, i) => [c.name, i]));
  return out.sort((x, y) => (order.get(x.cond) - order.get(y.cond)) || x.entry - y.entry);
}
// v0.13 チームごとの集計(チーム戦の条件だけ)。1試合につき各チーム1行(リーダーの行の t_* を使う。同士討ちは与えた側の合計なので二重に数えない)
const LAB_TEAM_AVG = ['t_share', 't_cells', 't_placed', 't_selfHit', 't_enemyHitDealt', 't_enemyHitTaken', 't_friendly', 't_stunT', 't_lockT', 't_walkPaint', 't_burstPaint', 't_repaint'];
function labTeamAggregate() {
  const g = new Map();
  for (const r of lab.rows) {
    if (!r.teamMode || !r.leader) continue;
    const key = r.cond + '\u0001' + r.team; let a = g.get(key);
    if (!a) { a = { cond: r.cond, team: r.team, fmt: r.teamMode, size: r.t_size, pen: r.pen, n: 0, W: 0, L: 0, D: 0, sum: {}, swapW: [0, 0], swapN: [0, 0] }; for (const k of LAB_TEAM_AVG) a.sum[k] = 0; g.set(key, a); }
    a.n++; if (r.t_result === '勝') a.W++; else if (r.t_result === '負') a.L++; else a.D++;
    a.swapN[r.rot ? 1 : 0]++; if (r.t_result === '勝') a.swapW[r.rot ? 1 : 0]++;
    for (const k of LAB_TEAM_AVG) a.sum[k] += r[k];
  }
  const order = new Map(lab.conds.map((c, i) => [c.name, i]));
  return [...g.values()].map(a => { const avg = {}; for (const k of LAB_TEAM_AVG) avg[k] = a.sum[k] / a.n; const [lo, hi] = wilson(a.W, a.n); return { ...a, avg, winRate: a.W / a.n, lo, hi }; })
    .sort((x, y) => (order.get(x.cond) - order.get(y.cond)) || x.team - y.team);
}
// v0.17 アイテムの種類ごとの集計(アイテムが1つでも出た条件だけ)。
//  出現/試合・取得/試合:1試合あたり。取得率=取得÷出現。効果秒/回=取った1回あたりの効いていた秒(取り直しで延びた分も含む)。
//  勝率・占有率は「その種類を1回以上取った枠」と「取らなかった枠」に分けた値(取ったから勝ったとは限らない。強いCPUほど取りやすい偏りがある)。
//  ms/試合:その条件の1試合あたりの処理時間(種類ごとには分けられない。アイテムなしの条件と並べて比べる)
function labItemAggregate() {
  const g = new Map();
  for (const r of lab.rows) {
    let a = g.get(r.cond);
    if (!a) { a = { cond: r.cond, n: 0, ms: 0, spawnAny: 0, k: Object.fromEntries(ITEM_KINDS.map(k => [k, { spawn: 0, got: 0, t: 0, pN: 0, pW: 0, pS: 0, qN: 0, qW: 0, qS: 0 }])) }; g.set(r.cond, a); }
    if (r.entry === 0) { a.n++; a.ms += r.ms; a.spawnAny += r.itemSpawn || 0; for (const k of ITEM_KINDS) a.k[k].spawn += r['is_' + k] || 0; }
    for (const k of ITEM_KINDS) { const s = a.k[k], got = r['ig_' + k] || 0, w = r.result === '勝' ? 1 : 0; s.got += got; s.t += r['it_' + k] || 0;
      if (got) { s.pN++; s.pW += w; s.pS += r.share; } else { s.qN++; s.qW += w; s.qS += r.share; } }
  }
  const order = new Map(lab.conds.map((c, i) => [c.name, i]));
  return [...g.values()].filter(a => a.spawnAny > 0).sort((x, y) => order.get(x.cond) - order.get(y.cond));
}
const f1 = v => (Math.round(v * 10) / 10).toFixed(1), f2 = v => (Math.round(v * 100) / 100).toFixed(2), pc = v => (v * 100).toFixed(1);
function labRender() {
  const ag = labAggregate();
  const head = ['条件', '枠', 'CPU', 'パターン', '試合', '勝-負-分', '勝率%[95%区間]', '占有率%', '占有率差', '平均順位', '獲得/秒', '歩き:花火', '被弾', '自爆', '停止秒', '停止秒(敵/仲間/自)', '設置禁止秒', '設置', '設置間隔秒',
    '目標まで(マス)', '置きに行く秒', '逃げ秒', '攻撃モード秒', '壊した数', 'アイテム取得/出現', 'アイテム効果秒', '最大同時', '上限到達', '連鎖起点', '連鎖で誘爆', '移動マス', '敵陣秒', '塗替マス', '無敵秒', '無敵で防いだ', 'ms/試合'];
  let h = '<table><tr>' + head.map(x => `<th>${x}</th>`).join('') + '</tr>';
  for (const a of ag) {
    const v = a.avg, base = a.label.startsWith('基準');
    const wr = a.players === 2 ? (a.lo > .5 ? 'hi' : a.hi < .5 ? 'lo' : '') : '';
    h += `<tr class="${base ? 'base' : ''}"><td class="l">${a.cond}</td><td class="l">${a.label}</td><td class="l">${{ weak: '弱', normal: '普', strong: '強' }[a.cpu] || a.cpu}${a.useInv ? '+無敵' : ''}</td><td class="l">${a.style}</td><td>${a.n}</td><td>${a.W}-${a.L}-${a.D}</td>` +
      `<td class="${wr}">${pc(a.winRate)} [${pc(a.lo)}–${pc(a.hi)}]</td><td>${f1(v.share)}</td><td class="${v.diff > 0 ? 'hi' : 'lo'}">${v.diff > 0 ? '+' : ''}${f1(v.diff)}</td><td>${f2(v.rank)}</td><td>${f2(v.gainRate)}</td><td>${Math.round(v.walkPaint)}:${Math.round(v.burstPaint)}</td>` +
      `<td>${f2(v.hitTaken)}</td><td>${f2(v.selfHit)}</td><td>${f2(v.stunT)}</td><td>${f2(v.stunEnemyT)}/${f2(v.stunAllyT)}/${f2(v.stunSelfT)}</td><td>${f2(v.lockT)}</td><td>${f1(v.placed)}</td><td>${f2(v.gap)}</td><td>${f1(v.goalDist)}</td><td>${f1(v.seekT)}</td><td>${f1(v.fleeT)}</td><td>${f1(v.atkT)}</td><td>${f2(v.breakN)}</td><td>${f2(v.itemGet)} / ${f2(v.itemSpawn)}</td><td>${f1(v.itemT)}</td><td>${f2(v.maxConc)} / ${a.maxConcMax}</td><td>${f2(v.capHits)}</td><td>${f2(v.chainStart)}</td><td>${f2(v.chained)}</td>` +
      `<td>${f1(v.dist)}</td><td>${f1(v.enemyT)}</td><td>${f1(v.repaint)}</td><td>${f2(v.invT)}</td><td>${f2(v.invBlock)}</td><td>${Math.round(v.ms)}</td></tr>`;
  }
  // v0.13 チームの表(チーム戦の条件があるときだけ)
  const tg = labTeamAggregate(); let th = '';
  if (tg.length) {
    th = '<h3 style="margin:14px 0 4px">チームごと(チーム戦)</h3><table><tr>' + ['条件', 'チーム', '人数', '試合', '勝-負-分', '勝率%[95%区間]', '勝率%(位置そのまま/入れ替え)', '占有率%', 'マス数', '設置', '自爆', '敵を被弾させた', '敵から被弾', '同士討ち', '停止秒(合計)', '設置禁止秒(合計)', '歩き:花火', '塗替'].map(x => `<th>${x}</th>`).join('') + '</tr>';
    for (const a of tg) { const v = a.avg, wr = a.lo > .5 ? 'hi' : a.hi < .5 ? 'lo' : '', sw = k => a.swapN[k] ? pc(a.swapW[k] / a.swapN[k]) : '―';
      th += `<tr><td class="l">${a.cond}</td><td class="l">${a.team === 0 ? 'A(枠1から)' : 'B'}</td><td>${a.size}</td><td>${a.n}</td><td>${a.W}-${a.L}-${a.D}</td><td class="${wr}">${pc(a.winRate)} [${pc(a.lo)}–${pc(a.hi)}]</td><td>${sw(0)} / ${sw(1)}</td>` +
        `<td>${f1(v.t_share)}</td><td>${f1(v.t_cells)}</td><td>${f1(v.t_placed)}</td><td>${f2(v.t_selfHit)}</td><td>${f2(v.t_enemyHitDealt)}</td><td>${f2(v.t_enemyHitTaken)}</td><td>${f2(v.t_friendly)}</td><td>${f2(v.t_stunT)}</td><td>${f2(v.t_lockT)}</td><td>${Math.round(v.t_walkPaint)}:${Math.round(v.t_burstPaint)}</td><td>${f1(v.t_repaint)}</td></tr>`; }
    th += '</table>';
  }
  // v0.17 アイテムの表(アイテムが出た条件があるときだけ)
  const ig = labItemAggregate(); let ih = '';
  if (ig.length) {
    ih = '<h3 style="margin:14px 0 4px">アイテムごと</h3><table><tr>' + ['条件', '種類', '出現/試合', '取得/試合', '取得率%', '効果秒/回', '取った枠の勝率%(枠数)', '取らなかった枠の勝率%', '取った枠の占有率%', '取らなかった枠の占有率%', 'ms/試合'].map(x => `<th>${x}</th>`).join('') + '</tr>';
    for (const a of ig) for (const k of ITEM_KINDS) { const s = a.k[k];
      ih += `<tr><td class="l">${a.cond}</td><td class="l">${ITEMS[k].name}</td><td>${f2(s.spawn / a.n)}</td><td>${f2(s.got / a.n)}</td><td>${s.spawn ? pc(s.got / s.spawn) : '―'}</td><td>${s.got ? f1(s.t / s.got) : '―'}</td>` +
        `<td>${s.pN ? pc(s.pW / s.pN) : '―'} (${s.pN})</td><td>${s.qN ? pc(s.qW / s.qN) : '―'}</td><td>${s.pN ? f1(s.pS / s.pN) : '―'}</td><td>${s.qN ? f1(s.qS / s.qN) : '―'}</td><td>${Math.round(a.ms / a.n)}</td></tr>`; }
    ih += '</table>';
  }
  $('labOut').innerHTML = h + '</table>' + th + ih + '<div class="note">アイテムの表の勝率・占有率は、その種類を取った枠と取らなかった枠に分けた値(取ったから勝ったとは限らない)。処理の重さはアイテムなしの条件の ms/試合 と比べる。<br>2人戦の勝率は、95%区間が50%を上回れば緑、下回れば赤。区間が50%をまたぐときは「差が無い」とは言えず、「この試合数では差を検出できていない」と読む。<br>最大同時は「平均 / 最大」。数値は1人1試合あたりの平均。チームの表は1チーム1試合あたりの平均(チーム戦の勝率は、区間が50%を上回れば緑・下回れば赤)。</div>';
}
function labProgress() {
  const p = lab.total ? lab.done / lab.total : 0, el = (performance.now() - lab.t0) / 1000;
  $('labBar').style.width = (p * 100).toFixed(1) + '%';
  const eta = p > 0 && p < 1 ? `、残り約${Math.ceil(el / p * (1 - p))}秒` : '';
  $('labStatus').textContent = `${lab.done} / ${lab.total} 試合(${el.toFixed(1)}秒${eta})${lab.running ? '' : ' 完了'}`;
}
// v0.36 Worker に渡すゲームコアの本文。分割前は <script id="core"> の中身、分割後(src で読む)は同じファイル js/core.js の中身。
// 中身は1字も変えずに渡す(分割前と同じ文字列になる)。読み込みは最初の1回だけで、以後は覚えておく。
let labCoreText = null;
function labCoreSource() {
  if (labCoreText !== null) return labCoreText;
  const el = document.getElementById('core');
  if (!el.src) return (labCoreText = el.textContent);
  const x = new XMLHttpRequest(); x.open('GET', el.src, false); x.send(); // 計測の開始時だけ。同期で読む(元の作りどおり Worker をすぐ作るため)
  if (x.status !== 200 || !x.responseText) throw new Error('ゲームコア(' + el.getAttribute('src') + ')を読めませんでした:' + x.status);
  return (labCoreText = x.responseText);
}
function labMakeWorker() {
  const src = 'self.__STAGE_DATA=' + JSON.stringify(STAGE_DATA) + ';\n' + labCoreSource(); // v0.14 ステージのデータも渡す
  const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
  const w = new Worker(url); URL.revokeObjectURL(url); return w;
}
function labJobDone(job, rows) {
  const m = lab.meta.get(job.cond.name);
  for (const r of rows) { lab.rows.push(r); }
  const nm = (job.to - job.from); lab.done += nm; m.left -= nm;
  m.cpuSec += rows.reduce((a, r) => a + (r.entry === 0 ? r.ms : 0), 0) / 1000;
  if (m.left <= 0) m.wall = (performance.now() - m.t0) / 1000;
  if (performance.now() - lab.renderAt > 700 || lab.done >= lab.total) { lab.renderAt = performance.now(); labRender(); }
  labProgress();
}
function labNext(w) {
  if (!lab.running) return;
  const job = lab.queue.shift();
  if (!job) { w.idle = true; if (lab.workers.every(x => x.idle)) labFinish(); return; }
  const m = lab.meta.get(job.cond.name); if (!m.t0) m.t0 = performance.now();
  w.idle = false; w.job = job;
  if (w.main) { setTimeout(() => { if (!lab.running) return; const rows = []; for (let k = job.from; k < job.to; k++) rows.push(...runMatch(job.cond, k)); labJobDone(job, rows); labNext(w); }, 0); }
  else w.postMessage({ job: job.id, cond: job.cond, from: job.from, to: job.to });
}
function labStart() {
  let conds;
  try { conds = JSON.parse($('labConds').value); if (!Array.isArray(conds)) conds = [conds]; }
  catch (e) { $('labStatus').textContent = '条件のJSONが読めません:' + e.message; return; }
  const names = new Set();
  for (const c of conds) {
    if (!c.name || names.has(c.name)) { $('labStatus').textContent = '条件の name が空か重複しています:' + c.name; return; }
    if (!Array.isArray(c.entries) || c.entries.length < 2 || c.entries.length > 4) { $('labStatus').textContent = `「${c.name}」の entries は2〜4人分にしてください`; return; }
    if (!MAPS[c.map || 'l'] && c.map !== STAGE_RANDOM) { $('labStatus').textContent = `「${c.name}」の map はステージID(${STAGE_IDS.join(' / ')})・${STAGE_RANDOM}・l・s のどれか`; return; }
    if (c.team !== undefined && c.team !== 'off' && (!TEAM_FORMATS[c.team] || c.entries.length !== 4)) { $('labStatus').textContent = `「${c.name}」の team は 3v1 / 2v2 / 1v3 で、entries は4人分にしてください`; return; }
    if (c.penalty !== undefined && !PEN_PRESETS[c.penalty]) { $('labStatus').textContent = `「${c.name}」の penalty は standard か legacy`; return; }
    names.add(c.name);
  }
  labStopWorkers();
  Object.assign(lab, { running: true, rows: [], meta: new Map(), done: 0, total: 0, queue: [], conds, t0: performance.now(), jobSeq: 0 });
  for (const c of conds) {
    const n = c.entries.length, games = Math.max(1, Math.round(c.games || 100)), chunk = n * Math.max(1, Math.round(8 / n));
    const s0 = labMatchSetup(c, 0).seed, s1 = labMatchSetup(c, games - 1).seed;
    lab.meta.set(c.name, { left: games, t0: 0, wall: 0, cpuSec: 0, seedFrom: s0, seedTo: s1, cond: c });
    for (let f = 0; f < games; f += chunk) lab.queue.push({ id: ++lab.jobSeq, cond: c, from: f, to: Math.min(games, f + chunk) });
    lab.total += games;
  }
  const W = Math.max(1, Math.min(32, Math.round(+$('labWorkers').value || 1)));
  for (let i = 0; i < W; i++) {
    let w;
    try {
      w = labMakeWorker();
      w.onmessage = e => { if (!lab.running) return; if (e.data.error) { labFail(e.data.error); return; } labJobDone(w.job, e.data.rows); labNext(w); };
      w.onerror = e => { labFail(e.message || 'Workerのエラー'); };
    } catch (err) { // Workerが使えない環境では、画面の処理の合間に1本で回す
      w = { main: true, terminate() {} };
      if (i > 0) break;
    }
    lab.workers.push(w);
  }
  $('labRun').disabled = true; $('labStop').disabled = false; $('labCsvMatch').disabled = $('labCsvCond').disabled = true;
  if (lab.workers[0].main) $('labStatus').textContent = 'Workerが使えないため、1本で実行します';
  lab.workers.forEach(w => labNext(w));
}
function labStopWorkers() { for (const w of lab.workers) w.terminate(); lab.workers = []; }
function labFinish() {
  lab.running = false; labStopWorkers(); labRender(); labProgress();
  $('labRun').disabled = false; $('labStop').disabled = true; $('labCsvMatch').disabled = $('labCsvCond').disabled = !lab.rows.length;
}
function labFail(msg) { labFinish(); $('labStatus').textContent = 'エラーで止まりました:' + msg; }
function labCsv(name, head, rows) {
  const q = v => { const s = v == null ? '' : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const text = '﻿' + [head, ...rows].map(r => r.map(q).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const d = new Date(), pad = x => String(x).padStart(2, '0');
  a.download = `tric_crac_${name}_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}.csv`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
const LAB_PERF_HEAD = PERF_KEYS.map(k => PERF[k].label + 'Lv');
function labCsvMatch() {
  const head = ['条件', '試合番号', '乱数の種', '開始位置の回転', '人数', 'マップ', 'ステージID', '枠', '枠の名前', 'プレイヤー番号(開始位置)', 'CPU', '行動パターン', '無敵活用', ...LAB_PERF_HEAD, '性能の直接指定',
    '結果', '順位', 'マス数', '占有率%', '占有率差(対最大の相手)', '未塗装%', '移動距離(マス)', '敵陣滞在秒', '敵陣塗替マス', '歩き塗りマス', '設置回数', '最大同時設置',
    '同時0個の時間割合', '同時1個', '同時2個', '同時3個', '同時4個', '同時5個', '上限到達回数', '上限で置けなかった回数', '連鎖起点回数', '連鎖で誘爆された数',
    '被弾回数', '相手を止めた回数', '自爆回数', '停止秒', '無敵秒', '無敵中の移動', '無敵中の歩き塗り', '無敵中の設置', '無敵で防いだ爆発', '処理ms',
    '花火で塗ったマス', '獲得マス/秒(歩き+花火)', '最終マス/秒', '設置間隔の平均秒', '設置間隔の数', '目標を決めた回数', '目標までの平均距離(マス)', '目標までの予測秒',
    '置きに向かった秒', '逃げた秒', '歩いて塗りに行った秒', '無敵中の陣地獲得マス(歩き+花火)',
    '被弾ペナルティ', '対戦形式', 'チーム', 'リーダー', '仲間の花火で被弾', '仲間を被弾させた', '停止秒(敵の花火)', '停止秒(仲間の花火)', '停止秒(自分の花火)', '設置禁止秒', '設置禁止で置けなかった回数',
    ...TEAM_STAT_COLS.map(c => c[0]), '攻撃モード秒(天真爛漫型)', '壊した壊せる物', '壊せる物に当てた回数',
    'アイテム出現(試合)', 'アイテム消滅(試合)', 'アイテム取得', 'アイテム効果秒', '花火を蹴った', 'アイテムを取りに向かった秒', ...ITEM_KINDS.flatMap(k => [`出現 ${ITEMS[k].name}`, `取得 ${ITEMS[k].name}`, `効果秒 ${ITEMS[k].name}`])]; // v0.17
  const order = new Map(lab.conds.map((c, i) => [c.name, i]));
  const sorted = [...lab.rows].sort((x, y) => (order.get(x.cond) - order.get(y.cond)) || x.match - y.match || x.entry - y.entry);
  const rows = sorted.map(r => [r.cond, r.match, r.seed, r.rot, r.players, stageName(r.map), r.map, r.entry + 1, r.label, r.pos + 1, r.cpu, r.style, r.useInv ? 1 : 0, ...r.lv.split(''), r.raw,
    r.result, r.rank, r.cells, f2(r.share), f2(r.diff), f2(r.unpainted), f2(r.dist), f2(r.enemyT), r.repaint, r.walkPaint, r.placed, r.maxConc,
    ...r.conc.map(c => c.toFixed(4)), r.capHits, r.denyFull, r.chainStart, r.chained, r.hitTaken, r.hitDealt, r.selfHit, f2(r.stunT), f2(r.invT), f2(r.invDist), r.invPaint, r.invPlace, r.invBlock, Math.round(r.ms),
    r.burstPaint, f2(r.gainRate), f2(r.cellsRate), f2(r.gap), r.gapN, r.goalN, f2(r.goalDist), f2(r.goalT), f2(r.seekT), f2(r.fleeT), f2(r.walkT), r.invGain,
    r.pen, r.teamMode ? TEAM_FORMATS[r.teamMode].label : `個人戦${r.players}人`, r.teamMode ? (r.team === 0 ? 'A' : 'B') : '', r.teamMode ? (r.leader ? 1 : 0) : '',
    r.allyHitTaken, r.allyHitDealt, f2(r.stunEnemyT), f2(r.stunAllyT), f2(r.stunSelfT), f2(r.lockT), r.denyInv,
    ...TEAM_STAT_COLS.map(([, k]) => { const v = typeof k === 'function' ? k(r) : r[k]; return v == null ? '' : v; }), f2(r.atkT || 0), r.breakN || 0, r.objHit || 0,
    r.itemSpawn || 0, r.itemExpired || 0, r.itemGet || 0, f2(r.itemT || 0), r.kicks || 0, f2(r.itemSeekT || 0), ...ITEM_KINDS.flatMap(k => [r['is_' + k] || 0, r['ig_' + k] || 0, f2(r['it_' + k] || 0)])]);
  labCsv('試合ごと', head, rows);
}
function labCsvCond() {
  const head = ['条件', '枠', '枠の名前', '人数', 'マップ', 'ステージID', 'CPU', '行動パターン', '無敵活用', ...LAB_PERF_HEAD, '性能の直接指定', 'ルールの変更', '試合数', '勝', '負', '分', '勝率%', '勝率95%下限', '勝率95%上限',
    '平均占有率%', '平均占有率差', '平均順位', '平均未塗装%', '平均移動距離', '平均敵陣滞在秒', '平均敵陣塗替マス', '平均歩き塗りマス', '平均設置回数', '平均最大同時設置', '最大同時設置(全試合)',
    '同時0個の時間割合', '同時1個', '同時2個', '同時3個', '同時4個', '同時5個', '平均上限到達回数', '平均上限で置けなかった回数', '平均連鎖起点回数', '平均連鎖で誘爆',
    '平均被弾回数', '平均相手を止めた回数', '平均自爆回数', '平均停止秒', '平均無敵秒', '平均無敵中の移動', '平均無敵中の歩き塗り', '平均無敵中の設置', '平均無敵で防いだ爆発',
    '乱数の種(最初)', '乱数の種(最後)', '開始位置の回転', '処理時間(経過秒)', '処理時間(合計CPU秒)', '1試合あたりms',
    '平均花火で塗ったマス', '平均獲得マス/秒(歩き+花火)', '平均最終マス/秒', '設置間隔の平均秒', '目標までの平均距離(マス)', '目標までの平均予測秒',
    '平均置きに向かった秒', '平均逃げた秒', '平均歩いて塗りに行った秒', '行動パターンの重み', '平均無敵中の陣地獲得マス',
    '被弾ペナルティ', '対戦形式', '平均仲間の花火で被弾', '平均仲間を被弾させた', '平均停止秒(敵の花火)', '平均停止秒(仲間の花火)', '平均停止秒(自分の花火)', '平均設置禁止秒', '平均設置禁止で置けなかった回数', '平均攻撃モード秒(天真爛漫型)', '平均壊した壊せる物', '平均壊せる物に当てた回数',
    '平均アイテム出現(試合)', '平均アイテム消滅(試合)', '平均アイテム取得', '平均アイテム効果秒', '平均花火を蹴った', '平均アイテムを取りに向かった秒', ...ITEM_KINDS.flatMap(k => [`平均出現 ${ITEMS[k].name}`, `平均取得 ${ITEMS[k].name}`, `平均効果秒 ${ITEMS[k].name}`])]; // v0.17
  const rows = labAggregate().map(a => { const v = a.avg, c = a.cond_ || {};
    const en = c.entries ? c.entries[a.entry] : {}, sw = en && en.style ? JSON.stringify(resolveStyle(en.style)) : '';
    return [a.cond, a.entry + 1, a.label, a.players, stageName(a.map), a.map, a.cpu, a.style, a.useInv ? 1 : 0, ...a.lv.split(''), a.raw, JSON.stringify(c.rules || {}), a.n, a.W, a.L, a.D,
      pc(a.winRate), pc(a.lo), pc(a.hi), f2(v.share), f2(v.diff), f2(v.rank), f2(v.unpainted), f2(v.dist), f2(v.enemyT), f2(v.repaint), f2(v.walkPaint), f2(v.placed), f2(v.maxConc), a.maxConcMax,
      ...a.conc.map(x => x.toFixed(4)), f2(v.capHits), f2(v.denyFull), f2(v.chainStart), f2(v.chained), f2(v.hitTaken), f2(v.hitDealt), f2(v.selfHit), f2(v.stunT), f2(v.invT), f2(v.invDist), f2(v.invPaint), f2(v.invPlace), f2(v.invBlock),
      a.seedFrom, a.seedTo, c.rotate !== false ? 'あり' : 'なし', f1(a.wall), f1(a.cpuSec), Math.round(v.ms),
      f2(v.burstPaint), f2(v.gainRate), f2(v.cellsRate), f2(v.gap), f2(v.goalDist), f2(v.goalT), f2(v.seekT), f2(v.fleeT), f2(v.walkT), sw, f2(v.invGain),
      PEN_PRESET_LABEL[penPresetOf({ ...LAB_BASE_RULES, ...labPenRules(c) })], c.team && TEAM_FORMATS[c.team] ? TEAM_FORMATS[c.team].label : `個人戦${a.players}人`,
      f2(v.allyHitTaken), f2(v.allyHitDealt), f2(v.stunEnemyT), f2(v.stunAllyT), f2(v.stunSelfT), f2(v.lockT), f2(v.denyInv), f2(v.atkT), f2(v.breakN), f2(v.objHit),
      f2(v.itemSpawn), f2(v.itemExpired), f2(v.itemGet), f2(v.itemT), f2(v.kicks), f2(v.itemSeekT), ...ITEM_KINDS.flatMap(k => [f2(v['is_' + k]), f2(v['ig_' + k]), f2(v['it_' + k])])]; });
  // v0.13 チームの行(チーム戦の条件があるとき、枠の行の後ろに足す。列は「条件・チーム・…」の別の並び)
  const tg = labTeamAggregate();
  if (tg.length) {
    rows.push([], ['条件', 'チーム', '人数', '対戦形式', '被弾ペナルティ', '試合数', '勝', '負', '分', '勝率%', '勝率95%下限', '勝率95%上限', '勝率%(位置そのまま)', '勝率%(位置入れ替え)',
      '平均占有率%', '平均マス数', '平均設置回数', '平均自爆', '平均敵を被弾させた', '平均敵から被弾', '平均同士討ち', '平均停止秒(合計)', '平均設置禁止秒(合計)', '平均歩き塗り', '平均花火塗り', '平均塗替']);
    for (const a of tg) { const v = a.avg; rows.push([a.cond, a.team === 0 ? 'A' : 'B', a.size, TEAM_FORMATS[a.fmt].label, a.pen, a.n, a.W, a.L, a.D, pc(a.winRate), pc(a.lo), pc(a.hi),
      a.swapN[0] ? pc(a.swapW[0] / a.swapN[0]) : '', a.swapN[1] ? pc(a.swapW[1] / a.swapN[1]) : '',
      f2(v.t_share), f2(v.t_cells), f2(v.t_placed), f2(v.t_selfHit), f2(v.t_enemyHitDealt), f2(v.t_enemyHitTaken), f2(v.t_friendly), f2(v.t_stunT), f2(v.t_lockT), f2(v.t_walkPaint), f2(v.t_burstPaint), f2(v.t_repaint)]); }
  }
  // v0.17 アイテムの種類ごとの行(アイテムが出た条件があるとき、最後に足す)
  const ig = labItemAggregate();
  if (ig.length) {
    rows.push([], ['条件', 'アイテム', '試合数', '出現/試合', '取得/試合', '取得率%', '効果秒/回', '取った枠の数', '取った枠の勝率%', '取らなかった枠の勝率%', '取った枠の占有率%', '取らなかった枠の占有率%', '1試合あたりms']);
    for (const a of ig) for (const k of ITEM_KINDS) { const s = a.k[k];
      rows.push([a.cond, ITEMS[k].name, a.n, f2(s.spawn / a.n), f2(s.got / a.n), s.spawn ? pc(s.got / s.spawn) : '', s.got ? f2(s.t / s.got) : '', s.pN, s.pN ? pc(s.pW / s.pN) : '', s.qN ? pc(s.qW / s.qN) : '',
        s.pN ? f2(s.pS / s.pN) : '', s.qN ? f2(s.qS / s.qN) : '', Math.round(a.ms / a.n)]); }
  }
  labCsv('条件ごと', head, rows);
}
function openLab() {
  $('lab').classList.add('on');
  stopTrackPreview(false); jingleStop(); voiceStop(); bgmStop(0.15); // v0.32/v0.33 性能検証画面では BGM・ジングル・ボイスを止める
  if (!$('labStyle').options.length) { $('labStyle').add(new Option('既存CPU', 'legacy')); for (const [k, s] of Object.entries(CPU_STYLES)) $('labStyle').add(new Option(`${s.label}(${s.group})`, k)); }
  if (!$('labStat').options.length) for (const k of PERF_KEYS) $('labStat').add(new Option(`${PERF[k].label}(${PERF[k].lv.join(' / ')}${PERF[k].unit})`, k));
  if (!$('labWorkers').value) $('labWorkers').value = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 2) - 1));
  if (!$('labConds').value) labSetConds(LAB_PRESETS.A());
}
function initLab() {
  $('lab').addEventListener('keydown', e => e.stopPropagation()); // 入力欄の文字をゲームの操作として扱わない
  $('lab').addEventListener('keyup', e => e.stopPropagation());
  for (const [id, k] of [['labPresetA', 'A'], ['labPresetB', 'B'], ['labPresetB1', 'B1'], ['labPresetC', 'C'], ['labPresetD', 'D'], ['labPresetRR', 'RR'], ['labPresetEval', 'Eval'], ['labPresetSpeed', 'Speed'], ['labPresetTeam', 'Team'], ['labPresetTeamPen', 'TeamPen'], ['labPresetPen', 'Pen'], ['labPresetItems', 'Items']]) $(id).onclick = () => labSetConds(LAB_PRESETS[k]());
  $('labRun').onclick = labStart;
  $('labStop').onclick = () => { if (!lab.running) return; labFinish(); $('labStatus').textContent += '(途中で停止)'; };
  $('labCsvMatch').onclick = labCsvMatch; $('labCsvCond').onclick = labCsvCond;
  $('labExit').onclick = e => { e.preventDefault(); history.replaceState(null, '', location.pathname + location.search); $('lab').classList.remove('on'); bgmRestoreCurrent(BGM.fadeSwitch); };
  const chk = () => { if (location.hash === '#lab') openLab(); };
  window.addEventListener('hashchange', chk); chk();
}
window.__charFx = {
  CHAR_DRAW, CHAR_VISUAL, CHAR_IMG_CACHE, playerDirs,
  charDisplayName, charSpriteImg, charIconImg, resolveDirFromFace, updatePlayerDir, resetPlayerDirs, preloadCharAssets, refreshCharVisuals,
  setForceFallback: v => { charForceFallback = !!v; refreshCharVisuals(); },
  getStatus: () => {
    const entries = [...CHAR_IMG_CACHE.entries()].map(([url, e]) => ({ url, ok: e.ok, err: e.err, w: e.img.naturalWidth, h: e.img.naturalHeight }));
    return {
      total: entries.length,
      loaded: entries.filter(x => x.ok).length,
      failed: entries.filter(x => x.err).length,
      fallbackForced: charForceFallback,
      dirs: playerDirs.slice(),
      entries,
    };
  },
};
window.__lab = { lab, runMatch, labAggregate, labTeamAggregate, wilson, PRESETS: LAB_PRESETS };


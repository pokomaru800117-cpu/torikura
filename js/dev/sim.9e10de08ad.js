// tric crac js/dev/sim.js — 検証用の自動対戦・window.__test(v0.35 の UI スクリプト 7493〜7548 行目を機械的に切り出し。docs/architecture.md 参照)
'use strict';
// ===== 検証用:CPU同士の自動対戦(画面には出ない。ブラウザのコンソールから __sim(100) で実行) =====
// chars を渡すとキャラIDを指定できる(いまは全員同性能なので結果は変わらないはず)
function simulate(games, over = {}, levels = ['normal', 'normal'], chars) {
  const res = { games, win0: 0, win1: 0, draw: 0, avgPaint0: 0, avgPaint1: 0, hits0: 0, hits1: 0, selfHits: 0, placed: 0, unpainted: 0 };
  for (let g = 0; g < games; g++) {
    const st = newState({ ...RULES, players: 2, ...over }, 1000 + g, chars); st.started = true; // __sim は1対1専用。多人数は __simN
    const cpus = [new CPU(0, levels[0], 1000 + g), new CPU(1, levels[1], 1000 + g)];
    let self = 0;
    while (!st.ended) {
      step(st, [cpus[0].input(st, FIXED), cpus[1].input(st, FIXED)], FIXED);
      for (const e of st.events) if (e.type === 'hit' && e.self) self++;
      st.events = [];
    }
    const [a, b] = counts(st);
    if (a > b) res.win0++; else if (b > a) res.win1++; else res.draw++;
    res.avgPaint0 += a / st.paintable / games * 100; res.avgPaint1 += b / st.paintable / games * 100;
    res.hits0 += st.players[0].hits / games; res.hits1 += st.players[1].hits / games; res.selfHits += self / games;
    res.placed += (st.players[0].placed + st.players[1].placed) / 2 / games;
    res.unpainted += (st.paintable - a - b) / st.paintable / games * 100;
  }
  for (const k in res) if (typeof res[k] === 'number' && k !== 'games') res[k] = Math.round(res[k] * 10) / 10;
  return res;
}
window.__sim = simulate;
// 多人数の自動対戦。levels の長さ=人数(例 __simN(40, {}, ['normal','normal','normal','normal']))。
// rotate:true にすると局ごとに開始位置(四隅)を回して、位置の有利不利を均す
function simulateN(games, over = {}, levels = ['normal', 'normal', 'normal', 'normal'], rotate = false) {
  const n = levels.length, res = { games, players: n, first: Array(n).fill(0), avgRank: Array(n).fill(0), avgPaint: Array(n).fill(0), hits: Array(n).fill(0), selfHits: 0, unpainted: 0, chained: 0 };
  for (let g = 0; g < games; g++) {
    const st = newState({ ...RULES, ...over, players: n }, 1000 + g); st.started = true;
    const shift = rotate ? g % n : 0, lv = levels.map((_, k) => levels[(k + shift) % n]); // プレイヤーkの強さ
    const cs = lv.map((l, k) => new CPU(k, l, 1000 + g));
    let self = 0, ch = 0;
    while (!st.ended) {
      step(st, cs.map(c => c.input(st, FIXED)), FIXED);
      for (const e of st.events) { if (e.type === 'hit' && e.self) self++; if (e.type === 'burst' && e.chain >= 2) ch++; }
      st.events = [];
    }
    const cnt = counts(st), rk = ranksOf(cnt);
    for (let k = 0; k < n; k++) { // 結果は「levels の並び(強さの指定)」ごとに集計する
      const j = (k + n - shift) % n; // 強さ levels[k] を持ったプレイヤー番号
      if (rk[j] === 1) res.first[k]++;
      res.avgRank[k] += rk[j] / games; res.avgPaint[k] += cnt[j] / st.paintable / games * 100; res.hits[k] += st.players[j].hits / games;
    }
    res.selfHits += self / games; res.chained += ch / games;
    res.unpainted += (st.paintable - cnt.reduce((a, b) => a + b, 0)) / st.paintable / games * 100;
  }
  const r1 = v => Math.round(v * 100) / 100;
  for (const k of ['avgRank', 'avgPaint', 'hits']) res[k] = res[k].map(r1);
  for (const k of ['selfHits', 'unpainted', 'chained']) res[k] = r1(res[k]);
  return res;
}
window.__simN = simulateN;
window.__test = { get S() { return S; }, get phase() { return phase; }, RULES, CHARACTERS, selection, reset, newMatch, showScreen, human, counts, peek, get DEBUG() { return DEBUG; },
  get lastRecord() { return LAST_RECORD; }, get resFx() { return resFx; }, get rs() { return rs; } }; // v0.26 lastRecord:直前の試合の記録 resFx:リザルトの台詞


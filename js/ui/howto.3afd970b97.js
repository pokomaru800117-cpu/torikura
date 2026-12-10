// tric crac js/ui/howto.js — あそびかた(説明用の小さな盤面を動かす)(v0.35 の UI スクリプト 5669〜6115 行目を機械的に切り出し。docs/architecture.md 参照)
'use strict';
/* ===== v0.25 あそびかた =====
   タイトルの「あそびかた」から開く。項目の一覧 → 1項目の説明(→ もどる で一覧、一覧の もどる でタイトル)。
   ・項目は HOWTO_SECTIONS に並べた順に出る。項目を足す・変えるときはこの表だけを書き換える
     (今後:キャラクターの固有技・パッシブスキル・コントローラー操作などの項目もここに足す。まだ無い機能は載せない)
   ・各項目の parts() は開くたびに作る。数値はゲームの定数と標準ルール(RULESET_DEFS.standard)から読むので、ルールの値を変えれば説明も変わる
     部品:{ lead } 大きめの一文 / { p } 文 / { h } 小見出し / { pts:[[絵, 文], …] } 箇条書き / { table:{ head, rows } } 表 /
          { demo:'id', cap } 小さな盤面の動き(HOWTO_DEMOS) / { items:true } アイテム7種 / { stages:true } ステージの絵 / { html } そのまま
   ・盤面の動きは、ゲームの中心処理(newState / step)を説明用の小さな盤面でそのまま動かす(本物と同じ範囲・連鎖・停止・無敵になる)。
     説明用の状態は試合の状態(S)とは別のもの。乱数も状態ごとに別なので、試合・CPU・戦績には影響しない */
const howStd = () => RULESET_DEFS.standard.rules;
const howNum = v => String(Math.round(v * 100) / 100);
const howKey = s => `<span class="howKeys">${s}</span>`;
const howPct = v => Math.round(v * 100) + '%';
const HOWTO_SECTIONS = [
  { id: 'basic', icon: '🎯', title: '基本ルール', desc: '塗って広さをきそう', parts: () => {
    return [
      { lead: '花火で床を自分の色に塗って、時間切れのときに<b>いちばん広く塗った人(チーム)の勝ち</b>！' },
      { pts: [
        ['⏱', `試合時間は<b>${MATCH_DEFAULT.time}秒</b>です。`],
        ['🎆', '花火を置くと、少しあとに弾けて、まわりの床が自分の色になります。'],
        ['🚶', '歩いても、通ったところの白い床を塗れます。'],
        ['🏆', '終わったときに塗っているマスの数で勝ち負けが決まります。同じ数なら引き分け(4人なら同じ順位)。'],
        ['📊', '画面の上のゲージで、いまの塗りぐあいが分かります。'],
        ['📣', '「3・2・1・START!」で始まり、残り10秒から数字が出て、「FINISH!」で終わります。'],
      ] },
    ];
  } },
  { id: 'control', icon: '🎮', title: '操作方法', desc: 'PC・スマホの操作', parts: () => [
    { h: '💻 PC' },
    { table: { rows: [
      ['移動', `${howKey('↑')}${howKey('↓')}${howKey('←')}${howKey('→')} または ${howKey('W')}${howKey('A')}${howKey('S')}${howKey('D')}`],
      ['花火', `${howKey('Space')}`],
      ['結果発表', `${howKey('Space')} か ${howKey('Enter')} で先へ。もう一度押すと再戦`],
      ['やり直し・設定', '画面右上の ↻ で最初からやり直し。⚙ で設定(対戦は一時停止して、閉じるとやり直し)'],
    ] } },
    { h: '📱 スマホ' },
    { table: { rows: [
      ['移動', '画面のどこでもドラッグ(指を置いたところにスティックが出ます)'],
      ['花火', '右下の「花火」ボタン'],
      ['やり直し・設定', '画面右上の ↻ と ⚙(PCと同じ)'],
    ] } },
    { h: '⚙ オプションで変えられる操作' },
    { pts: [
      ['A', '移動「ドラッグ」:指をずらした向きに進む(はじめの設定)。'],
      ['B', '移動「スワイプで壁まで」:はらった向きに、壁までまっすぐ進む。PCでは押した矢印の向きに進み続けます。'],
      ['C', '移動「タップした場所へ」:行きたいマスをタップ(PCはクリック)すると、そこまで歩きます。'],
      ['👆', '花火「短くタップ」:画面を短くタップして花火を置く(移動がA・Bのとき。ボタンもそのまま使えます)。'],
    ] },
  ] },
  { id: 'firework', icon: '🎆', title: '花火', desc: '置ける数・範囲・導火線', parts: () => [
    { lead: '花火は、導火線が燃えつきると弾けて、まわりを自分の色に塗ります。' },
    { demo: 'firework' },
    { pts: [
      ['🔥', `導火線は<b>${howNum(PERF.fuse.lv[2])}秒</b>。弾ける範囲が、うっすら色づいて分かります。`],
      ['⚠️', '弾ける<b>0.5秒</b>前から、範囲のふちが赤白に点滅します(オプションで点滅なしにできます)。'],
      ['📏', `範囲は置いたマスから<b>半径${howNum(PERF.radius.lv[2])}マス</b>ほど。壁や物のかげには届きません。`],
      ['🎇', `同時に置けるのは<b>${PERF.maxFw.lv[2]}個</b>まで。弾けると、また置けます。1つのマスには1個だけ。`],
      ['🌊', '塗りはまん中から外へ、波のように広がります。相手の色のマスも塗り替えます。'],
      ['👣', '置いた花火の上は通れます。'],
    ] },
  ] },
  { id: 'chain', icon: '⛓', title: '連鎖', desc: '花火が花火を弾けさせる', parts: () => [
    { lead: `弾けた範囲の中にほかの花火があると、<b>${howNum(C.CHAIN)}秒後</b>にその花火も弾けます。` },
    { demo: 'chain' },
    { pts: [
      ['🤝', '自分の花火も、相手の花火も連鎖します。連鎖はどこまでも続きます。'],
      ['⏩', `導火線の残りが${howNum(C.CHAIN)}秒より短い花火は、そのまま自分の導火線で弾けます。`],
      ['🎨', '同じ連鎖の中で範囲が重なったマスは、<b>先に弾けた花火の色</b>になります。'],
      ['💥', '同じ瞬間に、別の人(チーム)の塗りが同じマスに届いたときは、そのマスの色は変わりません。'],
      ['🕒', '連鎖していない花火どうしなら、あとから届いた塗りの色になります。'],
    ] },
  ] },
  { id: 'hit', icon: '💫', title: '被弾', desc: '巻きこまれると止まる', parts: () => {
    const R = howStd(), pl = v => (PLACE_MODES.find(m => m[0] === v) || [, v])[1];
    const row = (who, c) => [who, `${howNum(R['stun' + c])}秒`, `${howNum(R['inv' + c])}秒`, pl(R['place' + c])];
    return [
      { lead: '花火が弾けた瞬間に範囲の中にいると、巻きこまれて少しのあいだ動けません。' },
      { demo: 'hit' },
      { table: { head: ['だれの花火', '止まる', 'そのあと無敵', '無敵中の花火'], rows: [row('敵', 'Enemy'), row('仲間', 'Ally'), row('自分', 'Self')] } },
      { pts: [
        ['🛡', '止まっているあいだと無敵のあいだは、もう一度巻きこまれません。'],
        ['⭐', '止まっているあいだは、頭の上で星が回ります。無敵のあいだは体が点滅します。'],
        ['⚖️', '同時にいくつもの花火に巻きこまれたときは、敵 → 仲間 → 自分 の順で1つだけ数えます。'],
        ['🎨', '巻きこまれても、塗った床とアイテムの効果はそのままです。'],
      ] },
    ];
  } },
  { id: 'territory', icon: '🟩', title: '陣地', desc: '歩いて塗る・敵陣は遅い', parts: () => [
    { lead: '歩くと、体のまわりの白いマスを自分の色に塗れます。' },
    { demo: 'walk' },
    { pts: [
      ['⬜', '歩いて塗れるのは、まだだれも塗っていない白いマスだけ。相手の色は花火で塗り替えます。'],
      ['🐢', `相手の色の上を歩くと、速さが<b>${howPct(PERF.enemy.lv[2])}</b>に落ちます。`],
      ['🏃', '自分(と仲間)の色の上は、ふつうの速さです。'],
      ['🎁', 'アイテムの「敵陣地歩行塗装」のあいだは歩いて相手の色も塗り替えられ、「浮遊」のあいだは相手の色の上でも遅くなりません。'],
    ] },
  ] },
  { id: 'item', icon: '🎁', title: 'アイテム', desc: '7種類の効果', parts: () => [
    { lead: '「？」の箱に触れるとアイテムを取って、すぐに効きます。中身は取るまで分かりません。' },
    { pts: [
      ['📦', `壊せる物を壊すと、<b>${howPct(ITEM_RULE.breakChance)}</b>の確率でそのマスに出ます。`],
      ['⏰', `試合が始まってから<b>${ITEM_RULE.interval}秒</b>ごとに、床のどこかに1個出ます(<b>${ITEM_RULE.warn}秒</b>前に場所が点滅して知らせます)。`],
      ['⌛', `<b>${ITEM_RULE.life}秒</b>だれも取らないと消えます。花火では消えません。`],
      ['🔄', '同じ種類をもう一度取ると、残り時間がはじめに戻ります(効果は重なりません)。'],
      ['👀', '効いているあいだは、画面にアイコンと残り秒が出ます。'],
    ] },
    { items: true },
  ] },
  { id: 'stage', icon: '🧱', title: 'ステージ', desc: '障害物・壊せる物', parts: () => [
    { lead: 'ステージには、通れない障害物と、花火で壊せる物があります。' },
    { demo: 'break' },
    { pts: [
      ['🧱', '壁や棚などの障害物は、通れず、塗れず、花火の爆発をさえぎります。'],
      ['📦', '段ボール箱などの壊せる物も、壊れるまでは障害物と同じです。'],
      ['💥', '花火の爆発が当たると壊れて床になり、そのマスは花火を置いた人(チーム)の色になります。'],
      ['🎁', `壊れたマスには、${howPct(ITEM_RULE.breakChance)}の確率でアイテムが出ます。`],
      ['🗺', `ステージは${STAGE_IDS.length}つ。「おまかせ」にすると、試合ごとにどれかが選ばれます。`],
    ] },
    { stages: true },
  ] },
  { id: 'mode', icon: '👥', title: '対戦モード', desc: '個人戦・多人数・チーム', parts: () => {
    const R = howStd(), ok = MATCH_MODES.filter(m => !m.disabled); // 準備中のモードは載せない
    const how = { duel: '1対1。相手より広く塗れば勝ち。', party: '4人の個人戦。いちばん広く塗った人が1位。',
      team: `4人が2チームに分かれて、チームで塗った広さをきそいます。編成は ${Object.values(TEAM_FORMATS).map(f => f.label).join('・')} から選べます。` };
    return [
      { lead: '「あそぶ」の次の画面で、遊びかたを選びます。' },
      { table: { rows: ok.map(m => [m.label, `${how[m.id] || m.desc}<br><small>${m.cast}</small>`]) } },
      { h: '👥 チームでバトル' },
      { pts: [
        ['🎨', 'チームの色は、それぞれのリーダー(👑)のキャラクターの色。仲間とは同じ色で塗ります。'],
        ['🤝', '仲間どうしの塗りは打ち消しあいません。'],
        ['💫', `仲間の花火にも巻きこまれます(止まる${howNum(R.stunAlly)}秒)。`],
        ['⚖️', '人数による強さの補正はありません(1 VS 3 はむずかしい形)。'],
      ] },
      { pts: [['🤖', 'CPUの強さ(よわい・ふつう・つよい)とステージは、キャラクター選択の画面で選べます。']] },
    ];
  } },
  { id: 'end', icon: '⏳', title: '終盤', desc: '割合が隠れる・時間切れ', parts: () => {
    const h = howStd().hide;
    return [
      { lead: '試合の終わりぎわは、最後まで勝ち負けが分かりません。' },
      { html: '<div class="howGauge"><span>？？？</span></div>' }, // v0.38 ゲージの「? VS ?」は廃止
      { pts: [
        ['❓', `残り<b>${h}秒</b>になると、上のゲージにシャッターが下りて、塗りの割合が見えなくなります。ミニマップも陣地の色が消えます。`],
        ['⏰', '残り11秒になると、上のゲージに「HURRY UP!」が出ます。'],
        ['🔟', '残り10秒から、画面のまん中に数字が出ます。'],
        ['💨', '時間切れの瞬間にまだ弾けていない花火は、弾けずに消えます(塗りません)。'],
        ['🌊', 'もう弾けた花火の塗りは、最後まで広がってから数えます。'],
        ['🏆', 'そのあと結果発表。隠れているあいだも、数えかたと勝ち負けはふだんどおりです。'],
      ] },
    ];
  } },
];
// アイテムの効果の一言(数値は ITEMS から)
const HOWTO_ITEM_TEXT = {
  speed: () => `移動が${howNum(ITEMS.speed.mul)}倍速くなる`,
  radius: () => `これから置く花火の範囲が+${howNum(ITEMS.radius.add)}マス広がる`,
  noLock: () => '敵の花火に巻きこまれたあとの無敵中も、花火を置ける',
  minimap: () => '画面の右上に、ステージ全体の小さな地図が出る',
  float: () => `少し浮いて、相手の色の上でも遅くならない(速さは${howNum(ITEMS.float.mul)}倍)`,
  walkPaint: () => '歩いて相手の色も塗り替えられる',
  kick: () => `花火に向かって歩くと、その花火を最大${ITEMS.kick.dist}マス蹴り飛ばせる`,
};
/* 説明用の小さな盤面の動き。盤面は正方形(rows の行数=列数)。'#'=壁 'b'=壊せる物(耐久1)。
   pos:開始のマス(1人目=cherry、2人目=lemon)。ghost:その人を出さない(壁のマスに置いて、盤面に関わらないようにする)
   script:{ t, id, go:[[x,y], …] } その順に歩く / { t, id, place:true } 花火を置く / { t, cap } 下の説明文
   paint(st):最初の床の色 / itemRng:アイテムの乱数の並び(使い切ったら 0.9=出ない) / dur:この秒で1回分が終わり、少し止まって最初から繰り返す */
const HOWTO_DEMOS = {
  firework: { rows: ['.........', '.........', '.........', '....#....', '....#....', '....#....', '.........', '.........', '........#'],
    pos: [[2, 4], [8, 8]], ghost: [1], dur: 6.6, script: [
      { t: 0, cap: '花火を置くと…' }, { t: .3, id: 0, place: true }, { t: .35, id: 0, go: [[2, 8]] },
      { t: .5, cap: `導火線が燃えるあいだ、弾ける範囲がうっすら色づく` },
      { t: 1.3, cap: '弾ける0.5秒前から、ふちが赤白に点滅！' },
      { t: 1.85, cap: '弾けて、まわりが自分の色に。壁のかげには届かない' },
      { t: 2.6, id: 0, go: [[6, 8], [6, 4]] },
      { t: 3.6, cap: '相手の色も、花火なら塗り替えられる' }, { t: 3.75, id: 0, place: true }, { t: 3.8, id: 0, go: [[6, 0]] },
    ], paint: st => { for (let y = 2; y <= 6; y++) for (let x = 7; x <= 8; x++) st.paint[y * st.N + x] = 2; } },
  chain: { rows: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'],
    pos: [[1, 4], [7, 4]], dur: 4.6, script: [
      { t: 0, cap: '花火が3つ。右の1つは相手の花火' }, { t: .2, id: 0, place: true }, { t: .25, id: 0, go: [[4, 4]] },
      { t: .5, id: 1, place: true }, { t: .55, id: 1, go: [[7, 8]] },
      { t: .95, id: 0, place: true }, { t: 1.0, id: 0, go: [[4, 0]] },
      { t: 1.65, cap: `1つ弾けると、範囲の中の花火が${howNum(C.CHAIN)}秒ずつ遅れて次々に弾ける` },
      { t: 2.3, cap: '重なったマスは、先に弾けた花火の色になる' },
    ] },
  hit: { rows: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........', '.........'],
    pos: [[2, 4], [7, 4]], dur: 7.4, script: [
      { t: 0, cap: '相手の花火の範囲に入ると…' }, { t: .3, id: 0, place: true }, { t: .35, id: 0, go: [[2, 0]] }, { t: .3, id: 1, go: [[4, 4]] },
      { t: 1.85, cap: () => `巻きこまれて ${howNum(howStd().stunEnemy)}秒 止まる` },
      { t: 3.45, cap: () => `そのあと ${howNum(howStd().invEnemy)}秒 無敵。敵の花火のあとは、無敵中は花火を置けない` },
      { t: 3.0, id: 0, go: [[2, 3]] }, { t: 3.65, id: 0, place: true }, { t: 3.7, id: 0, go: [[0, 0]] },
      { t: 4.1, id: 1, place: true },
      { t: 5.1, cap: '無敵のあいだは、巻きこまれない' },
      { t: 5.7, id: 1, place: true }, { t: 5.75, id: 1, go: [[4, 8]] }, { t: 5.75, cap: '無敵が切れたら、また置ける' },
    ] },
  walk: { rows: ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
    pos: [[0, 3], [6, 0]], dur: 4.4, speedOf: 0, script: [
      { t: 0, cap: '歩くと、白いマスが自分の色になる' }, { t: .3, id: 0, go: [[6, 3]] },
      { t: 1.15, cap: () => `相手の色の上は、塗れずに遅くなる(${howPct(PERF.enemy.lv[2])})` },
    ], paint: st => { for (let y = 0; y < 7; y++) for (let x = 4; x < 7; x++) st.paint[y * st.N + x] = 2; } },
  break: { rows: ['.........', '.........', '...#.....', '...#.....', '...b..b..', '...#.....', '...#.....', '.........', '........#'],
    pos: [[1, 4], [8, 8]], ghost: [1], dur: 6.6, itemRng: [0.01, 0.01], script: [
      { t: 0, cap: '段ボール箱(壊せる物)の前で花火を置くと…' }, { t: .3, id: 0, place: true }, { t: .35, id: 0, go: [[1, 0]] },
      { t: 1.85, cap: '箱が壊れて、そのマスが自分の色に。箱の奥にはまだ届かない' },
      { t: 2.7, cap: `壊れたマスに、アイテムが出ることがある(${howPct(ITEM_RULE.breakChance)})` }, { t: 2.4, id: 0, go: [[1, 4], [3, 4]] },
      { t: 3.75, id: 0, place: true }, { t: 3.8, id: 0, go: [[5, 4], [5, 0]] }, { t: 3.9, cap: '道が開いたので、次の花火は奥まで届く' },
    ] },
};
const HOWTO_DEMO_OBJ = { '#': { type: 'block', name: '壁' }, b: { type: 'breakable', name: '段ボール箱', hp: 1, color: '#c8a06a' } };
const howDemo = { list: [], raf: 0, last: 0 };
// 説明用の盤面を MAPS に登録する(初めて使うときだけ。ステージの一覧 STAGE_IDS には入れないので、選択や「おまかせ」には出ない)
function howDemoMap(id) {
  const key = 'howto_' + id, d = HOWTO_DEMOS[id];
  if (!MAPS[key]) MAPS[key] = { id: key, name: 'あそびかた', rows: d.rows, objects: HOWTO_DEMO_OBJ, starts: d.pos.map(startCell), startSets: { 2: d.pos.map(startCell) } };
  return key;
}
function howDemoState(id) {
  const d = HOWTO_DEMOS[id], rules = { ...composeRules('standard'), map: howDemoMap(id), players: 2, time: 999, sound: 'off', items: d.itemRng ? 'on' : 'off' };
  const st = newState(rules, 7, ['cherry', 'lemon']);
  st.started = true; st.itemNext = Infinity; // 時間で出るアイテムは出さない
  if (d.itemRng) { const q = d.itemRng.slice(); st.itemRng = () => q.length ? q.shift() : 0.9; }
  if (d.paint) d.paint(st);
  for (const id2 of d.ghost || []) { // 出さない人は壁のマスに置く(歩いて塗る・巻きこまれる・アイテムを取る ことが起きない)
    const N = st.N, w = [...st.wall].findIndex((v, i) => v && !st.obj[i]); st.players[id2].x = w % N + .5; st.players[id2].y = ((w / N) | 0) + .5;
  }
  return st;
}
function howDemoReset(dm) {
  dm.sc = HOWTO_DEMOS[dm.id].script.map((c, n) => ({ ...c, n })).sort((a, b) => a.t - b.t || a.n - b.n); // 時刻の順(同じ時刻は書いた順)
  dm.st = howDemoState(dm.id); dm.t = 0; dm.k = 0; dm.hold = 0; dm.acc = 0; dm.go = [[], []]; dm.placeQ = [false, false];
  dm.rings = []; dm.links = []; dm.floats = []; dm.dirs = ['front', 'front']; dm.capText = ''; dm.cap.textContent = '';
}
function howDemoTick(dm) {
  const st = dm.st, sc = dm.sc;
  while (dm.k < sc.length && sc[dm.k].t <= dm.t + 1e-9) {
    const c = sc[dm.k++];
    if (c.cap) { const s = typeof c.cap === 'function' ? c.cap() : c.cap; dm.capText = s; dm.cap.textContent = s; }
    if (c.go) dm.go[c.id] = c.go.map(p => p.slice());
    if (c.place) dm.placeQ[c.id] = true;
  }
  const inputs = st.players.map(pl => {
    const q = dm.go[pl.id], inp = { mx: 0, my: 0, place: dm.placeQ[pl.id] }; dm.placeQ[pl.id] = false;
    if (q && q.length && pl.stun <= 0) {
      const dx = q[0][0] + .5 - pl.x, dy = q[0][1] + .5 - pl.y, dist = Math.hypot(dx, dy), sp = speedOf(st, pl) * FIXED;
      if (dist < 1e-3) q.shift(); else { const k = Math.min(1, dist / sp) / dist; inp.mx = dx * k; inp.my = dy * k; }
    }
    return inp;
  });
  step(st, inputs, FIXED);
  for (const e of st.events) {
    if (e.type === 'burst') dm.rings.push({ x: e.x, y: e.y, R: e.R, t: 0 });
    else if (e.type === 'chainLink') dm.links.push({ ...e, t: 0 });
    else if (e.type === 'deny' && !(HOWTO_DEMOS[dm.id].ghost || []).includes(e.id)) dm.floats.push({ id: e.id, text: e.why === 'inv' ? '🚫 置けない' : '置けない', t: 0 });
    else if (e.type === 'itemGet') dm.floats.push({ id: e.id, text: ITEMS[e.kind].name + '!', t: 0, kind: e.kind });
  }
  st.events = [];
  dm.t += FIXED;
  for (const a of [dm.rings, dm.links, dm.floats]) for (const r of a) r.t += FIXED;
  dm.rings = dm.rings.filter(r => r.t < .35); dm.links = dm.links.filter(r => r.t < C.CHAIN + .25); dm.floats = dm.floats.filter(r => r.t < 1.2);
}
function howDemoSize(dm) {
  const N = dm.st.N, box = dm.cv.parentElement, w = Math.max(160, box.clientWidth - 20);
  const hMax = window.innerHeight * (window.innerWidth > window.innerHeight ? 0.6 : 0.45);
  const cs = Math.max(14, Math.floor(Math.min(w, hMax, 420) / N)), dpr = window.devicePixelRatio || 1;
  if (dm.cs === cs && dm.dpr === dpr) return;
  dm.cs = cs; dm.dpr = dpr; dm.cv.width = cs * N * dpr; dm.cv.height = cs * N * dpr; dm.cv.style.width = dm.cv.style.height = cs * N + 'px';
}
// 盤面の外周のうち、となりが集合に入っていない辺を描く(弾ける直前の知らせ)
function howEdge(c, set, N, cs) {
  c.beginPath();
  for (const i of set) {
    const x = i % N, y = (i / N) | 0;
    if (!set.has(i - N) || y === 0) { c.moveTo(x * cs, y * cs); c.lineTo((x + 1) * cs, y * cs); }
    if (!set.has(i + N) || y === N - 1) { c.moveTo(x * cs, (y + 1) * cs); c.lineTo((x + 1) * cs, (y + 1) * cs); }
    if (x === 0 || !set.has(i - 1)) { c.moveTo(x * cs, y * cs); c.lineTo(x * cs, (y + 1) * cs); }
    if (x === N - 1 || !set.has(i + 1)) { c.moveTo((x + 1) * cs, y * cs); c.lineTo((x + 1) * cs, (y + 1) * cs); }
  }
  c.stroke();
}
function howDemoDraw(dm, clock) {
  howDemoSize(dm);
  const st = dm.st, N = st.N, cs = dm.cs, c = dm.cv.getContext('2d'), d = HOWTO_DEMOS[dm.id], ghost = d.ghost || [];
  const sty = dm.sty || (dm.sty = [makeStyle('cherry', false), makeStyle('lemon', false)]);
  c.setTransform(dm.dpr, 0, 0, dm.dpr, 0, 0); c.clearRect(0, 0, cs * N, cs * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, v = st.paint[i];
    c.fillStyle = st.obj[i] ? '#9aa1b4' : st.wall[i] ? '#4b5470' : v ? sty[v - 1].paint[(x + y) % 2 ? 1 : 0] : (x + y) % 2 ? '#dde1ea' : '#e7eaf1';
    c.fillRect(x * cs, y * cs, cs, cs);
    if (st.obj[i]) { const m = cs * .12; c.fillStyle = '#c8a06a'; c.fillRect(x * cs + m, y * cs + m, cs - 2 * m, cs - 2 * m); c.strokeStyle = '#8a6a3a'; c.lineWidth = Math.max(1.5, cs * .06); c.strokeRect(x * cs + m, y * cs + m, cs - 2 * m, cs - 2 * m);
      c.beginPath(); c.moveTo(x * cs + m, y * cs + cs / 2); c.lineTo(x * cs + cs - m, y * cs + cs / 2); c.stroke(); }
  }
  // 弾ける範囲(進むほど濃く)と、0.5秒前の赤白の点滅
  for (const f of st.fws) {
    const k = Math.max(0, Math.min(1, 1 - fwRemain(st, f) / f.fuse)); c.fillStyle = sty[st.players[f.owner].team].light + (0.12 + k * 0.22) + ')';
    for (const q of f.cells) c.fillRect((q.i % N) * cs + 2, ((q.i / N) | 0) * cs + 2, cs - 4, cs - 4);
  }
  for (const f of st.fws) {
    if (fwRemain(st, f) > 0.5) continue;
    c.strokeStyle = Math.floor(clock * 16) % 2 === 0 ? '#ef4444' : '#ffffff'; c.lineWidth = Math.max(2, cs * .12); c.setLineDash([cs * .3, cs * .2]); howEdge(c, f.set, N, cs); c.setLineDash([]);
  }
  for (const r of dm.rings) { const k = r.t / .35; c.strokeStyle = `rgba(255,255,255,${1 - k})`; c.lineWidth = cs * .25 * (1 - k) + 1; c.beginPath(); c.arc(r.x * cs, r.y * cs, (r.R + .5) * cs * (0.3 + k * .8), 0, Math.PI * 2); c.stroke(); }
  for (const L of dm.links) {
    const k = Math.min(1, L.t / C.CHAIN), a = 1 - Math.max(0, (L.t - C.CHAIN) / .25), x1 = L.x1 * cs, y1 = L.y1 * cs, x2 = x1 + (L.x2 * cs - x1) * k, y2 = y1 + (L.y2 * cs - y1) * k;
    c.globalAlpha = Math.max(0, a); c.strokeStyle = '#fff3a0'; c.lineWidth = Math.max(2, cs * .14); c.setLineDash([cs * .18, cs * .12]);
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  }
  // 花火玉(導火線の残りを輪で示す)
  for (const f of st.fws) {
    const s = sty[st.players[f.owner].team], x = (f.cx + .5) * cs, y = (f.cy + .5) * cs, r = cs * .3, k = Math.max(0, Math.min(1, fwRemain(st, f) / f.fuse));
    c.fillStyle = s.fwFill; c.strokeStyle = s.fwStroke; c.lineWidth = Math.max(1.5, cs * .07); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
    c.strokeStyle = '#ffb21e'; c.lineWidth = Math.max(2, cs * .09); c.beginPath(); c.arc(x, y, r + cs * .1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); c.stroke();
  }
  // アイテム(「?」の箱)
  for (const it of st.items) {
    const s = cs * .8, x = (it.x + .5) * cs - s / 2, y = (it.y + .5) * cs - s / 2 - Math.sin(clock * 2.6) * cs * .05;
    if (itemIconReady('mystery')) c.drawImage(ITEM_ICON.mystery, x, y, s, s);
    else { c.fillStyle = '#ffcf3f'; c.fillRect(x, y, s, s); c.fillStyle = '#5a3a00'; c.font = `900 ${Math.round(cs * .55)}px ${canvasFontFamily || 'system-ui, sans-serif'}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x + s / 2, y + s / 2); }
  }
  // 人(停止中は星、無敵中は点滅)と、頭の上の状態(v0.34 4方向ドット絵＋足元リング対応、未読込時は丸キャラへフォールバック)
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const dmDirs = dm.dirs || (dm.dirs = st.players.map(() => 'front'));
  for (const pl of [...st.players].sort((a, b) => a.y - b.y)) {
    if (ghost.includes(pl.id)) continue;
    const s = sty[pl.id], x = pl.x * cs, y = pl.y * cs, r = C.PR * cs, gy = y + r * .72;
    const dir = dmDirs[pl.id] = resolveDirFromFace(dmDirs[pl.id], pl);
    const vis = charVisualOf(s.id), spr = vis ? charSpriteImg(s.id, dir) : null;
    c.globalAlpha = pl.inv > 0 && Math.floor(clock * 12) % 2 === 0 ? 0.35 : 1;
    let topY = y - r;
    if (spr && vis) {
      drawTeamRing(c, x, gy, r * 1.15, s.main);
      const [ax, ay] = (vis.anchors && vis.anchors[dir]) || [0.5, 0.99];
      const unit = (cs * CHAR_DRAW.baseTileHeight * CHAR_DRAW.globalScale) / CHAR_DRAW.refSpriteH;
      const dw = spr.naturalWidth * vis.scale * unit, dh = spr.naturalHeight * vis.scale * unit;
      const dx = x - dw * ax, dy = gy - dh * ay;
      topY = dy;
      c.save(); c.imageSmoothingEnabled = CHAR_DRAW.smoothing;
      c.drawImage(spr, dx, dy, dw, dh); c.restore();
    } else {
      c.fillStyle = s.body; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.5, cs * .06); c.stroke();
      c.font = `${Math.round(cs * .42)}px ${canvasFontFamily || 'system-ui, sans-serif'}`; c.fillText(s.mark, x, y + 1);
    }
    c.globalAlpha = 1;
    if (pl.stun > 0) { c.fillStyle = '#ffe27a'; for (let k = 0; k < 3; k++) { const a = clock * 5 + k * Math.PI * 2 / 3; c.font = `${Math.round(cs * .3)}px ${canvasFontFamily || 'system-ui, sans-serif'}`; c.fillText('★', x + Math.cos(a) * r, topY - cs * .08 + Math.sin(a) * r * .35); } }
    let tag = '';
    if (pl.stun > 0) tag = `止まる ${pl.stun.toFixed(1)}`;
    else if (pl.inv > 0) tag = `無敵 ${pl.inv.toFixed(1)}` + (placeLock(st, pl) > 0 ? ' 🚫' : '');
    else if (d.speedOf === pl.id && pl.moved) tag = `速さ ${Math.round(speedOf(st, pl) / pl.perf.speed * 100)}%`;
    if (tag) {
      c.font = `800 ${Math.max(11, Math.round(cs * .34))}px ${canvasFontFamily || 'system-ui, sans-serif'}`; const w = c.measureText(tag).width + 10, ty = Math.max(cs * .3, topY - cs * .32);
      const tx = Math.min(cs * N - w / 2, Math.max(w / 2, x));
      c.fillStyle = 'rgba(20,24,34,.82)'; c.fillRect(tx - w / 2, ty - cs * .24, w, cs * .48); c.fillStyle = '#fff'; c.fillText(tag, tx, ty);
    }
  }
  for (const f of dm.floats) {
    const pl = st.players[f.id], x = Math.min(cs * N - cs, Math.max(cs, pl.x * cs)), y = pl.y * cs + C.PR * cs + cs * .45 - f.t * cs * .4;
    c.globalAlpha = Math.max(0, 1 - f.t / 1.2); c.font = `900 ${Math.max(11, Math.round(cs * .36))}px ${canvasFontFamily || 'system-ui, sans-serif'}`;
    c.lineWidth = 3; c.strokeStyle = '#1b1f2a'; c.strokeText(f.text, x, y); c.fillStyle = '#ffe27a'; c.fillText(f.text, x, y); c.globalAlpha = 1;
  }
}
const LOOP_MAX_CONSEC_ERR = 5; // 連続例外による無制限再試行を防止する上限(一時的例外からの復帰は維持)
let howLoopErrors = 0, howLoopConsecErrors = 0, howLoopHalted = false, howLoopLastError = null;
function howLoop(now) {
  howDemo.raf = 0;
  try {
    const tNow = Number.isFinite(now) ? now : performance.now();
    const dt = Math.max(0, Math.min(.1, (tNow - howDemo.last) / 1000)); howDemo.last = tNow;
    if (!document.hidden) {
      for (const dm of howDemo.list) {
        if (dm.t >= HOWTO_DEMOS[dm.id].dur) { dm.hold += dt; if (dm.hold > 1.2) howDemoReset(dm); } // 終わったら少し止めて、最初から繰り返す
        else { dm.acc += dt; while (dm.acc >= FIXED && dm.t < HOWTO_DEMOS[dm.id].dur) { howDemoTick(dm); dm.acc -= FIXED; } }
        howDemoDraw(dm, tNow / 1000);
      }
    }
    howLoopConsecErrors = 0;
  } catch (err) {
    howLoopErrors++;
    howLoopConsecErrors++;
    howLoopLastError = {
      name: err && err.name ? String(err.name) : 'Error',
      message: err && err.message ? String(err.message) : String(err),
      at: performance.now(),
      count: howLoopErrors,
    };
    try { console.error('[tric-crac howLoop]', err); } catch (_) {}
    if (howLoopConsecErrors >= LOOP_MAX_CONSEC_ERR) {
      howLoopHalted = true;
      try { console.error('[tric-crac howLoop] 連続例外上限到達のためデモループを一時停止しました', howLoopLastError); } catch (_) {}
    }
  } finally {
    howDemo.raf = (!howLoopHalted && howDemo.list.length) ? requestAnimationFrame(howLoop) : 0;
  }
}
// 説明用の動きをすべて止めて捨てる(項目を閉じる・ほかの画面へ移るとき)
function howStop() { if (howDemo.raf) cancelAnimationFrame(howDemo.raf); howDemo.raf = 0; howDemo.list = []; howLoopHalted = false; howLoopConsecErrors = 0; }
function howDemoAdd(box, id, cap) {
  const el = document.createElement('div'); el.className = 'howDemo';
  el.innerHTML = '<canvas></canvas><div class="cap" aria-live="polite"></div><button class="again">↻ もう一度</button>';
  box.appendChild(el);
  const dm = { id, cv: el.querySelector('canvas'), cap: el.querySelector('.cap') };
  dm.cv.setAttribute('role', 'img'); dm.cv.setAttribute('aria-label', cap || '説明の動き');
  howDemoReset(dm); howDemo.list.push(dm);
  el.querySelector('.again').onclick = () => howDemoReset(dm);
  if (!howDemo.raf) { howDemo.last = performance.now(); howDemo.raf = requestAnimationFrame(howLoop); }
}
function buildHowList() {
  const g = $('howGrid'); g.innerHTML = '';
  for (const s of HOWTO_SECTIONS) {
    const b = document.createElement('button'); b.className = 'howCard'; b.dataset.how = s.id;
    b.innerHTML = `<span class="ic" aria-hidden="true">${s.icon}</span><span class="tx"><span class="nm">${s.title}</span><span class="ds">${s.desc}</span></span>`;
    b.onclick = () => openHow(s.id); g.appendChild(b);
  }
}
let howCur = null;
function showHowList() { howStop(); howCur = null; $('howPage').hidden = true; $('howList').hidden = false; $('howto').scrollTop = 0; }
function openHow(id) {
  howStop();
  const k = HOWTO_SECTIONS.findIndex(s => s.id === id), s = HOWTO_SECTIONS[k]; if (!s) return showHowList();
  howCur = id; $('howList').hidden = true; $('howPage').hidden = false; $('howto').scrollTop = 0;
  $('howTitle').textContent = `${s.icon} ${s.title}`;
  const body = $('howBody'); body.innerHTML = '';
  const add = html => { const d = document.createElement('div'); d.innerHTML = html; while (d.firstChild) body.appendChild(d.firstChild); };
  for (const p of s.parts()) {
    if (p.lead) add(`<p class="howLead">${p.lead}</p>`);
    else if (p.p) add(`<p>${p.p}</p>`);
    else if (p.h) add(`<h3 class="howH">${p.h}</h3>`);
    else if (p.html) add(p.html);
    else if (p.pts) add(`<ul class="howPts">${p.pts.map(([ic, tx]) => `<li><span class="ic" aria-hidden="true">${ic}</span><span class="tx">${tx}</span></li>`).join('')}</ul>`);
    else if (p.table) add(`<table class="howTbl">${p.table.head ? `<tr>${p.table.head.map(h => `<th>${h}</th>`).join('')}</tr>` : ''}${p.table.rows.map(r => `<tr>${r.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</table>`);
    else if (p.items) add(`<div class="howItems">${ITEM_KINDS.map(k2 => `<div class="howItem">${ITEM_ICON[k2] && !ITEM_ICON[k2]._err ? `<img src="${ITEM_ICON[k2].src}" alt="" onerror="this.outerHTML='<span class=noimg>🎁</span>'">` : '<span class="noimg">🎁</span>'}` +
      `<span class="tx"><span class="nm">${ITEMS[k2].name}</span><span>${HOWTO_ITEM_TEXT[k2]()}</span><span class="sec">${ITEMS[k2].dur}秒</span></span></div>`).join('')}</div>`);
    else if (p.stages) {
      const g = document.createElement('div'); g.className = 'howStages';
      for (const sid of STAGE_IDS) { const c2 = document.createElement('div'); c2.className = 'howStage'; const cv = document.createElement('canvas'); c2.appendChild(cv); c2.appendChild(document.createTextNode(MAPS[sid].name)); g.appendChild(c2); drawStagePreview(cv, sid, 84); }
      body.appendChild(g);
    } else if (p.demo) howDemoAdd(body, p.demo, p.cap);
  }
  const prev = HOWTO_SECTIONS[k - 1], next = HOWTO_SECTIONS[k + 1];
  $('howPrev').textContent = prev ? `‹ ${prev.title}` : ''; $('howPrev').disabled = !prev; $('howPrev').onclick = () => prev && openHow(prev.id);
  $('howNext').textContent = next ? `${next.title} ›` : ''; $('howNext').disabled = !next; $('howNext').onclick = () => next && openHow(next.id);
}
$('tHow').onclick = () => { ensureAudio(); showScreen('howto'); };
$('howBackTitle').onclick = () => showScreen('title');
$('howBack').onclick = $('howBack2').onclick = () => showHowList();
window.addEventListener('keydown', e => { // あそびかたの画面では Esc でもどる
  if (phase !== 'howto' || e.code !== 'Escape') return;
  e.preventDefault(); if (howCur) showHowList(); else showScreen('title');
});

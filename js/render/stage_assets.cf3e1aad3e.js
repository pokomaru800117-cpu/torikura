// tric crac js/render/stage_assets.js — ステージの見た目・盤面描画 render・アイテムの絵・外部素材の参照先 ASSETS・先読み(v0.35 の UI スクリプト 3687〜3992 行目を機械的に切り出し。docs/architecture.md 参照)
'use strict';
/* ===== v0.14 ステージの見た目 =====
   画像は stageAssets(キー→相対パスまたは dataURL)から読む。読めない・無い画像は仮の絵で描く(ゲームの処理には一切使わない)。
   床の画像の上のペンキは STAGE_DATA.paintAlpha の不透明度で重ねる。画像の無い床はこれまでどおりペンキの色で塗りつぶす */
const STAGE_ASSETS = (() => { const el = document.getElementById('stageAssets'); try { return el && el.textContent.trim() ? JSON.parse(el.textContent) : {}; } catch (_) { return {}; } })();
const STAGE_IMG = {}; // キー → { img, ok }(ok:読み込めた)
function stageImg(key) {
  if (!key || !STAGE_ASSETS[key]) return null;
  let e = STAGE_IMG[key];
  if (!e) { e = STAGE_IMG[key] = { img: new Image(), ok: false }; e.img.onload = () => { e.ok = e.img.naturalWidth > 0; }; e.img.onerror = () => { e.ok = false; }; e.img.src = STAGE_ASSETS[key]; }
  return e.ok ? e.img : null;
}
for (const id of STAGE_IDS) { const d = MAPS[id]; for (const o of Object.values(d.objects || {})) stageImg(o.image); for (const sp of d.sprites || []) stageImg(sp.image); } // 先に読み込みを始める
function hexMix(a, b, k) { // 色 a と b を k の割合で混ぜる(#rrggbb)
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
// ステージの見た目の下ごしらえ(ステージごとに1回):マスの記号・仮の絵の色・複数マスの画像が覆うマス
const stageLookCache = new Map();
function stageLook(st) {
  let L = stageLookCache.get(st.stageId); if (L && L.m === MAPS[st.stageId] && L.cover.length === st.N * st.N) return L;
  const m = MAPS[st.stageId], N = st.N, objs = (m && m.objects) || {};
  const col = {};
  for (const [ch, o] of Object.entries(objs)) col[ch] = o.type === 'block'
    ? { a: o.color || '#4b5470', b: o.color ? hexMix(o.color, '#ffffff', .13) : '#5c6688' }
    : { a: o.color ? hexMix(o.color, '#000000', .045) : '#e7eaf1', b: o.color || '#dde1ea' }; // 床は市松(色の指定が無ければ従来の色)
  // v0.16 brk:壊せる物の記号 floorCh:壊れた後に使う床の記号(ステージの最初の floor の記号)
  const brk = {}; let floorCh = '.';
  for (const [ch, o] of Object.entries(objs)) if (o.type === 'breakable') brk[ch] = true;
  { const f = Object.entries(objs).find(([, o]) => o.type === 'floor'); if (f) floorCh = f[0]; }
  L = { m, objs, col, brk, floorCh, sprites: (m && m.sprites) || [], cover: new Int16Array(N * N).fill(-1) };
  L.sprites.forEach((sp, k) => { for (let y = sp.y; y < sp.y + sp.h; y++) for (let x = sp.x; x < sp.x + sp.w; x++) L.cover[y * N + x] = k; });
  stageLookCache.set(st.stageId, L); return L;
}
const FLOOR_DEF = { a: '#e7eaf1', b: '#dde1ea' }, BLOCK_DEF = { a: '#4b5470', b: '#5c6688' };
function render(st, t) {
  const N = st.N, look = stageLook(st), alpha = STAGE_DATA.paintAlpha || .78;
  if (!shadeArr || shadeArr.length !== N * N) shadeArr = Array.from({ length: N * N }, () => (Math.random() * 3) | 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, W);
  ctx.save();
  if (fx.shake > 0) ctx.translate((Math.random() - .5) * fx.shake * 14, (Math.random() - .5) * fx.shake * 14);
  if (fx.cdShake.dur > 0 && fx.cdShake.t < fx.cdShake.dur && !calm()) {
    const p = fx.cdShake.t / fx.cdShake.dur, amp = fx.cdShake.amp * (1 - p);
    ctx.translate(Math.sin(fx.cdShake.t * 95) * amp, Math.cos(fx.cdShake.t * 117) * amp * 0.7);
  }
  ctx.translate(-cam.x * CS, -cam.y * CS);
  const x0 = Math.max(0, Math.floor(cam.x)), y0 = Math.max(0, Math.floor(cam.y)), x1 = Math.min(N, Math.ceil(cam.x + VIEW) + 1), y1 = Math.min(N, Math.ceil(cam.y + VIEW) + 1);
  // 床
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * N + x, px = x * CS, py = y * CS;
    let ch = look.m ? look.m.rows[y][x] : st.wall[i] ? '#' : '.';
    if (look.brk[ch] && !st.obj[i]) ch = look.floorCh; // v0.16 壊れた(またはルールで置かない)壊せる物のマスは床の見た目
    const o = look.objs[ch], c = look.col[ch] || (st.wall[i] ? BLOCK_DEF : FLOOR_DEF);
    if (st.obj[i]) { // v0.16 壊せる物:下に床を敷き、画像(無ければ仮の箱)を重ねる。耐久力が減っていればひびを描く
      const fc = look.col[look.floorCh] || FLOOR_DEF; ctx.fillStyle = (x + y) % 2 ? fc.a : fc.b; ctx.fillRect(px, py, CS + .5, CS + .5);
      const img = stageImg(o && o.image);
      if (img) ctx.drawImage(img, px, py, CS + .5, CS + .5);
      else {
        const col = (o && o.color) || '#c8a06a', m = CS * .1;
        ctx.fillStyle = hexMix(col, '#000000', .35); ctx.fillRect(px + m, py + m * 1.6, CS - m * 2, CS - m * 2.2);
        ctx.fillStyle = col; ctx.fillRect(px + m, py + m, CS - m * 2, CS - m * 2.6);
        ctx.fillStyle = hexMix(col, '#ffffff', .3); ctx.fillRect(px + m, py + m, CS - m * 2, CS * .14);
      }
      if (st.obj[i] < st.objMax[i]) {
        ctx.strokeStyle = 'rgba(40,28,18,.85)'; ctx.lineWidth = Math.max(1, CS * .06); ctx.beginPath();
        ctx.moveTo(px + CS * .3, py + CS * .15); ctx.lineTo(px + CS * .5, py + CS * .45); ctx.lineTo(px + CS * .38, py + CS * .7); ctx.lineTo(px + CS * .6, py + CS * .88);
        ctx.moveTo(px + CS * .5, py + CS * .45); ctx.lineTo(px + CS * .78, py + CS * .38); ctx.stroke();
      }
      continue;
    }
    if (st.wall[i]) {
      const sk = look.cover[i]; // 複数マスの画像が覆うマスは、下に床の色を敷いて、あとで画像を重ねる(画像が無ければ仮の絵)
      const img = sk >= 0 && stageImg(look.sprites[sk].image) ? 'sprite' : stageImg(o && o.image);
      if (img) { ctx.fillStyle = FLOOR_DEF.b; ctx.fillRect(px, py, CS + .5, CS + .5); if (img !== 'sprite') ctx.drawImage(img, px, py, CS + .5, CS + .5); continue; }
      ctx.fillStyle = c.a; ctx.fillRect(px, py, CS + .5, CS + .5); ctx.fillStyle = c.b; ctx.fillRect(px, py, CS + .5, CS * .22); continue;
    }
    const v = st.paint[i], img = stageImg(o && o.image);
    if (img) { // 床の画像の上にペンキを重ねる
      ctx.drawImage(img, px, py, CS + .5, CS + .5);
      if (v) { ctx.globalAlpha = alpha; ctx.fillStyle = TSTYLE[v - 1].paint[shadeArr[i]]; ctx.fillRect(px, py, CS + .5, CS + .5); ctx.globalAlpha = 1; }
      continue;
    }
    ctx.fillStyle = v ? TSTYLE[v - 1].paint[shadeArr[i]] : ((x + y) % 2 ? c.a : c.b);
    ctx.fillRect(px, py, CS + .5, CS + .5);
  }
  // v0.14 複数マスの画像(机など)。当たり判定は地形(map.txt)のまま。読めない画像は仮の絵(上で描いた色)のまま
  for (const sp of look.sprites) { const img = stageImg(sp.image); if (!img || sp.x >= x1 || sp.y >= y1 || sp.x + sp.w <= x0 || sp.y + sp.h <= y0) continue; ctx.drawImage(img, sp.x * CS, sp.y * CS, sp.w * CS, sp.h * CS); }
  // 持ち主ごとに、その陣地のマスだけに切り抜いて「斜線(同キャラの2P側)」と「推しマークの透かし(2×2マスごと)」を描く
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${Math.round(CS * 1.1)}px ${canvasFontFamily || 'system-ui, sans-serif'}`;
  for (let v = 1; v <= st.players.length; v++) {
    const sty = TSTYLE[v - 1];
    ctx.save(); ctx.beginPath(); let any = false;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (st.paint[y * N + x] === v) { ctx.rect(x * CS, y * CS, CS + .5, CS + .5); any = true; }
    if (!any) { ctx.restore(); continue; }
    ctx.clip();
    if (sty.hatch) {
      ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = Math.max(1.5, CS * .11); ctx.beginPath();
      const L = (x1 - x0 + y1 - y0) * CS, sp = CS * .5;
      for (let d = 0; d <= L; d += sp) { ctx.moveTo(x0 * CS + d, y0 * CS); ctx.lineTo(x0 * CS + d - (y1 - y0) * CS, y1 * CS); }
      ctx.stroke();
    }
    ctx.globalAlpha = 0.12; ctx.fillStyle = '#fff';
    for (let y = y0 - (y0 % 2); y < y1; y += 2) for (let x = x0 - (x0 % 2); x < x1; x += 2) {
      if (st.paint[y * N + x] === v) ctx.fillText(sty.mark, (x + 1) * CS, (y + 1) * CS);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
  // 陣地の境界線(違う持ち主の床が隣り合う所)
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(1.5, CS * .08); ctx.beginPath();
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const v = st.paint[y * N + x]; if (!v) continue;
    if (x + 1 < N) { const r = st.paint[y * N + x + 1]; if (r && r !== v) { ctx.moveTo((x + 1) * CS, y * CS); ctx.lineTo((x + 1) * CS, (y + 1) * CS); } }
    if (y + 1 < N) { const d = st.paint[(y + 1) * N + x]; if (d && d !== v) { ctx.moveTo(x * CS, (y + 1) * CS); ctx.lineTo((x + 1) * CS, (y + 1) * CS); } }
  }
  ctx.stroke();
  // 花火の予告範囲
  // 進み具合 k(0→1)。連鎖で弾ける予定が入った花火は、残り時間に合わせて一気に進む
  const prog = f => Math.max(0, Math.min(1, 1 - fwRemain(st, f) / f.fuse));
  for (const f of st.fws) {
    const k = prog(f); ctx.fillStyle = tsOf(st, f.owner).light + (0.12 + k * 0.22) + ')';
    for (const c of f.cells) ctx.fillRect((c.i % N) * CS + 2, ((c.i / N) | 0) * CS + 2, CS - 4, CS - 4);
  }
  // v0.38 2-2 P03 の抽選に当たった花火(範囲+1):予告範囲の外周を金色の破線で囲む(弾ける0.5秒前は下の赤白の点滅が上に重なる)
  for (const f of st.fws) if (f.boost && fwRemain(st, f) > 0.5) strokeCellSetEdge(f.set, N, '#f59f00', Math.max(2, CS * .1), [CS * .22, CS * .14]);
  // 弾ける0.5秒前:赤白の点滅で外周を強調(設定で点滅なしの赤い外周にできる)
  for (const f of st.fws) {
    if (fwRemain(st, f) > 0.5) continue;
    const on = st.rules.warn === 'static' || Math.floor(t * 16) % 2 === 0;
    strokeCellSetEdge(f.set, N, on ? '#ef4444' : '#ffffff', Math.max(2, CS * .12), [CS * .3, CS * .2]);
  }
  for (const b of fx.rings) { const k = b.t / .35; ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = CS * .25 * (1 - k) + 1; ctx.beginPath(); ctx.arc(b.x * CS, b.y * CS, (b.R + .5) * CS * (0.3 + k * .8), 0, Math.PI * 2); ctx.stroke(); }
  // 連鎖の導火線:弾けた花火から次の花火へ火花が走る
  for (const L of fx.links) {
    const k = Math.min(1, L.t / C.CHAIN), a = 1 - Math.max(0, (L.t - C.CHAIN) / .25);
    const x1 = L.x1 * CS, y1 = L.y1 * CS, x2 = x1 + (L.x2 * CS - x1) * k, y2 = y1 + (L.y2 * CS - y1) * k;
    ctx.globalAlpha = Math.max(0, a); ctx.strokeStyle = '#fff3a0'; ctx.lineWidth = Math.max(2, CS * .14); ctx.setLineDash([CS * .18, CS * .12]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x2, y2, CS * .16, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 花火玉
  for (const f of st.fws) {
    const kt = fx.kicks.get(f.id), kk = kt ? 1 - Math.min(1, kt.t / .15) : 0; // v0.17 蹴られた花火は 0.15秒かけて動いて見せる(判定は蹴った刻みに移っている)
    const k = prog(f), pulse = 1 + 0.1 * Math.sin(f.t * (6 + k * 26)) + k * .12, cx = (f.cx + .5 + (kt ? (kt.x0 - f.cx) * kk : 0)) * CS, cy = (f.cy + .5 + (kt ? (kt.y0 - f.cy) * kk : 0)) * CS, r = CS * .34 * pulse;
    if (f.chainAt !== Infinity) { ctx.fillStyle = 'rgba(255,243,160,.75)'; ctx.beginPath(); ctx.arc(cx, cy, r * 1.7, 0, Math.PI * 2); ctx.fill(); } // 誘爆待ち
    ctx.fillStyle = tsOf(st, f.owner).fwFill; ctx.strokeStyle = tsOf(st, f.owner).fwStroke; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#d9480f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k)); ctx.stroke();
    if (f.boost) { // v0.38 2-2 P03 の当たり:金の輪と、右上に金の星(「+1」の目印)
      ctx.strokeStyle = '#f59f00'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd43b'; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 1.5; drawStar(cx + r * .9, cy - r * .9, Math.max(5, CS * .2)); ctx.stroke();
    }
    if (Math.random() < .7) { ctx.fillStyle = '#fff3a0'; ctx.beginPath(); ctx.arc(cx + (Math.random() - .5) * 4, cy - r - 2, 2.5, 0, Math.PI * 2); ctx.fill(); }
  }
  if (st.rules.move === 'C' && human.target != null) { ctx.strokeStyle = 'rgba(30,40,70,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc((human.target % N + .5) * CS, (((human.target / N) | 0) + .5) * CS, CS * .3, 0, Math.PI * 2); ctx.stroke(); }
  for (const q of fx.parts) { ctx.globalAlpha = Math.min(1, q.life * 3); ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x * CS, q.y * CS, q.s * CS, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  drawItems(st, t); // v0.17
  for (const pl of [...st.players].sort((a, b) => a.y - b.y)) drawPlayer(st, pl, t);
  // 頭上の名札(色だけに頼らない識別。v0.34 ドット絵の頭頂に合わせて配置)
  ctx.font = `800 ${Math.max(10, Math.round(CS * .42))}px ${canvasFontFamily || 'system-ui, sans-serif'}`; ctx.textAlign = 'center'; ctx.lineWidth = 3;
  for (const pl of st.players) {
    const headOff = charTopOffset(pl.char, CS) + (pl.stun > 0 ? CS * .42 : CS * .22);
    const y = pl.y * CS - headOff - floatLift(pl, t); // v0.20 浮遊中は名札も一緒に上がる
    // v0.13 チーム戦:名札の縁はチームの色、リーダーには王冠
    ctx.strokeStyle = st.teamFmt ? TSTYLE[pl.team].body : STYLE[pl.id].body; ctx.fillStyle = '#fff'; const s = (isLeader(st, pl.id) ? CROWN() : '') + tagLabel(pl.id);
    ctx.strokeText(s, pl.x * CS, y); ctx.fillText(s, pl.x * CS, y);
  }
  ctx.font = `800 ${Math.round(CS * .8)}px ${canvasFontFamily || 'system-ui, sans-serif'}`; ctx.textAlign = 'center';
  for (const f of fx.floats) {
    if (f.big) { ctx.font = `900 ${Math.round(CS * (1.0 + Math.min(f.n, 6) * .1))}px ${canvasFontFamily || 'system-ui, sans-serif'}`; ctx.lineWidth = 4; ctx.fillStyle = '#ffe27a'; }
    else { ctx.font = `800 ${Math.round(CS * .8)}px ${canvasFontFamily || 'system-ui, sans-serif'}`; ctx.lineWidth = 3; ctx.fillStyle = '#fff'; }
    ctx.globalAlpha = 1 - f.t / .9; ctx.strokeStyle = f.col; const y = (f.y - f.t * .9) * CS;
    if (f.icon && itemIconReady(f.icon)) { // v0.18 取った瞬間:アイコン+名前を1行にして、まとめて真ん中に寄せる
      const s = Math.round(CS * .95), gap = CS * .12, tw = ctx.measureText(f.text).width, x0 = f.x * CS - (s + gap + tw) / 2;
      drawItemIcon(f.icon, x0, y - s * .62, s); ctx.textAlign = 'left'; ctx.strokeText(f.text, x0 + s + gap, y); ctx.fillText(f.text, x0 + s + gap, y); ctx.textAlign = 'center';
    } else { ctx.strokeText(f.text, f.x * CS, y); ctx.fillText(f.text, f.x * CS, y); }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (VIEW < N - 0.5) { drawOffscreenArrow(st); const hid = scoreHidden(); if ((st.rules.minimap === 'on' && !hid) || fxOn(st.players[0], 'minimap')) drawMinimap(st, t, hid); } // v0.17 ミニマップのアイテムは終盤の非表示中も出す(陣地の色だけ隠す)
  // v0.20 効果の一覧はキャンバスではなく盤面の外の #itemBar(updateItemUI)
  if (phase === 'countdown') drawCountdownFx(); // v0.33 開始カウントダウンの暗転と 3・2・1 透過画像演出(START! で暗転解除)
  if (bannerFx.kind) drawBannerFx(); // v0.33 「すたーと！」「ふぃにっしゅ！」の透過画像＋放射エフェクト演出
}
/* v0.17 アイテムの絵(仮):時間で出る予告=点滅する点線の枠と残り秒、出ているアイテム=「?」の箱(消える3秒前から点滅) */
function drawItems(st, t) {
  const N = st.N;
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (st.itemWarn) {
    const w = st.itemWarn, x = (w.i % N) * CS, y = ((w.i / N) | 0) * CS, rem = Math.max(0, w.at - st.t);
    if (Math.floor(t * 6) % 2 === 0) { ctx.strokeStyle = '#ffb300'; ctx.lineWidth = Math.max(2, CS * .1); ctx.setLineDash([CS * .2, CS * .12]); ctx.strokeRect(x + 2, y + 2, CS - 4, CS - 4); ctx.setLineDash([]); }
    ctx.fillStyle = 'rgba(168,107,0,.9)'; ctx.font = `800 ${Math.round(CS * .45)}px ${canvasFontFamily || 'system-ui, sans-serif'}`; ctx.fillText(String(Math.ceil(rem)), x + CS / 2, y + CS / 2);
  }
  for (const it of st.items) {
    if (it.until - st.t < 3 && Math.floor(t * 8) % 2) continue;
    if (itemIconReady('mystery')) { // v0.19 開発者の箱の絵。少し宙に浮いて、ゆっくり上下にぷかぷか揺れる(影は高いほど小さく薄い)
      const s = CS * .8, bob = (Math.sin(t * 2.6 + it.id * 1.7) + 1) / 2, lift = CS * (.05 + .08 * bob), cx = (it.x + .5) * CS, fy = it.y * CS + CS * .9;
      ctx.fillStyle = `rgba(0,0,0,${.24 - .1 * bob})`; ctx.beginPath(); ctx.ellipse(cx, fy, CS * (.32 - .06 * bob), CS * (.09 - .02 * bob), 0, 0, Math.PI * 2); ctx.fill();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      drawItemIcon('mystery', cx - s / 2, fy - CS * .04 - lift - s, s);
      continue;
    }
    const m = CS * .14, x = it.x * CS, y = it.y * CS + Math.sin(t * 4 + it.id) * CS * .05; // 絵が読めないときは v0.18 までの黄色い箱
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x + m, it.y * CS + CS - m, CS - 2 * m, CS * .08);
    ctx.fillStyle = '#ffcf3f'; ctx.strokeStyle = '#a86b00'; ctx.lineWidth = Math.max(1.5, CS * .07);
    ctx.fillRect(x + m, y + m, CS - 2 * m, CS - 2 * m); ctx.strokeRect(x + m, y + m, CS - 2 * m, CS - 2 * m);
    ctx.fillStyle = '#5a3a00'; ctx.font = `900 ${Math.round(CS * .55)}px ${canvasFontFamily || 'system-ui, sans-serif'}`; ctx.fillText('?', x + CS / 2, y + CS / 2 + 1);
  }
  ctx.restore();
}
/* ===== v0.28 外部素材の参照先(すべて相対パス。読み込み失敗時もゲームを止めない) =====
   今後の 60秒・120秒対戦 BGM、タイトル BGM、カウントダウン画像、効果音などの追加に備えて種類別に整理する */
const ASSETS = {
  ui: {
    titleLogo: 'assets/ui/title_logo.webp',
    selectTitle: 'assets/ui/select_character.png',
    countdown: {
      3: 'assets/ui/cd_3.png',
      2: 'assets/ui/cd_2.png',
      1: 'assets/ui/cd_1.png',
      // v0.38 READY!・GO!・TIME OVER! は英語版の透過画像(WebP)。旧 cd_start.png・cd_finish.png は消さずに残している(参照はしない)
      ready: 'assets/ui/fx_ready.webp',
      start: 'assets/ui/fx_go.webp',
      finish: 'assets/ui/fx_time_over.webp',
    },
    hurryUp: 'assets/ui/fx_hurry_up.webp', // v0.38 残り11秒からゲージの中央に出す(index.html の #gHurry)
  },
  items: {
    speed: 'assets/items/speed.png',
    radius: 'assets/items/radius.png',
    noLock: 'assets/items/noLock.png',
    minimap: 'assets/items/minimap.png',
    float: 'assets/items/float.png',
    walkPaint: 'assets/items/walkPaint.png',
    kick: 'assets/items/kick.png',
    mystery: 'assets/items/mystery.png',
  },
  voiceLicenses: { // v0.38 Kenney Voiceover Pack #1 の原本の License.txt・Credits.txt(クレジットからリンク。公開物にも入れる)
    license: 'assets/voice/kenney/License.txt',
    credits: 'assets/voice/kenney/Credits.txt',
  },
  fontLicenses: {
    biz: 'assets/fonts/BIZ_UDGothic-OFL.txt',
    mplus: 'assets/fonts/M_PLUS_1_Code-OFL.txt',
  },
  bgm: {
    // v0.32 画面別 BGM(ループ)と対戦 BGM 5 曲(シャッフル・非ループ)
    op: 'assets/bgm/op.mp3',
    select: 'assets/bgm/select.mp3',
    result: 'assets/bgm/result.mp3',
    battle: 'assets/bgm/battle.mp3',
    battleList: [
      { id: 'festival', name: 'Festival Showdown', url: 'assets/bgm/battle.mp3' },
      { id: 'victoryRiff', name: 'Victory Riff', url: 'assets/bgm/battle_victory_riff.mp3' },
      { id: 'dokkan', name: 'ドッカーン！ヘイ！', url: 'assets/bgm/battle_dokkan.mp3' },
      { id: 'fireworksFinale', name: 'fireworks finale', url: 'assets/bgm/battle_fireworks_finale.mp3' },
      { id: 'pixelShowdown', name: 'Pixel Showdown', url: 'assets/bgm/battle_pixel_showdown.mp3' },
    ],
    battle60: null,
    battle120: null,
  },
  se: {
    // v0.32 リザルト勝敗ジングル(効果音設定に連動。試合中等の既存効果音は Web Audio 合成音を維持)
    jingleWin: 'assets/se/jingle_win.mp3',
    jingleLose: 'assets/se/jingle_lose.mp3',
    jingleDraw: 'assets/se/jingle_draw.mp3',
    // v0.33 シャッター完全閉鎖時の効果音(「ガシャーン」素材追加時にパスを設定。未設定時は無音で正常動作)
    shutterClose: null,
  },
  voice: {
    // v0.38 アナウンスボイス:Kenney「Voiceover Pack #1」(CC0)の OGG を原本のまま使う。女性・男性をオプションで選ぶ(OPTIONS.voiceType)。
    // v0.33〜v0.37 の ElevenLabs のボイス(assets/voice/countdown_*.mp3)は使わない(ファイルは消さずに残している)
    female: {
      ready: 'assets/voice/kenney/female/ready.ogg',
      3: 'assets/voice/kenney/female/3.ogg',
      2: 'assets/voice/kenney/female/2.ogg',
      1: 'assets/voice/kenney/female/1.ogg',
      go: 'assets/voice/kenney/female/go.ogg',
      hurry_up: 'assets/voice/kenney/female/hurry_up.ogg',
      time_over: 'assets/voice/kenney/female/time_over.ogg',
    },
    male: {
      ready: 'assets/voice/kenney/male/ready.ogg',
      3: 'assets/voice/kenney/male/3.ogg',
      2: 'assets/voice/kenney/male/2.ogg',
      1: 'assets/voice/kenney/male/1.ogg',
      go: 'assets/voice/kenney/male/go.ogg',
      hurry_up: 'assets/voice/kenney/male/hurry_up.ogg',
      time_over: 'assets/voice/kenney/male/time_over.ogg',
    },
  },
  characters: {
    // v0.34 4方向ドット絵実装用素材(原本 assets/characters/source/ は開発用で公開対象外)
    cherry: {
      front: 'assets/characters/chieri_front.png',
      back: 'assets/characters/chieri_back.png',
      right: 'assets/characters/chieri_right.png',
      left: 'assets/characters/chieri_left.png',
      icon: 'assets/characters/chieri_icon.png',
    },
    lemon: {
      front: 'assets/characters/suzu_front.png',
      back: 'assets/characters/suzu_back.png',
      right: 'assets/characters/suzu_right.png',
      left: 'assets/characters/suzu_left.png',
      icon: 'assets/characters/suzu_icon.png',
    },
    mushroom: {
      front: 'assets/characters/iori_front.png',
      back: 'assets/characters/iori_back.png',
      right: 'assets/characters/iori_right.png',
      left: 'assets/characters/iori_left.png',
      icon: 'assets/characters/iori_icon.png',
    },
    ant: {
      front: 'assets/characters/pino_front.png',
      back: 'assets/characters/pino_back.png',
      right: 'assets/characters/pino_right.png',
      left: 'assets/characters/pino_left.png',
      icon: 'assets/characters/pino_icon.png',
    },
  },
};
preloadCharAssets();
// タイトルロゴ・キャラ選択見出し画像の読み込み失敗時はテキスト表示に切り替え、ゲームを止めない
(() => {
  const bindFallback = (sel, cls) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const fb = () => { if (el.parentElement) el.parentElement.classList.add(cls); };
    el.addEventListener('error', fb);
    if (el.complete && !el.naturalWidth) fb();
  };
  bindFallback('#title .logoImg', 'noLogo');
  bindFallback('#selTitleImg', 'noImg');
})();

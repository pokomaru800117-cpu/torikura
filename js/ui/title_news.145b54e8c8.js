// tric crac js/ui/title_news.js — 版の値(APP_VERSION・RELEASE_VERSION)・更新履歴・タイトルのボタン(v0.35 の UI スクリプト 6116〜6254 行目を機械的に切り出し。docs/architecture.md 参照)
'use strict';
/* ===== v0.30 公開バージョン管理 & プレイヤー向け更新履歴 =====
   APP_VERSION: 開発バージョン(HTMLファイル名・開発資料・テスト・DEBUG/CSV で使用)
   RELEASE_VERSION: 公開バージョン(メジャー.マイナー.パッチ。タイトル画面・プレイヤー向け更新履歴・DEBUG/CSV で使用)
     v0.36 から:公開成果物を変えるたびに上げる。メジャー=正式版への移行・互換性を失う大きな変更、マイナー=新機能・新しいゲーム要素、
     パッチ=不具合修正・軽い UI や文言の変更・内部の改善。上の区分を上げたら下の区分は 0 に戻す(AGENTS.md「版の作り方」)
   RELEASE_NOTES: プレイヤー画面(#news)に表示する公開バージョン単位の更新履歴(公開日は実際の公開日に設定。RELEASE_VERSION と一緒に更新する)
   CHANGELOG: 従来の開発バージョン単位の履歴(開発資料として保持) */
const APP_VERSION = '0.38';
const RELEASE_VERSION = '0.3.1';
const RELEASE_NOTES = [
  // 公開日:公開する前に、実際の公開日に合わせて確かめる(違えば直して、公開前起動検査からやり直す。docs/deploy_github_pages.md 第 3 章)
  { ver: '0.3.1', date: '2026-12-10', items: [
    '開始と終了の演出に READY!・GO!・HURRY UP!・TIME OVER! を追加しました。',
    '開始・終了のアナウンスボイスを新しくし、女性・男性を選べるようにしました。',
    'タイトル画面の音の切り替えを「SOUND ON/OFF」の1つにまとめました。',
    'クレジットと「本作品について」を別の画面に分けました。',
    '更新履歴を Ver.0.1・0.2・0.3 ごとにまとめて表示するようにしました。',
    '終盤に塗りの割合を隠すゲージの表示を、すべての対戦形式でそろえました。',
    '細かな不具合を修正しました。',
  ] },
  { ver: '0.3.0', date: '2026-12-10', items: [
    'BGM・効果音・ボイスの音量を、それぞれ調整できるようになりました。',
    'すべての音をまとめて消せる「一括ミュート」を追加しました。',
    'オプションに「サントラ」を追加しました。ゲームの曲を聴けます。',
    'オプションに、文字の見え方を見比べる「検証」を追加しました。',
    'オプションの画面を整理しました。',
    'クレジットに音声生成と比較用フォントの表記を追加しました。',
  ] },
  { ver: '0.2.1', date: '2026-12-09', items: [
    'ゲームの読み込み処理を改善しました。',
    'クレジットの内容を見直しました。',
  ] },
  { ver: '0.2.0', date: '2026-12-07', items: [
    'CPUの難易度を見直しました。',
    '新しい難易度「MASTER」を追加しました。',
    'キャラクター選択画面をリニューアルしました。',
    '対戦終了時の勝利演出をリニューアルしました。',
    'ゲームの読み込みや動作を改善しました。',
  ] },
  { ver: '0.1.0', date: '2026-12-06', items: [
    'Tr!c crac 初回公開！',
    '4キャラクター、6ステージで遊べます。',
    '個人戦・チーム戦に対応しています。',
  ] },
];
const CHANGELOG = [
  { ver: '0.38', date: '2026-12-10', items: [
    '更新履歴を Ver.0.1・0.2・0.3 ごとにまとめました。',
    'タイトル画面の音の切り替えを「SOUND ON/OFF」の1つにまとめました。',
    'クレジットと「本作品について」を別の画面に分けました。',
    '開始・終了のアナウンスボイスを新しくし、女性・男性を選べるようにしました。',
    '開始と終了の演出に READY!・GO!・HURRY UP!・TIME OVER! を追加しました。',
  ] },
  { ver: '0.37', date: '2026-12-10', items: ['音量を個別に調整できるようになりました。', 'オプションにサントラと文字の見比べを追加しました。'] },
  { ver: '0.36', date: '2026-12-09', items: [
    'ゲームのファイルを役割ごとに分割し、開発・保守性の向上と、更新時の再取得ファイルの削減を図りました。',
    '読み込み中の表示と、読み込みに失敗したときの案内を追加しました。',  ] },
  { ver: '0.35', date: '2026-12-09', items: [
    'タイトル画面から BGM・SE・VOICE の ON/OFF を切り替えられるようにしました。',
    'スマホ横画面でのタイトル画面・バトルモード選択画面の配置を見やすく調整しました。',
    '対戦設定画面の不要な表示を整理し、見やすくしました。',
    'オプション画面を表示・操作・サウンドの3タブ構成にし、設定項目を整理しました。',
  ] },
  { ver: '0.34', date: '2026-12-08', items: [
    'キャラクター4人を花京院ちえり・神楽すず・ヤマトイオリ・カルロ・ピノの4方向ドット絵に刷新しました。',
    '対戦中の向き切り替え・足元陣営リングと、各画面の名称・アイコン表示に対応しました。',
  ] },
  { ver: '0.33', date: '2026-12-08', items: [
    '対戦開始時の 3・2・1 カウントダウン演出を強化しました。',
    '対戦画面上部の不要な説明文を削除し、盤面を見やすくしました。',
  ] },
  { ver: '0.32', date: '2026-12-07', items: [
    'タイトル・キャラクター選択・リザルトなどの各画面に BGM を追加しました。',
    '対戦 BGM を全 5 曲にし、試合ごとにシャッフル再生されるようにしました。',
    'リザルト画面に勝利・敗北・引き分けのジングルを追加しました。',
  ] },
  { ver: '0.31', date: '2026-12-07', items: [
    'アイテムを取りやすくするため、上下左右の取得判定を広げました。',
    '通常の対戦時間を 90 秒固定にしました。',
    'スマホでのドラッグ移動の操作性（原点追従・感度・軸補助・左下ガイド）を改善しました。',
    'スマホ横画面での対戦画面とリザルト画面を見やすくしました。',
  ] },
  { ver: '0.30', date: '2026-12-07', items: [
    'CPU の難易度を EASY / NORMAL / HARD / MASTER の4段階に見直しました。',
    'キャラクター選択画面・難易度選択のデザインを刷新しました。',
    '公開バージョン管理（Ver.0.2.0）と公開版単位の更新履歴に対応しました。',
  ] },
  { ver: '0.29', date: '2026-12-07', items: [
    '対戦中の CPU の動きの計算を軽くしました。',
  ] },
  { ver: '0.28', date: '2026-12-06', items: [
    'BGM や画像などの読み込みを見直し、ゲームのページを軽くしました。',
  ] },
  { ver: '0.27', date: '2026-12-06', items: [
    'CPU が花火から逃げるときの判断を見直しました。逃げ切れる場所に置けるようになり、逃げた後に前へ残りやすくなりました。',
    '「よわい」CPU が、迷って立ち止まったあとに、行き先を何度も変えることが減りました。',
  ] },
  { ver: '0.26', date: '2026-12-06', items: [
    'リザルト画面を新しくしました。勝ったキャラクターが画面の真ん中に大きく出ます。',
    '負けたキャラクターが、くやしい気持ちを台詞にして飛ばすようになりました。自分が負けたときは、花火ボタン(Space キー)で飛ばせます。',
    'リザルト画面の表示を、勝者・陣地の割合・グラフにしぼって見やすくしました。',
  ] },
  { ver: '0.25', date: '2026-12-06', items: [
    '「あそびかた」の画面を追加しました。ルールや操作を、動く小さな盤面といっしょに確かめられます。',
    'タイトル画面から更新履歴を見られるようにしました。',
    '対戦モードを選ぶ画面の見出しを「バトルモードをえらぶ」に変えました。',
    'URL を SNS で共有したときに、タイトルの画像と紹介文が表示されるようにしました。',
    '2つのステージの名前を「ウマの家」「どこかのカフェ」に変えました。',
    'タイトル画面から、作品についての説明と素材の情報(クレジット)を見られるようにしました。',
  ] },
];
const newsDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d); return m ? `${+m[1]}年${+m[2]}月${+m[3]}日` : d; };
// v0.38 表示は Ver.0.1・0.2・0.3 のようにマイナー版ごとにまとめる(データの RELEASE_NOTES は公開版ごとのまま残す)。
// 日付はまとめた中で最も新しい公開日。項目は新しい公開版から順に並べ、まったく同じ文は1回だけ出す
function groupReleaseNotes(notes = RELEASE_NOTES) {
  const groups = [];
  for (const e of notes) {
    const m = /^(\d+)\.(\d+)/.exec(e.ver);
    const key = m ? `${+m[1]}.${+m[2]}` : e.ver;
    let g = groups.find(x => x.ver === key);
    if (!g) { g = { ver: key, date: e.date, items: [], from: [] }; groups.push(g); }
    if (e.date > g.date) g.date = e.date;
    g.from.push(e.ver);
    for (const t of e.items) if (!g.items.includes(t)) g.items.push(t);
  }
  return groups;
}
function buildNews() {
  const box = $('newsList'); box.innerHTML = '';
  for (const e of groupReleaseNotes()) {
    const it = document.createElement('section'); it.className = 'newsItem';
    const hd = document.createElement('div'); hd.className = 'hd';
    const vr = document.createElement('span'); vr.className = 'vr'; vr.textContent = 'Ver.' + e.ver;
    const dt = document.createElement('time'); dt.className = 'dt'; dt.dateTime = e.date; dt.textContent = newsDate(e.date);
    hd.append(vr, dt);
    const ul = document.createElement('ul');
    for (const t of e.items) { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); }
    it.append(hd, ul); box.appendChild(it);
  }
  $('news').scrollTop = 0;
}
$('tVer').textContent = 'Ver.' + RELEASE_VERSION;
if ($('dbgVer')) $('dbgVer').textContent = `公開版 Ver.${RELEASE_VERSION} ／ 開発版 v${APP_VERSION}`;
$('tNews').onclick = () => { ensureAudio(); showScreen('news'); };
$('newsBack').onclick = () => showScreen('title');
$('tCredit').onclick = () => { ensureAudio(); showScreen('credit'); }; // v0.25 追加修正:クレジット
$('creditBack').onclick = () => showScreen('title'); // v0.38 もどるは下だけ(上の「もどる」は廃止)
$('tAbout').onclick = () => { ensureAudio(); showScreen('about'); }; // v0.38 本作品について(クレジットから分けた)
$('aboutBack').onclick = () => showScreen('title');
window.addEventListener('keydown', e => { if ((phase === 'news' || phase === 'credit' || phase === 'about') && e.code === 'Escape') { e.preventDefault(); showScreen('title'); } }); // 更新履歴・クレジット・本作品についても Esc でタイトルへ
$('tPlay').onclick = () => { ensureAudio(); showScreen('mode'); };
$('tSet').onclick = () => { ensureAudio(); openSettings('title'); };
// v0.38 タイトル画面の音の切り替えは「SOUND ON/OFF」1つ。オプションの一括ミュート(OPTIONS.muted)と同じ値を切り替える
// (v0.35 の BGM・SE・VOICE 個別ボタンは廃止。個別の ON/OFF はオプションのサウンドタブで変える)
function syncTitleAudioUI() {
  const btn = $('tSound');
  if (!btn) return;
  const on = !OPTIONS.muted;
  btn.classList.toggle('is-on', on);
  btn.classList.toggle('is-off', !on);
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.setAttribute('aria-label', on ? 'SOUND ON(押すとすべての音を消します)' : 'SOUND OFF(押すと音を出します)');
  const ic = btn.querySelector('.taIcon'), val = btn.querySelector('.taVal');
  if (ic) ic.textContent = on ? '🔊' : '🔇';
  if (val) val.textContent = on ? 'ON' : 'OFF';
}
// v0.38 レビュー対応:OFF にする操作では音を解禁しない(最初の操作が SOUND OFF でも OP を鳴らし始めない)。ON にしたときだけ解禁して OP を始める
$('tSound').onclick = () => { saveMix({ muted: !OPTIONS.muted }); if (!OPTIONS.muted) ensureAudio(); };
syncTitleAudioUI();
$('modeBack').onclick = () => showScreen('title');
$('selBack').onclick = () => showScreen('mode'); // 別の対戦モード・チーム編成を選び直せる(選択状態保持)
$('selNext').onclick = () => { ensureAudio(); showScreen('setup'); };
$('setupBack').onclick = () => showScreen('select'); // キャラを選び直せる(難易度・ステージ選択保持)
$('setupGo').onclick = () => { ensureAudio(); showScreen('battle'); newMatch(); };
$('bnAgain').onclick = () => { if (!canRematch()) return; ensureAudio(); newMatch(); }; // 表示直後の押し間違いは無視
$('banner').addEventListener('click', e => { if (phase === 'finish' && !e.target.closest('button')) skipResult(); });
$('bnSelect').onclick = () => showScreen('select');
$('bnTitle').onclick = () => showScreen('title');


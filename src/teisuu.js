/* 判定に使う定数の定義。しきい値や重みの調整はこのファイルだけで完結する */

/* 判定基準のしきい値 */
const KIJUN = {
  roiTokurei: 200,      /* ROI がこの値以上なら賛同状況によらず Go(%) */
  roiGoukaku: 50,       /* ROI の合格ライン(%) */
  sandouKou: 80,        /* 高い賛同率とみなすライン(%) */
  sandouKahansuu: 50,   /* 過半数ライン。未満なら No-Go(%) */
  kikanJougen: 12,      /* 許容する期間の上限(ヶ月) */
  scoreGoukaku: 70      /* 総合スコアの合格ライン */
};

/* 総合スコアの重み(合計 1.0) */
const OMOMI = { roi: 0.4, sandou: 0.3, kikan: 0.15, kousuu: 0.15 };

/* 判定結果ごとの表示定義(文言・配色クラス・カラーコード) */
const HYOUJI = {
  go: { moji: 'Go', iro: 's-go', tag: 'tag-go', bg: 'bg-go', hex: '#0fa47f' },
  nogo: { moji: 'No-Go', iro: 's-nogo', tag: 'tag-nogo', bg: 'bg-nogo', hex: '#e0446a' },
  hold: { moji: 'Review', iro: 's-hold', tag: 'tag-hold', bg: 'bg-hold', hex: '#dd8a12' }
};

/* シバーフの台詞。判定結果ごとに候補を持ち、入力値から1つ選んで表示する */
const SERIFU = {
  go: ['行けるぞ！さっそく動こう。', '数字も味方してる。進めよう！', 'good だね、旗を立てよう。'],
  hold: ['うーん、もうひと押し欲しいな。', '条件が惜しい。詰めてみよう。', '判断が割れてる。要相談だね。'],
  nogo: ['今回は見送ろう。', 'ちょっと厳しいかも…。', '条件を練り直そうか。']
};

/* デシジョンツリーの分岐定義。上から順に評価し、最初に成立した条件で判定が確定する */
const BUNKI = [
  { no: 1, jouken: '管理者全員が賛同している', kekka: 'go' },
  { no: 2, jouken: `ROI が ${KIJUN.roiTokurei}% 以上`, kekka: 'go' },
  { no: 3, jouken: `賛同率が ${KIJUN.sandouKahansuu}% 未満`, kekka: 'nogo' },
  { no: 4, jouken: 'ROI がマイナス', kekka: 'nogo' },
  { no: 5, jouken: `賛同率 ${KIJUN.sandouKou}%以上 かつ ROI ${KIJUN.roiGoukaku}%以上 かつ 期間 ${KIJUN.kikanJougen}ヶ月以内`, kekka: 'go' },
  { no: 6, jouken: `総合スコアが ${KIJUN.scoreGoukaku} 以上`, kekka: 'go' },
  { no: 7, jouken: '上記いずれにも該当しない', kekka: 'hold' }
];

/* ブラウザでは各定数がそのままグローバルに公開され、Node.js からは require で参照できる */
const TEISUU = { KIJUN, OMOMI, HYOUJI, SERIFU, BUNKI };
if (typeof module !== 'undefined') module.exports = TEISUU;

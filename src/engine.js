/*
 * 判定ロジック本体。DOM に依存しない純粋関数のみで構成し、
 * ブラウザ(main.js から利用)と Node.js(テストから利用)の両方で動かせるようにしている。
 *
 * 入力 d の形式:
 *   { toushi, mikomi, kikan, kousuu, sousuu, sandou }
 *   toushi: 投資額(万円) / mikomi: 見込み額(万円) / kikan: 期間(ヶ月)
 *   kousuu: 工数(人月) / sousuu: 管理者総数(人) / sandou: 賛同者数(人)
 */
const HanteiEngine = (() => {

  const { KIJUN, OMOMI, BUNKI } = (typeof module !== 'undefined')
    ? require('./teisuu.js')
    : TEISUU;

  /*
   * エンジン01: しきい値スコアリング
   * 各指標を 0〜100 点に正規化して加重平均した総合スコアと、
   * BUNKI に対応するデシジョンツリーの評価結果を返す。
   */
  function shikiiEngine(d) {
    const rieki = d.mikomi - d.toushi;
    const roi = d.toushi > 0 ? (rieki / d.toushi) * 100 : 0;
    const sandouRitsu = d.sousuu > 0 ? (d.sandou / d.sousuu) * 100 : 0;

    /* 各指標の得点化: ROI は 200% で満点、期間は 20ヶ月で 0 点、工数は 50人月で 0 点 */
    const tenRoi = Math.min(Math.max(roi, 0) / 2, 100);
    const tenSandou = sandouRitsu;
    const tenKikan = Math.max(100 - d.kikan * 5, 0);
    const tenKousuu = Math.max(100 - d.kousuu * 2, 0);

    const score = Math.round(
      tenRoi * OMOMI.roi + tenSandou * OMOMI.sandou +
      tenKikan * OMOMI.kikan + tenKousuu * OMOMI.kousuu
    );

    /* BUNKI と同じ並びで各条件の成否を判定する。並びを変える場合は BUNKI と同期させること */
    const seihi = [
      sandouRitsu === 100 && d.sousuu > 0,
      roi >= KIJUN.roiTokurei,
      sandouRitsu < KIJUN.sandouKahansuu,
      roi < 0,
      sandouRitsu >= KIJUN.sandouKou && roi >= KIJUN.roiGoukaku && d.kikan <= KIJUN.kikanJougen,
      score >= KIJUN.scoreGoukaku,
      true
    ];

    /* ツリー上に表示する実測値(条件ごとの根拠となる数値) */
    const jissoku = [
      `${d.sandou}/${d.sousuu}`,
      `${roi.toFixed(0)}%`,
      `${sandouRitsu.toFixed(0)}%`,
      `${roi.toFixed(0)}%`,
      `${sandouRitsu.toFixed(0)}/${roi.toFixed(0)}/${d.kikan}`,
      `${score}`,
      '—'
    ];

    const hitIndex = seihi.findIndex(v => v === true);
    const hit = BUNKI[hitIndex];

    const riyuuList = [
      '管理者全員の賛同が得られています。',
      `ROI ${KIJUN.roiTokurei}% を超える高リターンが見込めます。`,
      '管理者の過半数の賛同が得られていません。',
      '投資対効果がマイナスです。',
      '高い賛同率と十分なリターンが見込まれます。',
      `総合スコアが基準値 ${KIJUN.scoreGoukaku} を上回っています。`,
      '指標にばらつきがあり、再討議が必要です。'
    ];

    return {
      score,
      kekka: hit.kekka,
      riyuu: riyuuList[hitIndex],
      hitNo: hit.no,
      seihi, jissoku,
      rieki, roi, sandouRitsu,
      uchiwake: {
        roi: Math.round(tenRoi),
        sandou: Math.round(tenSandou),
        kikan: Math.round(tenKikan),
        kousuu: Math.round(tenKousuu)
      }
    };
  }

  /*
   * エンジン02: ゲーム理論分析
   * 「実行/中止 × 好結果/悪結果」の 2x2 利得行列を構成し、
   * 好結果の発生確率で重み付けした期待値の差から 0〜100 のスコアを算出する。
   */
  function gameEngine(d) {
    const roi = d.toushi > 0 ? (d.mikomi - d.toushi) / d.toushi : 0;
    const sandouRitsu = d.sousuu > 0 ? d.sandou / d.sousuu : 0;

    /* 利得行列の 4 セル。単位のない相対値で、符号と大小関係に意味を持たせている */
    const jikkouKou = roi * 40 + sandouRitsu * 20 - d.kikan * 0.3;
    const jikkouAku = -(d.toushi / 200) - (1 - sandouRitsu) * 15 + (d.kikan > 12 ? -10 : 0);
    const chuushiKou = -(sandouRitsu * 15) - (roi > 0 ? roi * 10 : 0); /* 中止したのに好機だった場合の機会損失 */
    const chuushiAku = 5 + (1 - sandouRitsu) * 3;                      /* 中止して悪結果を回避できた場合の利得 */

    /* 好結果の発生確率。ROI・賛同率・期間・工数から推定し 0.05〜0.95 に制限する */
    const kakuritsuKou = Math.min(0.95, Math.max(0.05,
      (roi > 1 ? 0.35 : roi * 0.35) +
      sandouRitsu * 0.3 +
      (d.kikan <= 6 ? 0.15 : d.kikan <= 12 ? 0.08 : 0) +
      (d.kousuu <= 10 ? 0.1 : d.kousuu <= 30 ? 0.05 : 0)
    ));
    const kakuritsuAku = 1 - kakuritsuKou;

    const kitaiJikkou = kakuritsuKou * jikkouKou + kakuritsuAku * jikkouAku;
    const kitaiChuushi = kakuritsuKou * chuushiKou + kakuritsuAku * chuushiAku;

    /* 期待値差分を 50 を中心に 0〜100 へ写像(小数第1位まで) */
    const score = Math.round(
      Math.max(0, Math.min(100, 50 + (kitaiJikkou - kitaiChuushi) * 0.7)) * 10
    ) / 10;

    let kekka;
    if (score >= 70) kekka = 'go';
    else if (score >= 45) kekka = 'hold';
    else kekka = 'nogo';

    return {
      score, kekka, kakuritsuKou,
      gyouretsu: {
        jikkouKou: Math.round(jikkouKou * 10) / 10,
        jikkouAku: Math.round(jikkouAku * 10) / 10,
        chuushiKou: Math.round(chuushiKou * 10) / 10,
        chuushiAku: Math.round(chuushiAku * 10) / 10
      },
      kitaiJikkou: Math.round(kitaiJikkou * 10) / 10,
      kitaiChuushi: Math.round(kitaiChuushi * 10) / 10
    };
  }

  /*
   * 最終判定: 2 エンジンをしきい値 55% + ゲーム理論 45% でブレンドする。
   * 両者の判定が一致すればそのまま採用、不一致の場合はブレンド後スコアで裁定する。
   */
  function sougouHantei(sh, gm) {
    const score = Math.round(sh.score * 0.55 + gm.score * 0.45);

    if (sh.kekka === gm.kekka) return { score, kekka: sh.kekka };

    /* Go と Review で割れた場合はやや厳しめの 65 を境に裁定する */
    const kumi = [sh.kekka, gm.kekka];
    if (kumi.includes('go') && kumi.includes('hold')) {
      return { score, kekka: score >= 65 ? 'go' : 'hold' };
    }

    if (score >= 70) return { score, kekka: 'go' };
    if (score >= 45) return { score, kekka: 'hold' };
    return { score, kekka: 'nogo' };
  }

  return { shikiiEngine, gameEngine, sougouHantei };
})();

if (typeof module !== 'undefined') module.exports = HanteiEngine;

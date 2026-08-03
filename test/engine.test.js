/*
 * 判定ロジック(src/engine.js)のユニットテスト。
 * Node.js 標準の node:test を使用しており、追加パッケージは不要。
 * 実行方法: node --test test/
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { KIJUN, OMOMI, BUNKI } = require('../src/teisuu.js');
const { shikiiEngine, gameEngine, sougouHantei } = require('../src/engine.js');

/* テスト用の入力データ。指定した項目だけ上書きできる */
function nyuuryoku(uwagaki = {}) {
  return Object.assign(
    { toushi: 500, mikomi: 1200, kikan: 6, kousuu: 20, sousuu: 5, sandou: 4 },
    uwagaki
  );
}

/* --- しきい値スコアリング: デシジョンツリーの全分岐 --- */

test('分岐01: 管理者全員が賛同していれば Go', () => {
  const sh = shikiiEngine(nyuuryoku({ sousuu: 5, sandou: 5 }));
  assert.equal(sh.hitNo, 1);
  assert.equal(sh.kekka, 'go');
});

test('分岐01: 管理者総数が 0 のとき 0/0 を全員賛同とみなさない', () => {
  const sh = shikiiEngine(nyuuryoku({ toushi: 0, mikomi: 0, kikan: 0, kousuu: 0, sousuu: 0, sandou: 0 }));
  assert.notEqual(sh.hitNo, 1);
  assert.equal(sh.kekka, 'nogo'); /* 賛同率 0% として分岐03 で No-Go になる */
});

test('分岐02: ROI が特例基準以上なら賛同が割れていても Go', () => {
  const sh = shikiiEngine(nyuuryoku({ toushi: 100, mikomi: 400, sandou: 3 })); /* ROI 300% */
  assert.equal(sh.hitNo, 2);
  assert.equal(sh.kekka, 'go');
  assert.ok(sh.roi >= KIJUN.roiTokurei);
});

test('分岐03: 賛同率が過半数未満なら No-Go', () => {
  const sh = shikiiEngine(nyuuryoku({ toushi: 100, mikomi: 150, sandou: 1 })); /* 賛同率 20% */
  assert.equal(sh.hitNo, 3);
  assert.equal(sh.kekka, 'nogo');
});

test('分岐04: ROI がマイナスなら No-Go', () => {
  const sh = shikiiEngine(nyuuryoku({ toushi: 500, mikomi: 300, sandou: 3 })); /* ROI -40% */
  assert.equal(sh.hitNo, 4);
  assert.equal(sh.kekka, 'nogo');
  assert.ok(sh.roi < 0);
});

test('分岐05: 賛同率・ROI・期間の 3 条件を満たせば Go', () => {
  const sh = shikiiEngine(nyuuryoku({ toushi: 500, mikomi: 1000, kikan: 6, sandou: 4 }));
  /* 賛同率 80% / ROI 100% / 期間 6ヶ月 */
  assert.equal(sh.hitNo, 5);
  assert.equal(sh.kekka, 'go');
});

test('分岐06: 分岐05 を外れても総合スコアが基準以上なら Go', () => {
  const sh = shikiiEngine(nyuuryoku({ toushi: 100, mikomi: 280, kikan: 2, kousuu: 5, sandou: 3 }));
  /* 賛同率 60%(分岐05 は不成立) / ROI 180% / スコア 81 */
  assert.equal(sh.hitNo, 6);
  assert.equal(sh.kekka, 'go');
  assert.ok(sh.score >= KIJUN.scoreGoukaku);
});

test('分岐07: どの条件にも該当しなければ Review', () => {
  const sh = shikiiEngine(nyuuryoku({ toushi: 500, mikomi: 600, kikan: 10, kousuu: 40, sandou: 3 }));
  assert.equal(sh.hitNo, 7);
  assert.equal(sh.kekka, 'hold');
});

/* --- しきい値スコアリング: スコア計算 --- */

test('総合スコアは各指標得点の加重平均を四捨五入した値になる', () => {
  const sh = shikiiEngine(nyuuryoku());
  const kitai = Math.round(
    sh.uchiwake.roi * OMOMI.roi + sh.uchiwake.sandou * OMOMI.sandou +
    sh.uchiwake.kikan * OMOMI.kikan + sh.uchiwake.kousuu * OMOMI.kousuu
  );
  assert.ok(Math.abs(sh.score - kitai) <= 1); /* 内訳側の丸めによる ±1 を許容 */
  assert.ok(sh.score >= 0 && sh.score <= 100);
});

test('ROI 得点は 200% で満点、賛同率得点は賛同率と一致する', () => {
  const sh = shikiiEngine(nyuuryoku({ toushi: 100, mikomi: 900, sousuu: 4, sandou: 3 }));
  assert.equal(sh.uchiwake.roi, 100);    /* ROI 800% でも上限 100 */
  assert.equal(sh.uchiwake.sandou, 75);  /* 3/4 = 75% */
});

test('投資額 0 のとき ROI は 0 として扱われ例外を出さない', () => {
  const sh = shikiiEngine(nyuuryoku({ toushi: 0, mikomi: 1000 }));
  assert.equal(sh.roi, 0);
});

test('seihi と jissoku は BUNKI と同じ要素数を持つ', () => {
  const sh = shikiiEngine(nyuuryoku());
  assert.equal(sh.seihi.length, BUNKI.length);
  assert.equal(sh.jissoku.length, BUNKI.length);
});

/* --- ゲーム理論分析 --- */

test('スコアは 0〜100、好結果確率は 0.05〜0.95 に収まる', () => {
  const kyokutan = [
    nyuuryoku({ toushi: 1, mikomi: 100000, kikan: 1, kousuu: 1, sandou: 5 }),
    nyuuryoku({ toushi: 1000, mikomi: 0, kikan: 24, kousuu: 100, sandou: 0 }),
    nyuuryoku({ toushi: 0, mikomi: 0, kikan: 0, kousuu: 0, sousuu: 0, sandou: 0 })
  ];
  for (const d of kyokutan) {
    const gm = gameEngine(d);
    assert.ok(gm.score >= 0 && gm.score <= 100);
    assert.ok(gm.kakuritsuKou >= 0.05 && gm.kakuritsuKou <= 0.95);
  }
});

test('条件が最悪のとき好結果確率は下限 0.05 で打ち切られる', () => {
  const gm = gameEngine(nyuuryoku({ toushi: 1000, mikomi: 0, kikan: 24, kousuu: 100, sandou: 0 }));
  assert.equal(gm.kakuritsuKou, 0.05);
});

test('判定はスコアのしきい値(70 / 45)と整合する', () => {
  const rei = [
    nyuuryoku(),
    nyuuryoku({ toushi: 100, mikomi: 400 }),
    nyuuryoku({ toushi: 500, mikomi: 300, sandou: 1 }),
    nyuuryoku({ toushi: 800, mikomi: 900, kikan: 18, kousuu: 50, sandou: 2 })
  ];
  for (const d of rei) {
    const gm = gameEngine(d);
    const kitai = gm.score >= 70 ? 'go' : gm.score >= 45 ? 'hold' : 'nogo';
    assert.equal(gm.kekka, kitai);
  }
});

test('期待値は利得行列と好結果確率から計算されている', () => {
  const gm = gameEngine(nyuuryoku());
  const p = gm.kakuritsuKou;
  const kitai = p * gm.gyouretsu.jikkouKou + (1 - p) * gm.gyouretsu.jikkouAku;
  assert.ok(Math.abs(gm.kitaiJikkou - kitai) < 0.2); /* 各値の丸め誤差を許容 */
});

/* --- 最終判定(ブレンド) --- */

test('ブレンド比率はしきい値 55% + ゲーム理論 45%', () => {
  assert.equal(sougouHantei({ score: 100, kekka: 'go' }, { score: 0, kekka: 'go' }).score, 55);
  assert.equal(sougouHantei({ score: 0, kekka: 'nogo' }, { score: 100, kekka: 'nogo' }).score, 45);
});

test('両エンジンの判定が一致すればスコアによらずその判定を採用する', () => {
  assert.equal(sougouHantei({ score: 30, kekka: 'hold' }, { score: 20, kekka: 'hold' }).kekka, 'hold');
  assert.equal(sougouHantei({ score: 90, kekka: 'go' }, { score: 75, kekka: 'go' }).kekka, 'go');
});

test('Go と Review で割れた場合はブレンド後スコア 65 を境に裁定する', () => {
  assert.equal(sougouHantei({ score: 90, kekka: 'go' }, { score: 40, kekka: 'hold' }).kekka, 'go');   /* 68 */
  assert.equal(sougouHantei({ score: 70, kekka: 'go' }, { score: 40, kekka: 'hold' }).kekka, 'hold'); /* 57 */
});

test('Go と No-Go で割れた場合は通常のしきい値(70 / 45)で裁定する', () => {
  assert.equal(sougouHantei({ score: 95, kekka: 'go' }, { score: 40, kekka: 'nogo' }).kekka, 'go');   /* 70 */
  assert.equal(sougouHantei({ score: 90, kekka: 'go' }, { score: 10, kekka: 'nogo' }).kekka, 'hold'); /* 54 */
  assert.equal(sougouHantei({ score: 50, kekka: 'hold' }, { score: 20, kekka: 'nogo' }).kekka, 'nogo'); /* 37 */
});

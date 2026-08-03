/*
 * 画面制御。入力の読み取り・計算結果の描画・イベント登録を担当する。
 * 判定ロジックは engine.js(HanteiEngine)に分離しており、このファイルは DOM 操作のみを行う。
 */

const nyuuryoku = {
  toushi: document.getElementById('in-toushi'),
  mikomi: document.getElementById('in-mikomi'),
  kikan: document.getElementById('in-kikan'),
  kousuu: document.getElementById('in-kousuu'),
  sousuu: document.getElementById('in-sousuu'),
  sandou: document.getElementById('in-sandou')
};

/* 入力欄から値を読み取る。負数や空欄は 0 に丸め、賛同者数が総数を超えた場合は補正して知らせる */
function yomitori() {
  const seisuu = (elm) => Math.max(parseFloat(elm.value) || 0, 0);

  const toushi = seisuu(nyuuryoku.toushi);
  const mikomi = seisuu(nyuuryoku.mikomi);
  const kikan = seisuu(nyuuryoku.kikan);
  const kousuu = seisuu(nyuuryoku.kousuu);
  const sousuu = seisuu(nyuuryoku.sousuu);
  let sandou = seisuu(nyuuryoku.sandou);

  if (sandou > sousuu) {
    sandou = sousuu;
    nyuuryoku.sandou.value = sousuu;
    nyuuryoku.sandou.classList.add('flash');
    setTimeout(() => nyuuryoku.sandou.classList.remove('flash'), 700);
  }

  return { toushi, mikomi, kikan, kousuu, sousuu, sandou };
}

/* 利得行列セル用: 符号に応じた色クラス付きの数値 HTML を返す */
function suujiHTML(v) {
  return `<span class="${v >= 0 ? 'pos' : 'neg'}">${v >= 0 ? '+' : ''}${v.toFixed(1)}</span>`;
}

/* デシジョンツリーの描画。発火した行を強調し、評価されなかった行は薄く表示する */
function treeByouga(sh) {
  const box = document.getElementById('tree-body');
  box.innerHTML = '';

  BUNKI.forEach((b, i) => {
    const row = document.createElement('div');
    const isHit = b.no === sh.hitNo;
    const isSkip = b.no > sh.hitNo;
    row.className = 'tn' + (isHit ? ' hit' : '') + (isSkip ? ' skip' : '');

    const st = HYOUJI[b.kekka];
    const noStyle = isHit ? ` style="background:${st.hex}"` : '';

    row.innerHTML =
      `<span class="tn-no"${noStyle}>${String(b.no).padStart(2, '0')}</span>` +
      `<span class="tn-c">${b.jouken}</span>` +
      `<span class="tn-v">${sh.jissoku[i]}</span>` +
      `<span class="tn-o ${isHit ? st.tag : 'mute'}">${st.moji}</span>`;

    box.appendChild(row);
  });
}

/* 計算結果を画面全体に反映する */
function byouga(d, sh, gm, sg) {
  const st = HYOUJI[sg.kekka];

  /* 最終判定 */
  const mark = document.getElementById('v-mark');
  mark.className = `v-mark ${st.bg}`;
  const vt = document.getElementById('v-text');
  vt.textContent = st.moji;
  vt.className = `v-text ${st.iro}`;

  document.getElementById('v-note').textContent = sh.kekka === gm.kekka
    ? sh.riyuu
    : `${sh.riyuu} ゲーム理論分析では ${HYOUJI[gm.kekka].moji} 判定のため、両モデルを統合しています。`;

  const vs = document.getElementById('v-score');
  vs.textContent = sg.score;
  vs.style.color = st.hex;
  const ring = document.getElementById('rg-f');
  ring.style.strokeDashoffset = 283 - (283 * sg.score) / 100;
  ring.style.stroke = st.hex;

  /* 指標カード(見込み利益・ROI・賛同率) */
  const rk = document.getElementById('m-rieki');
  rk.textContent = (sh.rieki >= 0 ? '+' : '') + sh.rieki.toLocaleString();
  rk.className = `met-v ${sh.rieki >= 0 ? 'pos' : 'neg'}`;

  const ro = document.getElementById('m-roi');
  ro.textContent = sh.roi.toFixed(1) + '%';
  ro.className = `met-v ${sh.roi >= 0 ? 'pos' : 'neg'}`;
  document.getElementById('m-roi-s').textContent =
    sh.roi >= KIJUN.roiGoukaku ? `基準 ${KIJUN.roiGoukaku}% クリア` : `基準 ${KIJUN.roiGoukaku}% 未達`;

  document.getElementById('m-sandou').textContent = sh.sandouRitsu.toFixed(0) + '%';
  document.getElementById('m-sandou-s').textContent = `${d.sandou} / ${d.sousuu} 人`;
  document.getElementById('mr-f').style.strokeDashoffset = 113 - (113 * sh.sandouRitsu) / 100;

  /* 投票ドットと投資/見込みバランスバー */
  const dots = document.getElementById('dots');
  dots.innerHTML = '';
  for (let i = 0; i < d.sousuu; i++) {
    const dot = document.createElement('i');
    if (i < d.sandou) dot.className = 'on';
    dots.appendChild(dot);
  }

  const saidai = Math.max(d.toushi, d.mikomi, 1);
  document.getElementById('bal-out').style.width = (d.toushi / saidai) * 100 + '%';
  document.getElementById('bal-in').style.width = (d.mikomi / saidai) * 100 + '%';
  document.getElementById('bal-out-v').textContent = d.toushi.toLocaleString();
  document.getElementById('bal-in-v').textContent = d.mikomi.toLocaleString();

  /* エンジン01: しきい値スコアリング */
  const shTag = document.getElementById('tag-shikii');
  shTag.textContent = HYOUJI[sh.kekka].moji;
  shTag.className = `tag ${HYOUJI[sh.kekka].tag}`;
  const shNum = document.getElementById('score-shikii');
  shNum.textContent = sh.score;
  shNum.style.color = HYOUJI[sh.kekka].hex;
  const shBar = document.getElementById('bar-shikii');
  shBar.style.width = sh.score + '%';
  shBar.style.background = HYOUJI[sh.kekka].hex;

  const uw = sh.uchiwake;
  ['roi', 'sandou', 'kikan', 'kousuu'].forEach(k => {
    document.getElementById(`bd-${k}`).textContent = uw[k];
    document.getElementById(`bd-${k}-b`).style.width = uw[k] + '%';
  });

  /* エンジン02: ゲーム理論分析(利得行列と期待値) */
  const gmTag = document.getElementById('tag-game');
  gmTag.textContent = HYOUJI[gm.kekka].moji;
  gmTag.className = `tag ${HYOUJI[gm.kekka].tag}`;
  const gmNum = document.getElementById('score-game');
  gmNum.textContent = gm.score;
  gmNum.style.color = HYOUJI[gm.kekka].hex;
  const gmBar = document.getElementById('bar-game');
  gmBar.style.width = gm.score + '%';
  gmBar.style.background = HYOUJI[gm.kekka].hex;

  const kouPct = Math.round(gm.kakuritsuKou * 100);
  document.getElementById('col-good').textContent = `好結果 ${kouPct}%`;
  document.getElementById('col-bad').textContent = `悪結果 ${100 - kouPct}%`;
  document.getElementById('mx-jg').innerHTML = suujiHTML(gm.gyouretsu.jikkouKou);
  document.getElementById('mx-jb').innerHTML = suujiHTML(gm.gyouretsu.jikkouAku);
  document.getElementById('mx-je').innerHTML = suujiHTML(gm.kitaiJikkou);
  document.getElementById('mx-cg').innerHTML = suujiHTML(gm.gyouretsu.chuushiKou);
  document.getElementById('mx-cb').innerHTML = suujiHTML(gm.gyouretsu.chuushiAku);
  document.getElementById('mx-ce').innerHTML = suujiHTML(gm.kitaiChuushi);

  const sa = gm.kitaiJikkou - gm.kitaiChuushi;
  document.getElementById('mx-foot').textContent =
    `期待値差分 ${sa >= 0 ? '+' : ''}${sa.toFixed(1)} — ${sa >= 0 ? '実行' : '中止'}が優位戦略`;

  treeByouga(sh);

  /* シバーフの台詞。入力値の合計を種にして候補から選ぶ(同じ入力なら同じ台詞になる) */
  const kouho = SERIFU[sg.kekka];
  const bubble = document.getElementById('bubble-txt');
  const tsugi = kouho[(d.toushi + d.mikomi + d.kikan + d.kousuu + d.sandou) % kouho.length];
  if (bubble.textContent !== tsugi) bubble.textContent = tsugi;
}

/* 入力 → 判定 → 描画 の一連の流れ */
function keisan() {
  const d = yomitori();
  const sh = HanteiEngine.shikiiEngine(d);
  const gm = HanteiEngine.gameEngine(d);
  const sg = HanteiEngine.sougouHantei(sh, gm);
  byouga(d, sh, gm, sg);
}

/* ヘッダーの日付とフッターの文書 ID を設定する */
function shokika() {
  const kyou = new Date();
  const y = kyou.getFullYear();
  const m = String(kyou.getMonth() + 1).padStart(2, '0');
  const t = String(kyou.getDate()).padStart(2, '0');
  document.getElementById('head-date').textContent = `${y}.${m}.${t}`;
  document.getElementById('foot-id').textContent = `PDS-${y}${m}${t}`;
}

Object.values(nyuuryoku).forEach(elm => elm.addEventListener('input', keisan));
shokika();
keisan();

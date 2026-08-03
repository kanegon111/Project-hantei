const KIJUN = {
  roiTokurei: 200,
  roiGoukaku: 50,
  sandouKou: 80,
  sandouKahansuu: 50,
  kikanJougen: 12,
  scoreGoukaku: 70
};

const OMOMI = { roi: 0.4, sandou: 0.3, kikan: 0.15, kousuu: 0.15 };

const HYOUJI = {
  go: { moji: 'Go', iro: 's-go', tag: 'tag-go', bg: 'bg-go', hex: '#0fa47f' },
  nogo: { moji: 'No-Go', iro: 's-nogo', tag: 'tag-nogo', bg: 'bg-nogo', hex: '#e0446a' },
  hold: { moji: 'Review', iro: 's-hold', tag: 'tag-hold', bg: 'bg-hold', hex: '#dd8a12' }
};

const SERIFU = {
  go: ['行けるぞ！さっそく動こう。', '数字も味方してる。進めよう！', 'good だね、旗を立てよう。'],
  hold: ['うーん、もうひと押し欲しいな。', '条件が惜しい。詰めてみよう。', '判断が割れてる。要相談だね。'],
  nogo: ['今回は見送ろう。', 'ちょっと厳しいかも…。', '条件を練り直そうか。']
};

const BUNKI = [
  { no: 1, jouken: '管理者全員が賛同している', kekka: 'go' },
  { no: 2, jouken: `ROI が ${KIJUN.roiTokurei}% 以上`, kekka: 'go' },
  { no: 3, jouken: `賛同率が ${KIJUN.sandouKahansuu}% 未満`, kekka: 'nogo' },
  { no: 4, jouken: 'ROI がマイナス', kekka: 'nogo' },
  { no: 5, jouken: `賛同率 ${KIJUN.sandouKou}%以上 かつ ROI ${KIJUN.roiGoukaku}%以上 かつ 期間 ${KIJUN.kikanJougen}ヶ月以内`, kekka: 'go' },
  { no: 6, jouken: `総合スコアが ${KIJUN.scoreGoukaku} 以上`, kekka: 'go' },
  { no: 7, jouken: '上記いずれにも該当しない', kekka: 'hold' }
];

const nyuuryoku = {
  toushi: document.getElementById('in-toushi'),
  mikomi: document.getElementById('in-mikomi'),
  kikan: document.getElementById('in-kikan'),
  kousuu: document.getElementById('in-kousuu'),
  sousuu: document.getElementById('in-sousuu'),
  sandou: document.getElementById('in-sandou')
};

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

function shikiiEngine(d) {
  const rieki = d.mikomi - d.toushi;
  const roi = d.toushi > 0 ? (rieki / d.toushi) * 100 : 0;
  const sandouRitsu = d.sousuu > 0 ? (d.sandou / d.sousuu) * 100 : 0;

  const tenRoi = Math.min(Math.max(roi, 0) / 2, 100);
  const tenSandou = sandouRitsu;
  const tenKikan = Math.max(100 - d.kikan * 5, 0);
  const tenKousuu = Math.max(100 - d.kousuu * 2, 0);

  const score = Math.round(
    tenRoi * OMOMI.roi + tenSandou * OMOMI.sandou +
    tenKikan * OMOMI.kikan + tenKousuu * OMOMI.kousuu
  );

  const seihi = [
    sandouRitsu === 100 && d.sousuu > 0,
    roi >= KIJUN.roiTokurei,
    sandouRitsu < KIJUN.sandouKahansuu,
    roi < 0,
    sandouRitsu >= KIJUN.sandouKou && roi >= KIJUN.roiGoukaku && d.kikan <= KIJUN.kikanJougen,
    score >= KIJUN.scoreGoukaku,
    true
  ];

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

function gameEngine(d) {
  const roi = d.toushi > 0 ? (d.mikomi - d.toushi) / d.toushi : 0;
  const sandouRitsu = d.sousuu > 0 ? d.sandou / d.sousuu : 0;

  const jikkouKou = roi * 40 + sandouRitsu * 20 - d.kikan * 0.3;
  const jikkouAku = -(d.toushi / 200) - (1 - sandouRitsu) * 15 + (d.kikan > 12 ? -10 : 0);
  const chuushiKou = -(sandouRitsu * 15) - (roi > 0 ? roi * 10 : 0);
  const chuushiAku = 5 + (1 - sandouRitsu) * 3;

  const kakuritsuKou = Math.min(0.95, Math.max(0.05,
    (roi > 1 ? 0.35 : roi * 0.35) +
    sandouRitsu * 0.3 +
    (d.kikan <= 6 ? 0.15 : d.kikan <= 12 ? 0.08 : 0) +
    (d.kousuu <= 10 ? 0.1 : d.kousuu <= 30 ? 0.05 : 0)
  ));
  const kakuritsuAku = 1 - kakuritsuKou;

  const kitaiJikkou = kakuritsuKou * jikkouKou + kakuritsuAku * jikkouAku;
  const kitaiChuushi = kakuritsuKou * chuushiKou + kakuritsuAku * chuushiAku;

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

function sougouHantei(sh, gm) {
  const score = Math.round(sh.score * 0.55 + gm.score * 0.45);

  if (sh.kekka === gm.kekka) return { score, kekka: sh.kekka };

  const kumi = [sh.kekka, gm.kekka];
  if (kumi.includes('go') && kumi.includes('hold')) {
    return { score, kekka: score >= 65 ? 'go' : 'hold' };
  }

  if (score >= 70) return { score, kekka: 'go' };
  if (score >= 45) return { score, kekka: 'hold' };
  return { score, kekka: 'nogo' };
}

function suujiHTML(v) {
  return `<span class="${v >= 0 ? 'pos' : 'neg'}">${v >= 0 ? '+' : ''}${v.toFixed(1)}</span>`;
}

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

function byouga(d, sh, gm, sg) {
  const st = HYOUJI[sg.kekka];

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

  const kouho = SERIFU[sg.kekka];
  const bubble = document.getElementById('bubble-txt');
  const tsugi = kouho[(d.toushi + d.mikomi + d.kikan + d.kousuu + d.sandou) % kouho.length];
  if (bubble.textContent !== tsugi) bubble.textContent = tsugi;
}

function keisan() {
  const d = yomitori();
  const sh = shikiiEngine(d);
  const gm = gameEngine(d);
  const sg = sougouHantei(sh, gm);
  byouga(d, sh, gm, sg);
}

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

/*
 * 配布用の単一 HTML ファイルを生成するビルドスクリプト。
 * index.html を元に CSS・JS・画像をすべてインライン化し、
 * dist/hantei_dashboard.html として出力する。
 * 実行方法: node tools/build.js
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const yomu = (p) => fs.readFileSync(path.join(root, p), 'utf-8');

let html = yomu('index.html');

/* CSS をインライン化 */
const css = yomu('css/hantei.css');
html = html.replace(
  '<link rel="stylesheet" href="css/hantei.css">',
  () => `<style>\n${css}\n</style>`
);

/* マスコット画像を base64 データ URI に変換 */
const gazou = fs.readFileSync(path.join(root, 'assets/shibaafu.png')).toString('base64');
html = html.replace(
  'src="assets/shibaafu.png"',
  () => `src="data:image/png;base64,${gazou}"`
);

/* JS 3 ファイルを読み込み順のまま結合してインライン化 */
const js = ['src/teisuu.js', 'src/engine.js', 'src/main.js'].map(yomu).join('\n');
html = html.replace(
  /  <script src="src\/teisuu\.js"><\/script>\n  <script src="src\/engine\.js"><\/script>\n  <script src="src\/main\.js"><\/script>/,
  () => `  <script>\n${js}\n  </script>`
);

/* インライン化漏れの検出 */
if (/href="css\/|src="assets\/|src="src\//.test(html)) {
  console.error('ビルド失敗: インライン化されていない参照が残っています');
  process.exit(1);
}

const saki = path.join(root, 'dist');
fs.mkdirSync(saki, { recursive: true });
fs.writeFileSync(path.join(saki, 'hantei_dashboard.html'), html);

const kb = (fs.statSync(path.join(saki, 'hantei_dashboard.html')).size / 1024).toFixed(1);
console.log(`dist/hantei_dashboard.html を生成しました (${kb} KB)`);

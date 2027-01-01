// 旧ゲーム7本を開き、読み上げが録音した声（voice/voices.json）に切り替わるかを確かめる。
// 使い方: QA_PROFILE=<Firefoxの確認用フォルダ> node qa-voice.cjs <ajunaフォルダ>
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = process.argv[2];
const PORT = 8772, DEBUG_PORT = 9336, BASE = 'http://127.0.0.1:' + PORT;
const PAGES = { KARUTA: 'karuta.html', HIRA: 'hiragana.html', SHOP: 'kaimono.html', CARE: 'osewa.html', TOY: 'toyfreeze.html', FOREST: 'forestflight.html', YURA: 'yurayura.html' };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
const missing = [], served = [];
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split('?')[0]);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (error, data) => {
    if (error) { missing.push(req.url); res.writeHead(404); res.end(); return; }
    served.push(rel);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, seq = 0, context, firefox;
const pending = new Map();
const logs = [];
function send(method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(method + ' 応答なし')); }, 20000);
    pending.set(id, { resolve, reject, timer, method });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function ev(expression) {
  const r = await send('script.evaluate', { expression: 'Promise.resolve(' + expression + ').then(v => JSON.stringify(v))', target: { context }, awaitPromise: true });
  if (r.type === 'exception') throw new Error('画面内エラー: ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value === undefined ? undefined : JSON.parse(r.result.value);
}

async function run() {
  const lines = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice/lines.json'), 'utf8'));
  const table = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice/voices.json'), 'utf8'));
  for (const game of Object.keys(PAGES)) {
    const line = lines.find(l => l.game === game && table[l.text]);
    await send('browsingContext.navigate', { context, url: BASE + '/' + PAGES[game], wait: 'complete' });
    await sleep(1200);
    const before = served.length;
    // 録音のあるせりふ：Audio が作られ、機械の声は呼ばれないはず。無いせりふ：機械の声へ回るはず。
    const result = await ev('(() => { var made=[]; var A=window.Audio; window.Audio=function(s){ made.push(s); return new A(s); };'
      + ' if(!("speechSynthesis" in window)) return {none:true};'
      + ' var ended=false; var u=new SpeechSynthesisUtterance(' + JSON.stringify(line.text) + '); u.onend=function(){ended=true;};'
      + ' window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);'
      + ' var n=made.length; window.speechSynthesis.speak(new SpeechSynthesisUtterance("このせりふは ろくおんに ありません"));'
      + ' window.speechSynthesis.cancel();'
      + ' return {recorded:n, afterUnknown:made.length, src:made[0]||""}; })()');
    await sleep(600);
    const want = table[line.text];
    if (result.none) logs.push(game + ' この確認用ブラウザには読み上げの機能が無く、確かめられない');
    else if (result.recorded !== 1 || result.src.indexOf('/voice/' + want) < 0) logs.push(game + ' 録音に切り替わらない ' + JSON.stringify(result));
    else if (result.afterUnknown !== 1) logs.push(game + ' 録音に無いせりふまで録音扱いになった');
    else console.log(game + ' OK 「' + line.text + '」→ ' + want + (served.slice(before).some(s => s.endsWith(want)) ? '（ファイルも届いた）' : '（ファイルの読み込みは未確認）'));
  }
}

async function main() {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  firefox = spawn('firefox', ['--headless', '--no-remote', '--profile', process.env.QA_PROFILE, '--remote-debugging-port', String(DEBUG_PORT), 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 60 && !ws; i++) {
    try { await new Promise((res, rej) => { const s = new WebSocket('ws://127.0.0.1:' + DEBUG_PORT + '/session'); s.onopen = () => { ws = s; res(); }; s.onerror = rej; }); } catch (e) { await sleep(500); }
  }
  if (!ws) throw new Error('Firefoxへつながりませんでした');
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) {
      const p = pending.get(d.id); pending.delete(d.id); clearTimeout(p.timer);
      if (d.type === 'error') p.reject(new Error(p.method + ': ' + d.error + ' ' + d.message)); else p.resolve(d.result);
      return;
    }
    if (d.method === 'log.entryAdded' && d.params.level === 'error') logs.push('コンソール error ' + String(d.params.text).slice(0, 200));
  };
  await send('session.new', { capabilities: {} });
  await send('session.subscribe', { events: ['log.entryAdded'] });
  context = (await send('browsingContext.getTree', {})).contexts[0].context;
  await run();
}
main().catch(e => { logs.push('止まった ' + e.message); process.exitCode = 1; }).finally(async () => {
  console.log([...new Set(logs)].join('\n') || '指摘なし');
  console.log('見つからないファイル:', [...new Set(missing)].filter(u => !/favicon/.test(u)).join(' ') || 'なし');
  try { if (ws) await Promise.race([send('browser.close', {}), sleep(3000)]); } catch (e) { /* 終了時の切断は無視 */ }
  if (firefox) firefox.kill();
  server.close();
  setTimeout(() => process.exit(), 500);
});

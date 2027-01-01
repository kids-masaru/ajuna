// おもちゃのゲーム（toyfreeze）と こまのゲーム（forestflight）を動かして、写真を撮る。
// 使い方: QA_PROFILE=<Firefoxの確認用フォルダ> node qa-games.cjs <ajunaフォルダ> <出力フォルダ> <toy|toy3|flight> [幅x高さ]
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = process.argv[2];
const OUT = process.argv[3];
const WHAT = process.argv[4] || 'toy3';
const VP = (process.argv[5] || '844x390').split('x').map(Number);
const PORT = 8773, DEBUG_PORT = 9337, BASE = 'http://127.0.0.1:' + PORT;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
const missing = [];
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split('?')[0]);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (error, data) => {
    if (error) { missing.push(req.url); res.writeHead(404); res.end(); return; }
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
let n = 0;
async function shot(name) {
  const r = await send('browsingContext.captureScreenshot', { context });
  fs.writeFileSync(path.join(OUT, WHAT + '_' + String(++n).padStart(2, '0') + '_' + name + '.png'), Buffer.from(r.data, 'base64'));
}
async function pointer(actions) {
  await send('input.performActions', { context, actions: [{ type: 'pointer', id: 'finger', parameters: { pointerType: 'touch' }, actions }] });
}
const P = (x, y, d = 0) => ({ type: 'pointerMove', x: Math.round(x), y: Math.round(y), duration: d });
const DOWN = { type: 'pointerDown', button: 0 }, UP = { type: 'pointerUp', button: 0 };
const at = (px, py) => [VP[0] * px / 100, VP[1] * py / 100];

// おもちゃ：女の子が後ろを向いている間だけ指を置き、「！」が出たら離す。
const signal = () => ev('document.querySelector("#signal").textContent');
async function walkTo(px, py, arrived, label, timeout = 60000) {
  const end = Date.now() + timeout;
  let held = false;
  const [x, y] = at(px, py);
  while (Date.now() < end) {
    if (await ev(arrived)) { if (held) await pointer([UP]); return true; }
    const go = (await signal()).indexOf('いまだ') === 0;
    if (go && !held) { await pointer([P(x, y), DOWN]); held = true; }
    if (!go && held) { await pointer([UP]); held = false; }
    await sleep(90);
  }
  if (held) await pointer([UP]);
  logs.push('待ち切れ ' + label);
  return false;
}
const near = (selector, px, py, r) => '(() => { const e=document.querySelector(' + JSON.stringify(selector) + '); return Math.hypot(parseFloat(e.style.left)-' + px + ', parseFloat(e.style.top)-' + py + ') < ' + r + '; })()';

async function runToy(stage) {
  await send('browsingContext.navigate', { context, url: BASE + '/toyfreeze.html' + (stage ? '?stage=' + stage : ''), wait: 'complete' });
  await sleep(800);
  await ev('(document.querySelector("#start-btn").click(), 1)');
  await sleep(700);
  await shot('start');
  if (stage !== 3) {
    await walkTo(60, 70, near('#player', 60, 70, 3), '歩く');
    await shot('walked');
    return;
  }
  const arrived = count => 'document.querySelectorAll(".home-goal.arrived").length >= ' + count;
  // なかまは主人公の後ろを追うので、それぞれのおうちの少し先まで歩く。
  await walkTo(20, 54, arrived(1), '青いロボットのおうち');
  await shot('home1');
  await walkTo(84, 53, arrived(2), 'うさぎのおうち');
  await shot('home2');
  await walkTo(85, 81, arrived(3), 'くるまのおうち');
  await walkTo(55, 76, arrived(4), 'きょうりゅうのおうち');
  await sleep(1600);
  await shot('house-ready');
  if (!await ev('document.querySelector("#robot-home").classList.contains("ready")')) logs.push('ロボットのおうちが光らない');
  await walkTo(36, 66, 'document.querySelector("#signal").textContent === "できた！"', 'ロボットのおうちへ');
  await sleep(250);
  await shot('entering');
  await sleep(900);
  await shot('inside');
  await sleep(1300);
  await shot('clear');
  await sleep(2200);
  await shot('result');
  if (await ev('document.querySelector("#result-screen").hidden')) logs.push('結果の画面にならない');
}

async function runFlight(start) {
  await send('browsingContext.navigate', { context, url: BASE + '/forestflight.html' + (start ? '?start=' + start : ''), wait: 'complete' });
  await sleep(1200);
  await ev('(document.querySelector("#start-btn").click(), 1)');
  const [cx, cy] = at(50, 50);
  if (!start) {
    await sleep(500);
    await shot('spin');
    // まわす：成功するまで、少しずつタイミングを変えて押す。
    for (let i = 0; i < 8; i++) {
      await sleep(430 + i * 70);
      await pointer([P(cx, cy), DOWN, UP]);
      await sleep(300);
      await shot('spin-result' + i);
      await sleep(1000);
      if (await ev('document.querySelectorAll(".stage-dot.done").length >= 1')) break;
    }
  }
  if (start !== 'landing') {
    for (let i = 0; i < 13; i++) { await shot('takeoff' + String(i).padStart(2, '0')); await sleep(130); }
    await sleep(900);
    await shot('flight-start');
    let [x, y] = at(70, 30);
    await pointer([P(x, y), DOWN]);
    for (let i = 0; i < 4; i++) { await sleep(120); await shot('flight-up' + i); }
    [x, y] = at(30, 75);
    await pointer([P(x, y, 100)]);
    for (let i = 0; i < 4; i++) { await sleep(120); await shot('flight-down' + i); }
    await pointer([UP]);
    await sleep(1200);
    await shot('flight-rest');
    if (start) return;
    await sleep(20000);
  }
  // おりる：着地の場面が始まってから、光る所の上に来るころに押す（失敗しても何度かやり直す）。
  const phaseIs = name => ev('document.querySelector("#game-canvas").dataset.phase === "' + name + '"');
  for (let i = 0; i < 5; i++) {
    for (let k = 0; k < 200 && !await phaseIs('landing'); k++) await sleep(40);
    const began = Date.now();
    if (i === 0) for (let k = 0; k < 5; k++) { await shot('landing' + k); await sleep(250); }
    await sleep(Math.max(0, 2380 + i * 90 - (Date.now() - began)));
    await pointer([P(cx, cy), DOWN, UP]);
    for (let k = 0; k < 10; k++) { await sleep(230); await shot('landed' + i + '-' + k); }
    if (await ev('!document.querySelector("#result-screen").hidden')) break;
  }
  await shot('end');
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
  await send('browsingContext.setViewport', { context, viewport: { width: VP[0], height: VP[1] } });
  await send('browsingContext.navigate', { context, url: BASE + '/index.html', wait: 'complete' });
  // 確認用ブラウザの1秒あたりのコマ数（少ないと、ゲームの中の時間がゆっくり進む）。
  console.log('毎秒のコマ数', await ev('new Promise(r => { let c = 0; const t = performance.now(); const f = () => { c++; performance.now() - t < 1000 ? requestAnimationFrame(f) : r(c); }; requestAnimationFrame(f); })'));
  if (WHAT === 'flight') await runFlight('');
  else if (WHAT === 'takeoff' || WHAT === 'landing') await runFlight(WHAT);
  else await runToy(WHAT === 'toy3' ? 3 : WHAT === 'toy2' ? 2 : 0);
}
main().catch(e => { logs.push('止まった ' + e.message); process.exitCode = 1; }).finally(async () => {
  console.log([...new Set(logs)].join('\n') || '指摘なし');
  console.log('見つからないファイル:', [...new Set(missing)].filter(u => !/favicon/.test(u)).join(' ') || 'なし');
  try { if (ws) await Promise.race([send('browser.close', {}), sleep(3000)]); } catch (e) { /* 終了時の切断は無視 */ }
  if (firefox) firefox.kill();
  server.close();
  setTimeout(() => process.exit(), 500);
});

// パジャマへの着替えと、おやすみ（ベッドに入ってふとんをかける）を、3つの髪型で動かして写真を撮る。
// 使い方: QA_PROFILE=<Firefoxの確認用フォルダ> node qa-sleep.cjs <ajunaフォルダ> <出力フォルダ> <0|1|2|all> [幅x高さ]
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = process.argv[2];
const OUT = process.argv[3];
const WHAT = process.argv[4] || 'all';
const VP = (process.argv[5] || '390x844').split('x').map(Number);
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
let n = 0, TAG = "sleep";
async function shot(name) {
  const r = await send('browsingContext.captureScreenshot', { context });
  fs.writeFileSync(path.join(OUT, TAG + '_' + String(++n).padStart(2, '0') + '_' + name + '.png'), Buffer.from(r.data, 'base64'));
}
async function pointer(actions) {
  await send('input.performActions', { context, actions: [{ type: 'pointer', id: 'finger', parameters: { pointerType: 'touch' }, actions }] });
}
const P = (x, y, d = 0) => ({ type: 'pointerMove', x: Math.round(x), y: Math.round(y), duration: d });
const DOWN = { type: 'pointerDown', button: 0 }, UP = { type: 'pointerUp', button: 0 };
const at = (px, py) => [VP[0] * px / 100, VP[1] * py / 100];

const rectOf = sel => ev('(() => { const r=document.querySelector(' + JSON.stringify(sel) + ').getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2,t:r.top,w:r.width,h:r.height}; })()');
const active = id => ev('document.getElementById("' + id + '").classList.contains("is-active")');
const click = sel => ev('(() => { const e=document.querySelector(' + JSON.stringify(sel) + '); if (!e) return false; e.click(); return true; })()');
const cover = () => ev('document.querySelector("#sleep-cover").style.clipPath');
async function care(label) {
  if (!await click('#care-shortcuts [aria-label="' + label + '"]')) logs.push('ボタンなし ' + label);
  await sleep(600);
}
async function runSleep(hair) {
  await send('browsingContext.navigate', { context, url: BASE + '/girl-room/index.html', wait: 'complete' });
  await sleep(900);
  await click('#start-button');
  await sleep(600);
  if (hair > 0) {
    await care('かみがた');
    await click('#activity-options .activity-option:nth-child(' + (hair + 1) + ')');
    await sleep(300);
    await click('#activity-done-button');
    await sleep(500);
  }
  await care('おきがえ');
  if (await ev('document.querySelectorAll("#activity-options .activity-option").length') !== 6) logs.push('服が6つ無い');
  await shot('dress-options');
  await click('#activity-options [aria-label="パジャマ"]');
  await sleep(900);
  await shot('pajama');
  await click('#activity-done-button');
  await sleep(500);
  await shot('room-pajama');
  await care('おやすみ');
  await shot('walk1');
  await sleep(500); await shot('walk2');
  await sleep(600); await shot('walk3');
  await sleep(420); await shot('hop');
  await sleep(450); await shot('in-bed');
  await sleep(900); await shot('hint');
  const bed = await rectOf('#sleep-bed');
  const y = p => bed.t + bed.h * p;
  // とちゅうで はなすと、足もとへ戻る。
  await pointer([P(bed.x, y(.8)), DOWN, P(bed.x, y(.6), 200), UP]);
  await sleep(600);
  if (await cover() !== 'inset(100% 0px 0px)') logs.push('とちゅうで離したのに戻らない ' + await cover());
  await pointer([P(bed.x, y(.82)), DOWN, P(bed.x, y(.58), 250)]);
  await shot('pulling');
  await pointer([P(bed.x, y(.34), 250), UP]);
  await sleep(500);
  if (await cover() !== 'inset(0% 0px 0px)') logs.push('ふとんが かからない ' + await cover());
  await shot('tucked');
  await sleep(2200);
  await shot('night');
  for (let k = 0; k < 40 && await ev('document.querySelector("#finish-banner").hidden'); k++) await sleep(100);
  await sleep(300);
  await shot('ohayou');
  for (let k = 0; k < 50 && !await active('room-screen'); k++) await sleep(100);
  if (!await active('room-screen')) logs.push('朝になっても部屋へ戻らない');
  await sleep(300);
  await shot('room');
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
  for (const r of (WHAT === 'all' ? [0, 1, 2] : [Number(WHAT)])) { TAG = 'sleep' + r; n = 0; await runSleep(r); }
}
main().catch(e => { logs.push('止まった ' + e.message); process.exitCode = 1; }).finally(async () => {
  console.log([...new Set(logs)].join('\n') || '指摘なし');
  console.log('見つからないファイル:', [...new Set(missing)].filter(u => !/favicon/.test(u)).join(' ') || 'なし');
  try { if (ws) await Promise.race([send('browser.close', {}), sleep(3000)]); } catch (e) { /* 終了時の切断は無視 */ }
  if (firefox) firefox.kill();
  server.close();
  setTimeout(() => process.exit(), 500);
});

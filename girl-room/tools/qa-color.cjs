// おきがえの「服の形 → 色」えらびを、3つの髪型で動かして写真を撮る。
// 使い方: QA_PROFILE=<Firefoxの確認用フォルダ> node qa-color.cjs <ajunaフォルダ> <出力フォルダ> <0|1|2|all> [幅x高さ]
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
async function care(label) {
  if (!await click('#care-shortcuts [aria-label="' + label + '"]')) logs.push('ボタンなし ' + label);
  await sleep(600);
}
const bg = sel => ev('getComputedStyle(document.querySelector(' + JSON.stringify(sel) + ')).backgroundImage.slice(0, 12)');
async function pick(outfit, color) {
  await click('#activity-options .activity-option:nth-child(' + (outfit + 1) + ')');
  await sleep(250);
  await click('#color-picker .color-chip:nth-child(' + (color + 1) + ')');
  await sleep(900);
}
async function runColor(hair) {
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
  if (await ev('document.querySelectorAll("#color-picker .color-chip").length') !== 6) logs.push('色が6つ無い');
  await shot('open');
  await pick(2, 0); await shot('overalls-pink');
  if (await bg('#activity-character') !== 'url("blob:ht') logs.push('色かえの絵になっていない ' + await bg('#activity-character'));
  await pick(2, 1); await shot('overalls-yellow');
  await pick(0, 4); await shot('dress-sky');
  await pick(4, 5); await shot('sailor-red');
  await pick(5, 3); await shot('pajama-green');
  await pick(1, 2); await shot('dots-purple');
  // 形をもどすと、その形でえらんだ色をおぼえている。
  await click('#activity-options .activity-option:nth-child(3)');
  await sleep(500); await shot('overalls-again');
  await click('#activity-done-button');
  await sleep(600);
  await shot('room');
  // くつ（色つき）と重ねても、くつの色は変わらない。
  await care('くつ');
  await click('#activity-options .activity-option:nth-child(2)');
  await sleep(500); await shot('shoes');
  await click('#activity-done-button');
  await sleep(400);
  // 公園のブランコ・すべりだい（おへやから来たときの絵）。
  const look = ['long', 'braids', 'halfup'][hair] + '-2';
  for (const game of ['swing', 'slide']) {
    await ev('(() => { const old=document.getElementById("qa-frame"); if (old) old.remove(); const f=document.createElement("iframe"); f.id="qa-frame"; f.src="../' + game + '.html?from=girl-room&look=' + look + '&color=1"; f.style.cssText="position:fixed;inset:0;width:100%;height:100%;border:0;z-index:9999;background:#fff"; document.body.appendChild(f); return 1; })()');
    await sleep(2500);
    await ev('(() => { const d=document.getElementById("qa-frame").contentWindow.document; const b=d.getElementById("btn-start") || d.querySelector("button"); if (b) b.click(); return 1; })()');
    await sleep(1200);
    await shot(game);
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
  await send('browsingContext.setViewport', { context, viewport: { width: VP[0], height: VP[1] } });
  await send('browsingContext.navigate', { context, url: BASE + '/index.html', wait: 'complete' });
  // 確認用ブラウザの1秒あたりのコマ数（少ないと、ゲームの中の時間がゆっくり進む）。
  console.log('毎秒のコマ数', await ev('new Promise(r => { let c = 0; const t = performance.now(); const f = () => { c++; performance.now() - t < 1000 ? requestAnimationFrame(f) : r(c); }; requestAnimationFrame(f); })'));
  for (const r of (WHAT === 'all' ? [0, 1, 2] : [Number(WHAT)])) { TAG = 'color' + r; n = 0; await runColor(r); }
}
main().catch(e => { logs.push('止まった ' + e.message); process.exitCode = 1; }).finally(async () => {
  console.log([...new Set(logs)].join('\n') || '指摘なし');
  console.log('見つからないファイル:', [...new Set(missing)].filter(u => !/favicon/.test(u)).join(' ') || 'なし');
  try { if (ws) await Promise.race([send('browser.close', {}), sleep(3000)]); } catch (e) { /* 終了時の切断は無視 */ }
  if (firefox) firefox.kill();
  server.close();
  setTimeout(() => process.exit(), 500);
});

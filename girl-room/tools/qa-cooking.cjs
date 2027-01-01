// おりょうり（girl-room）を、3つの料理とも最後まで動かして写真を撮る。
// 使い方: QA_PROFILE=<Firefoxの確認用フォルダ> node qa-cooking.cjs <ajunaフォルダ> <出力フォルダ> <0|1|2|all> [幅x高さ]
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
let n = 0, TAG = "cook";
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

const rectOf = sel => ev('(() => { const r=document.querySelector(' + JSON.stringify(sel) + ').getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height}; })()');
const filled = () => ev('document.querySelectorAll("#cook-steps .is-filled").length');
const active = id => ev('document.getElementById("' + id + '").classList.contains("is-active")');
async function openCooking() {
  await send('browsingContext.navigate', { context, url: BASE + '/girl-room/index.html', wait: 'complete' });
  await sleep(900);
  await ev('(document.querySelector("#start-button").click(), 1)');
  await sleep(600);
  const nav = await rectOf('[data-menu="cooking"]');
  await pointer([P(nav.x, nav.y), DOWN, UP]);
  await sleep(700);
  if (!await active('cooking-screen')) logs.push('おりょうりの画面が開かない');
}
async function runCook(r) {
  await openCooking();
  if (r === 0) {
    await shot('room-nav-skip');
    // もどるボタンで部屋へ戻れるか。
    const back = await rectOf('#cooking-back');
    await pointer([P(back.x, back.y), DOWN, UP]);
    await sleep(500);
    if (!await active('room-screen')) logs.push('えらぶ画面から部屋へ戻れない');
    await shot('room');
    await openCooking();
  }
  await shot('picker');
  const card = await rectOf('.cook-card:nth-child(' + (r + 1) + ')');
  await pointer([P(card.x, card.y), DOWN, UP]);
  await sleep(700);
  await shot('gather');
  // ちがう材料を押しても進まない。
  const items = await ev('(() => { const need=[...document.querySelectorAll(".cook-need")].map(n=>n.style.backgroundImage); return [...document.querySelectorAll(".cook-item")].map((b,i)=>{ const q=b.getBoundingClientRect(); return {x:q.left+q.width/2,y:q.top+q.height/2,ok:need.includes(b.style.backgroundImage)}; }); })()');
  const wrong = items.find(i => !i.ok);
  await pointer([P(wrong.x, wrong.y), DOWN, UP]);
  await sleep(200);
  await shot('wrong');
  if (await ev('document.querySelectorAll(".cook-need.is-found").length') !== 0) logs.push('ちがう材料で進んでしまう');
  if (items.filter(i => i.ok).length !== 3) logs.push('たなに必要な材料が3つ無い');
  for (const item of items.filter(i => i.ok)) { await pointer([P(item.x, item.y), DOWN, UP]); await sleep(300); }
  await shot('gathered');
  await sleep(1200);
  for (let stepNo = 0; stepNo < 3; stepNo++) {
    for (let k = 0; k < 60 && await ev('document.querySelector("#cook-hint").hidden'); k++) await sleep(100);
    const kind = await ev('document.querySelector("#cook-hint").className');
    await shot('step' + stepNo + '-start');
    const t = await rectOf('#cook-target');
    if (/hint-drag/.test(kind)) {
      const src = await rectOf('#cook-source');
      // まず的の外で離して、元に戻ることを確かめる。
      await pointer([P(src.x, src.y), DOWN, P(src.x + 30, src.y - 40, 150), UP]);
      await sleep(500);
      if (await filled() !== stepNo) logs.push('的の外で離したのに進んだ');
      await pointer([P(src.x, src.y), DOWN, P((src.x + t.x) / 2, (src.y + t.y) / 2, 200)]);
      await shot('step' + stepNo + '-dragging');
      await pointer([P(t.x, t.y, 200), UP]);
    } else if (/hint-stir/.test(kind)) {
      await pointer([P(t.x + t.w * .2, t.y), DOWN]);
      for (let i = 1; i < 200 && await filled() === stepNo; i++) {
        const a = i * .7;
        await pointer([P(t.x + Math.cos(a) * t.w * .2, t.y + Math.sin(a) * t.h * .2, 40)]);
        if (i === 12) await shot('step' + stepNo + '-stirring');
      }
      await pointer([UP]);
    } else {
      for (let i = 0; i < 10 && await filled() === stepNo; i++) {
        await pointer([P(t.x, t.y), DOWN, UP]);
        await sleep(120);
        if (i === 2) await shot('step' + stepNo + '-tapping');
        await sleep(130);
      }
    }
    for (let k = 0; k < 20 && await filled() === stepNo; k++) await sleep(100);
    if (await filled() !== stepNo + 1) logs.push('工程' + (stepNo + 1) + 'が終わらない（' + kind + '）');
    await sleep(350);
    await shot('step' + stepNo + '-done');
    await sleep(800);
  }
  await sleep(500);
  await shot('dekiagari');
  if (await ev('document.querySelector("#cook-done").hidden')) logs.push('できあがりにならない');
  for (let k = 0; k < 40 && !await active('activity-screen'); k++) await sleep(100);
  await sleep(600);
  await shot('itadakimasu');
  await sleep(1500);
  await shot('eating1');
  await sleep(330);
  await shot('eating2');
  await sleep(1600);
  await shot('gochisousama');
  for (let k = 0; k < 50 && !await active('room-screen'); k++) await sleep(100);
  if (!await active('room-screen')) logs.push('食べたあと部屋へ戻らない');
  await sleep(300);
  await shot('back-in-room');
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
  for (const r of (WHAT === 'all' ? [0, 1, 2] : [Number(WHAT)])) { TAG = 'cook' + r; n = 0; await runCook(r); }
}
main().catch(e => { logs.push('止まった ' + e.message); process.exitCode = 1; }).finally(async () => {
  console.log([...new Set(logs)].join('\n') || '指摘なし');
  console.log('見つからないファイル:', [...new Set(missing)].filter(u => !/favicon/.test(u)).join(' ') || 'なし');
  try { if (ws) await Promise.race([send('browser.close', {}), sleep(3000)]); } catch (e) { /* 終了時の切断は無視 */ }
  if (firefox) firefox.kill();
  server.close();
  setTimeout(() => process.exit(), 500);
});

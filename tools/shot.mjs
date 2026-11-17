// Headless-Chrome test harness (CDP, no dependencies; needs Node 22+ and a Chrome started with
//   --headless=new --remote-debugging-port=9333).
//
// usage: node tools/shot.mjs URL OUTDIR [--mode=desktop|mobile] [--w=1440] [--h=900] [--reduce] [--port=9333]
//                                       --steps='[["wait",1200],["shot","hero"],["wheel",800],["shot","s2"]]'
// steps:
//   ["wait", ms]                      ["shot", name, "png"|quality?] ["wheel", dy, x?, y?]
//   ["scrollTo", y]                   ["eval", "js expression"]       ["click", x, y]
//   ["drag", x1, y1, x2, y2, ms?]     ["key", "Escape"]               ["move", x, y]
//   ["cast", "start"] / ["cast", "stop", name]   -> saves frames f_<ms>.jpg under OUTDIR/<name>/
//   ["fps", ms]                       -> prints average frame rate over the interval
//   ["tap", x, y]                     -> touch tap (mobile mode)      ["swipe", x1, y1, x2, y2, ms?]
import fs from 'node:fs';
import path from 'node:path';

const [, , url, outDir, ...rest] = process.argv;
const opt = Object.fromEntries(rest.map(a => { const i = a.indexOf('='); return i < 0 ? [a.replace(/^--/, ''), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const mobile = opt.mode === 'mobile';
const W = Number(opt.w || (mobile ? 390 : 1440)), H = Number(opt.h || (mobile ? 844 : 900));
const PORT = opt.port || 9333;
const steps = JSON.parse(opt.steps || '[["wait",1500],["shot","page"]]');
fs.mkdirSync(outDir, { recursive: true });

const tgt = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tgt.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map(); const listeners = [];
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
  else if (m.method) for (const l of listeners) l(m);
});
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const problems = [];
listeners.push(m => {
  if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; problems.push('EXCEPTION ' + (d.exception?.description || d.text) + ` @${d.url || ''}:${d.lineNumber}`); }
  if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) problems.push(`LOG ${m.params.entry.level}: ${m.params.entry.text} ${m.params.entry.url || ''}`);
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) problems.push('CONSOLE ' + m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  if (m.method === 'Network.loadingFailed' && !m.params.canceled) problems.push('NETFAIL ' + m.params.errorText + ' ' + (reqUrl.get(m.params.requestId) || ''));
  if (m.method === 'Network.requestWillBeSent') reqUrl.set(m.params.requestId, m.params.request.url);
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) problems.push(`HTTP ${m.params.response.status} ${m.params.response.url}`);
});
const reqUrl = new Map();

await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: mobile ? 3 : (Number(opt.dpr) || 1), mobile });
if (mobile) {
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
}
if (opt.reduce) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
if (opt.throttle) await send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: Number(opt.throttle) * 1024 / 8, uploadThroughput: 500 * 1024 / 8 });

const t0 = Date.now();
let frames = [], casting = false;
listeners.push(m => {
  if (m.method === 'Page.screencastFrame') {
    if (casting) frames.push({ t: Math.round(m.params.metadata.timestamp * 1000 - t0), data: m.params.data });
    send('Page.screencastFrameAck', { sessionId: m.params.sessionId }).catch(() => {});
  }
});
const evaluate = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return 'EVAL-ERR ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result?.value;
};
const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1, buttons: type === 'mouseReleased' ? 0 : 1, ...extra });
const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts });

const first = steps[0];
if (first && first[0] === 'cast' && first[1] === 'start') {            // record from the very first frame
  casting = true; await send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: W, maxHeight: H, everyNthFrame: 1 }); steps.shift();
}
await send('Page.navigate', { url });

for (const st of steps) {
  const [cmd, a, b, c, d, e] = st;
  if (cmd === 'wait') await sleep(a);
  else if (cmd === 'shot') {
    const png = b === 'png';
    const r = await send('Page.captureScreenshot', png ? { format: 'png' } : { format: 'jpeg', quality: Number(b) || 80 });
    fs.writeFileSync(path.join(outDir, a + (png ? '.png' : '.jpg')), Buffer.from(r.data, 'base64'));
  }
  else if (cmd === 'wheel') await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: b ?? W / 2, y: c ?? H / 2, deltaX: 0, deltaY: a });
  else if (cmd === 'scrollTo') await evaluate(`window.scrollTo({top:${a},behavior:'instant'})`);
  else if (cmd === 'eval') console.log('eval>', JSON.stringify(await evaluate(a)));
  else if (cmd === 'move') await mouse('mouseMoved', a, b, { buttons: 0 });
  else if (cmd === 'click') { await mouse('mouseMoved', a, b, { buttons: 0 }); await mouse('mousePressed', a, b); await sleep(40); await mouse('mouseReleased', a, b); }
  else if (cmd === 'drag') {
    const ms = e || 400, n = 14;
    await mouse('mouseMoved', a, b, { buttons: 0 }); await mouse('mousePressed', a, b);
    for (let i = 1; i <= n; i++) { await mouse('mouseMoved', a + (c - a) * i / n, b + (d - b) * i / n); await sleep(ms / n); }
    await mouse('mouseReleased', c, d);
  }
  else if (cmd === 'tap') { await touch('touchStart', [{ x: a, y: b }]); await sleep(50); await touch('touchEnd', []); }
  else if (cmd === 'swipe') {
    const ms = e || 300, n = 12;
    await touch('touchStart', [{ x: a, y: b }]);
    for (let i = 1; i <= n; i++) { await touch('touchMove', [{ x: a + (c - a) * i / n, y: b + (d - b) * i / n }]); await sleep(ms / n); }
    await touch('touchEnd', []);
  }
  else if (cmd === 'key') {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: a, code: a, windowsVirtualKeyCode: a === 'Escape' ? 27 : a === 'Tab' ? 9 : a === 'Enter' ? 13 : 0 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: a, code: a });
  }
  else if (cmd === 'cast') {
    if (a === 'start') { frames = []; casting = true; await send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: W, maxHeight: H, everyNthFrame: 1 }); }
    else {
      casting = false; await send('Page.stopScreencast');
      const dir = path.join(outDir, b || 'cast'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
      for (const f of frames) fs.writeFileSync(path.join(dir, `f_${String(Math.max(0, f.t)).padStart(5, '0')}.jpg`), Buffer.from(f.data, 'base64'));
      console.log('cast>', frames.length, 'frames ->', dir);
    }
  }
  else if (cmd === 'fps') {
    const v = await evaluate(`new Promise(res => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = t => { n++; worst = Math.max(worst, t - last); last = t; (t - t0 < ${a}) ? requestAnimationFrame(f) : res({ fps: Math.round(n * 1000 / (t - t0)), worstFrameMs: Math.round(worst) }); }; requestAnimationFrame(f); })`);
    console.log('fps>', JSON.stringify(v));
  }
  else console.log('unknown step', cmd);
}

const uniq = [...new Set(problems)];
console.log(uniq.length ? 'PROBLEMS:\n  ' + uniq.join('\n  ') : 'no console errors');
await send('Page.close').catch(() => {});
process.exit(0);

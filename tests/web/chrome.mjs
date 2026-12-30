/* Drives an installed Chrome without a window and with an empty temporary profile, so nobody's own browser is touched.
   Every device has its own storage, like a separate laptop or phone. Taps and typing are real mouse and keyboard events. */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

export const CHROME = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
const nap = ms => new Promise(r => setTimeout(r, ms)), SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });

export async function launch() {
  const dir = mkdtempSync(tmpdir() + '/planner-test-'), program = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--disable-background-networking', '--disable-component-update', '--use-mock-keychain', '--hide-scrollbars', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', 'about:blank'], { stdio: 'ignore' });
  let at; for (let i = 0; i < 300 && !at; i++) { await nap(50); try { const [port, path] = readFileSync(dir + '/DevToolsActivePort', 'utf8').split('\n'); if (path) at = `ws://127.0.0.1:${port}${path}`; } catch { } }
  const ws = new WebSocket(at), waiting = new Map(), hear = new Map(), workers = []; let n = 0; await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++n, { ok, no, method }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  ws.onmessage = m => {
    const d = JSON.parse(m.data); if (d.id) { const w = waiting.get(d.id); waiting.delete(d.id); return d.error ? w.no(new Error(w.method + ': ' + d.error.message)) : w.ok(d.result); }
    if (d.method === 'Target.targetCreated' && d.params.targetInfo.type === 'service_worker') workers.push(d.params.targetInfo); (hear.get(d.sessionId) || (() => { }))(d.method, d.params);
  };
  await send('Target.setDiscoverTargets', { discover: true, filter: [{ type: 'service_worker' }] });

  async function device(width, height = width < 640 ? 812 : 860, base = 'http://localhost:5050/', shared) {
    const browserContextId = shared || (await send('Target.createBrowserContext')).browserContextId, { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const to = (method, params) => send(method, params, sessionId), errors = []; let loaded = () => { };
    hear.set(sessionId, (method, p) => {
      if (method === 'Page.loadEventFired') loaded(); if (method === 'Runtime.exceptionThrown') errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
      if (method === 'Log.entryAdded' && p.entry.level === 'error') errors.push(`${p.entry.text} ${p.entry.url || ''}`); if (method === 'Runtime.consoleAPICalled' && p.type === 'error') errors.push(p.args.map(a => a.value || a.description).join(' '));
    });
    await Promise.all(['Page', 'Runtime', 'Log', 'Network'].map(x => to(x + '.enable'))); const phone = width < 640;
    await to('Emulation.setFocusEmulationEnabled', { enabled: true }); // several windows at once, each as if it were in front
    await to('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: SHOTS ? 2 : 1, mobile: phone });
    if (phone) await to('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1' });
    const d = {
      errors, width,
      async go(path = '') { const done = new Promise(r => { loaded = r; }); await to('Page.navigate', { url: new URL(path, base).href }); await done; },
      async reload() { const done = new Promise(r => { loaded = r; }); await to('Page.reload'); await done; },
      async run(f, ...a) { const r = await to('Runtime.evaluate', { expression: typeof f === 'function' ? `(${f})(${a.map(x => JSON.stringify(x)).join()})` : f, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
      async until(what, f, ...a) { for (let i = 0; i < 160; i++) { if (await d.run(f, ...a).catch(() => false)) return; await nap(50); } await d.shot('stuck'); throw new Error(`Waited too long for: ${what}\nOn the page: ${(await d.text()).replace(/\s+/g, ' ').slice(0, 500)}\nErrors: ${errors.join(' | ')}`); },
      text: () => d.run(() => document.body.innerText),
      sees: words => d.until(`"${words}"`, w => document.body.innerText.includes(w), words),
      /* the middle of a control, found by what a person reads, by its label for screen readers, or by a selector */
      async spot(name) {
        for (let i = 0; ; i++) {
          const s = await d.run(async name => {
            const all = s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'), top = document.querySelector('dialog[open]') || document.body, inTop = e => top.contains(e);
            let e = all('button,a,label,summary').filter(inTop).find(e => e.innerText.trim() === name) || all('button,a,input,textarea,select').filter(inTop).find(e => (e.getAttribute('aria-label') || '').startsWith(name)); if (!e) try { e = all(name).find(inTop); } catch { }
            if (!e) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const from = e.getBoundingClientRect(); await new Promise(r => setTimeout(r, 40)); const r = e.getBoundingClientRect(); if (Math.abs(r.x - from.x) + Math.abs(r.y - from.y) > 1) return { covered: 'nothing, but it is still moving' }; // a sheet slides in
            const x = r.x + r.width / 2, y = r.y + r.height / 2, hit = document.elementFromPoint(x, y); return hit && (e.contains(hit) || hit.contains(e)) ? { x, y } : { covered: hit ? hit.outerHTML.slice(0, 120) : 'nothing' };
          }, name); if (s && !s.covered) return s; if (i > 60) { await d.shot('stuck'); throw new Error(`Can’t tap "${name}" ${s ? 'because it is covered by ' + s.covered : ''}\nOn the page: ${(await d.text()).replace(/\s+/g, ' ').slice(0, 500)}`); } await nap(50);
        }
      },
      async tap(name) { const { x, y } = await d.spot(name); for (const type of ['mousePressed', 'mouseReleased']) await to('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await nap(60); },
      async type(field, text) {
        const id = await d.run(name => { const l = [...document.querySelectorAll('label')].find(l => l.innerText.trim() === name && l.getClientRects().length); return l && l.htmlFor ? '#' + CSS.escape(l.htmlFor) : null; }, field); await d.tap(id || field);
        await d.run(() => document.activeElement.select && document.activeElement.select()); await to('Input.insertText', { text }); await nap(30);
      },
      calm: () => to('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }), // a person who asked their computer for less movement
      async offline(on) { const p = { offline: on, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }; await to('Network.emulateNetworkConditions', p); for (const w of workers.filter(w => w.browserContextId === browserContextId)) try { w.session = w.session || (await send('Target.attachToTarget', { targetId: w.targetId, flatten: true })).sessionId; await send('Network.enable', {}, w.session); await send('Network.emulateNetworkConditions', p, w.session); } catch { } },
      async size(w, h = w < 640 ? 812 : 860) { d.width = w; await to('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: SHOTS ? 2 : 1, mobile: w < 640 }); await nap(150); },
      async files(selector, paths) { const { root } = await to('DOM.getDocument'), { nodeId } = await to('DOM.querySelector', { nodeId: root.nodeId, selector }); await to('DOM.setFileInputFiles', { files: paths, nodeId }); },
      async png(full) { const clip = full ? await d.run(() => ({ x: 0, y: 0, width: innerWidth, height: Math.min(6000, document.documentElement.scrollHeight), scale: 1 })) : undefined; return (await to('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: !!full })).data; },
      async shot(name, full) { if (SHOTS) writeFileSync(`${SHOTS}/${name}-${d.width}.png`, Buffer.from(await d.png(full), 'base64')); },
      cookies: async () => (await send('Storage.getCookies', { browserContextId })).cookies.map(k => k.name),
      tab: () => device(width, height, base, browserContextId), // another tab of the same browser
      close: () => shared ? send('Target.closeTarget', { targetId }) : send('Target.disposeBrowserContext', { browserContextId })
    };
    return d;
  }
  return { device, workers, async close() { await send('Browser.close').catch(() => { }); await new Promise(r => { program.once('exit', r); setTimeout(r, 3000); }); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } };
}

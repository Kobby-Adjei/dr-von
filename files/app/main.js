// Dr. Von for the Mac: his window, the drawing layer, permissions, keys, and the mouse.
const { app, BrowserWindow, clipboard, Menu, Tray, desktopCapturer, globalShortcut, ipcMain, nativeImage, net, protocol, safeStorage, screen, session, shell, systemPreferences } = require('electron');
const path = require('node:path'), fs = require('node:fs'), { execFile, spawn } = require('node:child_process'), { Worker } = require('node:worker_threads'), { pathToFileURL } = require('node:url');
const mac = process.platform === 'darwin', HERE = __dirname, TEST = process.env.VON_TEST && !app.isPackaged; let native = null, win, over, tray, worker, badge = null, marks = [], markId = 0, drag = null, seq = 0; const jobs = new Map();
if (TEST) native = global.testNative = { log: [], n: { click: 0, key: 0 }, counts: () => ({ ...native.n }), private: () => global.testSecret, click: async p => native.log.push(['click', p.x, p.y]), scroll: async n => native.log.push(['scroll', n]), press: k => native.log.push(['press', k]), type: async t => native.log.push(['type', t]) }; else if (mac) try { native = require('./native-mac.js'); } catch (e) { console.error('mouse and keyboard not available:', e.message); }
protocol.registerSchemesAsPrivileged([{ scheme: 'von', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (!app.requestSingleInstanceLock()) app.quit(); app.on('second-instance', () => { win?.showInactive(); });

// ---------- what he remembers ----------
const FILE = () => path.join(app.getPath('userData'), 'von.json'), DEF = { look: 'von', mode: 'show', provider: 'google', voice: 'Charon', model: 'gemini-4-live', orModel: 'gemini-4-live', eye: true, notebook: '', part: 0, done: {}, notes: [], at: null, keys: {} }; let S = { ...DEF };
const load = () => { try { S = { ...DEF, ...JSON.parse(fs.readFileSync(FILE(), 'utf8')) }; } catch {} if (S.mode === 'drive') S.mode = 'ask'; S.eye = true; /* seeing is the normal state, a pause never outlives the app */ }, save = () => { const t = FILE() + '.new'; fs.writeFileSync(t, JSON.stringify(S), { mode: 0o600 }); fs.renameSync(t, FILE()); };
const seen = () => { const { keys, ...rest } = S; return { ...rest, has: { google: !!keys.google, openrouter: !!keys.openrouter }, mac }; };
const keyOf = p => { try { return S.keys[p] ? safeStorage.decryptString(Buffer.from(S.keys[p], 'base64')) : ''; } catch { return ''; } };

// ---------- his window ----------
const W = 400, SIZE = { von: [190, 210], bar: [360, 56] }, PAD = 6; let anchor = null; // the middle of his body, on the screen
const home = () => screen.getDisplayNearestPoint({ x: Math.round(anchor.x), y: Math.round(anchor.y) });
function place() {
  const [bw, bh] = SIZE[S.look], a = screen.getDisplayNearestPoint({ x: Math.round(anchor.x), y: Math.round(anchor.y) }).workArea, c = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  anchor = { x: c(anchor.x, a.x + bw / 2 + PAD, a.x + a.width - bw / 2 - PAD), y: c(anchor.y, a.y + bh / 2 + PAD, a.y + a.height - bh / 2 - PAD) }; const flip = anchor.y < a.y + a.height / 2, top = anchor.y - bh / 2, H = Math.round(Math.min(700, flip ? a.y + a.height - top + PAD : top + bh - a.y + PAD));
  const x = Math.round(c(anchor.x - W / 2, a.x, a.x + a.width - W)), y = Math.round(flip ? top - PAD : top + bh + PAD - H); win.setBounds({ x, y, width: W, height: H }); say({ place: { left: anchor.x - bw / 2 - x, flip, room: H - bh - PAD * 2 - 14 } }); if (marks.some(m => m.dim)) paint(); /* his own light goes with him */
}
const say = m => { if (win && !win.isDestroyed()) win.webContents.send('say', m); };
const front = w => { w.setAlwaysOnTop(true, w === over ? 'screen-saver' : 'floating'); w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); };
const make = (file, preload, o) => { const w = new BrowserWindow({ frame: false, transparent: true, resizable: false, hasShadow: false, show: false, skipTaskbar: true, fullscreenable: false, maximizable: false, minimizable: false, enableLargerThanScreen: true, ...(mac && { type: 'panel' }), ...o, webPreferences: { preload: path.join(HERE, preload), sandbox: true, contextIsolation: true, backgroundThrottling: false } }); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault()); w.loadURL('von://app/' + file); return w; };
function create() {
  const a = screen.getPrimaryDisplay().workArea; anchor = S.at || { x: a.x + a.width - 120, y: a.y + a.height - 130 };
  win = make('ui.html', 'preload.js', { width: W, height: 600 }); front(win); win.setIgnoreMouseEvents(true, { forward: true }); win.webContents.on('did-finish-load', () => { place(); win.showInactive(); }); win.on('closed', () => app.quit());
  // a floating window does not always get these from the menu, and pasting the key must work
  if (mac || TEST) win.webContents.on('before-input-event', (e, i) => { const c = win.webContents, f = { v: 'paste', c: 'copy', x: 'cut', a: 'selectAll' }[String(i.key).toLowerCase()]; if (i.type === 'keyDown' && f && (mac ? i.meta : i.control) && !i.alt && !i.shift) { e.preventDefault(); c[f](); } });
  over = make('overlay.html', 'overlay-preload.js', { width: 200, height: 200, focusable: false }); over.setIgnoreMouseEvents(true); front(over);
  screen.on('display-metrics-changed', () => { place(); wipe(); say({ display: 1 }); }); screen.on('display-removed', () => { place(); wipe(); say({ display: 1 }); });
}
const look = l => { S.look = l; save(); place(); say({ settings: seen() }); trayMenu(); };
function trayMenu() { tray?.setContextMenu(Menu.buildFromTemplate([{ label: 'Start or stop class', accelerator: 'Cmd+Shift+Space', registerAccelerator: false, click: () => say({ toggle: 1 }) }, { type: 'separator' }, { label: 'The Doer', type: 'radio', checked: S.look === 'von', click: () => look('von') }, { label: 'Just the bar', type: 'radio', checked: S.look === 'bar', click: () => look('bar') }, { label: 'Open the menu', click: () => { win.show(); say({ menu: 1 }); } }, { type: 'separator' }, { label: 'Bring him back to this screen', click: () => { const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea; anchor = { x: a.x + a.width - 120, y: a.y + a.height - 130 }; place(); win.showInactive(); say({ display: 1 }); } }, { label: 'Quit The Doer', click: () => app.quit() }])); }

// ---------- circles ----------
function paint() { const d = home(); over.setBounds(d.bounds); const b = over.getBounds(); over.webContents.send('marks', marks.map(m => ({ id: m.id, label: m.label, x: d.bounds.x + m.x * d.bounds.width - b.x, y: d.bounds.y + m.y * d.bounds.height - b.y, w: m.w * d.bounds.width, h: m.h * d.bounds.height, hide: m.hide, away: m.away, good: m.good, bad: m.bad, style: m.style, number: m.number, from: m.from, dim: m.dim, left: m.left })), { x: anchor.x - SIZE[S.look][0] / 2 - b.x, y: anchor.y - SIZE[S.look][1] / 2 - b.y, w: SIZE[S.look][0], h: SIZE[S.look][1] }); if (marks.length) { if (!over.isVisible()) over.showInactive(); } else if (Date.now() > stay) over.hide(); }
let stay = 0, shut, usePicker = false, capture = () => {}; // key caps and confetti need the layer a little longer

const wipe = () => { marks = []; if (over && !over.isDestroyed()) paint(); };

// ---------- talking to the page ----------
const ours = e => e.senderFrame?.url === 'von://app/ui.html'; const on = (n, f) => ipcMain.handle(n, (e, ...a) => { if (!ours(e)) throw Error('no'); return f(...a); });
on('load', () => seen());
on('set', o => { for (const k of ['mode', 'provider', 'voice', 'model', 'orModel', 'eye', 'notebook', 'part', 'done', 'notes', 'resume', 'learn']) if (k in o) S[k] = o[k]; save(); if (o.look === 'von' || o.look === 'bar') look(o.look); return seen(); });
on('key', () => keyOf(S.provider));
on('saveKey', (p, k) => { if (!safeStorage.isEncryptionAvailable()) throw Error('Your Mac did not let me store the key safely.'); S.keys[p] = safeStorage.encryptString(k).toString('base64'); S.provider = p; save(); return seen(); });
on('forgetKey', p => { delete S.keys[p]; save(); return seen(); });
on('checkKey', async (p, key) => {
  const or = p === 'openrouter', who = or ? 'OpenRouter' : 'Google', get = (u, h) => net.fetch(u, { headers: h, credentials: 'omit' }), auth = { Authorization: 'Bearer ' + key }; let r;
  try { r = await get(or ? 'https://openrouter.ai/api/alpha/realtime/models' : 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', or ? auth : { 'x-goog-api-key': key }); } catch { return { bad: `Could not reach ${who}. Check your internet.` }; }
  if (or && r.status === 403) return { bad: 'OpenRouter does not allow live voice with this key. Check your workspace rules.' }; if ([400, 401, 403].includes(r.status)) return { bad: who + ' did not accept this key. Copy it again, without spaces.' }; if (!r.ok) return { bad: `${who} answered with error ${r.status}. Try again in a minute.` };
  const j = await r.json(), models = or ? (j.data || []).map(m => m.id) : (j.models || []).map(m => m.name.replace('models/', '')); let left = null, free = false; if (or) try { const k = await get('https://openrouter.ai/api/v1/key', auth); if (k.ok) { const d = (await k.json()).data; left = d.limit_remaining ?? null; free = !!d.is_free_tier; } } catch {} return { models, left, free };
});
// what happened in class, for finding faults: kinds of messages and error codes. Never words, pictures or keys.
on('log', t => { const f = path.join(app.getPath('userData'), 'class.log'); try { if (fs.existsSync(f) && fs.statSync(f).size > 200000) fs.renameSync(f, f + '.old'); fs.appendFileSync(f, new Date().toISOString() + ' ' + String(t).replace(/[^\x20-\x7e]/g, ' ').slice(0, 200) + '\n', { mode: 0o600 }); } catch {} });
on('badge', k => { badge = k || null; });
const perms = () => TEST && global.testPerms ? global.testPerms : mac ? { mic: systemPreferences.getMediaAccessStatus('microphone') === 'granted', screen: systemPreferences.getMediaAccessStatus('screen') === 'granted', hand: systemPreferences.isTrustedAccessibilityClient(false) } : { mic: true, screen: true, hand: true };
on('perms', perms);
// may he see: now = this running app, fresh = the app after a restart
const fresh = () => new Promise(ok => execFile(process.execPath, [path.join(HERE, 'probe.js')], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, timeout: 5000 }, (e, out) => ok(!e && out === 'yes'))), newMac = mac && parseInt(require('node:os').release(), 10) >= 24; // 24 is macOS 15
on('canSee', async () => { if (TEST && global.testSee) return global.testSee(); const now = perms().screen, info = mac ? `macOS ${process.getSystemVersion()}, screen ${systemPreferences.getMediaAccessStatus('screen')}` : ''; return { now, fresh: now || (mac && await fresh()), picker: newMac, tried: Date.now() - (S.restarted || 0) < 120000, info }; });
// A clean start through the Mac itself, so it looks up the permissions anew.
const restart = () => { if (TEST && global.testAgain) return global.testAgain(); if (mac && app.isPackaged) { const b = path.resolve(process.execPath, '../../..'); spawn('/bin/sh', ['-c', 'n=0; while kill -0 "$1" 2>/dev/null && [ $n -lt 50 ]; do sleep 0.2; n=$((n+1)); done; exec /usr/bin/open "$2"', 'sh', String(process.pid), b], { detached: true, stdio: 'ignore' }).unref(); } else app.relaunch(); app.quit(); };
on('again', asked => { if (!asked && Date.now() - (S.restarted || 0) < 120000) return false; S.restarted = Date.now(); save(); restart(); return true; }); // by himself never twice in a row
on('picker', yes => { usePicker = !!yes && (newMac || TEST); capture(); });
on('allow', async k => { // the Mac asks by itself the first time, later only Settings can change it
  if (!mac) return perms(); const pane = p => shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_' + p);
  if (k === 'mic') { if (systemPreferences.getMediaAccessStatus('microphone') === 'denied') await pane('Microphone'); else await systemPreferences.askForMediaAccess('microphone'); }
  if (k === 'screen' && !perms().screen) { await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => {}); await pane('ScreenCapture'); } // never take back what was given
  if (k === 'repair') { await new Promise(ok => execFile('/usr/bin/tccutil', ['reset', 'ScreenCapture', 'app.drvon.mac'], { timeout: 5000 }, ok)); await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => {}); await pane('ScreenCapture'); }
  if (k === 'hand' && !systemPreferences.isTrustedAccessibilityClient(true)) await pane('Accessibility'); return perms(); });
on('solid', yes => { onHim = yes; win.setIgnoreMouseEvents(!yes, { forward: true }); });
on('drag', (what, at) => { const c = screen.getCursorScreenPoint(), p = at && Math.hypot(at.x - c.x, at.y - c.y) < 400 ? { x: +at.x, y: +at.y } : c; /* the exact spot he was grabbed, even if we hear of it late */ if (what === 'start') halt(false); if (what === 'start') drag = { p, a: { ...anchor }, d: home().id }; else if (drag) { anchor = { x: drag.a.x + p.x - drag.p.x, y: drag.a.y + p.y - drag.p.y }; place(); if (what === 'end') { S.at = anchor; save(); if (home().id !== drag.d) { wipe(); say({ display: 1 }); } drag = null; } } });
// ---------- walking: beside the thing, never on it, and never further than the edge of this screen ----------
let trip = null; const halt = ok => { if (!trip) return; clearInterval(trip.timer); const t = trip; trip = null; t.done(ok); };
on('walk', r => { halt(false); walked = Promise.resolve(true); const d = home(), a = d.workArea, [bw, bh] = SIZE[S.look], c = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), lim = (x, y) => ({ x: c(x, a.x + bw / 2 + PAD, a.x + a.width - bw / 2 - PAD), y: c(y, a.y + bh / 2 + PAD, a.y + a.height - bh / 2 - PAD) }); let to, side = '';
  if (!r) to = lim(...(S.at ? [S.at.x, S.at.y] : [a.x + a.width - 120, a.y + a.height - 130])); else { if (![r.x, r.y, r.w, r.h].every(Number.isFinite)) throw Error('no place'); const b = d.bounds, t = { x: b.x + r.x * b.width, y: b.y + r.y * b.height, w: r.w * b.width, h: r.h * b.height }, my = t.y + t.h / 2, gap = 30, hit = p => p.x - bw / 2 < t.x + t.w + 12 && p.x + bw / 2 > t.x - 12 && p.y - bh / 2 < t.y + t.h + 12 && p.y + bh / 2 > t.y - 12;
    const ways = [['right', lim(t.x + t.w + gap + bw / 2, my)], ['left', lim(t.x - gap - bw / 2, my)], ['below', lim(t.x + t.w / 2 + bw / 2, t.y + t.h + gap + bh / 2)], ['above', lim(t.x + t.w / 2 + bw / 2, t.y - gap - bh / 2)]].filter(([, p]) => !hit(p)); if (!ways.length) return null; /* it fills the screen: stay and mark it */ [side, to] = ways[0]; }
  const from = { ...anchor }, far = Math.hypot(to.x - from.x, to.y - from.y); if (far < 24) return { ms: 0, side, dir: '' }; const ms = Math.round(c(far / .75, 350, 1900)), t0 = Date.now(); walked = new Promise(done => { trip = { done, timer: setInterval(() => { const k = Math.min(1, (Date.now() - t0) / ms), e = k * k * (3 - 2 * k); anchor = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e }; place(); if (k === 1) halt(true); }, 16) }; }); return { ms, side, dir: to.x < from.x ? 'left' : 'right' }; });
let walked = Promise.resolve(true); on('walked', () => walked);
on('screen', () => { const d = home(), b = win.getBounds(), [bw, bh] = SIZE[S.look], f = r => ({ x: (r.x - d.bounds.x) / d.bounds.width, y: (r.y - d.bounds.y) / d.bounds.height, w: r.width / d.bounds.width, h: r.height / d.bounds.height }); return { w: d.bounds.width, h: d.bounds.height, scale: d.scaleFactor, win: f(b), body: f({ x: anchor.x - bw / 2, y: anchor.y - bh / 2, width: bw, height: bh }) }; });
on('mark', m => { const id = ++markId; marks.push({ id, x: +m.x, y: +m.y, w: +m.w, h: +m.h, label: String(m.label || '').slice(0, 80), bad: !!m.bad, style: String(m.style || 'circle'), number: m.number >= 1 && m.number <= 9 ? Math.round(m.number) : 0, from: +m.from || 0, dim: m.style === 'spotlight', left: !!m.left }); marks = marks.slice(-7); paint(); return id; });
on('move', list => { let n = 0; for (const c of list) { const m = marks.find(m => m.id === c.id); if (!m) continue; n++; for (const k of ['x', 'y']) if (Number.isFinite(c[k])) m[k] = c[k]; if ('hide' in c) { m.hide = !!c.hide; m.away = c.away || ''; } if (c.good) m.good = true; if ('left' in c) m.left = !!c.left; if (c.dim === false) m.dim = false; } if (n) paint(); });
on('extra', m => { const d = home(); over.setBounds(d.bounds); const b = over.getBounds(), out = {}; let ms = 0; if ('keys' in m) { out.keys = m.keys ? m.keys.slice(0, 4).map(k => String(k).slice(0, 12)) : null; ms = m.keys ? 9000 : 0; } if (m.party) { out.party = { x: anchor.x - b.x, y: anchor.y - b.y - 60 }; ms = 2000; } stay = Math.max(ms ? Date.now() + ms : 0, m.party ? stay : 0); over.webContents.send('extra', out); if (ms && !over.isVisible()) over.showInactive(); clearTimeout(shut); shut = setTimeout(() => { over.webContents.send('extra', { keys: null }); stay = 0; if (!marks.length) over.hide(); }, Math.max(50, stay - Date.now())); });
// ---------- his board: a small window for what he draws ----------
let board = null, boardReady = null, excalidraw = ''; const toExcalidraw = () => { if (!excalidraw) return false; if (TEST) { global.testClip = excalidraw; return true; } clipboard.writeText(excalidraw); shell.openExternal('https://excalidraw.com/'); return true; };
on('board', async (what, pieces, excal, view) => { if (what === 'close') { board?.hide(); return true; } if (what === 'excalidraw') return toExcalidraw(); if (what === 'keep') { excalidraw = String(excal || '').slice(0, 2e6); return true; } if (!Array.isArray(pieces) || pieces.length > 900) throw Error('That picture is too big.'); excalidraw = String(excal || '').slice(0, 2e6);
  if (!board) { board = make('board.html', 'board-preload.js', { width: 660, height: 510, minWidth: 420, minHeight: 330, resizable: true }); front(board); boardReady = new Promise(ok => board.webContents.once('did-finish-load', ok)); board.on('closed', () => { board = null; }); } await boardReady;
  if (!board.isVisible()) { const a = home().workArea, w = Math.min(660, a.width - 20), h = Math.min(510, a.height - 20), left = anchor.x > a.x + a.width / 2, edge = SIZE[S.look][0] / 2 + 24, x = left ? anchor.x - edge - w : anchor.x + edge; board.setBounds({ x: Math.round(Math.max(a.x + 10, Math.min(a.x + a.width - w - 10, x))), y: Math.round(Math.max(a.y + 10, Math.min(a.y + a.height - h - 10, anchor.y - h / 2))), width: w, height: h }); board.showInactive(); } board.webContents.send('board', { ...view, ps: pieces }); return true; });
ipcMain.handle('boardDo', (e, what, name) => { if (e.senderFrame?.url !== 'von://app/board.html') throw Error('no'); if (what === 'close') board?.hide(); if (what === 'out') say({ out: 1 }); if (what === 'drawn') say({ drawn: 1 }); if (what === 'played' && name) { const five = v => (Array.isArray(v) ? v : []).slice(0, 5).map(x => String(Math.max(-99, Math.min(99, Number(x) || 0)))); say({ played: { inputs: five(name.inputs), weights: five(name.weights), keep: name.keep === true } }); } if (what === 'drew' && Array.isArray(name)) say({ drew: name.slice(0, 150).map(s => ({ c: /^#[0-9a-f]{6}$/.test(s?.c) ? s.c : '#1e2a2e', p: (Array.isArray(s?.p) ? s.p : []).slice(0, 600).map(v => [Number(v?.[0]) || 0, Number(v?.[1]) || 0]) })).filter(s => s.p.length) }); if (what === 'inside') say({ inside: String(name).slice(0, 80) }); if (what === 'excalidraw' && toExcalidraw()) say({ excalidraw: 1 }); });
on('copyLab', () => { clipboard.writeText(fs.readFileSync(path.join(HERE, 'lab-cell.py'), 'utf8')); return true; });
on('pointer', () => { const p = screen.getCursorScreenPoint(), d = home().bounds; return { x: (p.x - d.x) / d.width, y: (p.y - d.y) / d.height }; });
on('unmark', id => { if (id) { marks = marks.filter(m => m.id !== id); paint(); } else wipe(); });
on('read', (data, width, height, grow) => new Promise((ok, no) => { if (!worker) { worker = new Worker(path.join(HERE, 'ocr-worker.js')); worker.on('message', m => { const j = jobs.get(m.id); jobs.delete(m.id); j && (m.error ? j.no(Error(m.error)) : j.ok(m.words)); }); worker.on('error', e => { worker = null; for (const j of jobs.values()) j.no(e); jobs.clear(); }); } const id = ++seq; jobs.set(id, { ok, no }); worker.postMessage({ id, data, width, height, grow }); }));
const KEYS = /^((shift|cmd)\+)?enter$|^(tab|escape|up|down|left|right|pageup|pagedown)$/;
on('act', async (what, v) => { mute = Date.now() + 15000; try { return await act(what, v); } finally { mute = Date.now() + 400; } });
const act = (async (what, v) => {
  if (S.mode === 'show' && what !== 'scroll') throw Error('The setting is "Show me".'); if (!native) throw Error('Clicking is not available on this computer.'); if (!perms().hand) { if (what !== 'scroll') systemPreferences.isTrustedAccessibilityClient(true); throw Error('The Mac has not given permission for this yet. Ask the student to open the menu, Setup, and allow "Click and type".'); }
  if (what === 'click') { const d = home(), p = { x: d.bounds.x + v.x * d.bounds.width, y: d.bounds.y + v.y * d.bounds.height }; if (![p.x, p.y].every(Number.isFinite) || v.x < 0 || v.x > 1 || v.y < 0 || v.y > 1) throw Error('That is outside the screen.'); wipe(); win.setIgnoreMouseEvents(true, { forward: true }); await native.click(p); }
  else if (what === 'scroll') await native.scroll(v === 'up' ? -12 : 12);
  else { if (native.private()) throw Error('A password field has the keyboard. Only the student may type there.'); if (win.isFocused()) { win.blur(); await new Promise(r => setTimeout(r, 120)); } if (what === 'type') await native.type(String(v).slice(0, 4000)); else if (what === 'press' && KEYS.test(v)) native.press(v); else throw Error('That key is not allowed.'); }
});
// ---------- noticing what the student does: where they click, that they type (never what), where the pointer rests ----------
let onHim = false, eyes = null, mute = 0;
on('watch', yes => { clearInterval(eyes); eyes = null; if (!yes) return; let c = native?.counts?.(), rest = { x: 0, y: 0, t: 0, said: true }; eyes = setInterval(() => {
  const p = screen.getCursorScreenPoint(), d = home().bounds, now = Date.now(), here = p.x >= d.x && p.y >= d.y && p.x < d.x + d.width && p.y < d.y + d.height, b = win.getBounds(), him = onHim && p.x >= b.x && p.y >= b.y && p.x < b.x + b.width && p.y < b.y + b.height, at = { x: (p.x - d.x) / d.width, y: (p.y - d.y) / d.height }, n = native?.counts?.();
  if (n && c) { if (n.click !== c.click && here && !him && now > mute) say({ did: { click: at } }); if (n.key !== c.key && !win.isFocused() && now > mute) say({ did: { keys: Math.max(1, n.key - c.key) } }); } c = n;
  if (Math.hypot(p.x - rest.x, p.y - rest.y) > 4) rest = { ...p, t: now, said: false }; else if (!rest.said && now - rest.t > 420) { rest.said = true; if (here && !him) say({ did: { rest: at } }); } }, 40); });
on('open', u => { let x; try { x = new URL(u); } catch { return; } if (x.protocol === 'https:') shell.openExternal(x.href); });
on('esc', yes => { if (yes) globalShortcut.register('Escape', () => say({ esc: 1 })); else globalShortcut.unregister('Escape'); });
// Chromium gives the screen only right after a click. Starting with the shortcut, or walking to another screen, is the student's choice too.
on('gesture', () => win.webContents.executeJavaScript('0', true));
on('relaunch', () => { S.restarted = Date.now(); save(); restart(); }); on('quit', () => app.quit());

app.whenReady().then(() => {
  load(); const ses = session.defaultSession;
  protocol.handle('von', r => { const u = new URL(r.url), f = path.normalize(path.join(HERE, decodeURIComponent(u.pathname))); return u.host === 'app' && f.startsWith(HERE + path.sep) ? net.fetch(pathToFileURL(f).href) : new Response('', { status: 404 }); });
  ses.setPermissionRequestHandler((w, p, ok) => ok(w === win?.webContents && ['media', 'display-capture'].includes(p))); ses.setPermissionCheckHandler((w, p) => w === win?.webContents && p === 'media');
  // the OpenRouter key goes only on this one connection
  ses.webRequest.onBeforeSendHeaders({ urls: ['wss://openrouter.ai/api/alpha/realtime*'] }, (d, ok) => ok({ requestHeaders: badge ? { ...d.requestHeaders, Authorization: 'Bearer ' + badge } : d.requestHeaders }));
  capture = () => ses.setDisplayMediaRequestHandler(async (r, ok) => { try { const s = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } }), id = String(home().id), one = s.find(x => x.display_id === id) || (s.length === 1 && s[0]) || (s.every(x => !x.display_id) && s[screen.getAllDisplays().findIndex(d => String(d.id) === id)]); ok(one ? { video: one } : {}); } catch { ok({}); } }, { useSystemPicker: usePicker }); capture(); // the picker is the Mac's own “choose what to share” box, plan B
  create(); const img = nativeImage.createFromPath(path.join(HERE, 'tray.png')); try { tray = new Tray(img); tray.setToolTip('The Doer'); trayMenu(); } catch {}
  if (mac) Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }])); // copy and paste need this
  globalShortcut.register('CommandOrControl+Shift+Space', () => say({ toggle: 1 })); app.on('activate', () => { win.show(); say({ menu: 1 }); });
});
app.on('will-quit', () => { globalShortcut.unregisterAll(); worker?.terminate(); }); app.on('window-all-closed', () => app.quit());
if (TEST) Object.assign(global, { T: { get win() { return win; }, get over() { return over; }, get board() { return board; }, get marks() { return marks; }, get anchor() { return anchor; }, move: (x, y) => { anchor = { x, y }; place(); }, S: () => S } });

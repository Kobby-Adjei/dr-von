/**
 * Mouse and keyboard on a Mac, through Apple's own functions.
 * Taken from "app/native.js" in saadkamal/opensky, only the Mac part, shortened.
 * Copyright (c) 2026 Saad Kamal and Opensky contributors. MIT License.
 */
const ffi = require('koffi');
const lib = ffi.load('/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices');
const point = ffi.struct('VonPoint', { x: 'double', y: 'double' });
const mouse = lib.func('CGEventCreateMouseEvent', 'void *', ['void *', 'int', point, 'int']);
// Apple silicon reads the first distance from somewhere else than the optional ones after it.
const wheel = lib.func('void *CGEventCreateScrollWheelEvent(void *, int, uint32_t, int32_t, ...)');
const keyboard = lib.func('void *CGEventCreateKeyboardEvent(void *, uint16_t, bool)');
const unicode = lib.func('void CGEventKeyboardSetUnicodeString(void *, unsigned long, const void *)');
const flags = lib.func('void CGEventSetFlags(void *, uint64_t)');
const field = lib.func('void CGEventSetIntegerValueField(void *, int, int64_t)');
const post = lib.func('void CGEventPost(int, void *)'), release = lib.func('void CFRelease(void *)');
const emit = (e, place = 0) => { post(place, e); release(e); };
const KEY = { enter: 36, tab: 48, escape: 53, left: 123, right: 124, down: 125, up: 126, pageup: 116, pagedown: 121 }, MOD = { cmd: [55, 1 << 20], shift: [56, 1 << 17], ctrl: [59, 1 << 18] };
let secure; try { secure = ffi.load('/System/Library/Frameworks/Carbon.framework/Carbon').func('bool IsSecureEventInputEnabled(void)'); } catch {}
const key = (code, down, mask) => { const e = keyboard(null, code, down); flags(e, mask); emit(e); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const press = chord => { const parts = chord.split('+'), last = parts.pop(); let mask = 0; for (const m of parts) { mask |= MOD[m][1]; key(MOD[m][0], true, mask); } try { key(KEY[last], true, mask); key(KEY[last], false, mask); } finally { for (const m of parts.reverse()) { mask &= ~MOD[m][1]; key(MOD[m][0], false, mask); } } };
// How many clicks and key presses there were so far. Only the number: never which key.
let count; try { count = lib.func('uint32_t CGEventSourceCounterForEventType(int, uint32_t)'); } catch {}
module.exports = {
  counts: () => count ? { click: count(0, 1) + count(0, 3), key: count(0, 10) } : null,
  private: () => !!secure?.(), // true while a password field has the keyboard
  async click(p) { emit(mouse(null, 5, p, 0)); await wait(60); for (const type of [1, 2]) { const e = mouse(null, type, p, 0); field(e, 1, 1); emit(e); } },
  async scroll(lines) { for (let i = 0; i < Math.abs(lines); i++) { emit(wheel(null, 1, 1, -Math.sign(lines))); await wait(8); } },
  slide(x, y) { emit(wheel(null, 0, 2, -Math.round(y), 'int32_t', -Math.round(x))); }, // a few dots, as two fingers do
  press,
  async type(text) { for (const part of text.match(/\n|[^\n]{1,8}/gu) || []) { if (part === '\n') press('enter'); else for (const down of [true, false]) { const e = keyboard(null, 0, down); flags(e, 0); unicode(e, part.length, Buffer.from(part, 'utf16le')); emit(e, 1); } await wait(12); } },
};

/**
 * Reads the words in a picture of the screen, on this computer.
 * Engine set-up changed from "app/label-worker.js" in saadkamal/opensky.
 * Copyright (c) 2026 Saad Kamal and Opensky contributors. MIT License.
 */
const { parentPort } = require('node:worker_threads'), { readFileSync } = require('node:fs'), { dirname, join } = require('node:path'), { gunzipSync } = require('node:zlib');
let engine;
const get = () => engine ??= (async () => {
  const { createOCREngine, supportsFastBuild } = await import('tesseract-wasm'), dir = dirname(require.resolve('tesseract-wasm'));
  const e = await createOCREngine({ wasmBinary: readFileSync(join(dir, supportsFastBuild() ? 'tesseract-core.wasm' : 'tesseract-core-fallback.wasm')) });
  e.loadModel(gunzipSync(readFileSync(require.resolve('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz')))); e.setVariable('tessedit_pageseg_mode', '11'); return e;
})();
// Grey, dark text on light, and big enough to read.
function prepare({ data, width: w, height: h, grow }) {
  const g = new Uint8Array(w * h); let sum = 0; for (let i = 0; i < g.length; i++) sum += g[i] = (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10; const dark = sum / g.length < 110;
  const W = w * grow, H = h * grow, out = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = (x + .5) / grow - .5, Y = (y + .5) / grow - .5, x0 = Math.max(0, Math.floor(X)), y0 = Math.max(0, Math.floor(Y)), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), fx = Math.max(0, X - x0), fy = Math.max(0, Y - y0); let v = (g[y0 * w + x0] * (1 - fx) + g[y0 * w + x1] * fx) * (1 - fy) + (g[y1 * w + x0] * (1 - fx) + g[y1 * w + x1] * fx) * fy; if (dark) v = 255 - v; const k = (y * W + x) * 4; out[k] = out[k + 1] = out[k + 2] = v; }
  return { data: out, width: W, height: H };
}
let queue = Promise.resolve();
parentPort.on('message', job => { queue = queue.then(async () => { let words = [], error; try { const e = await get(); e.loadImage(prepare(job)); words = e.getTextBoxes('word').map(({ text, rect: r }) => ({ text, x: r.left / job.grow, y: r.top / job.grow, w: (r.right - r.left) / job.grow, h: (r.bottom - r.top) / job.grow })); e.clearImage(); } catch (x) { error = x.message; } parentPort.postMessage({ id: job.id, words, error }); }); });

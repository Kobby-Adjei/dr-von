/**
 * Microphone -> 16-bit sound blocks.
 * Changed from "audio-processing.ts" in google-gemini/live-api-web-console.
 * Copyright 2024 Google LLC. Licensed under the Apache License, Version 2.0.
 * Changes: plain JavaScript, 40 ms blocks, values are clamped, reports loudness.
 */
registerProcessor('mic', class extends AudioWorkletProcessor {
  buffer = new Int16Array(640); at = 0; sum = 0;
  process(inputs) {
    const x = inputs[0][0]; if (!x) return true;
    for (const v of x) {
      this.sum += v * v; this.buffer[this.at++] = Math.max(-1, Math.min(1, v)) * 32767;
      if (this.at === this.buffer.length) { const b = this.buffer.slice().buffer; this.port.postMessage({ b, loud: Math.sqrt(this.sum / this.at) }, [b]); this.at = 0; this.sum = 0; }
    }
    return true;
  }
});

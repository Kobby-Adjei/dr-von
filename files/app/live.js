/**
 * The live conversation with Gemini.
 * The message shapes, the resume and the renewal rules follow "app/gemini-wire.js" and "app/gemini.js" in saadkamal/opensky.
 * Copyright (c) 2026 Saad Kamal and Opensky contributors. MIT License.
 * Changes: runs in the browser, speaks aloud, several teaching tools instead of one desktop tool.
 */
(() => {
  const URL_ = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=';
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  // $ per million tokens, Gemini 4 Live list prices as used by two open-source projects. Only for the rough cost on screen.
  const IN = { TEXT: .75, IMAGE: 1, VIDEO: 1, AUDIO: 3 }, OUT = { TEXT: 4.5, AUDIO: 12 };
  // Never show Google's raw text: it can quote private details.
  const why = (code, r) => /api.?key|unauthenticated|permission/i.test(r) ? 'Google did not accept the key. Check it in Setup.' : /quota|rate.?limit|exhausted|billing|credit/i.test(r) ? 'The Google account reached its limit. Wait a little, or check billing in Google AI Studio.' : /not found|not supported|model/i.test(r) ? 'This key cannot use that voice model. Pick the other one in Setup.' : 'The connection to Google dropped.';
  window.Bytes = { b64, un64 };
  window.Live = class {
    constructor(o) { Object.assign(this, o); this.handle = null; this.tries = 0; this.cost = 0; this.cancelled = new Set(); this.open = false; this.upAt = 0; this.seenTypes = new Set(); this.proactive = /gemini-4-live/.test(this.model) && !this.plain; }
    connect() {
      return new Promise((ok, no) => {
        const ws = this.ws = new WebSocket(URL_ + encodeURIComponent(this.key)), mine = () => ws === this.ws && !this.closed; let ready = false;
        const late = setTimeout(() => { if (!ready && mine()) { this.ws = null; ws.close(); no(Error('Google did not answer in time. Check your internet and try again.')); } }, 15000);
        ws.onopen = () => ws.send(JSON.stringify({ setup: {
          model: 'models/' + this.model,
          generationConfig: { responseModalities: ['AUDIO'], mediaResolution: 'MEDIA_RESOLUTION_HIGH', speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.voice } } } },
          systemInstruction: { parts: [{ text: this.prompt() }] }, inputAudioTranscription: {}, outputAudioTranscription: {},
          ...(this.proactive && { proactivity: { proactiveAudio: true, proactiveVideo: true } }), /* he may speak up by himself when the screen changes */ contextWindowCompression: { slidingWindow: {} }, sessionResumption: this.handle ? { handle: this.handle } : {}, tools: [{ functionDeclarations: this.tools }] } }));
        ws.onmessage = async m => {
          let e; try { e = JSON.parse(typeof m.data === 'string' ? m.data : await m.data.text()); } catch { return; } if (!mine()) return;
          if (e.setupComplete) { ready = this.open = true; this.upAt = Date.now(); clearTimeout(late); ok(); return; } this.read(e);
        };
        ws.onclose = e => { clearTimeout(late); if (!mine()) return; this.open = false; this.log(`closed ${e.code} ${/^[a-z_]{1,40}$/.test(e.reason || '') ? e.reason : ''}`); const msg = why(e.code, e.reason || ''); if (!ready && this.proactive && !/key|limit/i.test(msg)) { this.proactive = false; return this.connect().then(ok, no); } /* not for this account: my own watching still works */ if (!ready) return no(Error(msg)); /key|limit|model/i.test(msg) ? this.fail(msg) : this.again(msg); };
      });
    }
    async again(msg) { // carry on the same conversation after a drop, at most three times in a row
      if (this.closed || this.busy) return; this.busy = true; let last = msg; if (Date.now() - this.upAt > 20000) this.tries = 0; /* a line that drops right after it opens counts as a failure, or this never ends */
      while (!this.closed && this.tries < 3) { this.tries++; this.onState('reconnecting'); await new Promise(r => setTimeout(r, 400 * 2 ** this.tries)); try { await this.connect(); this.busy = false; this.onState('live'); return; } catch (e) { last = e.message; if (this.handle) this.handle = null; } }
      this.busy = false; if (!this.closed) this.fail(last);
    }
    log(t) { this.onLog?.(t); }
    saw(t) { if (this.seenTypes.has(t)) return; this.seenTypes.add(t); this.log('first ' + t); } // only the kind of message, never what is in it
    nudge(t) { return this.text(t); }
    fail(m) { this.close(); this.onFail(m); }
    send(o) { if (this.ws?.readyState !== 1 || !this.open) return false; if (this.ws.bufferedAmount > 2e6) { this.fail('Your internet is too slow for live video right now.'); return false; } this.ws.send(JSON.stringify(o)); return true; }
    audio(u) { return this.send({ realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000', data: b64(u) } } }); }
    hush() { this.send({ realtimeInput: { audioStreamEnd: true } }); }
    image(data) { return this.send({ realtimeInput: { video: { mimeType: 'image/jpeg', data } } }); }
    text(t) { return this.send({ clientContent: { turns: [{ role: 'user', parts: [{ text: t }] }], turnComplete: true } }); }
    async read(e) {
      for (const k in e) this.saw(k); const c = e.serverContent, r = e.sessionResumptionUpdate; if (r) this.handle = r.resumable ? r.newHandle : this.handle;
      if (e.usageMetadata) { const u = e.usageMetadata, add = (l, p) => (l || []).forEach(d => this.cost += d.tokenCount * (p[d.modality] ?? p.TEXT) / 1e6); add(u.promptTokensDetails, IN); add(u.responseTokensDetails, OUT); this.onCost(this.cost); }
      if (c?.interrupted) this.onCut();
      if (c?.inputTranscription?.text) this.onHeard(c.inputTranscription.text);
      for (const p of c?.modelTurn?.parts || []) if (p.inlineData?.data && /audio/.test(p.inlineData.mimeType || 'audio')) this.onAudio(un64(p.inlineData.data));
      if (c?.outputTranscription?.text) this.onSaid(c.outputTranscription.text);
      if (c?.turnComplete) { this.onTurn(); if (this.renew) this.swap(); }
      for (const id of e.toolCallCancellation?.ids || []) this.cancelled.add(id);
      if (e.goAway) { this.renew = true; setTimeout(() => this.renew && this.swap(), 4000); }
      if (e.toolCall?.functionCalls) for (const f of e.toolCall.functionCalls) { let out; try { out = await this.onTool(f.name, f.args || {}, () => this.cancelled.has(f.id) || this.closed); } catch (x) { out = 'That did not work: ' + x.message; } if (!this.cancelled.has(f.id)) this.send({ toolResponse: { functionResponses: [{ id: f.id, name: f.name, response: { output: String(out) } }] } }); }
    }
    swap() { this.renew = false; if (this.closed) return; const old = this.ws; this.ws = null; this.open = false; old?.close(); this.again('The connection to Google dropped.'); }
    close() { this.closed = true; this.open = false; const w = this.ws; this.ws = null; w?.close(); }
  };
})();

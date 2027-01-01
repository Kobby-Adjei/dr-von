/**
 * The same live conversation, but through OpenRouter's realtime connection (an early version, they say it can change).
 * Written from https://openrouter.ai/docs/guides/overview/multimodal/realtime
 */
(() => {
  const { b64, un64 } = Bytes;
  // Reason codes from OpenRouter -> plain words. stop: trying again cannot help.
  const why = r => /budget|insufficient|402/.test(r) ? { m: 'Your OpenRouter credit ran out. Add credit, then press Start.', stop: 1 } : /access_revoked/.test(r) ? { m: 'OpenRouter does not allow live voice with this key. Check the key and your workspace rules.', stop: 1 } : /rate_limited/.test(r) ? { m: 'OpenRouter says too many tries. Wait a minute, then press Start.', stop: 1 } : /client_frame_rejected/.test(r) ? { m: 'OpenRouter refused a message from The Doer. Its live voice may have changed.', stop: 1 } : { m: 'The connection to OpenRouter dropped.' };
  const lower = s => s && Object.fromEntries(Object.entries(s).map(([k, v]) => [k, k === 'type' && typeof v === 'string' ? v.toLowerCase() : v && typeof v === 'object' && !Array.isArray(v) ? lower(v) : v]));
  // The app itself adds the key to this one connection (see main.js). Checks run there too.
  const badge = key => von.badge(key); window.checkOpenRouter = key => von.checkKey('openrouter', key);
  window.OpenRouterLive = class extends Live {
    proactive = false; spent = 0; now = 0; queue = Promise.resolve(); heard = [];
    async connect() {
      await badge(this.key);
      try { await new Promise((ok, no) => {
        const ws = this.ws = new WebSocket('wss://openrouter.ai/api/alpha/realtime?model=' + encodeURIComponent('google/' + this.model)), mine = () => ws === this.ws && !this.closed; let ready = false, last = '', late;
        const drop = m => { clearTimeout(late); this.ws = null; this.open = false; ws.close(); no(Error(m)); }; late = setTimeout(() => { if (!ready && mine()) drop('OpenRouter did not answer in time. Check your internet and try again.'); }, 15000);
        const begin = () => { if (ready || !mine()) return; ready = this.open = true; this.upAt = Date.now(); clearTimeout(late); this.spent += this.now; this.now = 0; ok(); };
        ws.onopen = () => { ws.send(JSON.stringify({ type: 'session.update', session: { type: 'realtime', instructions: this.prompt(), output_modalities: ['audio'], tool_choice: 'auto',
          tools: this.tools.map(t => ({ type: 'function', name: t.name, description: t.description, parameters: lower(t.parameters) || { type: 'object', properties: {} } })),
          audio: { input: { format: { type: 'audio/pcm', rate: 24000 }, turn_detection: { type: 'server_vad' }, transcription: {} }, output: { format: { type: 'audio/pcm', rate: 24000 }, voice: this.voice } } } })); setTimeout(() => ws.readyState === 1 && begin(), 4000); /* some models do not confirm the settings */ };
        ws.onmessage = async m => {
          let e; try { e = JSON.parse(typeof m.data === 'string' ? m.data : await m.data.text()); } catch { return; } if (!mine()) return;
          if (e.type === 'error') { last = e.error?.code || ''; const code = String(last || 'unknown').replace(/[^a-z_]/g, '').slice(0, 40); this.log(`error ${code} ${ready ? 'in class' : 'at setup'} ${String(e.error?.param || '').replace(/[^\w.]/g, '').slice(0, 60)}`); if (ready && code !== 'session_option_ignored') this.onTrouble?.(code); if (ready && (e.error?.event_id === 'picture' || /video/.test(e.error?.param || e.error?.message || ''))) this.onBlind?.(String(last || 'refused').replace(/[^a-z_]/g, '').slice(0, 40)); if (!ready && last !== 'session_option_ignored') drop(/budget|rate_limited|access/.test(last) ? why(last).m : 'OpenRouter could not set up the class (' + String(last).replace(/[^a-z_]/g, '').slice(0, 40) + ').'); return; }
          if (!ready && e.type === 'session.updated') { begin(); return; }
          this.read(e);
        };
        ws.onclose = async e => { clearTimeout(late); if (!mine()) return; this.open = false; this.log(`closed ${e.code} ${String(e.reason || '').replace(/[^a-z_]/g, '').slice(0, 40)}`); const w = why(e.reason || last);
          if (ready) return w.stop ? this.fail(w.m) : this.again(w.m);
          if (w.stop) return no(Error(w.m)); const c = await checkOpenRouter(this.key); no(Error(c.bad || (c.models.includes('google/' + this.model) ? 'OpenRouter refused the class. Most often the credit is too low: a live class needs about $1 or more in your account.' : 'This key cannot use that voice model. Pick the other one in Setup.'))); };
      }); } finally { await badge(null).catch(() => {}); }
      if (this.met) this.text('(The line dropped for a moment and you lost the conversation. Do not greet again. Carry on with the same part.' + (this.heard.length ? ' The student last said: ' + this.heard.slice(-6).join(' / ') : '') + ')'); this.met = true;
    }
    nudge(t) { return this.send({ type: 'response.create', response: { instructions: t } }); } // the other documented way to start a turn
    audio(u) { return this.send({ type: 'input_audio_buffer.append', audio: b64(u) }); }
    hush() { this.audio(new Uint8Array(48000)); } // one second of quiet, so he knows you finished
    image(d) { return this.send({ type: 'input_video_buffer.append', event_id: 'picture', video: d }); }
    text(t) { return this.send({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: t }] } }) && this.send({ type: 'response.create' }); }
    read(e) {
      this.saw(e.type); switch (e.type) {
        case 'response.output_audio.delta': if (e.delta) this.onAudio(un64(e.delta)); break;
        case 'response.output_audio_transcript.delta': if (e.delta) this.onSaid(e.delta); break;
        case 'input_audio_buffer.speech_started': this.onCut(); break;
        case 'conversation.item.input_audio_transcription.completed': if (e.transcript?.trim()) { this.onHeard(e.transcript); this.heard.push(e.transcript.trim().slice(0, 200)); this.heard = this.heard.slice(-6); } break;
        case 'response.done': if (e.response?.status === 'cancelled') this.onCut(); this.onTurn(); break;
        case 'openrouter.session.cost': if (e.cost_dollars >= 0) { this.now = +e.cost_dollars; this.onCost(this.spent + this.now); } break;
        case 'response.function_call_arguments.done': { const ws = this.ws, gone = () => this.closed || ws !== this.ws;
          this.queue = this.queue.then(async () => { if (gone()) return; let out; try { out = await this.onTool(e.name, JSON.parse(e.arguments || '{}'), gone); } catch (x) { out = 'That did not work: ' + x.message; } if (!gone()) this.send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: e.call_id, output: JSON.stringify({ output: String(out) }) } }); }); } break;
      }
    }
  };
})();

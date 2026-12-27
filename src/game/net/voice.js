// ---------------------------------------------------------------------------
// Talking to the others. Voices do not go through the room: every two riders
// have a line of their own, so the host's computer, which already runs the race,
// has nothing to do with them. The room only carries the introductions ('vox')
// and who is speaking ('talk'). Nobody's microphone is touched until they turn it
// on, and then it is silent except while the key is held.
//
// Both sides may call at the same moment. Then the one with the lower seat stands
// by their offer and the other gives way. `me` and `you` name the two ends of
// a line, so nothing said about an old line is taken for the new one.
// ---------------------------------------------------------------------------
import { ICE } from './peer.js';

const AGAIN = 15000; // ms before a line that could not be made is tried again
const some = () => Math.random().toString(36).slice(2, 10);
// ready to say with one key. Only the number travels, so nobody can send anything else
export const CRIES = ['BEHIND YOU', 'WAIT FOR ME', 'NICE SHOT', 'GOT YOU', 'SORRY', 'GOOD RACE'];
const PAUSE = 1200;

const all = new WeakMap();
export const voiceOf = (link) => { if (!all.has(link)) all.set(link, new Voice(link)); return all.get(link); };

class Voice {
  constructor(link) {
    this.link = link; this.state = 'off'; // 'off' | 'asking' | 'on' | 'denied' | 'none' | 'page'
    this.mic = null; this.held = false; this.peers = new Map(); this.failed = new Map(); this.talking = new Set(); this.ears = new Set(); this.said = 0; this.last = new Map(); this.id = link.id; this.dead = false;
    link.on('vox', (m) => this.hear(m)); link.on('gone', (m) => { this.drop(m.id); this.failed.delete(m.id); this.last.delete(m.id); this.talking.delete(m.id); this.tell(); });
    link.on('talk', (m) => { if (m.on === true) this.talking.add(m.from); else this.talking.delete(m.from); this.tell(); });
    link.on('cry', (m) => { const t = performance.now(); if (!(m.i in CRIES) || !Number.isInteger(m.i) || t - (this.last.get(m.from) ?? -1e9) < PAUSE * 0.6) return; this.last.set(m.from, t); this.tell({ from: m.from, i: m.i }); });
    link.on('you', () => { this.reset(); this.meet(); }); link.on('room', () => this.meet()); link.on('end', () => this.end());
  }
  on(f) { this.ears.add(f); return () => this.ears.delete(f); }
  tell(cry = null) { for (const f of [...this.ears]) f(cry); }

  // ---- ready messages
  cry(i) { const t = performance.now(); if (!(i in CRIES) || t - this.said < PAUSE || this.link.state !== 'on') return false; this.said = t; this.link.send('cry', { i }); this.tell({ from: this.link.id, i }); return true; }

  // ---- the microphone
  async open() {
    if (this.mic || this.state === 'asking' || this.dead) return; if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection !== 'function') { this.state = 'page'; this.tell(); return; } // browsers give no microphone to a page that came over plain http
    this.state = 'asking'; this.tell();
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (this.dead) { mic.getTracks().forEach((t) => t.stop()); return; }
      this.mic = mic; const [t] = mic.getAudioTracks(); t.enabled = false; t.onended = () => { this.shut(); this.state = 'none'; this.tell(); }; this.state = 'on'; for (const p of this.peers.values()) p.speak(mic); this.meet();
    } catch (e) { this.state = /NotAllowed|Security/.test(e?.name) ? 'denied' : 'none'; } this.tell();
  }
  shut() { this.talk(false); this.mic?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); this.mic = null; for (const p of this.peers.values()) p.hush(); this.state = 'off'; this.tell(); }
  talk(on) {
    if (!this.mic || on === this.held) return; this.held = on; // it is turned on with a button, never by the key: the browser's question must not come up at 200 km/h
   
    this.mic.getAudioTracks()[0].enabled = on; if (on) this.meet(); this.link.send('talk', { on }); this.tell();
  }
  get speaking() { return this.held && this.state === 'on'; }

  // ---- the lines
  meet() { // whoever has a microphone calls; the others only pick up
    if (!this.mic || this.link.state !== 'on') return; const now = performance.now();
    for (const { id } of this.link.riders) if (id !== this.link.id && !this.peers.has(id) && now - (this.failed.get(id) ?? -1e9) > AGAIN) this.line(id);
  }
  line(id) { const p = new Peer(this, id); this.peers.set(id, p); if (this.mic) p.speak(this.mic); return p; }
  drop(id) { this.peers.get(id)?.close(); this.peers.delete(id); }
  lost(id) { this.drop(id); this.failed.set(id, performance.now()); this.tell(); }
  hear(m) {
    if (this.dead || typeof m.me !== 'string' || typeof RTCPeerConnection !== 'function') return; let p = this.peers.get(m.from);
    if (p && m.you && m.you !== p.me) return; // about a line that is no more
    if (p?.far && p.far !== m.me) { this.drop(m.from); p = null; } // they began anew
    if (!p) { if (m.d?.type !== 'offer') return; p = this.line(m.from); } p.far = m.me; p.hear(m);
  }
  // who has no direct way to us, as far as we know
  get cut() { return [...this.failed.keys()].filter((id) => this.peers.get(id)?.pc.connectionState !== 'connected' && this.link.rider(id)); }
  reset() { for (const id of [...this.peers.keys()]) this.drop(id); this.failed.clear(); this.talking.clear(); }
  end() { if (this.dead) return; this.shut(); this.dead = true; this.reset(); this.ears.clear(); }
}

class Peer {
  constructor(voice, id) {
    this.v = voice; this.id = id; this.me = some(); this.far = null; this.busy = false; this.skip = false; this.queue = Promise.resolve(); this.sender = null; this.out = null;
    const pc = (this.pc = new RTCPeerConnection(ICE));
    pc.onnegotiationneeded = async () => { try { this.busy = true; await pc.setLocalDescription(); this.say({ d: pc.localDescription }); } catch { /* closed meanwhile */ } finally { this.busy = false; } };
    pc.onicecandidate = ({ candidate: c }) => { if (c) this.say({ c: c.toJSON() }); };
    pc.ontrack = ({ track }) => { const a = (this.out ||= new Audio()); a.autoplay = true; a.srcObject = new MediaStream([track]); this.play(); };
    pc.onconnectionstatechange = () => { const s = pc.connectionState; if (s === 'failed') voice.lost(id); else { if (s === 'connected') { voice.failed.delete(id); clearTimeout(this.late); } voice.tell(); } };
    this.late = setTimeout(() => { if (pc.connectionState !== 'connected') voice.lost(id); }, 20000);
  }
  // a page may not make a sound before somebody has touched it
  play() { this.out?.play().catch(() => { const go = () => { window.removeEventListener('pointerdown', go); window.removeEventListener('keydown', go); this.out?.play().catch(() => {}); }; window.addEventListener('pointerdown', go); window.addEventListener('keydown', go); }); }
  say(m) { this.v.link.send('vox', { me: this.me, ...(this.far && { you: this.far }), ...m }, this.id); }
  speak(mic) { const [t] = mic.getAudioTracks(); if (this.sender) this.sender.replaceTrack(t).catch(() => {}); else this.sender = this.pc.addTrack(t, mic); }
  hush() { this.sender?.replaceTrack(null).catch(() => {}); }
  hear(m) { this.queue = this.queue.then(() => this.take(m)).catch(() => {}); }
  async take({ d, c }) {
    const pc = this.pc; if (pc.signalingState === 'closed') return;
    if (d) {
      const clash = d.type === 'offer' && (this.busy || pc.signalingState !== 'stable'); this.skip = clash && this.v.link.id < this.id; if (this.skip) return;
      await pc.setRemoteDescription(d); if (d.type === 'offer') { await pc.setLocalDescription(); this.say({ d: pc.localDescription }); }
    } else if (c) try { await pc.addIceCandidate(c); } catch (e) { if (!this.skip) throw e; }
  }
  close() { clearTimeout(this.late); this.pc.onconnectionstatechange = this.pc.onnegotiationneeded = this.pc.onicecandidate = this.pc.ontrack = null; this.pc.close(); if (this.out) { this.out.srcObject = null; this.out = null; } }
}

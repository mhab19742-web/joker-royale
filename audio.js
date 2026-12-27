/* all sound is synthesized with WebAudio - no audio files, no licensing issues */
const Sfx = {
  ctx: null, master: null, noise: null, muted: false,
  init(){
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    const len = Math.floor(this.ctx.sampleRate * 0.5);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
  },
  resume(){ if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  setMuted(m){
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  },
  env(node, gain, attack, decay){
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    node.connect(g); g.connect(this.master);
    return t + attack + decay;
  },
  burst(dur, gain, filterFreq, type){
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = type || 'lowpass';
    f.frequency.value = filterFreq;
    src.connect(f);
    const end = this.env(f, gain, 0.004, dur);
    src.start();
    src.stop(end + 0.02);
  },
  tone(freq, dur, gain, type, slideTo){
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + dur);
    const end = this.env(o, gain, 0.006, dur);
    o.start();
    o.stop(end + 0.02);
  },
  shot(kind){
    if (!this.ctx) return;
    if (kind === 'pistol'){ this.burst(0.10, 0.45, 2200); this.tone(220, 0.06, 0.18, 'square', 90); }
    else if (kind === 'smg'){ this.burst(0.06, 0.32, 3000); this.tone(300, 0.04, 0.12, 'square', 140); }
    else if (kind === 'sniper'){ this.burst(0.30, 0.55, 1400); this.tone(120, 0.22, 0.28, 'sawtooth', 45); }
    else if (kind === 'shotgun'){ this.burst(0.26, 0.55, 900); this.tone(90, 0.16, 0.25, 'square', 40); }
    else if (kind === 'pistolAuto'){ this.burst(0.07, 0.34, 2600); this.tone(260, 0.05, 0.14, 'square', 110); }
    else if (kind === 'ar'){ this.burst(0.12, 0.48, 1800); this.tone(180, 0.09, 0.22, 'sawtooth', 70); }
    else if (kind === 'dmr'){ this.burst(0.20, 0.5, 1500); this.tone(140, 0.14, 0.24, 'square', 55); }
    else if (kind === 'lmg'){ this.burst(0.16, 0.52, 1200); this.tone(110, 0.11, 0.26, 'sawtooth', 48); }
  },
  hit(){ if (!this.ctx) return; this.burst(0.06, 0.3, 4200, 'bandpass'); this.tone(660, 0.05, 0.12, 'sine', 400); },
  hurt(){ if (!this.ctx) return; this.burst(0.18, 0.4, 700); this.tone(160, 0.12, 0.2, 'sawtooth', 70); },
  pickup(){ if (!this.ctx) return; this.tone(520, 0.07, 0.16, 'triangle', 880); this.tone(880, 0.08, 0.12, 'triangle', 1180); },
  reload(){ if (!this.ctx) return; this.burst(0.05, 0.2, 1800); setTimeout(()=>{ this.burst(0.05, 0.22, 2600); }, 220); },
  empty(){ if (!this.ctx) return; this.burst(0.03, 0.15, 5200, 'highpass'); },
  click(){ if (!this.ctx) return; this.tone(700, 0.03, 0.10, 'square', 500); },
  win(){
    if (!this.ctx) return;
    [523,659,784,1046].forEach((f,i)=> setTimeout(()=> this.tone(f, 0.22, 0.20, 'triangle'), i*130));
  },
  lose(){
    if (!this.ctx) return;
    [440,392,330,262].forEach((f,i)=> setTimeout(()=> this.tone(f, 0.26, 0.18, 'triangle'), i*140));
  },
  zone(){
    if (!this.ctx) return;
    this.tone(300, 0.30, 0.16, 'sine', 220);
    setTimeout(()=> this.tone(260, 0.30, 0.14, 'sine', 190), 180);
  }
};

// Ambient sound, made in the browser with the Web Audio API (no sound files, so no licences to
// track): wind over the veld, a low drone, distant birds, and soft interface sounds. Off until the
// viewer turns it on (D19); browsers only allow audio after a click anyway.
let ac, master, ambGain, drumGain, birdTimer = 0, drumTimer = 0, on = false, battle = false;

function noiseBuffer(seconds = 4) {
  const b = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } // brown-ish noise
  return b;
}

function build() {
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
  ambGain = ac.createGain(); ambGain.gain.value = 0.9; ambGain.connect(master);
  // wind: noise through a slowly wandering band-pass
  const wind = ac.createBufferSource(); wind.buffer = noiseBuffer(6); wind.loop = true;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.7;
  const wg = ac.createGain(); wg.gain.value = 0.22;
  const lfo = ac.createOscillator(); lfo.frequency.value = 0.07; const lfoAmt = ac.createGain(); lfoAmt.gain.value = 260;
  lfo.connect(lfoAmt).connect(bp.frequency);
  const lfo2 = ac.createOscillator(); lfo2.frequency.value = 0.11; const lfo2Amt = ac.createGain(); lfo2Amt.gain.value = 0.1;
  lfo2.connect(lfo2Amt).connect(wg.gain);
  wind.connect(bp).connect(wg).connect(ambGain);
  wind.start(); lfo.start(); lfo2.start();
  // drone: two soft, slightly detuned low tones
  for (const [f, g] of [[55, 0.035], [82.6, 0.022]]) {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const og = ac.createGain(); og.gain.value = g; o.connect(og).connect(ambGain); o.start();
  }
  // distant drums for the battlefield view
  drumGain = ac.createGain(); drumGain.gain.value = 0; drumGain.connect(master);
}

function bird() {
  if (!on) return;
  const t0 = ac.currentTime, n = 2 + Math.floor(Math.random() * 3), base = 2400 + Math.random() * 1600;
  for (let i = 0; i < n; i++) {
    const o = ac.createOscillator(), g = ac.createGain(), t = t0 + i * 0.13;
    o.type = 'sine'; o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.3), t + 0.08);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.018, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    o.connect(g).connect(ambGain); o.start(t); o.stop(t + 0.12);
  }
  birdTimer = setTimeout(bird, 7000 + Math.random() * 14000);
}

function drum() {
  if (!on || !battle) return;
  const t0 = ac.currentTime;
  for (const [dt, v] of [[0, 1], [0.42, 0.6], [0.84, 0.8]]) {
    const o = ac.createOscillator(), g = ac.createGain(), t = t0 + dt;
    o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.35);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16 * v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g).connect(drumGain); o.start(t); o.stop(t + 0.5);
  }
  drumTimer = setTimeout(drum, 2600 + Math.random() * 1200);
}

export function isOn() { return on; }

export function setOn(v) {
  on = v;
  if (v) {
    if (!ac) build();
    ac.resume();
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.linearRampToValueAtTime(0.55, ac.currentTime + 1.5);
    clearTimeout(birdTimer); birdTimer = setTimeout(bird, 2500);
    if (battle) { clearTimeout(drumTimer); drum(); }
  } else if (ac) {
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.linearRampToValueAtTime(0, ac.currentTime + 0.6);
    clearTimeout(birdTimer); clearTimeout(drumTimer);
    setTimeout(() => { if (!on) ac.suspend(); }, 700);
  }
}

/** Distant drums while the battlefield view is open. */
export function battleMood(v) {
  battle = v;
  if (!ac || !on) return;
  drumGain.gain.linearRampToValueAtTime(v ? 0.9 : 0, ac.currentTime + 1.2);
  clearTimeout(drumTimer);
  if (v) drum();
}

/** Short interface sounds: 'open', 'close', 'select', 'phase'. */
export function sfx(name) {
  if (!on || !ac) return;
  const t = ac.currentTime;
  if (name === 'open' || name === 'phase') { // parchment swish
    const s = ac.createBufferSource(); s.buffer = noiseBuffer(0.4);
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = name === 'phase' ? 1800 : 1100;
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    s.connect(hp).connect(g).connect(master); s.start(t); s.stop(t + 0.4);
  }
  if (name === 'open' || name === 'select') { // soft low knock
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(name === 'select' ? 330 : 140, t); o.frequency.exponentialRampToValueAtTime(name === 'select' ? 220 : 70, t + 0.18);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.25);
  }
  if (name === 'close') {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.12);
    g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.16);
  }
}

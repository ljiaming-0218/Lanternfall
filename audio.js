// Lanternfall procedural audio — zero audio assets.
// All SFX are synthesized with Web Audio: filtered noise, resonant
// partials and a generated impulse reverb for the underwater feel.
// Ambient = deep-water pressure loop + sparse foghorn; the lowpass
// cutoff follows the Lantern Light tier, BLAZING adds flame crackle.

let ctx = null;
let master = null;      // -> destination
let sfxBus = null;      // dry + reverb send
let ambBus = null;
let ambFilter = null;
let enabled = true;
let started = false;
let noiseBuf = null;
let crackleTimer = null;
let hornTimer = null;
let tier = "lit";

const vary = () => 1 + (Math.random() * 0.16 - 0.08); // ±8% pitch

function ensure() {
  if (!enabled) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);

      // Underwater colour: gentle lowpass on everything.
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 5200; lp.Q.value = 0.4;
      lp.connect(master);

      sfxBus = ctx.createGain(); sfxBus.gain.value = 1;
      sfxBus.connect(lp);
      // Generated impulse reverb (decaying noise, ~1.6s).
      const verb = ctx.createConvolver();
      const len = Math.floor(ctx.sampleRate * 1.6);
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
      }
      verb.buffer = ir;
      const wet = ctx.createGain(); wet.gain.value = 0.35;
      sfxBus.connect(verb).connect(wet).connect(lp);

      ambFilter = ctx.createBiquadFilter();
      ambFilter.type = "lowpass"; ambFilter.frequency.value = 420;
      ambBus = ctx.createGain(); ambBus.gain.value = 0;
      ambFilter.connect(ambBus).connect(master);

      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const nd = noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < nd.length; i++) { // pinkish noise
        const w = Math.random() * 2 - 1;
        last = last * 0.94 + w * 0.06;
        nd[i] = last * 3.2;
      }
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  } catch { return null; }
}

function env(gainNode, t0, peak, dur, attack = 0.005) {
  gainNode.gain.setValueAtTime(0.0001, t0);
  gainNode.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + attack);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
}

function tone({ freq, freqEnd, dur = 0.2, type = "sine", gain = 0.08, delay = 0, dest = null }) {
  const c = ensure(); if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq * vary(), t0);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd * vary(), t0 + dur);
  env(g, t0, gain, dur);
  osc.connect(g).connect(dest || sfxBus);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.2, gain = 0.06, type = "bandpass", freq = 1200, freqEnd, q = 0.8, delay = 0, dest = null }) {
  const c = ensure(); if (!c) return;
  const t0 = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = noiseBuf; src.loop = true;
  src.playbackRate.value = vary();
  const f = c.createBiquadFilter();
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq * vary(), t0);
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
  const g = c.createGain();
  env(g, t0, gain, dur, 0.01);
  src.connect(f).connect(g).connect(dest || sfxBus);
  src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05);
}

/* ------------------------------------------------------------------ SFX */
export const sfx = {
  // Paper/card whoosh: swept bandpass noise.
  play() { noise({ dur: 0.16, gain: 0.05, freq: 900, freqEnd: 2600, q: 1.1 }); },
  select() { noise({ dur: 0.09, gain: 0.028, freq: 1400, freqEnd: 2200, q: 1.4 }); },
  // Low thud: pitch-dropping sine + muffled noise.
  hit() {
    tone({ freq: 150, freqEnd: 52, dur: 0.22, gain: 0.16 });
    noise({ dur: 0.12, gain: 0.07, type: "lowpass", freq: 500 });
  },
  hurt() {
    tone({ freq: 110, freqEnd: 44, dur: 0.3, gain: 0.18 });
    noise({ dur: 0.18, gain: 0.08, type: "lowpass", freq: 380 });
  },
  // Brass resonance: inharmonic partials, long ring.
  block() {
    [392, 587, 941, 1320].forEach((f, i) =>
      tone({ freq: f, dur: 0.55 - i * 0.08, gain: 0.045 / (i + 1) }));
    noise({ dur: 0.05, gain: 0.03, type: "highpass", freq: 3000 });
  },
  // Brine sizzle: highpassed noise fizz.
  brine() { noise({ dur: 0.4, gain: 0.035, type: "highpass", freq: 4200, q: 0.5 }); },
  // Glow-mark chime.
  mark() {
    tone({ freq: 1568, dur: 0.5, gain: 0.05 });
    tone({ freq: 2093, dur: 0.42, gain: 0.035, delay: 0.05 });
    tone({ freq: 3136, dur: 0.3, gain: 0.018, delay: 0.1 });
  },
  // Dial lamp: mechanical click + ratchet.
  dial() {
    noise({ dur: 0.03, gain: 0.09, type: "highpass", freq: 2400 });
    noise({ dur: 0.03, gain: 0.07, type: "highpass", freq: 2000, delay: 0.055 });
    tone({ freq: 740, freqEnd: 520, dur: 0.09, type: "triangle", gain: 0.04, delay: 0.02 });
  },
  // Burn: flame whoosh + crackle pops.
  burn() {
    noise({ dur: 0.7, gain: 0.09, type: "lowpass", freq: 1600, freqEnd: 300 });
    for (let i = 0; i < 9; i++)
      noise({ dur: 0.03, gain: 0.05, type: "bandpass", freq: 1800 + Math.random() * 2200, q: 2, delay: Math.random() * 0.55 });
    tone({ freq: 196, freqEnd: 392, dur: 0.45, type: "triangle", gain: 0.05, delay: 0.12 });
  },
  // Card crossing the light boundary: soft shimmer sweep.
  cross() { noise({ dur: 0.18, gain: 0.022, freq: 2400, freqEnd: 4200, q: 2.2 }); },
  coin() {
    tone({ freq: 1319, dur: 0.28, gain: 0.045 });
    tone({ freq: 1760, dur: 0.36, gain: 0.04, delay: 0.07 });
  },
  heal() {
    tone({ freq: 523, freqEnd: 784, dur: 0.4, type: "triangle", gain: 0.05 });
    tone({ freq: 1047, dur: 0.35, gain: 0.025, delay: 0.12 });
  },
  light() { tone({ freq: 880, freqEnd: 1320, dur: 0.3, type: "triangle", gain: 0.04 }); },
  error() { tone({ freq: 185, dur: 0.14, type: "square", gain: 0.028 }); },
  death() {
    tone({ freq: 220, freqEnd: 55, dur: 0.7, type: "sawtooth", gain: 0.05 });
    noise({ dur: 0.6, gain: 0.05, type: "lowpass", freq: 700, freqEnd: 120 });
  },
  win() {
    [392, 523, 659, 784, 1047].forEach((f, i) =>
      tone({ freq: f, dur: 0.7, type: "triangle", gain: 0.055, delay: i * 0.13 }));
    noise({ dur: 1.1, gain: 0.015, type: "highpass", freq: 5000, delay: 0.2 });
  },
  lose() {
    [330, 262, 208, 147].forEach((f, i) =>
      tone({ freq: f, dur: 0.85, gain: 0.06, delay: i * 0.19 }));
    noise({ dur: 1.4, gain: 0.04, type: "lowpass", freq: 300, freqEnd: 60 });
  },
};

/* -------------------------------------------------------------- ambient */
function startAmbient() {
  const c = ensure(); if (!c || started) return;
  started = true;
  // Deep-water pressure: looping pink noise through the tier filter,
  // slow LFO swell, plus a sub sine drone.
  const src = c.createBufferSource();
  src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = 0.5;
  const g = c.createGain(); g.gain.value = 0.5;
  const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
  const lfoGain = c.createGain(); lfoGain.gain.value = 0.18;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(g).connect(ambFilter);
  src.start(); lfo.start();
  const sub = c.createOscillator(); sub.type = "sine"; sub.frequency.value = 46;
  const subG = c.createGain(); subG.gain.value = 0.12;
  sub.connect(subG).connect(ambFilter);
  sub.start();
  ambBus.gain.linearRampToValueAtTime(0.16, c.currentTime + 2.5);
  scheduleHorn();
  scheduleCrackle();
}

function scheduleHorn() {
  clearTimeout(hornTimer);
  hornTimer = setTimeout(() => {
    if (enabled && ctx) { // distant foghorn, two soft blasts
      [0, 1.15].forEach((d) => {
        tone({ freq: 98, dur: 0.95, gain: 0.035, delay: d, dest: ambFilter });
        tone({ freq: 147, dur: 0.95, gain: 0.014, delay: d, dest: ambFilter });
      });
    }
    scheduleHorn();
  }, 16000 + Math.random() * 22000);
}

function scheduleCrackle() {
  clearTimeout(crackleTimer);
  crackleTimer = setTimeout(() => {
    if (enabled && ctx && tier === "blazing")
      noise({ dur: 0.025, gain: 0.02, type: "bandpass", freq: 1600 + Math.random() * 2400, q: 2.5 });
    scheduleCrackle();
  }, 140 + Math.random() * 500);
}

/** Lantern tier drives ambience brightness: dim=muffled, blazing=open. */
export function setLightTier(next) {
  tier = String(next).toLowerCase();
  if (!ctx || !ambFilter) return;
  const freq = tier === "blazing" ? 950 : tier === "lit" ? 520 : 260;
  ambFilter.frequency.linearRampToValueAtTime(freq, ctx.currentTime + 0.8);
}

/** Call on first user gesture; also (re)starts ambience. */
export function unlockAudio() {
  if (!enabled) return;
  if (ensure()) startAmbient();
}

export function setSoundEnabled(on) {
  enabled = on;
  if (!on) {
    if (ambBus && ctx) ambBus.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3);
    return;
  }
  unlockAudio();
  if (ambBus && ctx) ambBus.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.8);
}

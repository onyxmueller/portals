// Every sound in the game, made in code (there are no audio files): sound effects, and music
// played by a little step sequencer. Scenes call sfx.something() and music('dock' | 'fly' | null).
//
// Music plays on one phone per crew by default (the captain's), because the same tune coming
// from eight phones slightly out of step is a mess. Each phone can change that in Settings.
import { state, isCaptain } from '../net.js';

const SAVE = 'portals.sound';
export const sound = { sfx: true, music: 'auto' }; // music: 'auto' (captain's phone only), 'on' or 'off'
try { Object.assign(sound, JSON.parse(localStorage.getItem(SAVE)) || {}); } catch {}
export function setSound(change) {
  Object.assign(sound, change);
  try { localStorage.setItem(SAVE, JSON.stringify(sound)); } catch {}
}

let ac = null, sfxBus = null, musicBus = null, noiseBuf = null;

// Browsers only allow sound after a tap, so call this from a tap handler. (The phone apps
// don't have that rule: main.js calls it as the app opens.)
export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  const out = ac.createDynamicsCompressor(); // keeps a pile-up of sounds from crackling
  out.connect(ac.destination);
  sfxBus = ac.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(out);
  musicBus = ac.createGain(); musicBus.gain.value = 0; musicBus.connect(out);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setInterval(sequence, 60);
}
// No sound from a phone that's in a pocket or showing another app.
document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) ac.suspend(); else ac.resume();
});

const ready = () => ac && ac.state === 'running';

// ---------- building blocks ----------
// A note: a wave that can slide in pitch, with a quick fade in and a fade out.
//   type 'sine' | 'triangle' | 'square' | 'sawtooth'; `to` slides the pitch; `cut` muffles it (Hz)
function tone(bus, { type = 'sine', f, to, at = 0, dur = 0.15, vol = 0.2, attack = 0.005, cut }) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (cut) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; o.connect(lp); node = lp; }
  node.connect(g).connect(bus);
  o.start(t); o.stop(t + dur + 0.02);
}

// A burst of hiss through a filter that can sweep: whooshes, thuds, hats.
//   kind 'lowpass' | 'highpass' | 'bandpass'; f and `to` are the filter's pitch
function hiss(bus, { kind = 'bandpass', f, to, at = 0, dur = 0.2, vol = 0.2, attack = 0.005, q = 1 }) {
  const t = ac.currentTime + at, src = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf; src.loop = true;
  flt.type = kind; flt.Q.value = q;
  flt.frequency.setValueAtTime(f, t);
  if (to) flt.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(flt).connect(g).connect(bus);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}

const fx = (fn) => () => { if (ready() && sound.sfx) fn(sfxBus); };
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12); // 60 = middle C

// ---------- sound effects ----------
export const sfx = {
  // Buttons.
  tap: fx((b) => tone(b, { type: 'triangle', f: 900, to: 700, dur: 0.05, vol: 0.12 })),
  // A part flung out through a door: a whoosh going up and away.
  send: fx((b) => {
    hiss(b, { f: 500, to: 3200, dur: 0.22, vol: 0.22, q: 2 });
    tone(b, { f: 420, to: 980, dur: 0.16, vol: 0.1 });
  }),
  // A part arriving: a whoosh coming down, and a soft thump as it lands.
  receive: fx((b) => {
    hiss(b, { f: 3000, to: 500, dur: 0.2, vol: 0.2, q: 2 });
    tone(b, { f: 300, to: 150, at: 0.12, dur: 0.14, vol: 0.25 });
  }),
  // Leaving the dock: engines winding up.
  launch: fx((b) => {
    hiss(b, { kind: 'lowpass', f: 200, to: 2400, dur: 0.9, vol: 0.25, attack: 0.3 });
    [57, 64, 69, 76].forEach((n, i) => tone(b, { type: 'triangle', f: hz(n), at: 0.1 + i * 0.11, dur: 0.3, vol: 0.14 }));
  }),
  // Something has broken in my room: a two-note alarm.
  fault: fx((b) => {
    tone(b, { type: 'square', f: 740, dur: 0.13, vol: 0.09, cut: 2400 });
    tone(b, { type: 'square', f: 554, at: 0.15, dur: 0.2, vol: 0.09, cut: 2400 });
  }),
  // A crewmate is calling out for a part: two quick knocks.
  call: fx((b) => {
    tone(b, { type: 'triangle', f: 1040, dur: 0.07, vol: 0.16 });
    tone(b, { type: 'triangle', f: 1040, at: 0.11, dur: 0.09, vol: 0.16 });
  }),
  // Fixed: three bright notes going up.
  fix: fx((b) => [72, 76, 84].forEach((n, i) => tone(b, { type: 'triangle', f: hz(n), at: i * 0.07, dur: 0.28, vol: 0.2 }))),
  // The whole crew did something worth a cheer.
  cheer: fx((b) => [76, 79, 84, 88].forEach((n, i) => tone(b, { type: 'triangle', f: hz(n), at: i * 0.06, dur: 0.24, vol: 0.16 }))),
  // Running out of time on one of my faults.
  hurry: fx((b) => tone(b, { type: 'square', f: 1320, dur: 0.05, vol: 0.05, cut: 3000 })),
  // Hull lost. This low thud is only ever used for that.
  damage: fx((b) => {
    tone(b, { f: 130, to: 38, dur: 0.5, vol: 0.5 });
    hiss(b, { kind: 'lowpass', f: 900, to: 80, dur: 0.45, vol: 0.4 });
  }),
  // Something sucked out of the airlock.
  airlock: fx((b) => {
    hiss(b, { kind: 'highpass', f: 400, to: 5000, dur: 0.35, vol: 0.22 });
    tone(b, { f: 260, to: 90, dur: 0.3, vol: 0.14 });
  }),
  // Asteroids: a rumble and a couple of knocks on the hull. Not the hull-lost sound.
  strike: fx((b) => {
    hiss(b, { kind: 'lowpass', f: 300, to: 120, dur: 0.9, vol: 0.4, attack: 0.05 });
    [0, 0.16, 0.37].forEach((at, i) => tone(b, { type: 'triangle', f: 210 - i * 30, to: 90, at, dur: 0.16, vol: 0.3 }));
  }),
  // A station's ratchet (the Charger turning, the Pump being tapped).
  tick: fx((b) => {
    hiss(b, { kind: 'highpass', f: 2500, dur: 0.03, vol: 0.14 });
    tone(b, { type: 'square', f: 320, dur: 0.03, vol: 0.06, cut: 1500 });
  }),
  // The Welder overheating, or a weld let go too soon.
  fizz: fx((b) => hiss(b, { kind: 'highpass', f: 6000, to: 1500, dur: 0.4, vol: 0.2 })),
  // A goose.
  honk: fx((b) => {
    for (const at of [0, 0.2]) {
      tone(b, { type: 'sawtooth', f: 430, to: 370, at, dur: 0.15, vol: 0.16, cut: 1700, attack: 0.02 });
      tone(b, { type: 'square', f: 862, to: 742, at, dur: 0.15, vol: 0.04, cut: 2600, attack: 0.02 });
    }
  }),
  // The wormhole: everything bends down and back up.
  warp: fx((b) => {
    tone(b, { type: 'sawtooth', f: 660, to: 110, dur: 0.45, vol: 0.12, cut: 1800 });
    tone(b, { type: 'sawtooth', f: 112, to: 700, at: 0.4, dur: 0.45, vol: 0.12, cut: 1800 });
    hiss(b, { f: 3000, to: 300, dur: 0.85, vol: 0.12, q: 4 });
  }),
  // Leg finished.
  win: fx((b) => {
    [60, 64, 67, 72, 76].forEach((n, i) => tone(b, { type: 'triangle', f: hz(n), at: i * 0.11, dur: 0.35, vol: 0.2 }));
    [60, 67, 76].forEach((n) => tone(b, { type: 'sawtooth', f: hz(n), at: 0.6, dur: 0.9, vol: 0.07, cut: 2200, attack: 0.03 }));
  }),
  // Ship lost.
  lose: fx((b) => {
    [64, 60, 57, 52].forEach((n, i) => tone(b, { type: 'triangle', f: hz(n), at: i * 0.2, dur: 0.4, vol: 0.2 }));
    tone(b, { f: 110, to: 40, at: 0.8, dur: 0.8, vol: 0.4 });
  }),
};

// ---------- music ----------
// Chords are [lowest note, ...steps above it]. A tune is four bars of eight steps, round and round.
const DOCK = [[48, 4, 7, 11], [45, 3, 7, 10], [41, 4, 7, 11], [43, 4, 7, 9]];
const FLY = [
  [[45, 3, 7, 10], [41, 4, 7, 11], [48, 4, 7, 11], [43, 4, 7, 10]],
  [[50, 3, 7, 10], [43, 4, 7, 10], [52, 3, 7, 10], [45, 4, 7, 10]],
  [[52, 3, 7, 10], [48, 4, 7, 11], [50, 4, 7, 9], [47, 3, 7, 10]],
];
const KEYS = [0, 2, -2, 3, 0, 5, -3, 1];        // each leg is in its own key...
const ARPS = [[0, 2, 1, 3, 2, 1, 3, 2], [0, 1, 2, 3, 2, 1, 2, 3], [3, 2, 1, 0, 1, 2, 3, 1]]; // ...with its own run of notes

let want = null;   // what should be playing: { track, leg, tense } or null
let playing = null; // the track the sequencer is on
let step = 0, nextAt = 0;

// Ask for music. 'dock' is the calm tune for waiting around; 'fly' is the leg's tune, and
// gets busier with `tense` (the hull is low). null stops it.
export function music(track, { leg = 0, tense = false } = {}) {
  want = track ? { track, leg, tense } : null;
}

// This phone plays the music if it's told to, or if nobody else in the crew will.
const musicHere = () => sound.music === 'on' || (sound.music === 'auto' && (!state.crew || isCaptain()));

function note(n, at, dur, vol, type = 'triangle', cut) {
  tone(musicBus, { type, f: hz(n), at, dur, vol, cut, attack: 0.01 });
}

// Runs many times a second: queues up the next few steps a little ahead of time, so the beat
// stays steady whatever else the phone is doing.
function sequence() {
  if (!ready()) return;
  const on = want && musicHere();
  const now = ac.currentTime;
  musicBus.gain.setTargetAtTime(on ? 0.55 : 0, now, 0.25);
  if (!on) { playing = null; return; }
  if (playing !== want.track + want.leg) { playing = want.track + want.leg; step = 0; nextAt = now + 0.1; }
  if (nextAt < now) nextAt = now + 0.05; // fell behind (the phone was busy): pick up from here

  const fly = want.track === 'fly';
  const bpm = fly ? 112 + (want.leg % 4) * 4 + (want.tense ? 12 : 0) : 78;
  const len = 60 / bpm / 2; // one step is half a beat
  while (nextAt < now + 0.25) {
    const at = nextAt - now, s = step % 8, bar = Math.floor(step / 8);
    if (fly) flyStep(s, bar, at, len); else dockStep(s, bar, at, len);
    nextAt += len; step++;
  }
}

// Waiting at the dock: slow, soft chords and a few bell notes.
function dockStep(s, bar, at, len) {
  const [root, ...ch] = DOCK[bar % 4];
  if (s === 0) {
    note(root - 12, at, len * 7, 0.16);
    for (const c of [0, ...ch]) tone(musicBus, { type: 'sine', f: hz(root + 12 + c), at, dur: len * 8, vol: 0.045, attack: len * 2 });
  }
  if (s === 5) note(root - 5, at, len * 2.5, 0.12);
  const bell = [null, null, 2, null, 1, null, 3, bar % 2 ? 2 : null][s];
  if (bell != null) note(root + 24 + [0, ...ch][bell], at, len * 3, 0.07, 'sine');
}

// Flying: a walking bass, off-beat stabs, a run of notes on top, and drums. With the hull
// low it speeds up (see above), the drums double and the run goes up an octave.
function flyStep(s, bar, at, len) {
  const leg = want.leg, tense = want.tense, key = KEYS[leg % KEYS.length];
  const [r, ...ch] = FLY[leg % FLY.length][bar % 4], root = r + key, tones = [0, ...ch];
  // drums
  if (s % 4 === 0 || (tense && s % 2 === 0)) tone(musicBus, { f: 150, to: 45, at, dur: 0.16, vol: 0.4 });
  if (s % 4 === 2) hiss(musicBus, { kind: 'highpass', f: 1800, at, dur: 0.09, vol: 0.16 });
  hiss(musicBus, { kind: 'highpass', f: 7000, at, dur: 0.03, vol: s % 2 ? 0.09 : 0.05 });
  // bass
  note(root - 12 + (s === 3 || s === 7 ? 12 : s === 5 ? tones[2] : 0), at, len * 0.9, 0.2, 'triangle');
  // stabs
  if (s === 2 || s === 5) for (const c of tones.slice(1)) note(root + 12 + c, at, len * 0.8, 0.045, 'sawtooth', 1800);
  // the run on top: every bar for the first two, then it rests for a bar, so it breathes
  if (bar % 4 !== 3 || tense) {
    const n = root + 24 + tones[ARPS[leg % ARPS.length][s]] + (tense ? 12 : 0);
    if (tense || s !== 4) note(n, at, len * 0.7, 0.06, 'square', 2600);
  }
}

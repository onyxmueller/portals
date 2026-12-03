// The ship's log: what this phone's owner has done, kept on the phone between games. It's shown
// behind the title screen's Stats button, it's how a phone knows its owner is new (and could
// use a pointer or two, see the hints in GameScene), and it's what opens up Endless.
import { net, state } from './net.js';

const SAVE = 'portals.log';
const fresh = () => ({
  legs: 0,      // legs finished
  lost: 0,      // ships lost
  fixed: 0,     // faults I fixed
  thrown: 0,    // parts I threw to a crewmate while flying
  geese: 0,     // geese I showed the airlock
  stars: [],    // the most stars earned on each leg of the journey
  best: 0,      // the most faults a crew I was in fixed in one Endless flight
  wave: 0,      // the furthest wave reached in Endless
  done: false,  // the whole journey has been finished at least once
});

export const log = fresh();
try { Object.assign(log, JSON.parse(localStorage.getItem(SAVE)) || {}); } catch {}

const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(log)); } catch {} };

// Add to one of the counts.
export function note(what, n = 1) { log[what] += n; save(); }

// The ship tells every phone what just happened; the log keeps what's worth keeping.
net.on('game', (m) => {
  const lv = m.level;
  if (!lv || !m.ev) return;
  if ((m.ev === 'fixed' || m.ev === 'won' || m.ev === 'wave') && m.who === state.me) log.fixed++;
  if (m.ev === 'won') {
    log.legs++;
    log.stars[lv.n] = Math.max(log.stars[lv.n] || 0, m.stars);
    if (lv.n === lv.of - 1) log.done = true;
  }
  if (m.ev === 'over') {
    log.lost++;
    if (lv.endless) { log.best = Math.max(log.best, m.score); log.wave = Math.max(log.wave, lv.wave + 1); }
  }
  if (['fixed', 'won', 'wave', 'over'].includes(m.ev)) save();
});

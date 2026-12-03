// The Stats panel: the ship's log (see src/log.js). What this phone's owner has done so far:
// four big numbers, the stars earned on each leg of the journey, and how Endless has gone.
// Tap outside it, or the X, to close.
import { view } from '../view.js';
import { COLORS } from '../config/settings.js';
import { log } from '../log.js';
import { text, icon } from './widgets.js';
import { onBack, closeButton } from './back.js';

const LEGS = 8; // legs in the journey (server/levels.js)

export function openStats(scene) {
  const { W, H } = view, pw = Math.min(W - 40, 560), ph = Math.min(H - 24, 250), top = -ph / 2;
  const blocker = scene.add.rectangle(0, 0, W, H, 0x000000, 0.5).setOrigin(0).setDepth(19).setInteractive();
  const panel = scene.add.container(W / 2, H / 2, [
    scene.add.rectangle(0, 0, pw, ph, COLORS.panel, 0.97).setStrokeStyle(1, COLORS.line).setInteractive(),
    text(scene, 0, top + 24, "SHIP'S LOG", { size: 11, mono: true, color: COLORS.dim, spacing: 1 }),
  ]).setDepth(20);

  // Four big numbers.
  const counts = [[log.legs, 'legs flown'], [log.fixed, 'faults fixed'], [log.thrown, 'parts thrown'], [log.geese, 'geese shown\nthe airlock']];
  const cw = (pw - 40) / counts.length;
  counts.forEach(([n, label], i) => {
    const x = -pw / 2 + 20 + cw * (i + 0.5);
    panel.add(text(scene, x, top + 66, String(n), { size: 34, weight: '900' }));
    panel.add(text(scene, x, top + 92, label, { size: 12, color: COLORS.dim }).setOrigin(0.5, 0));
  });

  // The journey: each leg's number, and the most stars earned on it.
  const g = scene.add.graphics(), lw = (pw - 40) / LEGS, ly = top + 162;
  panel.add(g);
  panel.add(text(scene, 0, ly - 30, 'THE JOURNEY', { size: 11, mono: true, color: COLORS.dim, spacing: 1 }));
  for (let i = 0; i < LEGS; i++) {
    const x = -pw / 2 + 20 + lw * (i + 0.5), got = log.stars[i] || 0;
    g.fillStyle(COLORS.button, 1).fillRect(x - lw / 2 + 3, ly - 16, lw - 6, 44);
    panel.add(text(scene, x, ly - 3, String(i + 1), { size: 14, weight: '900', color: got ? COLORS.text : COLORS.faint }));
    for (let s = 0; s < 3; s++) panel.add(icon(scene, x + (s - 1) * 13, ly + 16, 'star', 12, s < got ? COLORS.warn : COLORS.line).setAlpha(s < got ? 1 : 0.5));
  }

  // The manual's last line: ships lost, and Endless.
  const endless = log.best ? `ENDLESS BEST ${log.best} FIXED, WAVE ${log.wave}` : log.done ? 'ENDLESS IS OPEN: PICK IT IN THE DOCK' : 'ENDLESS OPENS WHEN THE JOURNEY IS DONE';
  panel.add(text(scene, 0, top + ph - 26, `SHIPS LOST ${log.lost}  ·  ${endless}`, { size: 11, mono: true, color: COLORS.dim }));

  const close = () => { off(); scene.events.off('shutdown', close); blocker.destroy(); panel.destroy(); };
  closeButton(scene, panel, pw / 2, -ph / 2, close);
  const off = onBack(scene, close);
  scene.events.once('shutdown', close);
  blocker.on('pointerup', close);
}

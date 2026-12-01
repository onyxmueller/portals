// The Stats panel. For now it only says what's coming: the ship's log gets built in a later
// phase. Tap outside it to close.
import { view } from '../view.js';
import { COLORS } from '../config/settings.js';
import { text } from './widgets.js';
import { onBack } from './back.js';

export function openStats(scene) {
  const { W, H } = view, pw = Math.min(W - 40, 420), ph = 190;
  const blocker = scene.add.rectangle(0, 0, W, H, 0x000000, 0.5).setOrigin(0).setDepth(19).setInteractive();
  const panel = scene.add.container(W / 2, H / 2, [
    scene.add.rectangle(0, 0, pw, ph, COLORS.panel, 0.97).setStrokeStyle(1, COLORS.line).setInteractive(),
    text(scene, 0, -62, "SHIP'S LOG", { size: 11, mono: true, color: COLORS.dim, spacing: 1 }),
    text(scene, 0, -30, 'Nothing logged yet', { size: 24, weight: '900' }),
    text(scene, 0, 22, 'Legs flown, faults fixed, parts thrown and\ngeese shown the airlock will be kept here.', { size: 13, mono: true, color: COLORS.dim }).setLineSpacing(5),
    text(scene, 0, 70, 'Tap outside to close', { size: 12, color: COLORS.faint }),
  ]).setDepth(20);
  const close = () => { off(); scene.events.off('shutdown', close); blocker.destroy(); panel.destroy(); };
  const off = onBack(scene, close);
  scene.events.once('shutdown', close);
  blocker.on('pointerup', close);
}

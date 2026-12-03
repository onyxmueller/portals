// Going back a screen. Every screen that has somewhere to go back to shows the same round
// button in its top-left corner, where both iPhones and Android phones put it. (In the dock,
// the doors keep out of that corner: see backCorner.)
// Android's back button and the Escape key do the same thing, and close an open panel first.
import { view } from '../view.js';
import { COLORS } from '../config/settings.js';
import { NATIVE } from '../native.js';
import { text, button } from './widgets.js';
import { sfx, initAudio } from '../audio/sfx.js';

const R = 22;      // the button's radius (44 points across, the smallest a button should be)
const stack = [];  // what "back" means right now; the newest (last) one wins

// Say what going back does while this screen (or panel) is up. Returns a function that takes
// it away again; it also goes when the scene shuts down.
export function onBack(scene, fn) {
  const entry = { fn };
  const off = () => {
    const i = stack.indexOf(entry);
    if (i >= 0) stack.splice(i, 1);
    scene.events.off('shutdown', off);
  };
  stack.push(entry);
  scene.events.once('shutdown', off);
  return off;
}

function goBack() {
  const top = stack[stack.length - 1];
  if (top) top.fn();
}

window.addEventListener('keydown', (e) => { if (e.key === 'Escape') goBack(); });
// In the Android app the phone's own back button (or back swipe) comes through here. Screens
// with nowhere to go back to ignore it, so a stray swipe mid-game doesn't close the app.
const App = NATIVE && window.Capacitor.Plugins ? window.Capacitor.Plugins.App : null;
if (App) App.addListener('backButton', goBack);
// On the title screen, back puts the app away, as it does on any Android home screen.
export const putAway = () => { if (App) App.minimizeApp(); };

// The round back button. Call place() from the scene's layout(); `fn` also becomes what
// Android's back button and Escape do on this screen.
export function backButton(scene, fn) {
  const g = scene.add.graphics();
  const c = scene.add.container(0, 0, [g]).setDepth(10).setSize(R * 2 + 12, R * 2 + 12).setInteractive(); // a little bigger than it looks
  const paint = (down) => {
    g.clear().fillStyle(down ? COLORS.buttonDown : COLORS.button, 1).fillCircle(0, 0, R);
    g.lineStyle(3, COLORS.cream, 1).beginPath().moveTo(3, -8).lineTo(-5, 0).lineTo(3, 8).strokePath();
  };
  c.on('pointerdown', () => paint(true));
  c.on('pointerout', () => paint(false));
  c.on('pointerup', () => { paint(false); initAudio(); sfx.tap(); fn(); });
  c.place = () => c.setPosition(view.safeLeft + 14 + R, view.safeTop + 12 + R);
  onBack(scene, fn);
  paint(false);
  return c.place();
}

// The round X in a panel's top-right corner. Tapping outside the panel closes it too, but a
// way out you can see is what phones lead people to expect. (px, py: the panel's top-right corner.)
export function closeButton(scene, panel, px, py, close) {
  const r = 15, g = scene.add.graphics();
  const c = scene.add.container(px - r - 8, py + r + 8, [g]).setSize(44, 44).setInteractive();
  const paint = (down) => {
    g.clear().fillStyle(down ? COLORS.buttonDown : COLORS.button, 1).fillCircle(0, 0, r);
    g.lineStyle(2.5, COLORS.cream, 1).lineBetween(-5, -5, 5, 5).lineBetween(-5, 5, 5, -5);
  };
  c.on('pointerdown', () => paint(true));
  c.on('pointerout', () => paint(false));
  c.on('pointerup', () => { initAudio(); sfx.tap(); close(); });
  paint(false);
  panel.add(c);
  return c;
}

// The corner of the screen the button takes up: how far right and how far down it reaches.
export const backCorner = () => ({ right: view.safeLeft + 14 + R * 2, bottom: view.safeTop + 12 + R * 2 });

// A small "are you sure?" panel with two buttons. Back, or a tap outside, means no.
export function confirm(scene, title, line, yes, no, onYes) {
  const { W, H } = view, pw = Math.min(W - 40, 380), ph = 176;
  const blocker = scene.add.rectangle(0, 0, W, H, 0x000000, 0.5).setOrigin(0).setDepth(19).setInteractive();
  const panel = scene.add.container(W / 2, H / 2, [
    scene.add.rectangle(0, 0, pw, ph, COLORS.panel, 0.97).setStrokeStyle(1, COLORS.line).setInteractive(),
    text(scene, 0, -52, title, { size: 22, weight: '900' }),
    text(scene, 0, -14, line, { size: 13, color: COLORS.dim }).setWordWrapWidth(pw - 40),
  ]).setDepth(20);
  const close = () => { off(); scene.events.off('shutdown', close); blocker.destroy(); panel.destroy(); };
  const off = onBack(scene, close);
  const bw = (pw - 56) / 2;
  panel.add(button(scene, no, close, { w: bw, h: 44 }).setPosition(-bw / 2 - 6, 46));
  panel.add(button(scene, yes, () => { close(); onYes(); }, { w: bw, h: 44, kind: 'outline' }).setPosition(bw / 2 + 6, 46));
  scene.events.once('shutdown', close);
  blocker.on('pointerup', close);
}

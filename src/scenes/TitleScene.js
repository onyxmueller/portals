// The first screen: the name, and three ways on. Behind them the ship is busy: parts fly from
// door to door, the way they will between phones. The first tap also lets the browser play sound.
import Phaser from 'phaser';
import { view, setupCamera } from '../view.js';
import { COLORS } from '../config/settings.js';
import { PARTS, FIXERS } from '../config/parts.js';
import { state } from '../net.js';
import { text, icon, button, disc, hex } from '../ui/widgets.js';
import { openSettings } from '../ui/settings.js';
import { openStats } from '../ui/stats.js';
import { onBack, putAway } from '../ui/back.js';
import { initAudio, music } from '../audio/sfx.js';
import { sceneFor, followResize } from './route.js';

// The doors round the edge of the title screen: a room, and where it sits (as a share of the
// screen's width and height).
const DOORS = [
  { room: 'Bridge', color: '#4dabf7', icon: 'compass', x: 0, y: 0.56 },
  { room: 'Garden', color: '#94d82d', icon: 'leaf', x: 0.24, y: 0 },
  { room: 'Lab', color: '#b197fc', icon: 'flask', x: 0.76, y: 0 },
  { room: 'Reactor', color: '#ffd43b', icon: 'bolt', x: 1, y: 0.56 },
];
const DOOR = 40;        // a door's radius
const CHIP = 26;        // a flying part's radius (smaller than in the game: these are scenery)
const SPEED = 420;      // how fast parts cross the screen
const EVERY = 850;      // a new part sets off this often (ms)

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    setupCamera(this);
    music('dock');
    this.back = this.add.graphics();
    this.doorIcons = DOORS.map((d) => icon(this, 0, 0, d.icon, 26).setDepth(2));
    this.title = text(this, 0, 0, 'PORTALS', { size: 60, weight: '900', spacing: 2 }).setDepth(5).setStroke('#123c42', 12).setShadow(5, 5, '#061c20', 0, true, true);
    // (the outline keeps the name readable when a cream part passes behind it)
    this.tagline = text(this, 0, 0, 'A spaceship held together by teamwork', { size: 15, weight: '700' }).setDepth(5).setStroke('#123c42', 8);

    // Already in a crew (back after closing the app, or arriving by invite link)? Go straight to the ship.
    const board = () => this.scene.start(state.crew ? sceneFor(state.game.phase) : 'Home');
    this.board = button(this, 'BOARD', board, { w: 210, h: 56, kind: 'primary' });
    this.stats = button(this, 'Stats', () => openStats(this), { w: 130, h: 46 });
    this.settings = button(this, 'Settings', () => openSettings(this), { w: 130, h: 46 });
    this.input.once('pointerdown', initAudio);
    onBack(this, putAway);

    this.time.addEvent({ delay: EVERY, loop: true, callback: this.fling, callbackScope: this });
    for (let i = 0; i < 3; i++) this.time.delayedCall(i * 250, this.fling, null, this);
    followResize(this);
    // Testing shortcut: add ?skip to the address to go straight in (no sound until the first tap).
    if (new URLSearchParams(location.search).has('skip')) this.time.delayedCall(600, board);
  }

  // Where a door is on this screen.
  doorAt(d) { return { x: view.W * d.x, y: view.H * d.y }; }

  // A part sets off from one door to another, and the door it reaches rings as it arrives.
  fling() {
    const from = Phaser.Utils.Array.GetRandom(DOORS), to = Phaser.Utils.Array.GetRandom(DOORS.filter((d) => d !== from));
    const a = this.doorAt(from), b = this.doorAt(to);
    const part = PARTS[Phaser.Utils.Array.GetRandom(FIXERS)];
    const chip = this.add.container(a.x, a.y, [
      this.add.circle(4, 4, CHIP, COLORS.shadow),
      this.add.circle(0, 0, CHIP, COLORS.cream),
      icon(this, 0, 0, part.icon, CHIP * 1.15),
    ]).setDepth(1);
    this.tweens.add({
      targets: chip, x: b.x, y: b.y, duration: (Math.hypot(b.x - a.x, b.y - a.y) / SPEED) * 1000,
      onComplete: () => {
        chip.destroy();
        const ring = this.add.circle(b.x, b.y, DOOR, 0, 0).setStrokeStyle(4, hex(to.color), 1).setDepth(1);
        this.tweens.add({ targets: ring, scale: 1.7, alpha: 0, duration: 420, onComplete: () => ring.destroy() });
      },
    });
  }

  layout() {
    const { W, H, safeBottom } = view, g = this.back, r = W * 1.4;
    // A planet rising, an orbit, a few stars: the poster the rest of the game is cut from.
    disc(g.clear().lineStyle(2, COLORS.button, 1), W / 2, H * 0.5, H * 0.62, { stroke: true });
    g.fillStyle(COLORS.cream, 1);
    for (const [x, y] of [[0.12, 0.13], [0.86, 0.1], [0.78, 0.5], [0.16, 0.56], [0.5, 0.07]]) g.fillCircle(W * x, H * y, 2);
    disc(g.fillStyle(COLORS.planet, 1), W / 2, H * 0.74 + r, r);
    disc(g.fillStyle(0xd9772f, 1), W / 2 + 60, H * 0.74 + 60 + r, r);
    // The doors, half on the screen, each with its room's picture.
    DOORS.forEach((d, i) => {
      const p = this.doorAt(d), top = d.y === 0, inset = top ? Math.max(0, view.safeTop - 8) : Math.max(0, (d.x === 0 ? view.safeLeft : view.safeRight) - 8);
      const cx = top ? p.x : p.x + (d.x === 0 ? inset : -inset), cy = top ? inset : p.y;
      g.fillStyle(hex(d.color), 1);
      if (inset) top ? g.fillRect(cx - DOOR, 0, DOOR * 2, inset) : g.fillRect(d.x === 0 ? 0 : W - inset, cy - DOOR, inset, DOOR * 2);
      g.fillCircle(cx, cy, DOOR);
      this.doorIcons[i].setPosition(top ? cx : cx + (d.x === 0 ? 1 : -1) * DOOR * 0.48, top ? cy + DOOR * 0.48 : cy);
    });

    this.title.setPosition(W / 2, H * 0.3);
    this.tagline.setPosition(W / 2, H * 0.3 + 46);
    // The three ways on: boarding is the loud one, in the middle, with the quiet two beside it.
    const by = Math.min(H * 0.74 + 52, H - safeBottom - 40);
    this.board.setPosition(W / 2, by - 4);
    this.stats.setPosition(W / 2 - 190, by);
    this.settings.setPosition(W / 2 + 190, by);
  }
}

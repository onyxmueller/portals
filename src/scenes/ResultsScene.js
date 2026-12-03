// The end of a leg, either way: the crew reached the goal ('won') or the hull gave out
// ('over'). Nothing to pick up here, so it's drawn like a poster. The captain decides what
// happens next. Under the verdict, the crew's awards: who threw, fixed, binned and shouted the most.
import Phaser from 'phaser';
import { view, setupCamera } from '../view.js';
import { COLORS } from '../config/settings.js';
import { net, state, send, isCaptain, captainName, leaveCrew } from '../net.js';
import { text, icon, button, disc, hex, rowFromRight } from '../ui/widgets.js';
import { roomIcon } from '../ui/icons.js';
import { sfx, music } from '../audio/sfx.js';
import { buzz } from '../native.js';
import { followPhase, followResize } from './route.js';
import { confirm } from '../ui/back.js';

export class ResultsScene extends Phaser.Scene {
  constructor() { super('Results'); }

  create() {
    setupCamera(this);
    const g = state.game, lv = g.level, won = g.phase === 'won', last = lv.n === lv.of - 1, endless = lv.endless;
    this.won = won;
    this.cameras.main.setBackgroundColor(won ? COLORS.background : COLORS.panel);
    this.back = this.add.graphics();
    // Won: the ship arrives over the planet. Lost: it drifts, small and far off.
    this.ship = icon(this, 0, 0, 'rocket', won ? 84 : 46, COLORS.cream).setRotation(won ? 0.66 : 2.4).setAlpha(won ? 1 : 0.7);
    this.leg = text(this, 0, 0, endless ? `Endless · ${lv.name}` : `Leg ${lv.n + 1} of ${lv.of} · ${lv.name}`, { size: 13, color: COLORS.dim });
    this.title = text(this, 0, 0, !won ? 'SHIP LOST' : last ? 'DELIVERED!' : 'MADE IT!',
      { size: 50, weight: '900', color: won ? COLORS.goodCss : COLORS.badCss, spacing: 1 });
    // Stars: earned ones in yellow, the rest faint.
    this.stars = won ? [0, 1, 2].map((i) => icon(this, 0, 0, 'star', 46, i < g.stars ? COLORS.warn : COLORS.line).setAlpha(i < g.stars ? 1 : 0.5)) : [];
    // Each star earned lands with a pop, one after another.
    this.stars.forEach((s, i) => {
      if (i >= g.stars) return;
      s.setAlpha(0);
      this.time.delayedCall(450 + i * 280, () => {
        s.setAlpha(1).setScale(s.scale * 2.2);
        this.tweens.add({ targets: s, displayWidth: 38, displayHeight: 38, duration: 220, ease: 'Back.Out' });
        sfx.tick(); buzz('LIGHT');
      });
    });
    // Endless always ends with the ship lost; what counts is how far the crew got.
    const record = endless && g.score > 0 && g.score >= g.best;
    this.words = text(this, 0, 0, won ? lv.won
      : endless ? `The crew fixed ${g.score} faults and reached wave ${lv.wave + 1}. Nobody is hurt.`
      : `The crew fixed ${g.score} of ${g.goal} faults. Nobody is hurt.`, { size: 16 }).setLineSpacing(5);
    // The manual has the last word, in its own typewriter voice.
    this.manual = text(this, 0, 0,
      won ? `HULL LEFT ${g.hull}%  ·  FAULTS FIXED ${g.score}/${g.goal}`
        : endless ? (record ? 'A NEW BEST FOR THIS CREW' : `THIS CREW'S BEST: ${g.best} FIXED`)
        : 'Ship\'s manual, page 1:\n"In the event of losing the ship, try not to."',
      { size: 12, mono: true, italic: !won && !endless, color: record ? COLORS.warnCss : COLORS.dim, align: 'center' }).setLineSpacing(5);
    // Winning: on to the next leg. After the last one the loud button flies on into Endless, and
    // a quiet one starts the journey over. Losing: try this leg again.
    this.next = button(this, !won ? (endless ? 'FLY AGAIN' : 'TRY AGAIN') : last ? 'FLY ON: ENDLESS' : 'NEXT LEG',
      () => send(won ? { t: 'launch', endless: last } : { t: 'go' }), { w: won && last ? 220 : 240, h: 50, kind: 'primary' });
    this.again = won && last ? button(this, 'Fly it again', () => send({ t: 'launch' }), { w: 130, h: 44 }) : null;
    // The awards: one chip each, with the room that earned it.
    this.awards = (g.awards || []).map((a) => {
      const p = state.players.find((x) => x.id === a.id);
      if (!p) return null;
      const bg = this.add.graphics();
      bg.fillStyle(COLORS.shadow, 0.9).fillRoundedRect(-80, -21, 160, 42, 8);
      bg.fillStyle(hex(p.color), 1).fillCircle(-58, 0, 15);
      return this.add.container(0, 0, [bg,
        icon(this, -58, 0, roomIcon(p.name), 18),
        text(this, -36, -8, a.title, { size: 13, weight: '900' }).setOrigin(0, 0.5),
        text(this, -36, 9, `${p.name} · ${a.n} ${a.unit}`, { size: 11, color: COLORS.dim }).setOrigin(0, 0.5),
      ]);
    }).filter(Boolean);
    this.dock = button(this, 'Back to dock', () => send({ t: 'end' }), { w: won && last ? 130 : 150, h: 44 });
    this.waiting = text(this, 0, 0, '', { size: 15, weight: '700', color: won ? COLORS.onPlanet : COLORS.dim });
    this.leave = button(this, 'Leave crew', () => confirm(this, 'Leave the crew?', 'Your room is given up. You can join again with the code.', 'Leave', 'Stay', () => leaveCrew()), { w: 130, h: 44 });

    // Coral is only for the hull, so it's the losing flash; a win gets green.
    const flash = this.add.rectangle(0, 0, view.W, view.H, won ? COLORS.good : COLORS.bad, 0.4).setOrigin(0).setDepth(15);
    this.tweens.add({ targets: flash, alpha: 0, duration: 700, onComplete: () => flash.destroy() });
    music(null);
    if (won) sfx.win(); else sfx.lose();
    buzz('MEDIUM');

    // The captain can change (if they drop out), so keep the buttons in step with the crew.
    net.on('room', this.layout, this);
    this.events.once('shutdown', () => net.off('room', this.layout, this));
    followPhase(this, g.phase);
    followResize(this);
  }

  // Wide: the verdict stacked in the middle, the captain's buttons in a row underneath.
  layout() {
    const { W, H, safeTop, safeBottom } = view, captain = isCaptain(), won = this.won, b = this.back;
    b.clear();
    if (won) {
      // The planet they were flying to fills the bottom of the poster.
      const top = H * 0.7, r = W * 1.4;
      disc(b.fillStyle(COLORS.planet, 1), W / 2, top + r, r);
      disc(b.fillStyle(0xd9772f, 1), W / 2 + 60, top + 60 + r, r);
    } else {
      disc(b.fillStyle(0x5a4a2a, 1), W * 0.9, H * 0.95, H * 0.5); // far off and dim
    }
    b.fillStyle(won ? COLORS.cream : COLORS.line, 1);
    for (const [x, y] of [[0.08, 0.2], [0.9, 0.14], [0.8, 0.5], [0.14, 0.56], [0.3, 0.1]]) b.fillCircle(W * x, H * y, 2);

    let y = safeTop + Math.max(34, H * 0.1);
    this.leg.setPosition(W / 2, y); y += 38;
    this.title.setFontSize(46).setPosition(W / 2, y);
    if (this.title.width > W - 32) this.title.setFontSize(Math.floor(46 * (W - 32) / this.title.width));
    y += 44;
    this.stars.forEach((s, i) => s.setDisplaySize(38, 38).setPosition(W / 2 + (i - 1) * 50, y));
    y += this.stars.length ? 32 : -8;
    this.words.setWordWrapWidth(Math.min(W - 120, 520)).setOrigin(0.5, 0).setPosition(W / 2, y); y += this.words.height + 10;
    // The manual's line (stats when won, its joke when lost) sits under the words.
    this.manual.setOrigin(0.5, 0).setPosition(W / 2, y + 4);
    this.ship.setPosition(W * 0.84, H * (won ? 0.4 : 0.34));

    const by = H - safeBottom - 46;
    // The awards sit in a row between the verdict and the buttons, if there's room for them.
    const from = y + 4 + this.manual.height + 8, to = by - 33, n = this.awards.length, room = to - from >= 44;
    const gap = Math.min(168, (W - view.safeLeft - view.safeRight - 20) / Math.max(1, n));
    this.awards.forEach((a, i) => a.setVisible(room).setPosition(W / 2 + (i - (n - 1) / 2) * gap, (from + to) / 2).setScale(Math.min(1, gap / 164)));

    this.dock.setPosition(W / 2 - 150, by).setVisible(captain);
    this.next.setPosition(W / 2 + 60, by).setVisible(captain);
    if (this.again) {
      // Three buttons after the last leg: a row that stops short of Leave crew, at the right.
      this.again.setVisible(captain);
      rowFromRight([this.dock, this.again, this.next], Math.min(W / 2 + 248, W - view.safeRight - 159), by);
    }
    this.waiting.setPosition(W / 2, by).setText(captain ? '' : `Waiting for ${captainName()} to decide…`);
    this.leave.setPosition(W - view.safeRight - 84, by);
  }
}

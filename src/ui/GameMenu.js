import { UI } from '../config.js';
import { makeButton, textStyle, uiScale, formatDuration } from './widgets.js';

const MENU_ID = 'menu';

// GameMenu: the modal pause menu. Opening it pauses the GAME CLOCK and locks
// gameplay input (through MenuManager); nothing else is paused.
//
// Views:  main    -> Sleep, test activities, Close
//         sleep   -> nap lengths (daytime) or "sleep until morning" (night)
//         result  -> what happened after sleeping
//
// The activity buttons are PLACEHOLDERS for the future minigames: each one
// completes its activity instantly through the real ActivityTimeSystem, so the
// time-skipping path is exactly what minigames will use later.
export default class GameMenu {
  /**
   * @param {Phaser.Scene} scene  the UI scene
   * @param {object} systems       game.systems
   */
  constructor(scene, systems) {
    this.scene = scene;
    this.systems = systems;
    this.isOpen = false;
    this.busy = false;                 // true during the sleep fade, ignores toggles
    this.view = 'main';
    this.data = {};
    this.objects = [];                 // everything currently drawn, destroyed on rebuild
    this.buttons = [];                 // exposed so tests / future code can inspect them
    this.depth = UI.DEPTH + 10;
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    if (this.isOpen || this.busy) return;
    this.systems.menus.open(MENU_ID);
    this.isOpen = true;
    this.show('main', {});
  }

  close() {
    if (!this.isOpen || this.busy) return;
    this.clear();
    this.isOpen = false;
    this.systems.menus.close(MENU_ID);
  }

  show(view, data = {}) {
    this.view = view;
    this.data = data;
    this.rebuild();
  }

  /** Called on screen resize / rotation. */
  relayout() {
    if (this.isOpen && !this.busy) this.rebuild();
  }

  clear() {
    this.objects.forEach((o) => o.destroy());
    this.objects = [];
    this.buttons = [];
  }

  // ---- Drawing --------------------------------------------------------------

  rebuild() {
    this.clear();
    const scene = this.scene;
    const { width, height } = scene.scale;
    const k = uiScale(height);
    const pad = Math.round(14 * k);
    const pw = Math.min(width - 24, Math.round(540 * Math.min(k, 1.3)));
    const innerW = pw - pad * 2;
    const bh = Math.round(46 * k);                      // touch-friendly (>= 44 px)
    const gap = Math.round(10 * k);

    // Full-screen dim layer: also swallows taps so nothing underneath is hit.
    const backdrop = scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.6)
      .setDepth(this.depth).setInteractive();
    this.objects.push(backdrop);

    const content = scene.add.container(0, 0).setDepth(this.depth + 2);
    this.objects.push(content);
    let y = 0;

    const addText = (str, size, color = '#ffffff', after = gap) => {
      const t = scene.add.text(0, y, str, textStyle(size * k, color, {
        align: 'center', wordWrap: { width: innerW }, lineSpacing: Math.round(4 * k),
      })).setOrigin(0.5, 0);
      content.add(t);
      y += t.height + after;
    };

    // `specs`: [{label, onClick, enabled}] laid out in one row.
    const addButtons = (specs, size = 12, after = gap) => {
      const n = specs.length;
      const bw = (innerW - gap * (n - 1)) / n;
      specs.forEach((spec, i) => {
        const b = makeButton(scene, { w: bw, h: bh, size: size * k, ...spec });
        b.setPosition(-innerW / 2 + bw / 2 + i * (bw + gap), y + bh / 2);
        content.add(b);
        this.buttons.push(b);
      });
      y += bh + after;
    };

    this.buildView(this.view, { addText, addButtons });

    const ph = y - gap + pad * 2;
    const panel = scene.add.rectangle(width / 2, height / 2, pw, ph, 0x151d2b, 0.97)
      .setStrokeStyle(3, 0xffffff, 0.85).setDepth(this.depth + 1);
    this.objects.push(panel);
    content.setPosition(width / 2, height / 2 - ph / 2 + pad);
  }

  buildView(view, ui) {
    const { addText, addButtons } = ui;
    const s = this.systems;

    if (view === 'main') {
      addText('MENU', 16);
      addButtons([
        { label: 'Sleep', onClick: () => this.show('sleep') },
        { label: 'Rest', onClick: () => this.startRest() },
      ], 14);
      addText('Test activities (placeholders for minigames)', 8, '#9fb4ff', 8);
      addButtons(s.activities.list().map((a) => ({
        label: `${a.name}\n${formatDuration(a.durationMinutes)}`,
        onClick: () => this.runActivity(a.id),
      })), 10);
      if (this.data.status) addText(this.data.status, 9, '#a5d6a7');
      addButtons([{ label: 'Close', onClick: () => this.close(), accent: 0x5a3a3a }], 14, 0);
      return;
    }

    if (view === 'sleep') {
      const options = s.sleep.getOptions();
      const night = options[0] && options[0].kind === 'night';
      const e = s.energy;
      if (night) {
        const o = options[0];
        addText('SLEEP', 16);
        addText(`It is night. Sleep until morning?\n(${formatDuration(o.minutes)})`, 9);
        addText(`Energy ${Math.round(e.value)}/${e.max}  >  ${Math.round(e.value + o.energyGain)}/${e.max}`, 9, '#a5d6a7');
        addButtons([
          { label: 'Sleep', onClick: () => this.doSleep(o.id) },
          { label: 'Back', onClick: () => this.show('main'), accent: 0x5a3a3a },
        ], 12, 0);
      } else {
        addText('NAP', 16);
        addText('Naps skip time but do not start a new day.', 8, '#ffffff', 6);
        addText(`Energy ${Math.round(e.value)}/${e.max}`, 9, '#a5d6a7');
        addButtons(options.map((o) => ({
          label: o.enabled
            ? `${formatDuration(o.minutes)}\n+${Math.round(o.energyGain)} energy`
            : `${formatDuration(o.minutes)}\n(too late)`,
          enabled: o.enabled,
          onClick: () => this.doSleep(o.id),
        })), 9);
        addButtons([{ label: 'Back', onClick: () => this.show('main'), accent: 0x5a3a3a }], 12, 0);
      }
      return;
    }

    if (view === 'result') {
      const r = this.data.result;
      const d = r.to.date;
      addText(r.kind === 'night' ? 'GOOD MORNING' : 'NAP DONE', 16);
      addText(`Slept ${formatDuration(r.minutes)}.\nEnergy ${Math.round(r.energyBefore)}  >  ${Math.round(r.energyAfter)}`, 9);
      addText(`${r.to.time}  ·  Day ${d.day}, ${d.monthName}, Year ${d.year}${r.newDay ? '\nA new day begins!' : ''}`, 9, '#ffe082');
      addButtons([{ label: 'OK', onClick: () => this.close() }], 14, 0);
    }
  }

  // ---- Actions --------------------------------------------------------------

  // Rest: close the menu (clock resumes) and sit still; energy regenerates faster.
  // Moving ends it. Refused when energy is already full.
  startRest() {
    if (this.systems.energy.value >= this.systems.energy.max) {
      this.data = { status: 'You are not tired.' };
      this.rebuild();
      return;
    }
    this.close();
    this.systems.rest.start();
  }

  runActivity(activityId) {
    const r = this.systems.activities.runInstant(activityId);
    if (!r) return;
    this.data = {
      status: `${r.name} done: +${formatDuration(r.minutes)}  >  ${r.to.time}`,
    };
    this.rebuild();
  }

  // Fade to black, apply the sleep at full black, show "Zzz", fade back in.
  doSleep(optionId) {
    if (this.busy) return;
    this.busy = true;
    this.systems.rest.stop();                       // sleeping ends resting
    this.clear();
    const scene = this.scene;
    const { width, height } = scene.scale;
    const k = uiScale(height);

    const veil = scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 1)
      .setDepth(this.depth + 30).setAlpha(0).setInteractive();     // interactive: blocks taps
    const zzz = scene.add.text(width / 2, height / 2, 'Zzz...', textStyle(20 * k, '#9fb4ff'))
      .setOrigin(0.5).setDepth(this.depth + 31).setAlpha(0);

    let result = null;
    scene.tweens.add({
      targets: veil, alpha: 1, duration: 450,
      onComplete: () => {
        result = this.systems.sleep.sleep(optionId);       // time + energy change here, once
        zzz.setAlpha(1);
        scene.time.delayedCall(900, () => {
          zzz.destroy();
          scene.tweens.add({
            targets: veil, alpha: 0, duration: 450,
            onComplete: () => {
              veil.destroy();
              this.busy = false;
              if (result) this.show('result', { result });
              else this.show('main', {});
            },
          });
        });
      },
    });
  }
}

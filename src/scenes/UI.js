import { UI, DEBUG, KEYS } from '../config.js';
import VirtualJoystick from '../ui/VirtualJoystick.js';
import RunButton from '../ui/RunButton.js';
import Hud from '../ui/Hud.js';
import GameMenu from '../ui/GameMenu.js';

// UI: screen-space overlay scene (HUD, joystick, run button, menu + fullscreen buttons).
// It runs in parallel with the Game scene and has its own camera, so world
// zoom/scroll never affects it.
export default class UIScene extends Phaser.Scene {
  constructor() {
    super('UI');
  }

  create() {
    const systems = this.game.systems;
    this.systems = systems;

    this.joystick = new VirtualJoystick(this);
    this.runButton = new RunButton(this, systems);
    this.hud = new Hud(this, systems);
    this.menu = new GameMenu(this, systems);
    this.createFullscreenButton();
    this.createMenuButton();
    if (DEBUG) this.createDebugText();

    // Opening a menu must stop the joystick and RUN (a finger may still be on them).
    const onMenuOpen = () => {
      this.joystick.reset();
      this.runButton.reset();
    };
    systems.menus.on('open', onMenuOpen);

    // Keyboard: M or ESC toggles the menu, R toggles resting (Shift = run, see Movement.js).
    const kb = this.input.keyboard;
    this.menuKeys = KEYS.MENU.map((name) => kb.addKey(name, false));
    this.menuKeys.forEach((k) => k.on('down', () => this.menu.toggle()));
    this.restKeys = KEYS.REST.map((name) => kb.addKey(name, false));
    this.restKeys.forEach((k) => k.on('down', () => {
      if (!systems.menus.isOpen) systems.rest.toggle();
    }));

    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.layout, this);
      this.scale.off('enterfullscreen', this.onFullscreenChange, this);
      this.scale.off('leavefullscreen', this.onFullscreenChange, this);
      systems.menus.off('open', onMenuOpen);
      systems.menus.closeAll();
    });
    this.layout(this.scale.gameSize);
  }

  // Layout is recomputed on every resize / orientation change.
  layout(size) {
    const { width, height } = size || this.scale;
    this.joystick.layout(width, height);
    this.runButton.layout(width, height);

    const s = UI.BUTTON_SIZE;
    const x = width - UI.BUTTON_MARGIN - s / 2;
    const y = UI.BUTTON_MARGIN + s / 2;
    this.fsButton.setPosition(x, y);
    this.fsButton.setSize(s + 16, s + 16);                     // generous touch target
    if (this.fsButton.input && this.fsButton.input.hitArea) {
      this.fsButton.input.hitArea.setSize(s + 16, s + 16);
    }

    // Menu button sits just left of the fullscreen button.
    this.menuButton.setPosition(x - s - UI.BUTTON_MARGIN, y);

    this.hud.layout(width, height);
    if (this.debugText) this.debugText.setPosition(8, this.hud.bottom + 6);
    this.menu.relayout();
  }

  update() {
    this.runButton.refresh();          // grey out RUN when energy locks running
  }

  // ---- Menu button ----------------------------------------------------------
  // Three bars ("hamburger"). Opens the menu, which pauses the game clock.
  createMenuButton() {
    const s = UI.BUTTON_SIZE;
    const c = this.add.container(0, 0).setDepth(UI.DEPTH);
    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.35).fillRoundedRect(-s / 2, -s / 2, s, s, 12);
    bg.lineStyle(2, 0xffffff, 0.5).strokeRoundedRect(-s / 2, -s / 2, s, s, 12);
    const bars = this.add.graphics();
    bars.fillStyle(0xffffff, 0.9);
    [-8, -1, 6].forEach((dy) => bars.fillRect(-12, dy, 24, 4));
    c.add([bg, bars]);
    c.setSize(s + 16, s + 16);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerup', () => this.menu.toggle());
    this.menuButton = c;
  }

  // ---- Fullscreen button ----------------------------------------------------
  // Fullscreen hides the browser bars and lets Android lock landscape.
  createFullscreenButton() {
    const s = UI.BUTTON_SIZE;
    const c = this.add.container(0, 0).setDepth(UI.DEPTH);
    this.fsBg = this.add.graphics();
    this.fsBg.fillStyle(0x000000, 0.35).fillRoundedRect(-s / 2, -s / 2, s, s, 12);
    this.fsBg.lineStyle(2, 0xffffff, 0.5).strokeRoundedRect(-s / 2, -s / 2, s, s, 12);
    this.fsIcon = this.add.graphics();
    c.add([this.fsBg, this.fsIcon]);
    c.setSize(s + 16, s + 16);
    c.setInteractive({ useHandCursor: true });
    // pointerup (not down): browsers only allow fullscreen from "user activation".
    c.on('pointerup', () => this.toggleFullscreen());
    this.fsButton = c;
    this.drawFullscreenIcon();

    this.scale.on('enterfullscreen', this.onFullscreenChange, this);
    this.scale.on('leavefullscreen', this.onFullscreenChange, this);
  }

  drawFullscreenIcon() {
    const g = this.fsIcon;
    const full = this.scale.isFullscreen;
    const a = 12;      // outer half-size
    const b = 5;       // corner arm length
    g.clear().lineStyle(3, 0xffffff, 0.9);
    const corner = (sx, sy) => {
      const ox = full ? sx * (a - b) : sx * a;
      const oy = full ? sy * (a - b) : sy * a;
      g.beginPath();
      g.moveTo(ox - sx * (full ? -b : b), oy);
      g.lineTo(ox, oy);
      g.lineTo(ox, oy - sy * (full ? -b : b));
      g.strokePath();
    };
    corner(-1, -1); corner(1, -1); corner(-1, 1); corner(1, 1);
  }

  toggleFullscreen() {
    if (this.scale.isFullscreen) {
      this.scale.stopFullscreen();
    } else {
      this.scale.startFullscreen();
    }
  }

  onFullscreenChange() {
    this.drawFullscreenIcon();
    const orientation = screen.orientation;
    try {
      if (this.scale.isFullscreen) {
        if (orientation && orientation.lock) orientation.lock('landscape').catch(() => {});
      } else if (orientation && orientation.unlock) {
        orientation.unlock();
      }
    } catch (e) { /* not supported (desktop / iOS): ignore */ }
    this.time.delayedCall(250, () => this.scale.refresh());
  }

  // ---- Debug overlay (?debug=1) --------------------------------------------
  createDebugText() {
    this.debugText = this.add.text(8, 6, '', {
      fontFamily: 'monospace', fontSize: '12px', color: '#ffffff',
      backgroundColor: 'rgba(0,0,0,0.5)', padding: { x: 4, y: 2 },
    }).setDepth(UI.DEPTH + 5);
    this.time.addEvent({ delay: 250, loop: true, callback: () => this.updateDebugText() });
  }

  updateDebugText() {
    const game = this.scene.get('Game');
    const p = game && game.player;
    if (!p) return;
    const cam = game.cameras.main;
    const j = this.joystick;
    this.debugText.setText([
      `fps ${this.game.loop.actualFps.toFixed(0)}  zoom ${cam.zoom.toFixed(2)}`,
      `pos ${p.x.toFixed(0)},${p.y.toFixed(0)}  face ${p.facing}`,
      `joy ${j.active ? 'on ' : 'off'} ${j.x.toFixed(2)},${j.y.toFixed(2)}  run ${p.isRunning ? 'YES' : 'no'}`,
      `energy ${this.systems.energy.value.toFixed(1)}${this.systems.energy.exhausted ? ' (exhausted)' : ''}`,
      `screen ${this.scale.width}x${this.scale.height}`,
    ]);
  }
}

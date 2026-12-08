import { PLAYER, FONT } from '../config.js';
import { showFatal } from '../ui/fatal.js';
import { createSystems } from '../systems/GameSystems.js';

// Boot: loads every asset (with a loading bar), builds the animations, then
// hands over to the Game scene.
export default class Boot extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    this.cameras.main.setBackgroundColor('#1b2a1f');
    this.createLoadingBar();

    this.load.on('loaderror', (file) => {
      showFatal(`Failed to load "${file.key}"\n${file.url}\n\nIf you opened index.html directly from disk, ` +
        'serve the folder over http instead (see README).');
    });

    // Paths are relative so the game works from a GitHub Pages sub-path (/repo-name/).
    this.load.image('tiles', 'assets/tiles/tileset.png');
    this.load.tilemapTiledJSON('town', 'assets/maps/town.json');
    this.load.spritesheet('player', 'assets/characters/player.png', {
      frameWidth: PLAYER.FRAME_SIZE,
      frameHeight: PLAYER.FRAME_SIZE,
    });
  }

  create() {
    this.createPlayerAnimations();

    // Game-wide systems (clock, calendar, sleep, activities, menus), created once.
    if (!this.game.systems) this.game.systems = createSystems();

    // Canvas text can't use a web font until the browser has loaded it, so wait
    // (at most 3 s, then fall back to monospace) before the HUD is created.
    const fontReady = document.fonts && document.fonts.load
      ? document.fonts.load(`16px ${FONT.FAMILY.split(',')[0]}`).catch(() => {})
      : Promise.resolve();
    const timeout = new Promise((resolve) => setTimeout(resolve, 3000));
    Promise.race([fontReady, timeout]).then(() => this.scene.start('Game'));
  }

  createLoadingBar() {
    const { width, height } = this.scale;
    const barW = Math.min(320, width * 0.6);
    const x = (width - barW) / 2;
    const y = height / 2;
    const frame = this.add.graphics();
    frame.lineStyle(2, 0xe8f2ea, 0.9).strokeRect(x - 2, y - 2, barW + 4, 16);
    const fill = this.add.graphics();
    this.add.text(width / 2, y - 24, 'Loading...', {
      fontFamily: 'system-ui, sans-serif', fontSize: '16px', color: '#e8f2ea',
    }).setOrigin(0.5);
    this.load.on('progress', (p) => {
      fill.clear().fillStyle(0x8fd28f, 1).fillRect(x, y, barW * p, 12);
    });
  }

  // Spritesheet layout: 4 columns x 4 rows. Rows = down, left, right, up.
  // Columns = idle, step A, idle, step B.
  createPlayerAnimations() {
    ['down', 'left', 'right', 'up'].forEach((dir, row) => {
      const base = row * 4;
      this.anims.create({
        key: `player-idle-${dir}`,
        frames: [{ key: 'player', frame: base }],
        frameRate: 1,
        repeat: -1,
      });
      this.anims.create({
        key: `player-walk-${dir}`,
        frames: [1, 2, 3, 0].map((c) => ({ key: 'player', frame: base + c })),
        frameRate: PLAYER.WALK_FPS,
        repeat: -1,
      });
    });
  }
}

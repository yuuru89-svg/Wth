import { UI } from '../config.js';
import { textStyle, uiScale } from './widgets.js';

// 8x8 pixel icons for the day periods. Letters map to the palette below.
const ICONS = {
  morning: [            // sun rising over grass
    '........',
    '...OO...',
    '.O.YY.O.',
    '..YYYY..',
    '.YYYYYY.',
    'YYYYYYYY',
    'GGGGGGGG',
    'gggggggg',
  ],
  afternoon: [          // full sun
    '...OO...',
    '.O.YY.O.',
    '..YYYY..',
    'OYYYYYYO',
    'OYYYYYYO',
    '..YYYY..',
    '.O.YY.O.',
    '...OO...',
  ],
  evening: [            // sun setting
    '........',
    '...OO...',
    '.O.YY.O.',
    '..YYYY..',
    '.YYYYYY.',
    'YYYYYYYY',
    'GGGGGGGG',
    'gggggggg',
  ],
  night: [              // crescent moon and a star
    '..WWW...',
    '.WW.....',
    'WW....S.',
    'WW......',
    'WW......',
    '.WW.....',
    '..WWW...',
    '........',
  ],
};

const BOLT = [          // energy icon
  '...YYY..',
  '..YYY...',
  '.YYY....',
  '.YYYYY..',
  '...YYY..',
  '..YY....',
  '.YY.....',
  '.Y......',
];
const BOLT_PALETTE = { Y: 0xffd23f };

const ENERGY_COLORS = { high: 0x66bb6a, mid: 0xffca28, low: 0xef5350 };

const PALETTES = {
  morning:   { Y: 0xffe082, O: 0xffb74d, G: 0x6abf69, g: 0x3f8f4a },
  afternoon: { Y: 0xffd23f, O: 0xff9f1c },
  evening:   { Y: 0xff7043, O: 0xffb74d, G: 0x6a4c93, g: 0x3d2c63 },
  night:     { W: 0xf4f1de, S: 0xffe082 },
};

const PERIOD_COLORS = {
  morning: '#ffe082',
  afternoon: '#ffd23f',
  evening: '#ff8a65',
  night: '#9fb4ff',
};

// Hud: top-left panel with the clock, day period, date and the ENERGY BAR (the
// only energy bar in the game). It lives in the UI scene (screen space) and is
// small. The clock part redraws once per game minute; the bar redraws whenever
// the energy value changes enough to move a pixel, so it is always exact.
export default class Hud {
  /**
   * @param {Phaser.Scene} scene  the UI scene
   * @param {object} systems       game.systems
   */
  constructor(scene, systems) {
    this.scene = scene;
    this.time = systems.time;
    this.energy = systems.energy;
    this.rest = systems.rest;
    const depth = UI.DEPTH + 20;     // above the menu backdrop so the clock stays visible

    this.bg = scene.add.graphics().setDepth(depth);
    this.icon = scene.add.graphics().setDepth(depth + 1);
    this.timeText = scene.add.text(0, 0, '', textStyle(18)).setDepth(depth + 1);
    this.periodText = scene.add.text(0, 0, '', textStyle(10)).setDepth(depth + 1);
    this.dateText = scene.add.text(0, 0, '', textStyle(10, '#cfd8dc')).setDepth(depth + 1);
    this.energyGfx = scene.add.graphics().setDepth(depth + 1);
    this.energyText = scene.add.text(0, 0, '', textStyle(10)).setDepth(depth + 1);

    this.panel = { x: 0, y: 0, w: 0, h: 0 };
    this.lastKey = '';
    this.size = { w: 0, h: 0 };
    this.energyGeo = null;           // set by refresh(): where the bar is
    this.energyKey = '';             // last drawn bar state, to skip redundant redraws

    this.time.on('minutechange', this.refresh, this);
    this.energy.on('change', this.drawEnergy, this);
    this.rest.on('start', this.drawEnergy, this);
    this.rest.on('stop', this.drawEnergy, this);
    scene.events.once('shutdown', () => {
      this.time.off('minutechange', this.refresh, this);
      this.energy.off('change', this.drawEnergy, this);
      this.rest.off('start', this.drawEnergy, this);
      this.rest.off('stop', this.drawEnergy, this);
    });
  }

  /** Bottom edge of the panel, so other overlays (debug text) can sit below it. */
  get bottom() {
    return this.panel.y + this.panel.h;
  }

  layout(width, height) {
    this.size = { w: width, h: height };
    this.lastKey = '';               // force re-style + redraw
    this.refresh();
  }

  refresh() {
    const { w, h } = this.size;
    if (!w) return;
    const now = this.time.now;
    const p = now.period;
    const date = now.date;
    const dateStr = `Day ${date.day} · ${date.monthName} · Year ${date.year}`;

    this.timeText.setText(now.time);
    this.periodText.setText(p.name).setColor(PERIOD_COLORS[p.id] || '#ffffff');
    this.dateText.setText(dateStr);

    // Re-layout only when something that affects size/icon changed (not every minute).
    const key = `${w}x${h}|${p.id}|${dateStr}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const k = uiScale(h);
    const cell = Math.max(2, Math.round(2 * k));       // pixel size of the icon grid
    const iconSize = cell * 8;
    const pad = Math.round(8 * k);
    const gap = Math.round(8 * k);
    const margin = Math.max(8, Math.round(10 * k));

    this.timeText.setFontSize(`${Math.round(18 * k)}px`);
    this.periodText.setFontSize(`${Math.round(10 * k)}px`);
    this.dateText.setFontSize(`${Math.round(10 * k)}px`);

    this.energyText.setFontSize(`${Math.round(10 * k)}px`);
    this.energyText.setText('100 REST');                 // widest text, reserves its space
    const energyTextW = this.energyText.width;
    const row3H = Math.max(iconSize, this.energyText.height);
    const rowGap = Math.round(6 * k);

    const row1H = Math.max(iconSize, this.timeText.height);
    const row1W = iconSize + gap + this.timeText.width + gap + this.periodText.width;
    const innerW = Math.max(row1W, this.dateText.width);
    const pw = innerW + pad * 2;
    const ph = pad + row1H + rowGap + this.dateText.height + rowGap + row3H + pad;
    const px = margin;
    const py = margin;
    this.panel = { x: px, y: py, w: pw, h: ph };

    this.bg.clear();
    this.bg.fillStyle(0x10161f, 0.78).fillRect(px, py, pw, ph);
    this.bg.lineStyle(2, 0xffffff, 0.55).strokeRect(px + 1, py + 1, pw - 2, ph - 2);

    const rowY = py + pad;
    this.drawIcon(p.id, px + pad, rowY + (row1H - iconSize) / 2, cell);
    this.timeText.setPosition(px + pad + iconSize + gap, rowY + (row1H - this.timeText.height) / 2);
    this.periodText.setPosition(
      this.timeText.x + this.timeText.width + gap,
      rowY + (row1H - this.periodText.height) / 2 + 1,
    );
    this.dateText.setPosition(px + pad, rowY + row1H + rowGap);

    // Energy row: [bolt] [bar............] [value]
    const row3Y = rowY + row1H + rowGap + this.dateText.height + rowGap;
    const barX = px + pad + iconSize + gap;
    const barW = Math.max(40, innerW - iconSize - gap - gap - energyTextW);
    const barH = Math.max(10, Math.round(12 * k));
    this.energyGeo = {
      boltX: px + pad, boltY: row3Y + (row3H - iconSize) / 2, cell,
      barX, barY: row3Y + (row3H - barH) / 2, barW, barH,
      textX: barX + barW + gap, textY: row3Y + (row3H - this.energyText.height) / 2,
    };
    this.energyKey = '';
    this.drawEnergy();
  }

  /**
   * Draws the energy row from the REAL current value. Called on every energy
   * change; it only redraws when the bar's pixel width, colour band, rest state
   * or number actually changed.
   */
  drawEnergy() {
    const geo = this.energyGeo;
    if (!geo) return;
    const e = this.energy;
    const ratio = Phaser.Math.Clamp(e.value / e.max, 0, 1);
    const innerW = geo.barW - 4;
    const fill = Math.floor(ratio * innerW);
    const band = ratio > 0.5 ? 'high' : ratio > 0.25 ? 'mid' : 'low';
    const resting = this.rest.active;
    const label = `${Math.round(e.value)}${resting ? ' REST' : ''}`;
    const key = `${fill}|${band}|${resting}|${label}|${e.exhausted}`;
    if (key === this.energyKey) return;
    this.energyKey = key;

    const g = this.energyGfx;
    g.clear();
    this.drawGrid(g, BOLT, BOLT_PALETTE, geo.boltX, geo.boltY, geo.cell);
    g.fillStyle(0x0b0f16, 1).fillRect(geo.barX, geo.barY, geo.barW, geo.barH);
    if (fill > 0) g.fillStyle(ENERGY_COLORS[band], 1).fillRect(geo.barX + 2, geo.barY + 2, fill, geo.barH - 4);
    g.fillStyle(0x0b0f16, 0.55);                            // 25% / 50% / 75% ticks
    [0.25, 0.5, 0.75].forEach((t) => g.fillRect(geo.barX + 2 + Math.floor(innerW * t), geo.barY + 2, 1, geo.barH - 4));
    g.lineStyle(2, 0xffffff, 0.8).strokeRect(geo.barX + 1, geo.barY + 1, geo.barW - 2, geo.barH - 2);

    this.energyText.setText(label)
      .setColor(resting ? '#4fc3f7' : e.exhausted ? '#ef5350' : '#ffffff')
      .setPosition(geo.textX, geo.textY);
  }

  drawGrid(g, grid, pal, x, y, cell) {
    grid.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const color = pal[row[rx]];
        if (color === undefined) continue;
        g.fillStyle(color, 1).fillRect(x + rx * cell, y + ry * cell, cell, cell);
      }
    });
  }

  drawIcon(periodId, x, y, cell) {
    const g = this.icon;
    g.clear();
    const grid = ICONS[periodId];
    const pal = PALETTES[periodId];
    if (!grid || !pal) return;
    grid.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const color = pal[row[rx]];
        if (color === undefined) continue;
        g.fillStyle(color, 1).fillRect(x + rx * cell, y + ry * cell, cell, cell);
      }
    });
  }
}

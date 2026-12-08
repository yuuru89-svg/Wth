import { TILE_SIZE, CAMERA, DEPTH, DEBUG } from '../config.js';
import Player from '../entities/Player.js';
import MovementSystem from '../systems/Movement.js';
import Lighting from '../systems/Lighting.js';

// Game: builds the world (tilemap, collisions), spawns the player and sets up
// the camera. Per-frame movement logic lives in Player + MovementSystem.
export default class Game extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  create() {
    this.createMap();
    this.createPlayer();
    this.createCamera();

    // Time-of-day lighting for the world (the UI scene is never tinted).
    this.lighting = new Lighting(this, this.game.systems.time, this.player);

    // The UI (joystick, fullscreen button) is its own scene drawn on top, so it
    // is never affected by the world camera's zoom or scroll.
    this.scene.launch('UI');

    this.scale.on('resize', this.applyZoom, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.applyZoom, this));
  }

  createMap() {
    const map = this.make.tilemap({ key: 'town' });
    // margin 1 / spacing 2 matches the extruded tileset (prevents seams when zoomed).
    const tileset = map.addTilesetImage('town-tiles', 'tiles', TILE_SIZE, TILE_SIZE, 1, 2);

    this.map = map;
    this.mapWidth = map.widthInPixels;
    this.mapHeight = map.heightInPixels;

    this.groundLayer = map.createLayer('ground', tileset).setDepth(DEPTH.GROUND);
    this.objectsLayer = map.createLayer('objects', tileset).setDepth(DEPTH.OBJECTS);
    // Tree canopies: drawn over the player so you can walk "under" them.
    this.aboveLayer = map.createLayer('above', tileset).setDepth(DEPTH.ABOVE);

    // Any tile with the custom property collides=true (set in Tiled) is solid.
    this.groundLayer.setCollisionByProperty({ collides: true });
    this.objectsLayer.setCollisionByProperty({ collides: true });

    this.physics.world.setBounds(0, 0, this.mapWidth, this.mapHeight);

    if (DEBUG) {
      const g = this.add.graphics().setDepth(DEPTH.ABOVE + 1);
      this.objectsLayer.renderDebug(g, {
        tileColor: null,
        collidingTileColor: new Phaser.Display.Color(255, 60, 60, 90),
      });
      this.groundLayer.renderDebug(g, {
        tileColor: null,
        collidingTileColor: new Phaser.Display.Color(60, 120, 255, 90),
      });
    }
  }

  createPlayer() {
    const spawn = this.map.findObject('spawns', (o) => o.name === 'player');
    const x = spawn ? spawn.x : this.mapWidth / 2;
    const y = spawn ? spawn.y : this.mapHeight / 2;

    this.movement = new MovementSystem(this);
    this.player = new Player(this, x, y, this.movement);

    this.physics.add.collider(this.player, this.groundLayer);
    this.physics.add.collider(this.player, this.objectsLayer);
  }

  createCamera() {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.mapWidth, this.mapHeight);
    cam.setRoundPixels(true);
    this.applyZoom();
    cam.centerOn(this.player.x, this.player.y);        // no swoop on the first frame
    cam.startFollow(this.player, true, CAMERA.LERP, CAMERA.LERP);
  }

  // Same on-screen tile size on every device: zoom is derived from the screen
  // height. Also never zoom out so far that the map no longer fills the view.
  applyZoom() {
    const { width, height } = this.scale;
    let zoom = height / (TILE_SIZE * CAMERA.TILES_VISIBLE_VERTICAL);
    zoom = Math.round(zoom / CAMERA.ZOOM_STEP) * CAMERA.ZOOM_STEP;
    zoom = Phaser.Math.Clamp(zoom, CAMERA.MIN_ZOOM, CAMERA.MAX_ZOOM);
    zoom = Math.max(zoom, width / this.mapWidth, height / this.mapHeight);
    this.cameras.main.setZoom(zoom);
  }

  update(time, delta) {
    const { time: clock, energy, rest } = this.game.systems;
    this.player.update();

    // Energy only changes while game time passes: 0 while a menu / activity /
    // sleep has paused the clock, and the same per-frame cap as the clock.
    const activeMs = clock.isPaused ? 0 : Math.min(delta, clock.maxFrameDeltaMs);
    energy.update(activeMs, {
      running: this.player.isRunning,
      moving: this.player.isMoving,
      resting: rest.active,
    });

    // The one place the game clock is driven. It only advances while no menu /
    // activity / sleep has paused it; the player, physics and animations above
    // keep running regardless.
    clock.update(delta);

    // Lighting follows the clock every frame, also while it is paused (e.g. a
    // menu activity skipped time: the colour glides to the new time of day).
    this.lighting.update(delta);
  }
}

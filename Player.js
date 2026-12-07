import { PLAYER, DEPTH } from '../config.js';

// Player: a physics sprite that asks the MovementSystem where to go and
// handles velocity, facing and animation. All gameplay "life sim" systems of
// later phases will attach to this entity, never to the scene.
export default class Player extends Phaser.Physics.Arcade.Sprite {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} x
   * @param {number} y
   * @param {import('../systems/Movement.js').default} movement
   */
  constructor(scene, x, y, movement) {
    super(scene, x, y, 'player', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.movement = movement;
    this.facing = 'down';
    this.dir = new Phaser.Math.Vector2();
    this.setDepth(DEPTH.PLAYER);

    // Collide with the feet only, so the head can overlap tree canopies / walls.
    this.body.setSize(PLAYER.BODY_WIDTH, PLAYER.BODY_HEIGHT);
    this.body.setOffset(PLAYER.BODY_OFFSET_X, PLAYER.BODY_OFFSET_Y);
    this.body.setCollideWorldBounds(true);

    this.play(`player-idle-${this.facing}`);
  }

  get isMoving() {
    return this.dir.lengthSq() > 0;
  }

  update() {
    const v = this.movement.getVector(this.dir);
    this.body.setVelocity(v.x * PLAYER.SPEED, v.y * PLAYER.SPEED);

    if (this.isMoving) {
      this.updateFacing(v);
      this.anims.play(`player-walk-${this.facing}`, true);
    } else {
      this.anims.play(`player-idle-${this.facing}`, true);
    }
  }

  // Pick the sprite row. On exact diagonals the horizontal row wins.
  updateFacing(v) {
    const ax = Math.abs(v.x);
    const ay = Math.abs(v.y);
    if (ax >= ay - 1e-3 && ax > 1e-3) {
      this.facing = v.x < 0 ? 'left' : 'right';
    } else if (ay > 1e-3) {
      this.facing = v.y < 0 ? 'up' : 'down';
    }
  }
}

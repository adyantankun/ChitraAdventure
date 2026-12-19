CHITRA - PHASER-READY ART PACK
================================

All source images had transparent backgrounds. The original images are preserved in the original ZIP you uploaded.
This pack contains normalized individual frames and sprite sheets.

SPRITE SHEET SPECS
- idle.png: 32 frames, 8 columns x 4 rows, frame size 512x512
- walk.png: 8 frames, 4 columns x 2 rows, frame size 512x512
- laying_standing.png: 16 frames, 4 columns x 4 rows, frame size 512x512

The upright idle and walking frames have been scaled to a common character height and aligned to a shared foot baseline.
Lying/standing frames are centered within their cells because the pose changes from upright to horizontal.

PHASER 3 EXAMPLE
----------------

preload() {
  this.load.spritesheet('chitra-idle', 'assets/characters/chitra/spritesheets/idle.png',
    { frameWidth: 512, frameHeight: 512 });
  this.load.spritesheet('chitra-walk', 'assets/characters/chitra/spritesheets/walk.png',
    { frameWidth: 512, frameHeight: 512 });
  this.load.spritesheet('chitra-lying-standing', 'assets/characters/chitra/spritesheets/laying_standing.png',
    { frameWidth: 512, frameHeight: 512 });
}

create() {
  this.anims.create({
    key: 'chitra-idle',
    frames: this.anims.generateFrameNumbers('chitra-idle', { start: 0, end: 31 }),
    frameRate: 8,
    repeat: -1
  });

  this.anims.create({
    key: 'chitra-walk',
    frames: this.anims.generateFrameNumbers('chitra-walk', { start: 0, end: 7 }),
    frameRate: 10,
    repeat: -1
  });

  // Frames 0-3: standing to lying down
  this.anims.create({
    key: 'chitra-lie-down',
    frames: this.anims.generateFrameNumbers('chitra-lying-standing', { start: 0, end: 3 }),
    frameRate: 7,
    repeat: 0
  });

  // Frames 4-10: lying pose loop
  this.anims.create({
    key: 'chitra-lying-idle',
    frames: this.anims.generateFrameNumbers('chitra-lying-standing', { start: 4, end: 10 }),
    frameRate: 5,
    repeat: -1
  });

  // Frames 11-15: getting back up
  this.anims.create({
    key: 'chitra-stand-up',
    frames: this.anims.generateFrameNumbers('chitra-lying-standing', { start: 11, end: 15 }),
    frameRate: 7,
    repeat: 0
  });
}

NOTE
----
The example is an animation setup only. It does not yet include movement, physics, collisions, camera, or Tiled map loading.
Before using the sprites in the game, confirm that the character scale looks right against the tile size in your Tiled map.

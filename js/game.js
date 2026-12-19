const config = {
  type: Phaser.AUTO,

  width: 960,
  height: 540,

  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 800 },
      debug: false
    }
  },

  scene: [AdventureScene],

  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },

  render: {
    pixelArt: true,
    antialias: false,
    roundPixels: true
  }
};

new Phaser.Game(config);
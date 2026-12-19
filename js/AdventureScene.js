
// ============================================================
// CHITRA ADVENTURE — MAP1 GAMEPLAY SCENE
// Phaser 3.90
// ============================================================

const MAP_CONFIG_PATH = 'maps/map-config.json';
const DEFAULT_MAP_PATH = 'maps/Map1.json';

const DEPTH = {
  background: -300000,
  world: 0,
  ySort: 100000,
  foreground: 300000,
  ui: 1000000,
  layerStep: 100
};

const CHITRA_ROOT = 'assets/characters/chitra/chitra_phaser_ready';
const TENGU_ROOT = 'assets/characters/enemies/Yamabushi_tengu';
const FX_ROOT = 'assets/effects/map-fx';

const ANIM_CONFIG = {
  chitraIdle: {
    sheet: 'chitraIdle',
    start: 0,
    end: 31,
    rate: 8,
    repeat: -1,
    scale: 0.10
  },

  chitraWalk: {
    sheet: 'chitraWalk',
    start: 0,
    end: 7,
    rate: 10,
    repeat: -1,
    scale: 0.10
  },

  // New LayyingandStanding.png sheet.
  chitraLieLoop: {
    sheet: 'chitraSit',
    start: 4,
    end: 10,
    rate: 4,
    repeat: -1,
    scale: 0.20
  },

  chitraStandUp: {
    sheet: 'chitraSit',
    start: 11,
    end: 15,
    rate: 7,
    repeat: 0,
    scale: 0.20
  },

  adyanRiseUp: {
    sheet: 'adyanRise',
    start: 4,
    end: 11,
    rate: 8,
    repeat: 0,
    scale: 0.10
  },

  adyanWalk: {
    sheet: 'adyanWalk',
    start: 0,
    end: 15,
    rate: 10,
    repeat: -1,
    scale: 0.08
  }
};

const TUNING = {
  chitra: {
    walkSpeed: 75,
    runSpeed: 145,
    jumpVelocity: -300,

    feetOffsetStanding: 4.1,
    feetOffsetLying: 9,

    body: {
      lying: {
        size: [200, 125],
        offset: [28, 65]
      },

      upright: {
        size: [180, 420],
        offset: [166, 45]
      },

      uprightPicnic: {
        size: [90, 210],
        offset: [83, 22]
      }
    }
  },

  adyan: {
    riseScale: 0.20,
    walkScale: 0.18,
    walkSpeed: 48,

    body: {
      rise: {
        size: [200, 220],
        offset: [28, 20]
      },

      walk: {
        size: [140, 300],
        offset: [45, 50]
      }
    }
  },

  tengu: {
    scale: 0.68
  }
};


// ============================================================
// TILED HELPERS
// ============================================================

function getTiledProperty(properties, name, fallback = undefined) {
  if (!Array.isArray(properties)) {
    return fallback;
  }

  const property = properties.find(
    (entry) => entry && entry.name === name
  );

  return property ? property.value : fallback;
}


function flattenLayers(
  layers,
  offsetX = 0,
  offsetY = 0,
  visible = true,
  opacity = 1,
  groupPath = '',
  inheritedRole = 'world',
  inheritedDepthMode = 'fixed'
) {
  const out = [];

  (layers || []).forEach((layer) => {
    const ox =
      offsetX +
      (layer.offsetx || 0) +
      (layer.x || 0);

    const oy =
      offsetY +
      (layer.offsety || 0) +
      (layer.y || 0);

    const shown =
      visible &&
      layer.visible !== false;

    const alpha =
      opacity *
      (layer.opacity === undefined ? 1 : layer.opacity);

    const fullName = groupPath
      ? `${groupPath}/${layer.name}`
      : layer.name;

    const nameSuggestsBackground =
      /^(bg|background)(_|\b)/i.test(layer.name || '');

    const nameSuggestsForeground =
      /^(fg|foreground)(_|\b)/i.test(layer.name || '');

    const role = String(
      getTiledProperty(
        layer.properties,
        'renderRole',
        nameSuggestsBackground
          ? 'background'
          : nameSuggestsForeground
            ? 'foreground'
            : inheritedRole
      )
    ).toLowerCase();

    const depthMode = String(
      getTiledProperty(
        layer.properties,
        'depthMode',
        inheritedDepthMode
      )
    ).toLowerCase();

    if (layer.type === 'group') {
      out.push(
        ...flattenLayers(
          layer.layers,
          ox,
          oy,
          shown,
          alpha,
          fullName,
          role,
          depthMode
        )
      );
    } else {
      out.push({
        ...layer,

        _mapName: fullName,

        _ox: ox,
        _oy: oy,

        _visible: shown,
        _opacity: alpha,

        _renderRole: [
          'background',
          'world',
          'foreground',
          'logic'
        ].includes(role)
          ? role
          : 'world',

        _depthMode: depthMode === 'ysort'
          ? 'ySort'
          : 'fixed'
      });
    }
  });

  return out;
}


function resolvePath(basePath, relPath) {
  const parts = basePath.split('/');

  parts.pop();

  (relPath || '').split('/').forEach((part) => {
    if (!part || part === '.') {
      return;
    }

    if (part === '..') {
      parts.pop();
    } else {
      parts.push(part);
    }
  });

  return parts.join('/');
}


function safeKey(value) {
  return String(value || 'asset')
    .replace(/[^a-zA-Z0-9]/g, '_');
}


function getWorldBounds(mapData, flatLayers) {
  const tw = mapData.tilewidth || 32;
  const th = mapData.tileheight || 32;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const include = (x1, y1, x2, y2) => {
    minX = Math.min(minX, x1);
    minY = Math.min(minY, y1);

    maxX = Math.max(maxX, x2);
    maxY = Math.max(maxY, y2);
  };

  flatLayers.forEach((layer) => {
    if (layer.type === 'tilelayer') {
      if (layer.chunks && layer.chunks.length) {
        layer.chunks.forEach((chunk) => {
          include(
            layer._ox + chunk.x * tw,
            layer._oy + chunk.y * th,

            layer._ox + (chunk.x + chunk.width) * tw,
            layer._oy + (chunk.y + chunk.height) * th
          );
        });
      } else {
        include(
          layer._ox,
          layer._oy,

          layer._ox + (layer.width || mapData.width) * tw,
          layer._oy + (layer.height || mapData.height) * th
        );
      }
    } else if (layer.type === 'objectgroup') {
      (layer.objects || []).forEach((object) => {
        const tileObject = object.gid !== undefined;

        const shapePoints = object.polygon || object.polyline;

        if (!tileObject && Array.isArray(shapePoints) && shapePoints.length) {
          const rotation = Phaser.Math.DegToRad(object.rotation || 0);
          const cos = Math.cos(rotation);
          const sin = Math.sin(rotation);

          const worldPoints = shapePoints.map((point) => ({
            x: layer._ox + object.x + point.x * cos - point.y * sin,
            y: layer._oy + object.y + point.x * sin + point.y * cos
          }));

          include(
            Math.min(...worldPoints.map((point) => point.x)),
            Math.min(...worldPoints.map((point) => point.y)),
            Math.max(...worldPoints.map((point) => point.x)),
            Math.max(...worldPoints.map((point) => point.y))
          );

          return;
        }

        include(
          layer._ox + object.x,
          layer._oy + object.y -
            (tileObject ? (object.height || 0) : 0),

          layer._ox + object.x + (object.width || 0),

          layer._oy + object.y +
            (tileObject ? 0 : (object.height || 0))
        );
      });
    } else if (layer.type === 'imagelayer') {
      include(
        layer._ox,
        layer._oy,

        layer._ox + (layer.imagewidth || 0),
        layer._oy + (layer.imageheight || 0)
      );
    }
  });

  if (!Number.isFinite(minX)) {
    return {
      minX: 0,
      minY: 0,
      maxX: mapData.width * tw,
      maxY: mapData.height * th
    };
  }

  const padding = 96;

  return {
    minX: Math.floor(minX - padding),
    minY: Math.floor(minY - padding),

    maxX: Math.ceil(maxX + padding),
    maxY: Math.ceil(maxY + padding)
  };
}


// ============================================================
// ADVENTURE SCENE
// ============================================================

class AdventureScene extends Phaser.Scene {

  constructor() {
    super('AdventureScene');

    this.canMove = false;
    this.chitraState = 'cutscene';

    this.mapLoadQueued = false;
  }


  // ==========================================================
  // PRELOAD
  // ==========================================================

  preload() {
    this.assetLoadErrors = [];

    this.load.on('loaderror', (file) => {
      const failed =
        file && (file.src || file.url || file.key || 'unknown asset');

      this.assetLoadErrors.push(String(failed));

      console.error(
        '[ChitraAdventure] Asset failed to load:',
        failed
      );

      if (
        file &&
        file.key === 'mapConfig' &&
        !this.mapLoadQueued
      ) {
        console.warn(
          '[ChitraAdventure] Map config unavailable; using the default map.'
        );

        this.queueMapData(DEFAULT_MAP_PATH);
      }
    });


    this.load.once('filecomplete-json-mapConfig', () => {
      const config =
        this.cache.json.get('mapConfig') || {};

      let selectedMap = String(
        config.map || 'Map1.json'
      )
        .replace(/\\/g, '/')
        .replace(/^\/+/, '');

      if (selectedMap.includes('..')) {
        selectedMap = 'Map1.json';
      }

      const mapPath = selectedMap.startsWith('maps/')
        ? selectedMap
        : `maps/${selectedMap}`;

      this.queueMapData(mapPath);
    });


    this.load.json(
      'mapConfig',
      MAP_CONFIG_PATH
    );


    // CHITRA — BEFORE BLESSING.
    // All unblessed equipment/combat artwork lives in this folder.
    const beforeBlessing = `${CHITRA_ROOT}/spritesheets/before blessing`;

    const beforeBlessingSheets = [
      ['chitraIdle', 'idle.png', 512,512,471,0.100],
      ['chitraWalk', 'walk.png', 512, 512,458,0.106],
      ['chitraSit', 'LayyingandStanding.png', 256, 256,238,0.200],
      ['chitraIdleSword', 'idlewithsword.png', 168,189,176,0.269],
      ['chitraWalkSword', 'walkingwithsword.png', 224,378,354,0.138],
      ['chitraRunNoSwordLocked', 'Running.png', 256, 256],
      ['chitraRun', 'runningwithsword.png', 224,378,353,0.140],
      ['chitraPickup', 'PickupAligned.png', 512,512,462,0.107],
      ['chitraPunch', 'Punching.png', 256,341,326,0.154],
      ['chitraSlap', 'Slapping.png', 256, 341,321,0.150],
      ['chitraAttackSword', 'AttackSword.png', 256,256,186,0.365],
      ['chitraJumpAttackSword', 'JumpAttackSword.png', 256,256,186,0.365],
      ['chitraJump', 'Jump.png', 640,512,498,0.107]
    ];

    beforeBlessingSheets.forEach(([key, file, frameWidth, frameHeight]) => {
      this.load.spritesheet(
        key,
        `${beforeBlessing}/${file}`,
        { frameWidth, frameHeight }
      );
    });

    // Shared traversal / temple actions remain outside the two combat folders.
    const sharedChitraSheets = [
      ['chitraWet', 'Wet_Skirt.png', 256,341,327,0.151],
      ['chitraWetWalk', 'wetwalking.png', 256,256,247,0.190],
      ['chitraDry', 'dryingspin.png', 256,256,240,0.190],
      ['chitraPray', 'Pray_To_Krishna.png', 256,341,329,0.143]
    ];

       sharedChitraSheets.forEach(([key, file, frameWidth, frameHeight]) => {
      this.load.spritesheet(
        key,
        `${CHITRA_ROOT}/spritesheets/${file}`,
        { frameWidth, frameHeight }
      );
    });

    // CHITRA — AFTER BLESSING.
    // These are loaded separately so the blessing can switch the whole
    // movement/combat set without changing the pre-blessing animations.
    const afterBlessing = `${CHITRA_ROOT}/spritesheets/after blessing`;

    const afterBlessingSheets = [
      ['chitraBlessedWalk', 'Blessedwalk.png',  256,341,325,0.152],
      ['chitraBlessedRun', 'BlessedRunning.png',  256,341,325,0.157],
      ['chitraBlessedAttack1', 'blessedattack1.png', 256,255,240,0.199],
      ['chitraBlessedAttack2', 'blessedattack2.png', 288,288,272,0.176],
      ['chitraBlessedPowerAttack', 'Blessed_Sword_D+attack.png', 256,341,321,0.162],
      ['chitraBlessedJump', 'blessedjump.png', 256,341,324,0.158],
      ['chitraBlessedJumpAttack', 'Blessed_Sword_Jump_attack.png', 230,216,203,0.236],
      ['chitraDeath', 'death.png', 256,256,240,0.197],
      ['chitraRespawn', 'respawn.png', 256,256,243,0.220],
      ['chitraHealingPrayer', 'Healing_Pray.png', 256,341,327,0.150]
    ];

    afterBlessingSheets.forEach(([key, file, frameWidth, frameHeight]) => {
      this.load.spritesheet(
        key,
        `${afterBlessing}/${file}`,
        { frameWidth, frameHeight }
      );
    });


    // Adyan animations

    this.load.spritesheet(
      'adyanWalk',
      'assets/characters/adyan/walking.png',
      {
        frameWidth: 256,
        frameHeight: 256
      }
    );

    this.load.spritesheet(
      'adyanRise',
      'assets/characters/adyan/sittingandstanding.png',
      {
        frameWidth: 256,
        frameHeight: 256
      }
    );

    this.load.spritesheet(
      'adyanCakeIdle',
      'assets/characters/adyan/cakeidle.png',
      {
        frameWidth: 256,
        frameHeight: 256
      }
    );

    this.load.spritesheet(
      'adyanCakeWalk',
      'assets/characters/adyan/cakewalking.png',
      {
        frameWidth: 256,
        frameHeight: 256
      }
    );


    // NEW HEALTH BAR.

    this.load.image(
      'healthBarEmpty',
      'assets/ui/New health bar/Health Bar Empty.png'
    );

    this.load.image(
      'healthBarFull',
      'assets/ui/New health bar/Health Bar Full.png'
    );

    this.load.spritesheet(
      'healthHeart',
      'assets/ui/New health bar/HeartSpriteSheet.png',
      {
        frameWidth: 90,
        frameHeight: 28
      }
    );


    // Sohan.

    ['Idle', 'Walk', 'Run', 'Attack', 'Hurt', 'Dead'].forEach((name) => {
      this.load.spritesheet(
        `sohan${name}`,
        `assets/characters/enemies/Sohan/${name}.png`,
        {
          frameWidth: 128,
          frameHeight: 128
        }
      );
    });


    // Yamabushi Tengu.

    [
      ['tenguWalk', 'Walk.png'],
      ['tenguRun', 'Run.png'],
      ['tenguAttack1', 'Attack_1.png'],
      ['tenguAttack2', 'Attack_2.png'],
      ['tenguAttack3', 'Attack_3.png'],
      ['tenguHurt', 'Hurt.png'],
      ['tenguDead', 'Dead.png']
    ].forEach(([key, file]) => {
      this.load.spritesheet(
        key,
        `${TENGU_ROOT}/${file}`,
        {
          frameWidth: 128,
          frameHeight: 128
        }
      );
    });


    // Evil Wizard.

    [
      ['wizardIdle', 'Idle.png'],
      ['wizardRun', 'Run.png'],
      ['wizardAttack1', 'Attack1.png'],
      ['wizardAttack2', 'Attack2.png'],
      ['wizardHurt', 'Take hit.png'],
      ['wizardDeath', 'Death.png']
    ].forEach(([key, file]) => {
      this.load.spritesheet(
        key,
        `assets/characters/enemies/EVil Wizard/Sprites/${file}`,
        {
          frameWidth: 250,
          frameHeight: 250
        }
      );
    });


    this.load.image('swordGround', 'assets/environment/Swordlaying.png');
    this.load.image('krishnaVision', 'backgrounds/KrishnaApparition.png');

    // Environment characters.

    this.load.spritesheet(
      'crow',
      'assets/environment/Crow.png',
      {
        frameWidth: 48,
        frameHeight: 48
      }
    );

    this.load.spritesheet(
      'tenguIdle',
      `${TENGU_ROOT}/Idle.png`,
      {
        frameWidth: 128,
        frameHeight: 128
      }
    );


    // Ambient effects.

    this.load.atlas(
      'fxFallingLeaves',
      `${FX_ROOT}/falling-leaves/sprite-sheet.png`,
      `${FX_ROOT}/falling-leaves/falling-leaves.phaser.json`
    );

    this.load.atlas(
      'fxLanternGlow',
      `${FX_ROOT}/lantern-glow/sprite-sheet.png`,
      `${FX_ROOT}/lantern-glow/lantern-glow.phaser.json`
    );

    this.load.atlas(
      'fxFireflies',
      `${FX_ROOT}/fireflies/sprite-sheet.png`,
      `${FX_ROOT}/fireflies/fireflies.phaser.json`
    );

    this.load.atlas(
      'fxDustMotes',
      `${FX_ROOT}/dust-motes/sprite-sheet.png`,
      `${FX_ROOT}/dust-motes/dust-motes.phaser.json`
    );
  }


  // ==========================================================
  // DYNAMIC MAP LOADING
  // ==========================================================

  queueMapData(mapPath) {
    if (this.mapLoadQueued) {
      return;
    }

    this.mapLoadQueued = true;
    this.mapPath = mapPath || DEFAULT_MAP_PATH;

    this.load.once('filecomplete-json-map1Data', () => {
      const data = this.cache.json.get('map1Data');

      if (!data || !Array.isArray(data.tilesets)) {
        console.error(
          '[ChitraAdventure] The selected map has no valid tileset array.'
        );
        return;
      }

      this.tilesetDefs = data.tilesets.map((tileset) => {
        if (tileset.source) {
          console.error(
            `[ChitraAdventure] External TSX tileset is unsupported: ${tileset.source}. Embed tilesets in Tiled and re-export.`
          );
        }

        const key =
          `map_${safeKey(tileset.name)}_${tileset.firstgid}`;

        const imagePath = resolvePath(
          this.mapPath,
          tileset.image
        );

        if (!tileset.image) {
          console.error(
            `[ChitraAdventure] Tileset ${tileset.name} has no embedded image path.`
          );
        } else {
          this.load.image(key, imagePath);
        }

        return {
          ...tileset,
          key,
          imagePath
        };
      });


      // Load image layers.

      this.imageLayerKeys = {};

      flattenLayers(data.layers)
        .filter((layer) => layer.type === 'imagelayer')
        .forEach((layer, index) => {
          const key = `map_image_${layer.id || index}`;

          this.imageLayerKeys[layer.id || index] = key;

          if (layer.image) {
            this.load.image(
              key,
              resolvePath(this.mapPath, layer.image)
            );
          }
        });


      this.load.tilemapTiledJSON(
        'level',
        data
      );
    });


    this.load.json(
      'map1Data',
      this.mapPath
    );
  }


  // ==========================================================
  // ANIMATIONS
  // ==========================================================

  createAnimations() {
    const add = (
      key,
      texture,
      start,
      end,
      frameRate,
      repeat = -1
    ) => {
      if (this.anims.exists(key)) {
        return;
      }

      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(
          texture,
          {
            start,
            end
          }
        ),
        frameRate,
        repeat
      });
    };


    Object.entries(ANIM_CONFIG).forEach(([key, cfg]) => {
      add(
        key,
        cfg.sheet,
        cfg.start,
        cfg.end,
        cfg.rate,
        cfg.repeat
      );
    });


    add('healthHeartPulse', 'healthHeart', 0, 1, 3, -1);


    add(
      'crowLoop',
      'crow',
      0,
      41,
      8,
      -1
    );


    add(
      'tenguIdleLoop',
      'tenguIdle',
      0,
      5,
      7,
      -1
    );

    add('adyanCakeIdleLoop', 'adyanCakeIdle', 0, 15, 6, -1);
    add('adyanCakeWalkLoop', 'adyanCakeWalk', 0, 15, 10, -1);


    const gameAnimations = [
      // BEFORE BLESSING: sword pickup, unblessed sword movement and combat.
      ['chitraIdleSwordLoop', 'chitraIdleSword', 0, 31, 8, -1],
      ['chitraWalkSwordLoop', 'chitraWalkSword', 0, 11, 10, -1],
      // This unarmed run animation is loaded for completeness but deliberately
      // never selected: running is locked until the sword is equipped.
      ['chitraUnarmedRunLockedLoop', 'chitraRunNoSwordLocked', 0, 15, 10, -1],
      ['chitraRunLoop', 'chitraRun', 0, 11, 12, -1],
      ['chitraPickupOnce', 'chitraPickup', 0, 6, 8, 0],
      ['chitraPunchOnce', 'chitraPunch', 0, 11, 14, 0],
      ['chitraSlapOnce', 'chitraSlap', 0, 11, 12, 0],
      ['chitraSwordAttackOnce', 'chitraAttackSword', 0, 63, 28, 0],
      ['chitraJumpAttackOnce', 'chitraJumpAttackSword', 0, 63, 24, 0],
      ['chitraJumpOnce', 'chitraJump', 0, 5, 10, 0],

      // Shared traversal / temple actions.
      ['chitraWetOnce', 'chitraWet', 0, 11, 10, 0],
      ['chitraWetWalkLoop', 'chitraWetWalk', 0, 15, 9, -1],
      ['chitraDryOnce', 'chitraDry', 0, 15, 10, 0],
      ['chitraPrayOnce', 'chitraPray', 0, 11, 10, 0],

      // AFTER BLESSING: full movement, jump and combat set.
      ['chitraBlessedIdleLoop', 'chitraBlessedWalk', 0, 0, 1, -1],
      ['chitraBlessedWalkLoop', 'chitraBlessedWalk', 0, 11, 10, -1],
      ['chitraBlessedRunLoop', 'chitraBlessedRun', 0, 11, 13, -1],
      ['chitraBlessedAttack1Once', 'chitraBlessedAttack1', 0, 14, 20, 0],
      ['chitraBlessedAttack2Once', 'chitraBlessedAttack2', 0, 11, 20, 0],
      ['chitraBlessedPowerAttackOnce', 'chitraBlessedPowerAttack', 0, 11, 16, 0],
      ['chitraBlessedJumpOnce', 'chitraBlessedJump', 0, 11, 12, 0],
      ['chitraBlessedJumpAttackOnce', 'chitraBlessedJumpAttack', 0, 19, 24, 0],
      ['chitraHealingPrayerOnce', 'chitraHealingPrayer', 0, 11, 8, 0],
      ['chitraDeathOnce', 'chitraDeath', 0, 15, 12, 0],
      ['chitraRespawnOnce', 'chitraRespawn', 0, 15, 12, 0]
    ];

    gameAnimations.forEach(([key, texture, start, end, frameRate, repeat]) => {
      add(key, texture, start, end, frameRate, repeat);
    });


    // Sohan animations.

    add('sohanIdleLoop', 'sohanIdle', 0, 5, 7, -1);
    add('sohanWalkLoop', 'sohanWalk', 0, 9, 10, -1);
    add('sohanRunLoop', 'sohanRun', 0, 9, 13, -1);
    add('sohanAttackOnce', 'sohanAttack', 0, 3, 8, 0);
    add('sohanHurtOnce', 'sohanHurt', 0, 2, 12, 0);
    add('sohanDeathOnce', 'sohanDead', 0, 4, 10, 0);


    // Tengu animations.

    add('tenguWalkLoop', 'tenguWalk', 0, 7, 10, -1);
    add('tenguRunLoop', 'tenguRun', 0, 7, 13, -1);
    add('tenguAttackOnce', 'tenguAttack1', 0, 2, 14, 0);
    add('tenguHurtOnce', 'tenguHurt', 0, 2, 12, 0);
    add('tenguDeathOnce', 'tenguDead', 0, 5, 10, 0);


    // Evil Wizard animations.

    add('wizardIdleLoop', 'wizardIdle', 0, 7, 7, -1);
    add('wizardRunLoop', 'wizardRun', 0, 7, 11, -1);
    add('wizardAttackOnce', 'wizardAttack1', 0, 7, 12, 0);
    add('wizardAttack2Once', 'wizardAttack2', 0, 7, 12, 0);
    add('wizardHurtOnce', 'wizardHurt', 0, 2, 10, 0);
    add('wizardDeathOnce', 'wizardDeath', 0, 6, 9, 0);



    const fxAnimations = [
      {
        key: 'fxFallingLeavesLoop',
        texture: 'fxFallingLeaves',
        prefix: 'falling-leaves_',
        totalFrames: 96,
        frameRate: 14
      },
      {
        key: 'fxLanternGlowLoop',
        texture: 'fxLanternGlow',
        prefix: 'lantern-glow_',
        totalFrames: 24,
        frameRate: 12
      },
      {
        key: 'fxFirefliesLoop',
        texture: 'fxFireflies',
        prefix: 'fireflies_',
        totalFrames: 40,
        frameRate: 12
      },
      {
        key: 'fxDustMotesLoop',
        texture: 'fxDustMotes',
        prefix: 'dust-motes_',
        totalFrames: 32,
        frameRate: 12
      }
    ];

    fxAnimations.forEach((cfg) => {
      if (this.anims.exists(cfg.key)) {
        return;
      }

      this.anims.create({
        key: cfg.key,

        frames: this.anims.generateFrameNames(
          cfg.texture,
          {
            prefix: cfg.prefix,
            start: 0,
            end: cfg.totalFrames - 1,
            zeroPad: 4
          }
        ),

        frameRate: cfg.frameRate,
        repeat: -1
      });
    });
  }


  // ==========================================================
  // CHARACTER BODY / ANIMATION HELPERS
  // ==========================================================

  setBody(sprite, cfg) {
    if (!sprite || !sprite.body || !cfg) {
      return;
    }

    sprite.body.setSize(
      cfg.size[0],
      cfg.size[1]
    );

    sprite.body.setOffset(
      cfg.offset[0],
      cfg.offset[1]
    );
  }


  playChitra(key) {
    if (!this.chitra || !this.chitra.active || !this.anims.exists(key)) {
      return;
    }
    
        const SCALES = {
      chitraIdleSwordLoop:[168,189,176,0.269], chitraWalkSwordLoop:[224,378,354,0.138],
      chitraRunLoop:[224,378,353,0.140], chitraPickupOnce:[512,512,462,0.107],
      chitraPunchOnce:[256,341,326,0.154], chitraSlapOnce:[256,341,321,0.150],
      chitraSwordAttackOnce:[256,256,186,0.365], chitraJumpAttackOnce:[256,256,186,0.365],
      chitraJumpOnce:[640,512,498,0.107], chitraWetOnce:[256,341,327,0.151],
      chitraWetWalkLoop:[256,256,247,0.190], chitraDryOnce:[256,256,240,0.190],
      chitraPrayOnce:[256,341,329,0.143],
      chitraBlessedIdleLoop:[256,341,325,0.152], chitraBlessedWalkLoop:[256,341,325,0.152],
      chitraBlessedRunLoop:[256,341,325,0.157], chitraBlessedAttack1Once:[256,255,240,0.199],
      chitraBlessedAttack2Once:[288,288,272,0.176], chitraBlessedPowerAttackOnce:[256,341,321,0.162],
      chitraBlessedJumpOnce:[256,341,324,0.158], chitraBlessedJumpAttackOnce:[230,216,203,0.236],
      chitraHealingPrayerOnce:[256,341,327,0.150], chitraDeathOnce:[256,256,240,0.197],
      chitraRespawnOnce:[256,256,243,0.220]
    };

    this.chitra.removeAllListeners(Phaser.Animations.Events.ANIMATION_UPDATE);

    const cutsceneConfig = ANIM_CONFIG[key];
    if (cutsceneConfig) {
      this.chitra.setOrigin(0.5, 1);
      this.chitra.setScale(cutsceneConfig.scale);
    } else if (SCALES[key]) {
      const [fw, fh, feet, scale] = SCALES[key];
      this.chitra.setOrigin(0.5, feet / fh);
      this.chitra.setScale(scale);
      if (this.chitra.body) {
        const bw = 19 / scale, bh = 42 / scale;
        this.chitra.body.setSize(bw, bh);
        this.chitra.body.setOffset(Math.round((fw - bw) / 2), Math.round(feet - bh));
      }
    }

    this.chitra.play(key, true);

    const bodyMode = {
      chitraLieLoop: 'lying',
      chitraStandUp: 'uprightPicnic',
      chitraIdle: 'upright',
      chitraWalk: 'upright'
    }[key];

    if (bodyMode) {
      this.setBody(this.chitra, TUNING.chitra.body[bodyMode]);
    }
  }


  // ==========================================================
  // MAP RENDERING
  // ==========================================================

  actorDepth(feetY, offset = 0) {
    return DEPTH.ySort + feetY + offset;
  }


  layerDepthFor(layer, drawIndex) {
    const step = drawIndex * DEPTH.layerStep;

    if (layer._renderRole === 'foreground') {
      return DEPTH.foreground + step;
    }

    if (layer._renderRole === 'background') {
      return DEPTH.background + step;
    }

    return DEPTH.world + step;
  }


  createTileObject(
    object,
    tilesetDefs,
    layerInfo = {}
  ) {
    if (!object.gid) {
      return null;
    }

    const rawGid = object.gid >>> 0;

    const flipH = (rawGid & 0x80000000) !== 0;
    const flipV = (rawGid & 0x40000000) !== 0;
    const flipD = (rawGid & 0x20000000) !== 0;

    const gid = rawGid & 0x0fffffff;

    const sorted = tilesetDefs
      .slice()
      .sort((a, b) => b.firstgid - a.firstgid);

    const tileset = sorted.find(
      (entry) => gid >= entry.firstgid
    );

    if (!tileset) {
      return null;
    }

    const tileId = gid - tileset.firstgid;

    const tileWidth = tileset.tilewidth || 32;
    const tileHeight = tileset.tileheight || 32;

    const columns =
      tileset.columns ||
      Math.max(
        1,
        Math.floor(
          (tileset.imagewidth || tileWidth) / tileWidth
        )
      );

    const margin = tileset.margin || 0;
    const spacing = tileset.spacing || 0;

    const frameX =
      margin +
      (tileId % columns) *
      (tileWidth + spacing);

    const frameY =
      margin +
      Math.floor(tileId / columns) *
      (tileHeight + spacing);

    const texture = this.textures.get(tileset.key);
    const frameKey = `tiled_object_${tileId}`;

    if (
      !texture ||
      frameX + tileWidth > (tileset.imagewidth || tileWidth) ||
      frameY + tileHeight > (tileset.imageheight || tileHeight)
    ) {
      return null;
    }

    if (!texture.has(frameKey)) {
      texture.add(
        frameKey,
        0,
        frameX,
        frameY,
        tileWidth,
        tileHeight
      );
    }

    const width = object.width || tileWidth;
    const height = object.height || tileHeight;

    const mode = layerInfo.depthMode || 'fixed';

    const role = String(
      layerInfo.renderRole || 'world'
    ).toLowerCase();

    const baseDepth =
      layerInfo.depth === undefined
        ? DEPTH.world
        : layerInfo.depth;

    const depth =
      role === 'foreground' ||
      role === 'background'
        ? baseDepth
        : (
            mode === 'ySort'
              ? this.actorDepth(object.y)
              : baseDepth
          );

    const sprite = this.add.image(
      object.x,
      object.y,
      tileset.key,
      frameKey
    )
      .setOrigin(0, 1)
      .setDisplaySize(width, height)
      .setRotation(
        Phaser.Math.DegToRad(object.rotation || 0)
      )
      .setDepth(depth);

    sprite.setFlipX(flipH !== flipD);
    sprite.setFlipY(flipV);

    sprite.setData('tiledLayer', layerInfo.name || '');
    sprite.setData('tiledDepthMode', mode);

    return sprite;
  }


  renderMap(mapData) {
    const flat = flattenLayers(mapData.layers);

    const map = this.make.tilemap({
      key: 'level'
    });

    this.map = map;

    const defs =
      this.tilesetDefs ||
      mapData.tilesets.map((tileset) => ({
        ...tileset,
        key: `map_${safeKey(tileset.name)}_${tileset.firstgid}`
      }));


    // Tiled animations are advanced manually for Phaser 3.90.

    const animatedTileDefinitions = defs.reduce(
      (total, tileset) => {
        return total + (tileset.tiles || []).filter(
          (tile) => Array.isArray(tile.animation) && tile.animation.length
        ).length;
      },
      0
    );

    const rendererType = this.game.renderer.type;

    const rendererName =
      rendererType === Phaser.WEBGL
        ? 'WebGL'
        : rendererType === Phaser.CANVAS
          ? 'Canvas'
          : `unknown (${rendererType})`;

    console.info(
      `[ChitraAdventure] Tiled animated tile definitions: ${animatedTileDefinitions}; renderer: ${rendererName}.`
    );

    const tilesets = defs
      .map((tileset) => {
        if (!this.textures.exists(tileset.key)) {
          console.error(
            `[ChitraAdventure] Missing tileset texture: ${tileset.key} (${tileset.imagePath || tileset.image})`
          );

          return null;
        }

        return map.addTilesetImage(
          tileset.name,
          tileset.key,
          tileset.tilewidth,
          tileset.tileheight,
          tileset.margin || 0,
          tileset.spacing || 0,
          tileset.firstgid
        );
      })
      .filter(Boolean);


    if (!tilesets.length) {
      throw new Error(
        'Phaser did not register any Map1 tilesets. Check the tileset image paths.'
      );
    }


    this.worldBounds = getWorldBounds(mapData, flat);

    const bounds = this.worldBounds;
    const worldWidth = bounds.maxX - bounds.minX;

    this.tileLayers = [];
    this.tiledAnimations = [];
    this.collisionObjects = [];
    this.namedObjects = [];
    this.mapZones = [];
    this.layerDepthRows = [];
    this.waterLayerDepth = null;


    flat.forEach((layer, drawIndex) => {
      if (!layer._visible) {
        return;
      }

      const isLogicLayer =
        layer._renderRole === 'logic';

      if (
        isLogicLayer &&
        layer.type !== 'objectgroup'
      ) {
        return;
      }

      const layerDepth =
        this.layerDepthFor(layer, drawIndex);

      const depthMode =
        layer._depthMode === 'ySort'
          ? 'ySort'
          : 'fixed';

      this.layerDepthRows.push({
        name: layer._mapName || layer.name,
        type: layer.type,
        role: layer._renderRole,
        mode: depthMode,

        depth: depthMode === 'ySort'
          ? DEPTH.ySort
          : layerDepth
      });


      // TILE LAYERS

      if (layer.type === 'tilelayer') {
        const layerName =
          layer._mapName || layer.name;

        let layerIndex =
          map.layers.findIndex(
            (entry) => entry.name === layerName
          );

        if (layerIndex < 0) {
          const matches = map.layers
            .map((entry, index) => ({
              entry,
              index
            }))
            .filter(({ entry }) => {
              return entry.name === layer.name;
            });

          if (matches.length === 1) {
            layerIndex = matches[0].index;
          }
        }

        if (layerIndex < 0) {
          console.warn(
            `[ChitraAdventure] Tiled layer not found in Phaser parser: ${layerName}`
          );

          return;
        }

        const tileLayer = map.createLayer(
          layerIndex,
          tilesets
        );

        if (tileLayer) {
          tileLayer.setDepth(layerDepth);

          if (/water/i.test(layer.name || '')) {
            this.waterLayerDepth = this.waterLayerDepth === null
              ? layerDepth
              : Math.max(this.waterLayerDepth, layerDepth);
          }

          tileLayer.setAlpha(layer._opacity);

          this.registerTileAnimations(tileLayer, layerName, defs);

          if (
            typeof tileLayer.setCollisionFromCollisionGroup === 'function'
          ) {
            try {
              tileLayer.setCollisionFromCollisionGroup();
            } catch (error) {
              console.warn(
                `Collision metadata skipped for ${layer.name}`,
                error
              );
            }
          }

          this.tileLayers.push(tileLayer);
        }
      }


      // IMAGE LAYERS

      else if (layer.type === 'imagelayer') {
        const key = this.imageLayerKeys[layer.id];

        if (
          !key ||
          !this.textures.exists(key)
        ) {
          return;
        }

        if (layer.repeatx) {
          const source = this.textures.get(key).getSourceImage();

          const startX = Math.min(bounds.minX, layer._ox);

          const width = Math.max(
            worldWidth,
            bounds.maxX - startX
          );

          const image = this.add.tileSprite(
            startX,
            layer._oy,
            width,
            source.height,
            key
          )
            .setOrigin(0, 0)
            .setDepth(layerDepth);

          image.tilePositionX = layer._ox - startX;
          image.setAlpha(layer._opacity);
        } else {
          this.add.image(
            layer._ox,
            layer._oy,
            key
          )
            .setOrigin(0, 0)
            .setDepth(layerDepth)
            .setAlpha(layer._opacity);
        }
      }


      // OBJECT LAYERS

      else if (layer.type === 'objectgroup') {
        const objects =
          (layer.objects || []).map((object) => ({
            ...object,

            x: object.x + layer._ox,
            y: object.y + layer._oy
          }));

        if (/^collision$/i.test(layer.name)) {
          objects.forEach((object) => {
            const objectName = String(
              object.name || object.type || ''
            ).toLowerCase();

            if (objectName.includes('water')) {
              const zoneY = object.y - 24;
              const zoneHeight = Math.max(
                120,
                (object.height || 0) + 96
              );

              this.mapZones.push({
                ...object,
                id: `water-${object.id || this.mapZones.length}`,
                x: object.x,
                y: zoneY,
                width: Math.max(object.width || 0, 80),
                height: zoneHeight,
                zoneType: 'water',
                layerName: layer._mapName || layer.name
              });
            } else {
              this.collisionObjects.push(object);
            }
          });
        } else {
          objects.forEach((object) => {
            if (object.gid) {
              if (!isLogicLayer) {
                this.createTileObject(
                  object,
                  defs,
                  {
                    name: layer._mapName || layer.name,

                    depth:
                      layerDepth +
                      object.id * 0.001,

                    renderRole: layer._renderRole,
                    depthMode
                  }
                );
              }

              this.namedObjects.push(object);
            } else {
              const zoneType =
                getTiledProperty(
                  object.properties,
                  'zoneType'
                ) ||
                object.class ||
                object.type ||
                '';

              if (zoneType) {
                this.mapZones.push({
                  ...object,

                  zoneType: String(zoneType).toLowerCase(),

                  layerName: layer._mapName || layer.name
                });
              }

              this.namedObjects.push(object);
            }
          });
        }
      }
    });


    if (!this.tileLayers.length) {
      const names =
        map.layers.map((entry) => entry.name).join(', ');

      throw new Error(
        `No Map1 tile layers were created. Phaser parsed: ${names || '(none)'}`
      );
    }


    this.physics.world.setBounds(
      bounds.minX,
      bounds.minY,

      bounds.maxX - bounds.minX,
      bounds.maxY - bounds.minY
    );


    console.info(
      `[ChitraAdventure] ${this.mapPath || DEFAULT_MAP_PATH} rendered: ${this.tileLayers.length} tile layers, ${tilesets.length} tilesets.`
    );

    console.info(
      '[ChitraAdventure] Render bands: background < world < Y-sorted actors < foreground < UI.'
    );

    return map;
  }


// ============================================================
// TILED TILE ANIMATIONS — PHASER 3.90
// ============================================================

  registerTileAnimations(tileLayer, layerName, tilesetDefs) {
    if (!tileLayer || typeof tileLayer.forEachTile !== 'function') {
      return 0;
    }

    const sortedTilesets = (tilesetDefs || [])
      .slice()
      .sort((a, b) => Number(b.firstgid) - Number(a.firstgid));

    let registered = 0;

    tileLayer.forEachTile((tile) => {
      if (!tile || tile.index < 0 || typeof tile.getTileData !== 'function') {
        return;
      }

      const tileData = tile.getTileData();
      const rawFrames = tileData && tileData.animation;

      if (!Array.isArray(rawFrames) || rawFrames.length === 0) {
        return;
      }

      const tileset = sortedTilesets.find((entry) => {
        const firstGid = Number(entry.firstgid);
        const tileCount = Number(entry.tilecount) || Infinity;

        return tile.index >= firstGid &&
          tile.index < firstGid + tileCount;
      });

      if (!tileset) {
        return;
      }

      const frames = rawFrames
        .map((frame) => ({
          index: Number(tileset.firstgid) + Number(frame.tileid),
          duration: Math.max(1, Number(frame.duration) || 100)
        }))
        .filter((frame) => Number.isFinite(frame.index));

      if (!frames.length) {
        return;
      }

      const totalDuration = frames.reduce(
        (sum, frame) => sum + frame.duration,
        0
      );

      const entry = {
        tile,
        frames,
        frameIndex: 0,
        elapsed: 0,
        totalDuration
      };

      tile.index = frames[0].index;
      this.tiledAnimations.push(entry);
      registered += 1;
    });

    if (registered > 0) {
      console.info(
        `[ChitraAdventure] ${layerName}: ${registered} Tiled animated tiles registered.`
      );
    }

    return registered;
  }


  updateTiledAnimations(delta) {
    if (!this.tiledAnimations || this.tiledAnimations.length === 0) {
      return;
    }

    const elapsedDelta = Math.max(0, Number(delta) || 0);

    for (const entry of this.tiledAnimations) {
      if (!entry.tile || !entry.frames.length || entry.totalDuration <= 0) {
        continue;
      }

      entry.elapsed =
        (entry.elapsed + elapsedDelta) % entry.totalDuration;

      let timeInCycle = entry.elapsed;
      let nextFrameIndex = 0;

      while (
        nextFrameIndex < entry.frames.length - 1 &&
        timeInCycle >= entry.frames[nextFrameIndex].duration
      ) {
        timeInCycle -= entry.frames[nextFrameIndex].duration;
        nextFrameIndex += 1;
      }

      if (nextFrameIndex !== entry.frameIndex) {
        entry.frameIndex = nextFrameIndex;
        entry.tile.index = entry.frames[nextFrameIndex].index;
      }
    }
  }


  // ==========================================================
  // COLLISION BODIES
  // ==========================================================

  createStaticCollisionRectangle(x, y, width, height) {
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      width < 2 ||
      height < 2
    ) {
      return null;
    }

    const rectangle = this.add.rectangle(
      x,
      y,
      width,
      height,
      0xffffff,
      0
    ).setVisible(false);

    this.physics.add.existing(
      rectangle,
      true
    );

    this.collisionBodies.push(rectangle);

    return rectangle;
  }


  getCollisionObjectPoints(object) {
    let localPoints = null;

    if (
      Array.isArray(object.polygon) &&
      object.polygon.length >= 3
    ) {
      localPoints = object.polygon;
    } else if (
      object.ellipse &&
      object.width > 0 &&
      object.height > 0
    ) {
      const segments = 24;

      localPoints = Array.from(
        { length: segments },
        (_, index) => {
          const angle = (Math.PI * 2 * index) / segments;

          return {
            x: object.width / 2 +
              Math.cos(angle) * object.width / 2,

            y: object.height / 2 +
              Math.sin(angle) * object.height / 2
          };
        }
      );
    } else if (object.width > 0 && object.height > 0) {
      localPoints = [
        { x: 0, y: 0 },
        { x: object.width, y: 0 },
        { x: object.width, y: object.height },
        { x: 0, y: object.height }
      ];
    }

    if (!localPoints) {
      return null;
    }

    const rotation = Phaser.Math.DegToRad(
      Number(object.rotation) || 0
    );

    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);

    return localPoints.map((point) => ({
      x: object.x + point.x * cos - point.y * sin,
      y: object.y + point.x * sin + point.y * cos
    }));
  }


  createPolygonCollisionBodies(points, sliceHeight = 8) {
    if (!Array.isArray(points) || points.length < 3) {
      return 0;
    }

    const minY = Math.min(...points.map((point) => point.y));
    const maxY = Math.max(...points.map((point) => point.y));

    let created = 0;

    for (
      let top = minY;
      top < maxY;
      top += sliceHeight
    ) {
      const bottom = Math.min(
        top + sliceHeight,
        maxY
      );

      const scanY = (top + bottom) / 2;
      const intersections = [];

      for (let i = 0; i < points.length; i += 1) {
        const a = points[i];
        const b = points[(i + 1) % points.length];

        const crossesScanLine =
          (a.y <= scanY && b.y > scanY) ||
          (b.y <= scanY && a.y > scanY);

        if (!crossesScanLine) {
          continue;
        }

        const ratio =
          (scanY - a.y) / (b.y - a.y);

        intersections.push(
          a.x + (b.x - a.x) * ratio
        );
      }

      intersections.sort((a, b) => a - b);

      for (
        let i = 0;
        i + 1 < intersections.length;
        i += 2
      ) {
        const left = intersections[i];
        const right = intersections[i + 1];

        const width = right - left;
        const height = bottom - top;

        if (width < 2 || height <= 0) {
          continue;
        }

        const body = this.createStaticCollisionRectangle(
          (left + right) / 2,
          (top + bottom) / 2,
          width + 0.5,
          height + 0.5
        );

        if (body) {
          created += 1;
        }
      }
    }

    return created;
  }


  createCollisionBodies() {
    this.collisionBodies = [];

    let polygonObjects = 0;
    let rectangleObjects = 0;
    let skippedObjects = 0;

    this.collisionObjects.forEach((object) => {
      const hasPolygon =
        Array.isArray(object.polygon) &&
        object.polygon.length >= 3;

      const hasEllipse =
        Boolean(object.ellipse) &&
        object.width > 0 &&
        object.height > 0;

      const hasRotation =
        Math.abs(Number(object.rotation) || 0) > 0.001;

      if (hasPolygon || hasEllipse || hasRotation) {
        const points = this.getCollisionObjectPoints(object);

        if (points && points.length >= 3) {
          polygonObjects += 1;

          this.createPolygonCollisionBodies(
            points,
            8
          );

          return;
        }
      }

      const width = Number(object.width) || 0;
      const height = Number(object.height) || 0;

      if (width < 2 || height < 2) {
        skippedObjects += 1;
        return;
      }

      const body = this.createStaticCollisionRectangle(
        object.x + width / 2,
        object.y + height / 2,
        width,
        height
      );

      if (body) {
        rectangleObjects += 1;
      } else {
        skippedObjects += 1;
      }
    });

    console.info(
      `[ChitraAdventure] Collision objects: ${rectangleObjects} rectangles, ${polygonObjects} polygon/ellipse shapes, ${this.collisionBodies.length} static body parts, ${skippedObjects} ignored markers.`
    );
  }


  // ==========================================================
  // MAP ZONES
  // ==========================================================

  updateMapZones() {
    if (
      !this.chitra ||
      !this.chitra.body ||
      !this.mapZones ||
      !this.mapZones.length
    ) {
      return;
    }

    const body = this.chitra.body;

    const playerRect = new Phaser.Geom.Rectangle(
      body.x,
      body.y,
      body.width,
      body.height
    );

    const nextIds = new Set();

    this.mapZones.forEach((zone) => {
      const width = Math.max(0, zone.width || 0);
      const height = Math.max(0, zone.height || 0);

      if (!width || !height) {
        return;
      }

      const zoneRect = new Phaser.Geom.Rectangle(
        zone.x,
        zone.y,
        width,
        height
      );

      if (
        !Phaser.Geom.Intersects.RectangleToRectangle(
          playerRect,
          zoneRect
        )
      ) {
        return;
      }

      nextIds.add(zone.id);

      if (
        !this.activeMapZoneIds ||
        !this.activeMapZoneIds.has(zone.id)
      ) {
        this.events.emit(
          'mapzoneenter',
          zone
        );
      }
    });


    (this.mapZones || []).forEach((zone) => {
      if (
        this.activeMapZoneIds &&
        this.activeMapZoneIds.has(zone.id) &&
        !nextIds.has(zone.id)
      ) {
        this.events.emit(
          'mapzoneexit',
          zone
        );
      }
    });

    this.activeMapZoneIds = nextIds;
  }


  // ==========================================================
  // MAP OBJECT HELPERS
  // ==========================================================

  getObject(name) {
    return this.namedObjects.find(
      (object) => object.name === name
    ) || null;
  }


  findGroundY(x, fallbackY) {
    const candidates =
      this.collisionObjects.filter((object) => {
        return (
          (object.width || 0) > 2 &&
          (object.height || 0) > 2 &&
          x >= object.x &&
          x <= object.x + object.width
        );
      });

    if (!candidates.length) {
      return fallbackY;
    }

    candidates.sort(
      (a, b) =>
        Math.abs(a.y - fallbackY) -
        Math.abs(b.y - fallbackY)
    );

    return candidates[0].y;
  }


// ============================================================
// AMBIENCE / MAP CHARACTERS
// ============================================================

  createAmbientFx(
    marker,
    texture,
    animation,
    options = {}
  ) {
    if (!marker) {
      return;
    }

    const count = options.count || 1;

    const width =
      Math.max(marker.width || 0, 1);

    const height =
      Math.max(marker.height || 0, 1);

    const sourceSize = options.sourceSize || 96;

    const fit =
      options.scale ||
      Math.min(
        width / sourceSize,
        height / sourceSize
      );

    for (let i = 0; i < count; i += 1) {
      const spread =
        count === 1
          ? 0
          : (
              i - (count - 1) / 2
            ) * width / count;

      const sprite = this.add.sprite(
        marker.x + width / 2 + spread,
        marker.y + height / 2 + (i % 2 ? 6 : -4),
        texture
      )
        .setScale(fit)
        .setDepth(
          this.actorDepth(marker.y + height / 2)
        )
        .setAlpha(
          options.alpha === undefined
            ? 1
            : options.alpha
        );

      sprite.play(animation);
    }
  }


  createMapAmbience() {
    const crowPoints = [
      'Crow_1',
      'Crow_2'
    ];

    crowPoints.forEach((name, index) => {
      const point = this.getObject(name);

      if (!point) {
        return;
      }

      this.add.sprite(
        point.x,
        point.y,
        'crow',
        index * 5
      )
        .setScale(0.58)
        .setDepth(this.actorDepth(point.y))
        .play('crowLoop');
    });


    this.createAmbientFx(
      this.getObject('ambient-falling-leaves-lit'),
      'fxFallingLeaves',
      'fxFallingLeavesLoop',
      {
        count: 2,
        sourceSize: 130,
        scale: 0.86,
        alpha: 0.9
      }
    );


    this.createAmbientFx(
      this.getObject('ambient-lantern-glow-lit'),
      'fxLanternGlow',
      'fxLanternGlowLoop',
      {
        sourceSize: 60,
        scale: 0.62,
        alpha: 0.95
      }
    );


    this.createAmbientFx(
      this.getObject('ambient-fireflies-lit'),
      'fxFireflies',
      'fxFirefliesLoop',
      {
        count: 2,
        sourceSize: 96,
        scale: 0.72,
        alpha: 0.92
      }
    );


    this.createAmbientFx(
      this.getObject('ambient-dust-motes-lit'),
      'fxDustMotes',
      'fxDustMotesLoop',
      {
        sourceSize: 96,
        scale: 0.86,
        alpha: 0.65
      }
    );


    this.createAmbientFx(
      this.getObject('ambient-dust-motes-lit_2'),
      'fxDustMotes',
      'fxDustMotesLoop',
      {
        sourceSize: 96,
        scale: 0.72,
        alpha: 0.6
      }
    );
  }


// ============================================================
// ENEMIES
// ============================================================

  createEnemy(config) {
    const {
      marker,
      name,
      texture,
      frame = 0,
      animation,
      scale,
      hp,
      speed,
      aggroRange,
      attackRange,
      attackDamage,
      attackCooldown,
      attackAnimation,
      hurtAnimation,
      deathAnimation,
      bodySize,
      bodyOffset
    } = config;

    if (!marker) return null;

    const enemy = this.physics.add.sprite(
      marker.x,
      marker.y,
      texture,
      frame
    )
      .setOrigin(0.5, 1)
      .setScale(scale)
      .setDepth(this.actorDepth(marker.y));

    enemy.body.setAllowGravity(true);
    enemy.body.setCollideWorldBounds(true);
    enemy.body.setSize(bodySize[0], bodySize[1]);
    enemy.body.setOffset(bodyOffset[0], bodyOffset[1]);
    enemy.body.setMaxVelocity(260, 700);

    this.tileLayers.forEach((layer) => this.physics.add.collider(enemy, layer));
    this.collisionBodies.forEach((body) => this.physics.add.collider(enemy, body));

    Object.assign(enemy, {
      enemyName: name,
      maxHp: hp,
      hp,
      moveSpeed: speed,
      aggroRange,
      attackRange,
      attackDamage,
      attackCooldown,
      attackAnimation,
      hurtAnimation,
      deathAnimation,
      state: 'idle',
      nextAttackAt: 0,
      lastHitAt: 0,
      dead: false,
      facing: -1,
      idleAnimation: animation
    });

    this.enemies.push(enemy);

    return enemy;
  }


  createTengu() {
    const marker = this.getObject('Yamabushi_tengu');

    if (!marker) {
      console.warn('[ChitraAdventure] No Yamabushi_tengu marker found.');
      return null;
    }

    this.tengu = this.createEnemy({
      marker,
      name: 'Yamabushi Tengu',
      texture: 'tenguIdle',
      animation: 'tenguIdleLoop',
      scale: 0.68,
      hp: 90,
      speed: 64,
      aggroRange: 310,
      attackRange: 58,
      attackDamage: 12,
      attackCooldown: 1250,
      attackAnimation: 'tenguAttackOnce',
      hurtAnimation: 'tenguHurtOnce',
      deathAnimation: 'tenguDeathOnce',
      bodySize: [70, 42],
      bodyOffset: [29, 82]
    });

    return this.tengu;
  }


  createSohan() {
    const marker = this.getObject('Sohan');

    if (!marker) {
      console.warn('[ChitraAdventure] No Sohan marker found.');
      return null;
    }

    this.sohan = this.createEnemy({
      marker,
      name: 'Sohan',
      texture: 'sohanIdle',
      animation: 'sohanIdleLoop',
      scale: 0.72,
      hp: 64,
      speed: 72,
      aggroRange: 275,
      attackRange: 52,
      attackDamage: 8,
      attackCooldown: 1400,
      attackAnimation: 'sohanAttackOnce',
      hurtAnimation: 'sohanHurtOnce',
      deathAnimation: 'sohanDeathOnce',
      bodySize: [70, 42],
      bodyOffset: [29, 82]
    });

    return this.sohan;
  }


// ============================================================
// SOHAN INTRODUCTION CUTSCENE
// ============================================================

  beginSohanEncounterDialogue() {
    if (
      this.sohanIntroTriggered ||
      this.sohanIntroDone ||
      !this.sohan ||
      !this.sohan.active ||
      this.sohan.dead ||
      !this.chitra ||
      !this.chitra.active
    ) {
      return;
    }

    this.sohanIntroTriggered = true;
    this.sohanConversationActive = true;
    this.canMove = false;

    this.chitraState = 'cutscene';
    this.chitra.body.setVelocity(0, 0);

    this.sohan.body.setVelocity(0, 0);
    this.sohan.state = 'idle';

    this.playEnemyAnimation(
      this.sohan,
      this.sohan.idleAnimation
    );

    this.chitra.setFlipX(this.sohan.x < this.chitra.x);
    this.sohan.setFlipX(this.chitra.x < this.sohan.x);

    const camera = this.cameras.main;

    const focusX = (this.chitra.x + this.sohan.x) / 2;
    const focusY = (this.chitra.y + this.sohan.y) / 2 - 22;

    camera.stopFollow();

    // Letterbox returns and camera slowly pushes toward both characters.
    this.letterboxClose();

    camera.pan(
      focusX,
      focusY,
      1050,
      'Sine.easeInOut'
    );

    camera.zoomTo(
      4.15,
      1050,
      'Sine.easeInOut'
    );

    this.time.delayedCall(1080, () => {
      if (!this.sohan || !this.sohan.active) return;

      showDialogue(
        this,
        [
          'Sohan: Well, well. What do we have here?',
          'Chitra: Move.',
          'Sohan: That is no way to greet someone.',
          'Chitra: I am not interested. Move.',
          'Sohan: That sword looks valuable.',
          'Chitra: You left it behind.',
          'Sohan: It is mine. Hand it over.',
          'Chitra: I was just picking it up.',
          'Sohan: Not anymore. You really think you can stop me?',
          'Chitra: I do not think. I know.',
          'Sohan: Let us see about that!'
        ],
        () => {
          if (!this.chitra || !this.chitra.active) return;

          camera.pan(
            this.chitra.x,
            this.chitra.y - 12,
            950,
            'Sine.easeInOut'
          );

          camera.zoomTo(
            3,
            950,
            'Sine.easeInOut'
          );

          this.time.delayedCall(970, () => {
            if (!this.chitra || !this.chitra.active) return;

            camera.startFollow(
              this.chitra,
              true,
              0.10,
              0.10,
              -35,
              0
            );

            this.letterboxOpen(() => {
              this.sohanIntroDone = true;
              this.sohanConversationActive = false;

              this.canMove = true;
              this.chitraState = 'idle';

              this.createControlsHint(
                'Move: A / D or arrows    F: Punch    E: Interact'
              );

              this.showStoryMessage(
                'Guide: Press F to punch Sohan. Use the slap finisher to defeat him.'
              );

              this.playPlayerLocomotion();
            });
          });
        }
      );
    });
  }


// ============================================================
// SORCERESS
// ============================================================

  spawnSorceress() {
    if (this.sorceress || this.sorceressDefeated) {
      return this.sorceress;
    }

    const marker = this.getObject('Blessingstart');

    if (!marker) return null;

    const endPlatform = (this.collisionObjects || [])
      .find((object) => object.name === 'Ground_2');

    const spawnMarker = endPlatform
      ? {
          x: endPlatform.x + (endPlatform.width || 0) / 2,
          y: endPlatform.y
        }
      : {
          x: marker.x + Math.max(165, marker.width || 0),
          y: marker.y + (marker.height || 0)
        };

    this.sorceress = this.createEnemy({
      marker: spawnMarker,
      name: 'Sorceress',
      texture: 'wizardIdle',
      animation: 'wizardIdleLoop',
      scale: 0.28,
      hp: 150,
      speed: 54,
      aggroRange: 420,
      attackRange: 112,
      attackDamage: 15,
      attackCooldown: 1750,
      attackAnimation: 'wizardAttackOnce',
      hurtAnimation: 'wizardHurtOnce',
      deathAnimation: 'wizardDeathOnce',
      bodySize: [150, 170],
      bodyOffset: [50, 65]
    });

    if (this.sorceress) {
      this.sorceress.isBoss = true;
      this.showStoryMessage('The sorceress has appeared.');
    }

    return this.sorceress;
  }


  // Second villain: Moonstone Keeper. The current project source has the
  // Evil Wizard sheets loaded, so this encounter reuses those verified
  // animations until dedicated Moonstone Keeper sheets are wired in.
  spawnMoonstoneKeeper() {
    if (this.moonstoneKeeper || this.moonstoneKeeperDefeated) {
      return this.moonstoneKeeper;
    }

    const marker = this.getObject('MoonstoneKeeper') || {
      x: (this.sorceress ? this.sorceress.x : this.chitra.x) + 620,
      y: this.sorceress ? this.sorceress.y : this.chitra.y
    };

    this.moonstoneKeeper = this.createEnemy({
      marker,
      name: 'Moonstone Keeper',
      texture: 'wizardIdle',
      animation: 'wizardIdleLoop',
      scale: 0.31,
      hp: 210,
      speed: 62,
      aggroRange: 480,
      attackRange: 118,
      attackDamage: 18,
      attackCooldown: 1650,
      attackAnimation: 'wizardAttack2Once',
      hurtAnimation: 'wizardHurtOnce',
      deathAnimation: 'wizardDeathOnce',
      bodySize: [150, 170],
      bodyOffset: [50, 65]
    });

    if (this.moonstoneKeeper) {
      this.moonstoneKeeper.isBoss = true;
      this.showStoryMessage('The Moonstone Keeper emerges to guard the path.', 3600);
    }

    return this.moonstoneKeeper;
  }


// ============================================================
// GAMEPLAY INITIALISATION
// ============================================================

  setupGameplay() {
    this.enemies = [];

    this.health = 100;
    this.maxHealth = 100;

    this.swordEquipped = false;
    this.isBlessed = false;
    this.blessedComboIndex = 0;

    this.sohanDefeated = false;
    this.sohanIntroTriggered = false;
    this.sohanIntroDone = false;
    this.sohanConversationActive = false;

    this.prayedAtKrishna = false;
    this.blessingTriggered = false;
    this.sorceressDefeated = false;
    this.moonstoneKeeper = null;
    this.moonstoneKeeperDefeated = false;
    this.finalEncounterReady = false;
    this.endingStarted = false;
    this.proposalStage = 0;


    this.isSubmerged = false;
    this.isWaterEntering = false;
    this.pendingWaterDryOff = false;
    this.isDrying = false;

    this.isAttacking = false;
    this.isSpecialAction = false;

    this.storyMessageUntil = 0;
    this.lastPlayerHitAt = 0;

    this.checkpoint = {
      x: this.chitra.x,
      y: this.chitra.y
    };


    this.swordMarker = this.getObject('Swordlaying');

    if (this.swordMarker && this.textures.exists('swordGround')) {
      this.swordOnGround = this.add.image(
        this.swordMarker.x,
        this.swordMarker.y,
        'swordGround'
      )
        .setOrigin(0.5, 0.78)
        .setScale(0.035)
        .setDepth(this.actorDepth(this.swordMarker.y + 4));
    }


    this.swordThoughtMarker = this.getObject('SwordPickupThought');

    if (this.swordThoughtMarker) {
      this.swordThoughtText = this.add.text(
        this.swordThoughtMarker.x + (this.swordThoughtMarker.width || 0) / 2,
        this.swordThoughtMarker.y + (this.swordThoughtMarker.height || 0) / 2,
        'He dropped his sword... I should pick it up.',
        {
          fontFamily: 'Georgia, serif',
          fontSize: '16px',
          color: '#fff4d9',
          backgroundColor: '#17131ddd',
          padding: { x: 8, y: 5 },
          stroke: '#20170f',
          strokeThickness: 2
        }
      )
        .setOrigin(0.5, 1)
        .setScale(0.32)
        .setDepth(
          this.actorDepth(
            this.swordThoughtMarker.y +
            (this.swordThoughtMarker.height || 0)
          )
        )
        .setVisible(false);
    }


    this.prayerMarker =
      this.getObject('PressPtoPray') ||
      this.getObject('Krishna');

    this.blessingMarker = this.getObject('Blessingstart');
    this.krishnaVisionMarker = this.getObject('Krishnablessing');


    this.createSohan();
    this.createHud();
    this.createPrompt();
    this.createStoryMessage();


    this.events.on('mapzoneenter', (zone) => {
      if (zone.zoneType === 'water') {
        this.enterWater(zone);
      }
    });

    this.events.on('mapzoneexit', (zone) => {
      if (zone.zoneType === 'water') {
        this.exitWater(zone);
      }
    });


    if (this.prayerMarker) {
      this.prayerTarget = {
        x: this.prayerMarker.x + (this.prayerMarker.width || 0) / 2,
        y: this.prayerMarker.y + (this.prayerMarker.height || 0) / 2
      };
    }
  }


// ============================================================
// STARTUP ERROR DISPLAY
// ============================================================

  showStartupError(message, detail = '') {
    this.add.rectangle(
      480,
      270,
      900,
      270,
      0x111827,
      0.96
    )
      .setScrollFactor(0)
      .setDepth(DEPTH.ui + 10);


    this.add.text(
      54,
      178,
      message,
      {
        fontFamily: 'Arial, sans-serif',
        fontSize: '24px',
        color: '#ffcfbf',
        wordWrap: {
          width: 850
        }
      }
    )
      .setScrollFactor(0)
      .setDepth(DEPTH.ui + 11);


    if (detail) {
      this.add.text(
        54,
        225,
        detail,
        {
          fontFamily: 'Arial, sans-serif',
          fontSize: '15px',
          color: '#f4f0e8',
          wordWrap: {
            width: 850
          }
        }
      )
        .setScrollFactor(0)
        .setDepth(DEPTH.ui + 11);
    }
  }


// ============================================================
// SCENE CREATE
// ============================================================

  create() {
    const mapData =
      this.cache.json.get('map1Data');

    if (
      !mapData ||
      !this.cache.tilemap.exists('level')
    ) {
      console.error(
        'Map1 JSON did not load into the Phaser tilemap cache.'
      );

      this.showStartupError(
        'Map1 could not be loaded.',
        'Check maps/map-config.json, the selected Tiled JSON and reload from the local server.'
      );

      return;
    }


    try {
      this.renderMap(mapData);
    } catch (error) {
      console.error(
        '[ChitraAdventure] Map render failed:',
        error
      );

      this.showStartupError(
        'Map1 was found, but Phaser could not render it.',
        error.message || String(error)
      );

      return;
    }


    if (this.assetLoadErrors.length) {
      const list =
        this.assetLoadErrors.slice(0, 3).join('\n');

      console.warn(
        `[ChitraAdventure] ${this.assetLoadErrors.length} asset(s) failed to load.`,
        this.assetLoadErrors
      );

      this.add.text(
        12,
        12,
        `Some assets failed to load:\n${list}`,
        {
          fontSize: '11px',
          color: '#ffd1bd',
          backgroundColor: '#241919dd',
          padding: 6,
          wordWrap: {
            width: 360
          }
        }
      )
        .setScrollFactor(0)
        .setDepth(DEPTH.ui + 20);
    }


    this.createAnimations();
    this.createCollisionBodies();
    this.createMapAmbience();


    const chitraStart =
      this.getObject('ChitraStarting');

    const adyanStart =
      this.getObject('AdyanStarting');


    const exitSpot =
      this.getObject('AdyanExitLocation') || {
        x: adyanStart
          ? adyanStart.x + 160
          : -660,

        y: adyanStart
          ? adyanStart.y
          : -270
      };


    if (!chitraStart || !adyanStart) {
      console.error(
        'Map1 requires ChitraStarting and AdyanStarting points in its Position layer.'
      );

      this.add.text(
        24,
        24,
        'Map1 is missing ChitraStarting / AdyanStarting markers.',
        {
          color: '#ffffff',
          fontSize: '20px'
        }
      );

      return;
    }


    const groundY = this.findGroundY(
      chitraStart.x,
      chitraStart.y + TUNING.chitra.feetOffsetStanding
    );
    const adyanGroundY = this.findGroundY(
      adyanStart.x,
      groundY
    );


    this.chitra = this.physics.add.sprite(
      chitraStart.x,
      groundY + TUNING.chitra.feetOffsetLying,
      'chitraSit'
    )
      .setOrigin(0.5, 1)
      .setScale(0.20)
      .setDepth(
        this.actorDepth(groundY)
      );


    this.setBody(
      this.chitra,
      TUNING.chitra.body.lying
    );

    this.chitra.body.setAllowGravity(false);
    this.chitra.body.setCollideWorldBounds(true);

    this.chitra.play('chitraLieLoop');


// ============================================================
// CAMERA, COLLISION, LETTERBOX, KEYS AND OPENING DIALOGUE
// ============================================================

    const bounds = this.worldBounds;

    this.cameras.main.setBounds(
      bounds.minX,
      bounds.minY,
      bounds.maxX - bounds.minX,
      bounds.maxY - bounds.minY
    );

    this.cameras.main.setZoom(3);

    this.cameras.main.startFollow(
      this.chitra,
      true,
      0.10,
      0.10,
      -35,
      0
    );


    this.tileLayers.forEach((layer) => {
      this.physics.add.collider(
        this.chitra,
        layer
      );
    });

    this.collisionBodies.forEach((body) => {
      this.physics.add.collider(
        this.chitra,
        body
      );
    });


    this.letterboxState = {
      topY: 42,
      bottomY: 498
    };

    this.letterboxTop = this.add.rectangle(
      0,
      0,
      960,
      92,
      0x000000
    )
      .setScrollFactor(0)
      .setDepth(DEPTH.ui + 100);

    this.letterboxBottom = this.add.rectangle(
      0,
      0,
      960,
      92,
      0x000000
    )
      .setScrollFactor(0)
      .setDepth(DEPTH.ui + 100);

    this.updateLetterboxPosition();


    this.keys = this.input.keyboard.addKeys({
      left: 'LEFT',
      right: 'RIGHT',
      a: 'A',
      d: 'D',
      shift: 'SHIFT',
      space: 'SPACE',
      e: 'E',
      f: 'F',
      f2: 'F2'
    });


    this.createLayerInspector();


    this.adyan = this.physics.add.sprite(
      adyanStart.x,
      adyanGroundY + (256 - 236) * TUNING.adyan.riseScale,
      'adyanRise',
      0
    )
      .setOrigin(0.5, 1)
      .setScale(TUNING.adyan.riseScale)
      .setDepth(
        this.actorDepth(adyanGroundY)
      );

    this.adyan.body.setAllowGravity(false);

    this.setBody(
      this.adyan,
      TUNING.adyan.body.rise
    );


    this.setupGameplay();
    this.createTengu();


    showDialogue(
      this,
      [
      'Chitra: Adyan... we need to talk.',
      'Adyan: Hmm? What is wrong, my queen?',
      'Chitra: I do not think this is working anymore.',
      'Adyan: What do you mean?',
      'Chitra: I mean... we should part ways.',
      'Adyan: Part ways?',
      'Chitra: Yes. I do not want to continue this relationship.',
      'Adyan: But... why? Did I do something?',
      'Chitra: It is not about one thing. I just do not want this anymore.',
      'Adyan: But you are my queen. Without you, who would I be? Who would I obey?',
      'Chitra: I am not your queen, Adyan.',
      'Adyan: You will always be my queen.',
      'Chitra: I do not want you.',
      'Adyan: ...I understand.',
      'Adyan: I suppose... I should go, then.'
      ],
      () => this.playOpeningCutscene(
        groundY,
        adyanGroundY,
        exitSpot
      )
    );
  }


// ============================================================
// LAYER INSPECTOR
// ============================================================

  createLayerInspector() {
    const rows =
      (this.layerDepthRows || [])
        .slice()
        .sort((a, b) => b.depth - a.depth);

    const lines = [
      'LAYER ORDER — TOP TO BOTTOM  (F2 to close)',
      'Foreground → Y-sorted actors → World → Background',
      `PLAYER / Y-SORT BAND  ${DEPTH.ySort}`,

      ...rows.map((row) => {
        return (
          `${row.role.padEnd(10)} ` +
          `${row.mode.padEnd(6)} ` +
          `${String(Math.round(row.depth)).padStart(7)}  ` +
          `${row.name}`
        );
      })
    ];

    const inspectorPos = this.screenToWorld(12, 12);

    this.layerInspector = this.add.text(
      inspectorPos.x,
      inspectorPos.y,
      lines.join('\n'),
      {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#f5eedc',
        backgroundColor: '#10151deF',

        padding: {
          x: 10,
          y: 8
        },

        lineSpacing: 3,

        wordWrap: {
          width: 630
        }
      }
    )
      .setScrollFactor(0)
      .setScale(1 / Math.max(this.cameras.main.zoom, 0.001))
      .setDepth(DEPTH.ui)
      .setVisible(false);
  }


// ============================================================
// OPENING CUTSCENE
// ============================================================

  playOpeningCutscene(groundY, adyanGroundY, exitSpot) {
    let chitraStanding = false;
    let adyanStanding = false;
    let adyanExited = false;
    let handoffStarted = false;

    const completeOpening = () => {
      if (handoffStarted || !chitraStanding || !adyanExited) {
        return;
      }

      handoffStarted = true;

      if (!this.chitra || !this.chitra.active) {
        return;
      }

      this.chitra.body.setAllowGravity(true);
      this.chitra.body.setVelocity(0, 0);

      this.checkpoint = {
        x: this.chitra.x,
        y: this.chitra.y
      };

      this.canMove = false;
      this.chitraState = 'idle';

      this.letterboxOpen(() => {
        this.canMove = true;
        this.chitraState = 'idle';

        this.createControlsHint(
          'Move: A / D or ← / →    Walk only — find the sword to unlock run and jump.'
        );

        this.playPlayerLocomotion();
      });
    };


    const onChitraStanding = () => {
      if (!this.chitra || !this.chitra.active) {
        return;
      }

      this.playChitra('chitraIdle');

      this.chitra.y = groundY + TUNING.chitra.feetOffsetStanding;

      this.chitra.body.setVelocity(0, 0);
      this.chitra.body.reset(this.chitra.x, this.chitra.y);

      this.chitraState = 'idle';
      chitraStanding = true;

      continueAfterStanding();
    };

    const continueAfterStanding = () => {
      if (!chitraStanding || !adyanStanding || this.openingDialogueStarted) {
        return;
      }

      this.openingDialogueStarted = true;

      showDialogue(
        this,
        [
          'Chitra: Adyan...',
          'Adyan: Take care of yourself, Chitra.'
        ],
        beginAdyanExit
      );
    };

    const beginAdyanExit = () => {
      if (!this.adyan || !this.adyan.active) {
        adyanExited = true;
        completeOpening();
        return;
      }

      this.adyan
        .setTexture('adyanWalk', 0)
        .setScale(TUNING.adyan.walkScale);
      this.adyan.y =
        adyanGroundY + (256 - 247) * TUNING.adyan.walkScale;

      this.setBody(
        this.adyan,
        TUNING.adyan.body.walk
      );

      this.adyan.body.reset(this.adyan.x, this.adyan.y);
      this.adyan.body.setAllowGravity(false);
      this.adyan.play('adyanWalk');

      const dir = exitSpot.x >= this.adyan.x ? 1 : -1;
      this.adyan.setFlipX(dir < 0);
      this.adyan.body.setVelocityX(dir * TUNING.adyan.walkSpeed);

      const leaveCheck = this.time.addEvent({
        delay: 40,
        loop: true,
        callback: () => {
          if (!this.adyan || !this.adyan.active) {
            leaveCheck.remove();
            return;
          }

          const reached = dir > 0
            ? this.adyan.x >= exitSpot.x
            : this.adyan.x <= exitSpot.x;

          if (!reached) return;

          this.adyan.body.setVelocityX(0);
          this.adyan.destroy();
          leaveCheck.remove();
          adyanExited = true;
          completeOpening();
        }
      });
    };


    this.adyan.play('adyanRiseUp');

    this.adyan.once(
      'animationcomplete-adyanRiseUp',
      () => {
        if (!this.adyan || !this.adyan.active) {
          adyanStanding = true;
          continueAfterStanding();
          return;
        }

        this.adyan.body.setVelocity(0, 0);
        this.adyan.y =
          adyanGroundY + (256 - 250) * TUNING.adyan.riseScale;
        this.adyan.body.reset(this.adyan.x, this.adyan.y);
        adyanStanding = true;
        continueAfterStanding();
      }
    );

    this.playChitra('chitraStandUp');
    this.chitra.once(
      'animationcomplete-chitraStandUp',
      onChitraStanding
    );
  }


// ============================================================
// UI HELPERS
// ============================================================

  createControlsHint(text = 'Move: A / D or ← / →') {
    if (this.controlsHint && this.controlsHint.active) {
      this.controlsHint
        .setText(text)
        .setVisible(true);

      return;
    }

    const pos = this.screenToWorld(480, 518);

    this.controlsHint = this.add.text(
      pos.x,
      pos.y,
      text,
      {
        fontSize: '13px',
        color: '#f5ecd9',
        backgroundColor: '#16121acc',
        padding: { x: 8, y: 5 }
      }
    )
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setScale(1 / Math.max(this.cameras.main.zoom, 0.001))
      .setDepth(DEPTH.ui);
  }


  screenToWorld(screenX, screenY) {
    const camera = this.cameras.main;

    const zoomX = Math.max(
      Number(camera.zoomX || camera.zoom || 1),
      0.001
    );

    const zoomY = Math.max(
      Number(camera.zoomY || camera.zoom || 1),
      0.001
    );

    // Inverse of the viewport-centred zoom transform for scrollFactor(0).
    const centreX = camera.width / 2;
    const centreY = camera.height / 2;

    return {
      x: centreX + (screenX - camera.x - centreX) / zoomX,
      y: centreY + (screenY - camera.y - centreY) / zoomY
    };
  }


  placeScreenObject(object, screenX, screenY) {
    if (!object || !object.active) return;

    const pos = this.screenToWorld(screenX, screenY);
    const camera = this.cameras.main;

    object.setPosition(pos.x, pos.y);
    object.setScrollFactor(0);

    object.setScale(
      1 / Math.max(camera.zoomX || camera.zoom || 1, 0.001)
    );
  }


// ============================================================
// HEALTH BAR HUD
// ============================================================

  createHud() {
    this.hud = this.add.container(0, 0)
      .setScrollFactor(0)
      .setDepth(DEPTH.ui + 50);

    this.hpBarEmpty = this.add.image(
      0,
      0,
      'healthBarEmpty'
    )
      .setOrigin(0, 0);

    this.hpBarFull = this.add.image(
      0,
      0,
      'healthBarFull'
    )
      .setOrigin(0, 0);

    this.hpHeart = this.add.sprite(
      0,
      0,
      'healthHeart',
      0
    )
      .setOrigin(0, 0);

    if (this.anims.exists('healthHeartPulse')) {
      this.hpHeart.play('healthHeartPulse');
    }

    this.hpLabel = this.add.text(
      187,
      15,
      '100%',
      {
        fontFamily: 'Arial, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fff4df',
        stroke: '#19131b',
        strokeThickness: 3
      }
    );

    this.hud.add([
      this.hpBarEmpty,
      this.hpBarFull,
      this.hpHeart,
      this.hpLabel
    ]);

    this.positionHud();
    this.updateHud();
  }


  positionHud() {
    if (!this.hud || !this.hud.active) {
      return;
    }

    const pos = this.screenToWorld(18, 16);
    const camera = this.cameras.main;

    const zoom = Math.max(
      camera.zoomX || camera.zoom || 1,
      0.001
    );

    this.hud.setPosition(pos.x, pos.y);
    this.hud.setScale(1 / zoom);

    const artScale = 2.05;

    this.hpBarEmpty.setScale(artScale);
    this.hpBarFull.setScale(artScale);
    this.hpHeart.setScale(artScale);

    this.hpLabel
      .setPosition(190, 14)
      .setFontSize('12px')
      .setStroke('#19131b', 3);
  }


  updateHud() {
    if (!this.hpBarFull || !this.hpLabel) {
      return;
    }

    const ratio = Phaser.Math.Clamp(
      this.health / Math.max(this.maxHealth, 1),
      0,
      1
    );

    const fillWidth = Math.round(90 * ratio);

    this.hpBarFull.setCrop(
      0,
      0,
      fillWidth,
      28
    );

    this.hpLabel.setText(
      `${Math.ceil(ratio * 100)}%`
    );
  }


// ============================================================
// PROMPTS / STORY MESSAGES
// ============================================================

  createPrompt() {
    this.promptText = this.add.text(
      0,
      0,
      '',
      {
        fontFamily: 'Arial, sans-serif',
        fontSize: '17px',
        color: '#fff4d9',
        backgroundColor: '#17131ddd',
        padding: { x: 12, y: 7 },
        align: 'center',
        stroke: '#20170f',
        strokeThickness: 2
      }
    )
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(DEPTH.ui + 80)
      .setVisible(false);
  }


  setPrompt(text) {
    if (!this.promptText) return;

    this.promptText
      .setText(text || '')
      .setVisible(Boolean(text));

    if (text) {
      this.positionPrompt();
    }

    if (this.controlsHint && this.controlsHint.active) {
      this.controlsHint.setVisible(!text);
    }
  }


  positionPrompt() {
    if (!this.promptText || !this.promptText.visible) {
      return;
    }

    const camera = this.cameras.main;

    const pos = this.screenToWorld(
      camera.width / 2,
      camera.height - 28
    );

    const zoom = Math.max(
      camera.zoomX || camera.zoom || 1,
      0.001
    );

    this.promptText.setPosition(pos.x, pos.y);

    this.promptText
      .setFontSize('17px')
      .setScale(1 / zoom);
  }


  createStoryMessage() {
    this.storyText = this.add.text(
      0,
      0,
      '',
      {
        fontFamily: 'Georgia, serif',
        fontSize: '19px',
        color: '#fff0c9',
        backgroundColor: '#17131dcc',
        padding: { x: 14, y: 9 },
        align: 'center',
        wordWrap: { width: 620 }
      }
    )
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.ui + 90)
      .setVisible(false);
  }


  showStoryMessage(text, duration = 2600) {
    if (!this.storyText) return;

    this.storyText
      .setText(text)
      .setVisible(true);

    this.storyMessageUntil =
      this.time.now + duration;

    this.positionStoryMessage();
  }


  positionStoryMessage() {
    if (!this.storyText || !this.storyText.visible) {
      return;
    }

    const camera = this.cameras.main;
    const pos = this.screenToWorld(camera.width / 2, 105);

    const zoom = Math.max(
      camera.zoomX || camera.zoom || 1,
      0.001
    );

    this.storyText.setPosition(pos.x, pos.y);

    this.storyText
      .setFontSize('19px')
      .setScale(1 / zoom);
  }


  distanceToPoint(point) {
    if (!point || !this.chitra) {
      return Infinity;
    }

    return Phaser.Math.Distance.Between(
      this.chitra.x,
      this.chitra.y,
      point.x,
      point.y
    );
  }


  updateInteractionPrompt() {
    if (this.swordThoughtText) {
      this.swordThoughtText.setVisible(false);
    }

    if (
      !this.canMove ||
      this.isDrying ||
      this.isWaterEntering ||
      this.isSpecialAction ||
      this.isAttacking
    ) {
      this.setPrompt('');

      if (
        !this.canMove &&
        this.controlsHint &&
        this.controlsHint.active
      ) {
        this.controlsHint.setVisible(false);
      }

      return;
    }

    if (
      this.sohan &&
      this.sohan.active &&
      !this.sohanDefeated &&
      this.sohanIntroDone &&
      this.distanceToPoint(this.sohan) < 110
    ) {
      this.setPrompt('PRESS F  •  PUNCH SOHAN');
      return;
    }

    if (
      this.swordOnGround &&
      this.swordOnGround.active &&
      !this.swordEquipped
    ) {
      const dSword = this.distanceToPoint(this.swordMarker);

      if (dSword < 64) {
        this.setPrompt(
          this.sohan && this.sohan.active && !this.sohanDefeated
            ? 'PRESS E  •  REACH FOR THE SWORD'
            : 'PRESS E  •  PICK UP THE SWORD'
        );
        return;
      }

      if (dSword < 170) {
        if (this.swordThoughtText) {
          this.swordThoughtText.setVisible(true);
        }

        this.setPrompt('');

        return;
      }
    }

    if (
      !this.prayedAtKrishna &&
      this.prayerTarget &&
      this.distanceToPoint(this.prayerTarget) < 112
    ) {
      this.setPrompt('PRESS E  •  PRAY TO KRISHNA');
      return;
    }

    this.setPrompt('');
  }


  handleInteraction() {
    if (
      !this.canMove ||
      this.isAttacking ||
      this.isSpecialAction ||
      this.isDrying ||
      this.isWaterEntering
    ) {
      return;
    }

    if (
      this.swordOnGround &&
      this.swordOnGround.active &&
      !this.swordEquipped &&
      this.distanceToPoint(this.swordMarker) < 70
    ) {
      if (this.sohan && this.sohan.active && !this.sohanDefeated) {
        if (!this.sohanIntroTriggered) {
          this.beginSohanEncounterDialogue();
        } else {
          this.showStoryMessage('Defeat Sohan before taking the sword.', 1800);
        }

        return;
      }

      this.pickUpSword();
      return;
    }

    if (
      !this.prayedAtKrishna &&
      this.prayerTarget &&
      this.distanceToPoint(this.prayerTarget) < 125
    ) {
      this.beginPrayer();
    }
  }


  pickUpSword() {
    if (this.swordEquipped || !this.swordOnGround) {
      return;
    }

    this.canMove = false;
    this.chitraState = 'special';

    this.chitra.body.setVelocity(0, 0);

    this.isSpecialAction = true;

    this.playChitra('chitraPickupOnce');

    this.chitra.once(
      'animationcomplete-chitraPickupOnce',
      () => {
        if (!this.chitra || !this.chitra.active) {
          return;
        }

        this.swordEquipped = true;

        this.swordOnGround.setVisible(false);

        if (this.sohan && this.sohan.active) {
          this.sohan.setVisible(true);
        }

        this.isSpecialAction = false;
        this.canMove = true;

        this.chitraState = 'idle';

        this.playChitra('chitraIdleSwordLoop');

        this.createControlsHint(
          'Move: A / D or ← / →    Run: Shift    Jump: Space    Attack: F    Interact: E'
        );

        this.showStoryMessage(
          'Chitra takes the sword and continues into the forest. Guide: Shift to run, Space to jump, F to attack.',
          3400
        );
      }
    );
  }


// ============================================================
// PRAYER / BLESSING
// ============================================================

  floatChitra(offset, duration, onComplete) {
    if (
      !this.chitra ||
      !this.chitra.active ||
      !this.chitra.body
    ) {
      if (typeof onComplete === 'function') {
        onComplete();
      }

      return null;
    }

    const sprite = this.chitra;
    const body = sprite.body;

    const wasEnabled = body.enable;
    const baseY = sprite.y;

    let restored = false;

    const restoreBody = () => {
      if (restored) return;

      restored = true;

      if (sprite.active && body) {
        body.enable = wasEnabled;
        body.reset(sprite.x, baseY);
      }

      if (typeof onComplete === 'function') {
        onComplete();
      }
    };

    body.setVelocity(0, 0);
    body.enable = false;

    return this.tweens.add({
      targets: sprite,
      y: baseY - offset,
      duration,
      yoyo: true,
      ease: 'Sine.easeInOut',
      onComplete: restoreBody,
      onStop: restoreBody
    });
  }


  beginPrayer() {
    if (this.prayedAtKrishna || this.isSpecialAction) {
      return;
    }

    this.prayedAtKrishna = true;
    this.canMove = false;

    this.isSpecialAction = true;
    this.chitraState = 'praying';

    this.chitra.body.setVelocity(0, 0);

    this.playChitra('chitraPrayOnce');

    let prayerAnimationDone = false;
    let floatDone = false;
    let prayerFinished = false;

    const finishPrayer = () => {
      if (
        prayerFinished ||
        !prayerAnimationDone ||
        !floatDone
      ) {
        return;
      }

      prayerFinished = true;

      if (!this.chitra || !this.chitra.active) {
        return;
      }

      this.isSpecialAction = false;
      this.canMove = true;

      this.chitraState = 'idle';

      this.showStoryMessage(
        'Her prayer is heard. A blessing waits beyond the hill.'
      );

      this.playPlayerLocomotion();
    };

    this.chitra.once(
      'animationcomplete-chitraPrayOnce',
      () => {
        prayerAnimationDone = true;
        finishPrayer();
      }
    );

    this.floatChitra(
      18,
      500,
      () => {
        floatDone = true;
        finishPrayer();
      }
    );
  }


  triggerBlessing() {
    if (this.blessingTriggered || !this.prayedAtKrishna) {
      return;
    }

    this.blessingTriggered = true;

    this.canMove = false;
    this.isSpecialAction = true;

    this.chitraState = 'blessing';

    this.chitra.body.setVelocity(0, 0);

    this.letterboxClose();

    if (
      this.krishnaVisionMarker &&
      this.textures.exists('krishnaVision')
    ) {
      const marker = this.krishnaVisionMarker;

      this.krishnaVision = this.add.image(
        marker.x + (marker.width || 0) / 2,
        marker.y + (marker.height || 0) / 2,
        'krishnaVision'
      )
        .setOrigin(0.5)
        .setScale(0.24)
        .setAlpha(0)
        .setDepth(DEPTH.foreground + 100);

      this.tweens.add({
        targets: this.krishnaVision,
        alpha: 1,
        duration: 1400,
        ease: 'Sine.easeOut'
      });
    }

    this.playChitra('chitraHealingPrayerOnce');

    this.floatChitra(36, 700);

    this.time.delayedCall(1700, () => {
      if (!this.chitra || !this.chitra.active) {
        return;
      }

      this.isBlessed = true;
      this.blessedComboIndex = 0;

      this.isSpecialAction = false;
      this.canMove = true;

      this.chitraState = 'idle';

      this.letterboxOpen();

      this.showStoryMessage(
        'Krishna blesses the sword. Its light has changed.'
      );

      this.spawnSorceress();

      this.playPlayerLocomotion();
    });
  }


// ============================================================
// PLAYER LOCOMOTION
// ============================================================

  playPlayerLocomotion() {
    if (
      !this.chitra ||
      !this.chitra.active ||
      this.isAttacking ||
      this.isSpecialAction ||
      this.isDrying ||
      this.isWaterEntering
    ) {
      return;
    }

    const body = this.chitra.body;
    const grounded = !body || body.blocked.down || body.touching.down;

    if (!grounded) {
      this.chitraState = 'jumping';
      return;
    }

    const moving = body && Math.abs(body.velocity.x) > 8;
    const running = Boolean(
      this.swordEquipped &&
      moving &&
      this.keys &&
      this.keys.shift.isDown
    );

    let animationKey;

    if (this.isSubmerged) {
      animationKey = 'chitraWetWalkLoop';
      this.chitraState = moving ? 'swimming' : 'submerged';
    } else if (!moving) {
      animationKey = this.isBlessed
        ? 'chitraBlessedIdleLoop'
        : this.swordEquipped
          ? 'chitraIdleSwordLoop'
          : 'chitraIdle';
      this.chitraState = 'idle';
    } else if (running) {
      animationKey = this.isBlessed
        ? 'chitraBlessedRunLoop'
        : 'chitraRunLoop';
      this.chitraState = 'running';
    } else {
      animationKey = this.isBlessed
        ? 'chitraBlessedWalkLoop'
        : this.swordEquipped
          ? 'chitraWalkSwordLoop'
          : 'chitraWalk';
      this.chitraState = 'walking';
    }

    this.playChitra(animationKey);
  }


// ============================================================
// COMBAT
// ============================================================

  playerAttack() {
    if (
      !this.canMove ||
      this.isAttacking ||
      this.isSpecialAction ||
      this.isDrying ||
      this.isWaterEntering
    ) {
      return;
    }

    const body = this.chitra.body;

    const airborne = Boolean(
      body &&
      !(body.blocked.down || body.touching.down)
    );

    const reach = airborne
      ? 118
      : (
          this.swordEquipped
            ? 110
            : 85
        );

    const facing = this.chitra.flipX ? -1 : 1;

    const targets = this.enemies
      .filter((enemy) => enemy && enemy.active && !enemy.dead)
      .filter((enemy) => {
        const dx = enemy.x - this.chitra.x;
        const unarmedReach = airborne ? 118 : 85;
        const targetReach = this.swordEquipped &&
          !(enemy.enemyName === 'Sohan' && !this.sohanDefeated)
          ? reach
          : unarmedReach;

        return Math.abs(dx) <= targetReach &&
          Math.abs(enemy.y - this.chitra.y) <= 115 &&
          (
            Math.abs(dx) <= 24 ||
            Math.sign(dx) === facing
          );
      })
      .sort(
        (a, b) =>
          Math.abs(a.x - this.chitra.x) -
          Math.abs(b.x - this.chitra.x)
      );

    const target = targets[0] || null;
    const isSohanUnarmedFight = Boolean(
      target &&
      target.enemyName === 'Sohan' &&
      !this.sohanDefeated
    );

    const damage = isSohanUnarmedFight
      ? 16
      : this.isBlessed
        ? 48
        : this.swordEquipped
          ? 34
          : 16;

    if (
      target &&
      target.enemyName === 'Yamabushi Tengu' &&
      !this.swordEquipped
    ) {
      this.showStoryMessage(
        'The Tengu is too dangerous to face bare-handed. Find the sword first.'
      );

      return;
    }

    const isSohanFinisher = Boolean(
      target &&
      target.enemyName === 'Sohan' &&
      target.hp - damage <= 0
    );

    const isSorceressFinisher = Boolean(
      target &&
      (target.enemyName === 'Sorceress' || target.enemyName === 'Moonstone Keeper') &&
      target.hp - damage <= 0
    );

    const isSlapFinisher =
      isSohanFinisher ||
      isSorceressFinisher;

    let blessedAttackKey = 'chitraBlessedAttack1Once';
    if (this.isBlessed && !airborne) {
      const blessedCombo = [
        'chitraBlessedAttack1Once',
        'chitraBlessedAttack2Once',
        'chitraBlessedPowerAttackOnce'
      ];
      blessedAttackKey = blessedCombo[this.blessedComboIndex % blessedCombo.length];
      this.blessedComboIndex = (this.blessedComboIndex + 1) % blessedCombo.length;
    }

    const attackKey = isSlapFinisher
      ? 'chitraSlapOnce'
      : !this.swordEquipped || isSohanUnarmedFight
        ? 'chitraPunchOnce'
        : airborne
          ? (
              this.isBlessed
                ? 'chitraBlessedJumpAttackOnce'
                : 'chitraJumpAttackOnce'
            )
          : (
              this.isBlessed
                ? blessedAttackKey
                : 'chitraSwordAttackOnce'
            );

    this.isAttacking = true;
    this.chitraState = 'attacking';

    this.chitra.body.setVelocityX(0);

    // Slow motion for Sohan's final slap.
    if (isSohanFinisher) {
      this.chitra.anims.timeScale = 0.72;

      this.cameras.main.zoomTo(
        4.0,
        320,
        'Sine.easeOut'
      );
    }

    this.playChitra(attackKey);

    let attackFinished = false;
    let attackFallback = null;

    const finishAttack = () => {
      if (attackFinished) return;

      attackFinished = true;

      if (attackFallback) {
        attackFallback.remove(false);
      }

      this.isAttacking = false;

      if (this.chitra && this.chitra.active) {
        this.chitra.anims.timeScale = 1;
      }

      if (isSohanFinisher) {
        this.cameras.main.zoomTo(
          3,
          650,
          'Sine.easeInOut'
        );
      }

      if (
        this.chitra &&
        this.chitra.active &&
        this.canMove
      ) {
        this.playPlayerLocomotion();
      }
    };

    this.chitra.once(
      `animationcomplete-${attackKey}`,
      finishAttack
    );

    attackFallback = this.time.delayedCall(
      3400,
      finishAttack
    );

    if (!target) {
      return;
    }

    if (isSlapFinisher) {
      this.time.delayedCall(
        isSohanFinisher ? 950 : 650,
        () => {
          if (
            !target.active ||
            target.dead ||
            !this.chitra ||
            !this.chitra.active
          ) {
            finishAttack();
            return;
          }

          if (isSohanFinisher) {
            this.finishSohan(target);
          } else {
            this.killEnemy(target);
          }
        }
      );

      return;
    }

    const hitDelay = airborne
      ? 430
      : (
          this.isBlessed
            ? 300
            : (
                this.swordEquipped
                  ? 520
                  : 180
              )
        );

    this.time.delayedCall(hitDelay, () => {
      if (target.active && !target.dead) {
        this.damageEnemy(target, damage);
      }
    });
  }


  damageEnemy(enemy, damage) {
    if (!enemy || !enemy.active || enemy.dead) {
      return;
    }

    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.lastHitAt = this.time.now;

    this.playEnemyAnimation(
      enemy,
      enemy.hurtAnimation
    );

    enemy.state = 'hurt';

    if (enemy.body) {
      enemy.body.setVelocityX(0);
    }

    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
      return;
    }

    this.time.delayedCall(240, () => {
      if (
        !enemy.active ||
        enemy.dead ||
        enemy.state !== 'hurt'
      ) {
        return;
      }

      enemy.state = 'idle';

      this.playEnemyAnimation(
        enemy,
        enemy.idleAnimation
      );
    });
  }


  finishSohan(enemy) {
    if (!enemy || enemy.dead) {
      return;
    }

    enemy.hp = 0;
    enemy.dead = true;
    enemy.state = 'dead';

    if (enemy.body) {
      enemy.body.setVelocity(0, 0);
      enemy.body.enable = false;
    }

    this.playEnemyAnimation(
      enemy,
      enemy.deathAnimation
    );

    this.sohanDefeated = true;

    this.time.delayedCall(900, () => {
      if (this.swordOnGround && this.swordOnGround.active) {
        this.swordOnGround.setVisible(true);
      }

      this.showStoryMessage(
        'Sohan is defeated. The abandoned sword is within reach.'
      );
    });
  }


  killEnemy(enemy) {
    if (!enemy || enemy.dead) {
      return;
    }

    enemy.dead = true;
    enemy.state = 'dead';

    if (enemy.enemyName === 'Sohan') {
      this.sohanDefeated = true;

      this.time.delayedCall(850, () => {
        this.showStoryMessage(
          'Sohan is defeated. The abandoned sword is within reach.'
        );
      });
    }

    if (enemy.body) {
      enemy.body.setVelocity(0, 0);
      enemy.body.enable = false;
    }

    this.playEnemyAnimation(
      enemy,
      enemy.deathAnimation
    );

    if (enemy.enemyName === 'Sorceress') {
      this.sorceressDefeated = true;
      this.time.delayedCall(1100, () => {
        if (!this.endingStarted) {
          this.spawnMoonstoneKeeper();
        }
      });
    }

    if (enemy.enemyName === 'Moonstone Keeper') {
      this.moonstoneKeeperDefeated = true;
      this.finalEncounterReady = true;
      this.time.delayedCall(900, () => {
        this.showStoryMessage(
          'The Moonstone Keeper is defeated. A quiet path opens ahead.',
          3800
        );
      });
    }
  }


  playEnemyAnimation(enemy, key) {
    if (!enemy || !enemy.active || !key || !this.anims.exists(key)) {
      return;
    }

    enemy.play(key, true);
  }


  updateEnemies(time) {
    if (
      !this.enemies ||
      !this.chitra ||
      !this.chitra.active
    ) {
      return;
    }

    this.enemies.forEach((enemy) => {
      if (
        !enemy ||
        !enemy.active ||
        enemy.dead ||
        !enemy.body
      ) {
        return;
      }

      enemy.setDepth(this.actorDepth(enemy.y));

      if (
        enemy.enemyName === 'Yamabushi Tengu' &&
        !this.swordEquipped
      ) {
        enemy.body.setVelocityX(0);
        enemy.state = 'idle';

        this.playEnemyAnimation(
          enemy,
          enemy.idleAnimation
        );

        return;
      }

      // Sohan waits for the pre-fight dialogue.
      if (
        enemy.enemyName === 'Sohan' &&
        !this.sohanIntroDone
      ) {
        enemy.body.setVelocityX(0);
        enemy.state = 'idle';

        this.playEnemyAnimation(
          enemy,
          enemy.idleAnimation
        );

        return;
      }

      if (
        enemy.state === 'attacking' ||
        enemy.state === 'hurt'
      ) {
        return;
      }

      const dx = this.chitra.x - enemy.x;
      const dy = this.chitra.y - enemy.y;

      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      const distance = Math.hypot(dx, dy);

      if (
        distance > enemy.aggroRange ||
        absY > 150
      ) {
        enemy.body.setVelocityX(0);
        enemy.state = 'idle';

        this.playEnemyAnimation(
          enemy,
          enemy.idleAnimation
        );

        return;
      }

      enemy.setFlipX(dx < 0);
      enemy.facing = dx < 0 ? -1 : 1;

      if (
        absX <= enemy.attackRange &&
        absY <= 100
      ) {
        enemy.body.setVelocityX(0);

        if (time >= enemy.nextAttackAt) {
          this.enemyAttack(enemy, time);
        }

        return;
      }

      enemy.state = 'chasing';

      enemy.body.setVelocityX(
        Math.sign(dx) * enemy.moveSpeed
      );

      const isTengu =
        enemy.enemyName === 'Yamabushi Tengu';

      const isSorceress =
        enemy.enemyName === 'Sorceress' ||
        enemy.enemyName === 'Moonstone Keeper';

      const runKey = isTengu
        ? 'tenguRunLoop'
        : isSorceress
          ? 'wizardRunLoop'
          : 'sohanRunLoop';

      const walkKey = isTengu
        ? 'tenguWalkLoop'
        : isSorceress
          ? 'wizardRunLoop'
          : 'sohanWalkLoop';

      this.playEnemyAnimation(
        enemy,
        distance > 125 ? runKey : walkKey
      );
    });
  }


  enemyAttack(enemy, time) {
    enemy.state = 'attacking';
    enemy.nextAttackAt = time + enemy.attackCooldown;

    enemy.body.setVelocityX(0);

    this.playEnemyAnimation(
      enemy,
      enemy.attackAnimation
    );

    const windup =
      (enemy.enemyName === 'Sorceress' || enemy.enemyName === 'Moonstone Keeper')
        ? 520
        : 360;

    this.time.delayedCall(windup, () => {
      if (
        !enemy.active ||
        enemy.dead ||
        !this.chitra ||
        !this.chitra.active
      ) {
        return;
      }

      const dx = Math.abs(this.chitra.x - enemy.x);
      const dy = Math.abs(this.chitra.y - enemy.y);

      if (
        dx <= enemy.attackRange + 12 &&
        dy <= 125
      ) {
        this.damagePlayer(
          enemy.attackDamage,
          enemy
        );
      }
    });

    const duration =
      enemy.enemyName === 'Sorceress'
        ? 950
        : 680;

    this.time.delayedCall(duration, () => {
      if (
        !enemy.active ||
        enemy.dead ||
        enemy.state !== 'attacking'
      ) {
        return;
      }

      enemy.state = 'idle';

      this.playEnemyAnimation(
        enemy,
        enemy.idleAnimation
      );
    });
  }


// ============================================================
// HEALTH — STANDARD DAMAGE, DEATH AND RESPAWN
// ============================================================

  damagePlayer(amount, source) {
    if (
      !this.canMove ||
      this.isSpecialAction ||
      this.isDrying ||
      this.health <= 0 ||
      this.endingStarted
    ) {
      return;
    }

    const now = this.time.now;
    if (now - this.lastPlayerHitAt < 250) return;

    this.lastPlayerHitAt = now;
    this.health = Math.max(0, this.health - amount);
    this.updateHud();

    if (this.health <= 0) {
      this.beginDeath();
    }
  }


// ============================================================
// DEATH / RESPAWN
// ============================================================

  beginDeath() {
    if (this.chitraState === 'dead') {
      return;
    }

    this.canMove = false;
    this.isAttacking = false;
    this.isSpecialAction = true;

    this.chitraState = 'dead';

    this.chitra.body.setVelocity(0, 0);

    this.playChitra('chitraDeathOnce');

    this.cameras.main.fadeOut(
      650,
      0,
      0,
      0
    );

    this.cameras.main.once(
      'camerafadeoutcomplete',
      () => {
        if (!this.chitra || !this.chitra.active) {
          return;
        }

        this.chitra.body.reset(
          this.checkpoint.x,
          this.checkpoint.y
        );

        this.chitra.body.setVelocity(0, 0);

        this.chitra
          .setAlpha(1)
          .setDepth(
            this.actorDepth(this.checkpoint.y + 24)
          );

        this.health = this.maxHealth;
    
        this.isSpecialAction = false;
        this.isDrying = false;
        this.isWaterEntering = false;
        this.pendingWaterDryOff = false;
        this.isSubmerged = false;

        this.updateHud();

        this.cameras.main.fadeIn(
          650,
          0,
          0,
          0
        );

        this.playChitra('chitraRespawnOnce');

        this.chitra.once(
          'animationcomplete-chitraRespawnOnce',
          () => {
            this.canMove = true;
            this.chitraState = 'idle';

            this.playPlayerLocomotion();
          }
        );
      }
    );
  }


// ============================================================
// WATER
// ============================================================

  enterWater(zone) {
    if (this.isSubmerged || this.isDrying) {
      return;
    }

    this.pendingWaterDryOff = false;

    this.isSubmerged = true;
    this.isWaterEntering = true;

    this.activeWaterZone = zone;

    const behindWater =
      this.waterLayerDepth === null
        ? DEPTH.world
        : this.waterLayerDepth - 1;

    this.chitra.setDepth(behindWater);

    this.playChitra('chitraWetOnce');

    this.chitra.once(
      'animationcomplete-chitraWetOnce',
      () => {
        this.isWaterEntering = false;
        this.playPlayerLocomotion();
      }
    );
  }


  exitWater(zone) {
    if (!this.isSubmerged || this.isDrying) {
      return;
    }

    this.isSubmerged = false;
    this.activeWaterZone = null;

    this.chitra.setDepth(
      this.actorDepth(this.chitra.y + 24)
    );

    const body = this.chitra.body;

    const airborne =
      body &&
      !(body.blocked.down || body.touching.down);

    if (airborne) {
      this.pendingWaterDryOff = true;
      return;
    }

    this.startDryOff();
  }


  startDryOff() {
    if (this.isDrying) {
      return;
    }

    this.isWaterEntering = false;
    this.isDrying = true;
    this.canMove = false;

    this.chitraState = 'drying';

    this.chitra.body.setVelocity(0, 0);

    this.chitra.setDepth(
      this.actorDepth(this.chitra.y + 24)
    );

    this.playChitra('chitraDryOnce');

    this.chitra.once(
      'animationcomplete-chitraDryOnce',
      () => {
        this.isDrying = false;
        this.canMove = true;

        this.chitraState = 'idle';

        this.playPlayerLocomotion();
      }
    );
  }


// ============================================================
// CINEMATIC LETTERBOX
// ============================================================

  updateLetterboxPosition() {
    if (
      !this.letterboxTop ||
      !this.letterboxTop.active ||
      !this.letterboxBottom ||
      !this.letterboxBottom.active ||
      !this.letterboxState
    ) {
      return;
    }

    const zoom = Math.max(
      this.cameras.main.zoom || 1,
      0.001
    );

    const top = this.screenToWorld(
      480,
      this.letterboxState.topY
    );

    const bottom = this.screenToWorld(
      480,
      this.letterboxState.bottomY
    );

    this.letterboxTop
      .setPosition(top.x, top.y)
      .setScale(1 / zoom);

    this.letterboxBottom
      .setPosition(bottom.x, bottom.y)
      .setScale(1 / zoom);
  }


  animateLetterbox(open, onComplete) {
    if (!this.letterboxState) {
      if (typeof onComplete === 'function') {
        onComplete();
      }

      return;
    }

    this.tweens.killTweensOf(
      this.letterboxState
    );

    const target = open
      ? {
          topY: -62,
          bottomY: 602
        }
      : {
          topY: 42,
          bottomY: 498
        };

    this.tweens.add({
      targets: this.letterboxState,

      topY: target.topY,
      bottomY: target.bottomY,

      duration: open ? 1050 : 850,

      ease: 'Cubic.easeInOut',

      onUpdate: () => {
        this.updateLetterboxPosition();
      },

      onComplete: () => {
        this.updateLetterboxPosition();

        if (typeof onComplete === 'function') {
          onComplete();
        }
      }
    });
  }


  letterboxOpen(onComplete) {
    this.animateLetterbox(true, onComplete);
  }


  letterboxClose(onComplete) {
    this.animateLetterbox(false, onComplete);
  }


// ============================================================
// FINAL REUNION — ADYAN ARRIVES WITH A CAKE
// ============================================================

  beginAdyanReunion() {
    if (this.endingStarted || !this.chitra || !this.chitra.active) return;
    this.endingStarted = true;
    this.canMove = false;
    this.isSpecialAction = true;
    this.chitraState = 'cutscene';
    this.chitra.body.setVelocity(0, 0);
    this.setPrompt('');

    const marker =
      this.getObject('AdyanReunion') ||
      this.getObject('adyan_coming with cake');
    const x = marker ? marker.x : this.chitra.x + 120;
    const y = marker ? marker.y : this.chitra.y;
    const startX = x + 150;

    this.adyanFinal = this.add.sprite(startX, y, 'adyanCakeWalk', 0)
      .setOrigin(0.5, 1)
      .setScale(TUNING.adyan.riseScale)
      .setDepth(this.actorDepth(y) + 2)
      .setFlipX(false)
      .play('adyanCakeWalkLoop');

    this.letterboxClose();
    const camera = this.cameras.main;
    camera.stopFollow();
    camera.pan((this.chitra.x + x) / 2, (this.chitra.y + y) / 2 - 30, 1300, 'Sine.easeInOut');
    camera.zoomTo(3.6, 1300, 'Sine.easeInOut');

    this.tweens.add({
      targets: this.adyanFinal,
      x,
      duration: 1500,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (!this.adyanFinal || !this.adyanFinal.active) return;

        this.adyanFinal.play('adyanCakeIdleLoop');
        showDialogue(this, [
          'Adyan: Hi, Chitra.',
          'Chitra: What are you doing here?',
          'Adyan: I was hoping you would ask. Happy birthday.',
          'Chitra: You came all this way with a cake?',
          'Adyan: I wanted to see you, and ask you something.'
        ], () => this.openProposalStage(1));
      }
    });
  }


  createEndingPanel() {
    if (this.endingPanel) this.endingPanel.destroy(true);
    const panel = this.add.container(480, 270).setScrollFactor(0).setDepth(DEPTH.ui + 300);
    const shade = this.add.rectangle(0, 0, 960, 540, 0x090b18, 0.76);
    const card = this.add.rectangle(0, 0, 690, 310, 0x261c2a, 0.98)
      .setStrokeStyle(3, 0xe7c78a, 1);
    const title = this.add.text(0, -112, '', {
      fontFamily: 'Georgia, serif', fontSize: '30px', color: '#ffe9c4',
      align: 'center', wordWrap: { width: 610 }
    }).setOrigin(0.5);
    const subtitle = this.add.text(0, -65, 'Choose your answer...', {
      fontFamily: 'Georgia, serif', fontSize: '17px', color: '#f5d9d9', align: 'center'
    }).setOrigin(0.5);
    const yes = this.add.text(-155, 55, 'YES', {
      fontFamily: 'Georgia, serif', fontSize: '30px', fontStyle: 'bold',
      color: '#fff4d8', backgroundColor: '#39784e', padding: { x: 28, y: 16 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    const no = this.add.text(155, 55, 'NO', {
      fontFamily: 'Georgia, serif', fontSize: '30px', fontStyle: 'bold',
      color: '#fff4d8', backgroundColor: '#8c3547', padding: { x: 28, y: 16 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    panel.add([shade, card, title, subtitle, yes, no]);
    this.endingPanel = panel;
    this.endingTitle = title;
    this.endingSubtitle = subtitle;
    this.endingYes = yes;
    this.endingNo = no;
    return { yes, no };
  }


  openProposalStage(stage) {
    this.proposalStage = stage;
    this.canMove = false;
    this.isSpecialAction = true;
    this.letterboxOpen();
    const { yes, no } = this.createEndingPanel();
    const titles = {
      1: 'Can I be your boyfriend?',
      2: 'Then... forever?',
      3: 'Will you marry me?'
    };
    this.endingTitle.setText(titles[stage]);
    this.endingSubtitle.setText(stage === 1
      ? 'Adyan waits nervously for your answer.'
      : stage === 2
        ? 'He takes a breath and asks for forever.'
        : 'One last question.');

    yes.setScale(1);
    no.setScale(1);
    yes.setPosition(-155, 55);
    no.setPosition(155, 55);
    yes.setVisible(true).setAlpha(1);
    no.setVisible(true).setAlpha(1);
    yes.removeAllListeners('pointerdown');
    no.removeAllListeners('pointerdown');
    yes.removeAllListeners('pointerover');

    if (stage === 1) {
      let yesCount = 0;
      let noEscapes = 0;
      no.on('pointerover', () => {
        noEscapes += 1;
        const x = Phaser.Math.Between(-260, 260);
        const y = Phaser.Math.Between(10, 115);
        this.tweens.add({ targets: no, x, y, duration: 180, ease: 'Back.easeOut' });
        if (noEscapes % 3 === 0) no.setText('NO?');
      });
      no.on('pointerdown', () => {
        // Fallback for touch devices: even a tap makes NO dodge away.
        no.emit('pointerover');
      });
      yes.on('pointerdown', () => {
        yesCount += 1;
        const scale = Math.min(1 + yesCount * 0.24, 3.2);
        this.tweens.add({ targets: yes, scale, duration: 220, ease: 'Back.easeOut' });
        yes.setText(yesCount >= 3 ? 'YES!!' : 'YES');
        if (yesCount >= 5) {
          this.time.delayedCall(450, () => this.openProposalStage(2));
        }
      });
      return;
    }

    if (stage === 2) {
      let noReady = false;
      no.setScale(1.35);
      this.time.delayedCall(900, () => {
        if (this.proposalStage !== 2 || !no.active) return;
        noReady = true;
        this.tweens.add({ targets: no, scale: 2.25, duration: 700, ease: 'Back.easeOut' });
        no.setText('NO!');
        this.endingSubtitle.setText('This time, NO is impossible to miss.');
      });
      yes.on('pointerdown', () => {
        this.openProposalStage(3);
      });
      no.on('pointerdown', () => {
        if (noReady) this.openProposalStage(3);
        else this.showStoryMessage('Wait... that NO is still growing!', 1200);
      });
      return;
    }

    // Final marriage question: both answers work and both end the game.
    yes.on('pointerdown', () => {
      this.showProposalEnding('YES. A new adventure begins together.');
    });
    no.on('pointerdown', () => {
      this.showProposalEnding('NO. Whatever comes next, their story belongs to them.');
    });
  }


  showProposalEnding(message) {
    if (this.endingPanel) this.endingPanel.destroy(true);
    this.endingPanel = null;
    this.add.rectangle(480, 270, 960, 540, 0x090b18, 0.88)
      .setScrollFactor(0).setDepth(DEPTH.ui + 310);
    this.add.text(480, 230, 'THE END', {
      fontFamily: 'Georgia, serif', fontSize: '52px', color: '#ffe6b8',
      align: 'center'
    }).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH.ui + 311);
    this.add.text(480, 305, message, {
      fontFamily: 'Georgia, serif', fontSize: '22px', color: '#fff4e6',
      align: 'center', wordWrap: { width: 720 }
    }).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH.ui + 311);
    this.endingSubtitle = null;
  }


// ============================================================
// FRAME UPDATE
// ============================================================

  update(time, delta) {
    this.updateTiledAnimations(delta);

    if (
      this.keys &&
      this.keys.f2 &&
      Phaser.Input.Keyboard.JustDown(this.keys.f2) &&
      this.layerInspector
    ) {
      this.layerInspector.setVisible(
        !this.layerInspector.visible
      );
    }

    if (!this.chitra || !this.chitra.body) {
      return;
    }

    this.positionHud();
    this.positionPrompt();
    this.positionStoryMessage();

    if (this.controlsHint && this.controlsHint.active) {
      const hintPos = this.screenToWorld(
        480,
        518
      );

      const zoom = Math.max(
        this.cameras.main.zoom || 1,
        0.001
      );

      this.controlsHint.setPosition(
        hintPos.x,
        hintPos.y
      );

      this.controlsHint
        .setFontSize('13px')
        .setScale(1 / zoom);
    }

    this.updateLetterboxPosition();

    if (
      this.storyText &&
      this.storyText.visible &&
      time >= this.storyMessageUntil
    ) {
      this.storyText.setVisible(false);
    }

    this.updateMapZones();

    if (
      this.pendingWaterDryOff &&
      (
        this.chitra.body.blocked.down ||
        this.chitra.body.touching.down
      )
    ) {
      this.pendingWaterDryOff = false;
      this.startDryOff();
    }

    this.updateInteractionPrompt();

    // The reunion becomes available only after both major villains fall.
    if (
      this.finalEncounterReady &&
      !this.endingStarted &&
      this.moonstoneKeeperDefeated
    ) {
      const reunionMarker =
        this.getObject('AdyanReunion') ||
        this.getObject('adyan_coming with cake');
      const reunionPoint = reunionMarker || {
        x: this.moonstoneKeeper ? this.moonstoneKeeper.x + 220 : this.chitra.x + 220,
        y: this.chitra.y
      };
      if (this.distanceToPoint(reunionPoint) < 105) {
        this.beginAdyanReunion();
      }
    }

    if (!this.canMove) {
      this.chitra.body.setVelocityX(0);
      return;
    }

    this.updateEnemies(time);

    if (Phaser.Input.Keyboard.JustDown(this.keys.e)) {
      this.handleInteraction();
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.f)) {
      this.playerAttack();
    }

    if (
      !this.canMove ||
      this.isAttacking ||
      this.isSpecialAction ||
      this.isDrying
    ) {
      this.chitra.body.setVelocityX(0);
      return;
    }

    const grounded =
      this.chitra.body.blocked.down ||
      this.chitra.body.touching.down;

    // RUNNING AND JUMPING ARE UNLOCKED ONLY AFTER SWORD PICKUP.

    if (
      this.swordEquipped &&
      Phaser.Input.Keyboard.JustDown(this.keys.space) &&
      grounded
    ) {
      this.chitra.body.setVelocityY(
        TUNING.chitra.jumpVelocity
      );

      this.chitraState = 'jumping';

      this.playChitra(
        this.isBlessed
          ? 'chitraBlessedJumpOnce'
          : 'chitraJumpOnce'
      );
    }

    const left =
      this.keys.left.isDown ||
      this.keys.a.isDown;

    const right =
      this.keys.right.isDown ||
      this.keys.d.isDown;

    const moving = left || right;

    const running =
      this.swordEquipped &&
      this.keys.shift.isDown;

    const speed = running
      ? TUNING.chitra.runSpeed
      : TUNING.chitra.walkSpeed;

    if (left) {
      this.chitra.setFlipX(true);
      this.chitra.body.setVelocityX(-speed);
    } else if (right) {
      this.chitra.setFlipX(false);
      this.chitra.body.setVelocityX(speed);
    } else {
      this.chitra.body.setVelocityX(0);
    }

    const inAir = !(
      this.chitra.body.blocked.down ||
      this.chitra.body.touching.down
    );

    if (inAir) {
      this.chitraState = 'jumping';
    } else if (this.chitraState === 'jumping') {
      this.chitraState = 'idle';
    }

    if (!inAir && !this.isWaterEntering) {
      const movingNow =
        Math.abs(this.chitra.body.velocity.x) > 8;

      const runningNow =
        this.swordEquipped &&
        movingNow &&
        this.keys.shift.isDown;

      const desired = this.isSubmerged
        ? 'chitraWetWalkLoop'
        : !movingNow
          ? (
              this.isBlessed
                ? 'chitraBlessedIdleLoop'
                : this.swordEquipped
                  ? 'chitraIdleSwordLoop'
                  : 'chitraIdle'
            )
          : runningNow
            ? (
                this.isBlessed
                  ? 'chitraBlessedRunLoop'
                  : 'chitraRunLoop'
              )
            : (
                this.isBlessed
                  ? 'chitraBlessedWalkLoop'
                  : this.swordEquipped
                    ? 'chitraWalkSwordLoop'
                    : 'chitraWalk'
              );

      const current =
        this.chitra.anims.currentAnim &&
        this.chitra.anims.currentAnim.key;

      if (current !== desired) {
        this.playChitra(desired);
      }

      this.chitraState = !movingNow
        ? 'idle'
        : (
            runningNow
              ? 'running'
              : 'walking'
          );
    }

    if (!this.isSubmerged) {
      this.chitra.setDepth(
        this.actorDepth(this.chitra.y + 24)
      );
    }

    // Blessing trigger.
    if (
      this.prayedAtKrishna &&
      !this.blessingTriggered &&
      this.blessingMarker
    ) {
      const marker = this.blessingMarker;

      const triggerRect = new Phaser.Geom.Rectangle(
        marker.x,
        marker.y,
        Math.max(1, marker.width || 1),
        Math.max(1, marker.height || 1)
      );

      const playerRect = new Phaser.Geom.Rectangle(
        this.chitra.body.x,
        this.chitra.body.y,
        this.chitra.body.width,
        this.chitra.body.height
      );

      const triggerX =
        marker.x + (marker.width || 0) / 2;

      const triggerY =
        marker.y + (marker.height || 0) / 2;

      const nearMarker = Phaser.Math.Distance.Between(
        this.chitra.x,
        this.chitra.y,
        triggerX,
        triggerY
      ) < 145;

      if (
        Phaser.Geom.Intersects.RectangleToRectangle(
          playerRect,
          triggerRect
        ) ||
        nearMarker
      ) {
        this.triggerBlessing();
      }
    }
  }
}

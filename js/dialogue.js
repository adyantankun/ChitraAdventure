
// ============================================================
// CHITRA ADVENTURE — CINEMATIC DIALOGUE UI
// Phaser 3.90
// Load before AdventureScene.js.
// ============================================================

/**
 * Displays one line at a time in a fixed-size dialogue panel.
 *
 * The panel uses screen-space positioning and inverse camera zoom,
 * so it remains readable during cinematic camera movement.
 *
 * Advance by clicking, pressing Space, or pressing Enter.
 */
function showDialogue(scene, lines, onDone) {
  if (!scene || !scene.add || !scene.input || !scene.cameras) {
    console.error(
      '[ChitraAdventure] showDialogue requires an active Phaser scene.'
    );

    return null;
  }

  const dialogueLines = Array.isArray(lines)
    ? lines
        .map((line) => String(line ?? '').trim())
        .filter(Boolean)
    : [];

  if (dialogueLines.length === 0) {
    if (typeof onDone === 'function') {
      onDone();
    }

    return null;
  }

  if (
    scene.__activeDialogue &&
    typeof scene.__activeDialogue.close === 'function'
  ) {
    scene.__activeDialogue.close();
  }

  const camera = scene.cameras.main;
  const keyboard = scene.input.keyboard;

  const getZoom = () => ({
    x: Math.max(
      Number(camera.zoomX || camera.zoom || 1),
      0.001
    ),

    y: Math.max(
      Number(camera.zoomY || camera.zoom || 1),
      0.001
    )
  });


  // scrollFactor(0) objects still scale around the viewport centre.
  // Invert that transform to keep the dialogue panel fixed on screen.
  const screenToUiWorld = (screenX, screenY) => {
    const zoom = getZoom();

    const centreX = camera.width / 2;
    const centreY = camera.height / 2;

    return {
      x: centreX +
        (screenX - camera.x - centreX) / zoom.x,

      y: centreY +
        (screenY - camera.y - centreY) / zoom.y
    };
  };


  const zoom = getZoom();

  const panelPosition = screenToUiWorld(
    camera.width / 2,
    camera.height - 70
  );


  // Use a container rather than Text.backgroundColor.
  // Text.backgroundColor follows text bounds and was responsible for
  // the oversized black rectangle visible in the screenshots.
  const panel = scene.add.container(
    panelPosition.x,
    panelPosition.y
  )
    .setScrollFactor(0)
    .setScale(
      1 / zoom.x,
      1 / zoom.y
    )
    .setDepth(1000200);


  const background = scene.add.rectangle(
    0,
    0,
    880,
    104,
    0x080a10,
    0.94
  )
    .setStrokeStyle(
      2,
      0xc5a96b,
      0.75
    );


  const dialogueText = scene.add.text(
    -410,
    -35,
    dialogueLines[0],
    {
      fontFamily: 'Georgia, serif',
      fontSize: '20px',
      color: '#fff7e8',
      lineSpacing: 5,

      padding: {
        x: 0,
        y: 0
      },

      wordWrap: {
        width: 820,
        useAdvancedWrap: true
      }
    }
  )
    .setOrigin(0, 0)
    .setFixedSize(
      820,
      76
    );


  const advanceHint = scene.add.text(
    410,
    39,
    'CLICK  /  ENTER  /  SPACE',
    {
      fontFamily: 'Arial, sans-serif',
      fontSize: '10px',
      color: '#d6c49f',
      align: 'right'
    }
  )
    .setOrigin(1, 0);


  panel.add([
    background,
    dialogueText,
    advanceHint
  ]);


  let lineIndex = 0;
  let closed = false;
  let finished = false;

  const zoomEvents = scene.events;


  function updatePanelZoom() {
    if (
      closed ||
      !panel.active
    ) {
      return;
    }

    const currentZoom = getZoom();

    const position = screenToUiWorld(
      camera.width / 2,
      camera.height - 70
    );

    panel.setPosition(
      position.x,
      position.y
    );

    panel.setScale(
      1 / currentZoom.x,
      1 / currentZoom.y
    );
  }


  function removeListeners() {
    scene.input.off(
      'pointerdown',
      advance
    );

    if (keyboard) {
      keyboard.off(
        'keydown-SPACE',
        onKeyboardAdvance
      );

      keyboard.off(
        'keydown-ENTER',
        onKeyboardAdvance
      );
    }

    zoomEvents.off(
      'preupdate',
      updatePanelZoom
    );

    zoomEvents.off(
      'shutdown',
      close
    );

    zoomEvents.off(
      'destroy',
      close
    );
  }


  function close() {
    if (closed) {
      return;
    }

    closed = true;

    removeListeners();

    if (panel.active) {
      panel.destroy(true);
    }

    if (scene.__activeDialogue === handle) {
      scene.__activeDialogue = null;
    }
  }


  function finish() {
    if (finished) {
      return;
    }

    finished = true;

    close();

    if (typeof onDone === 'function') {
      onDone();
    }
  }


  function advance() {
    if (closed) {
      return;
    }

    lineIndex += 1;

    if (lineIndex < dialogueLines.length) {
      dialogueText.setText(
        dialogueLines[lineIndex]
      );
    } else {
      finish();
    }
  }


  function onKeyboardAdvance(event) {
    if (event && event.repeat) {
      return;
    }

    advance();
  }


  const handle = {
    close,
    next: advance,

    get lineIndex() {
      return lineIndex;
    },

    panel,
    text: dialogueText
  };


  scene.__activeDialogue = handle;

  scene.input.on(
    'pointerdown',
    advance
  );

  if (keyboard) {
    keyboard.on(
      'keydown-SPACE',
      onKeyboardAdvance
    );

    keyboard.on(
      'keydown-ENTER',
      onKeyboardAdvance
    );
  }

  zoomEvents.on(
    'preupdate',
    updatePanelZoom
  );

  zoomEvents.once(
    'shutdown',
    close
  );

  zoomEvents.once(
    'destroy',
    close
  );

  return handle;
}

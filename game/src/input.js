// Keyboard + mouse controls: WASD move, mouse aim, LMB pass, RMB/C loft, Space volley/shoot, Shift sprint, E press, Q switch, F/1-3 formation, T press intensity.
export function createInputController() {
  return {
    keys: new Set(),
    mouseX: 640,
    mouseY: 360,
    aimWorldX: 30,
    aimWorldZ: 0,
    passRequested: false,
    loftRequested: false,
    shootCharging: false,
    shootChargeSec: 0,
    shootReleased: false,
    volleyTap: false,
    switchRequested: false,
    enterRequested: false,
    pauseToggled: false,
    rematchRequested: false,
    formationSelect: null,
    cycleFormation: false,
    cyclePress: false,
  };
}

export function bindControls(canvas, input) {
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    input.keys.add(code);
    if (code === 'Space') {
      input.shootCharging = true;
      input.volleyTap = true;
    }
    if (code === 'KeyC') input.loftRequested = true;
    if (code === 'KeyQ') input.switchRequested = true;
    if (code === 'KeyF') input.cycleFormation = true;
    if (code === 'Digit1') input.formationSelect = '2-3-1';
    if (code === 'Digit2') input.formationSelect = '3-2-1';
    if (code === 'Digit3') input.formationSelect = '2-2-2';
    if (code === 'KeyT') input.cyclePress = true;
    if (code === 'Enter') input.enterRequested = true;
    if (code === 'KeyP') input.pauseToggled = true;
    if (code === 'KeyR') input.rematchRequested = true;
  });

  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
    if (e.code === 'Space' && input.shootCharging) {
      input.shootCharging = false;
      input.shootReleased = true;
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * 720;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) input.passRequested = true;
    if (e.button === 2) input.loftRequested = true;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function samplePlayerIntent(input, dt) {
  let mx = 0;
  let mz = 0;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) mz -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) mz += 1;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) mx += 1;

  if (input.shootCharging) input.shootChargeSec = Math.min(1, input.shootChargeSec + dt * 1.4);

  const intent = {
    moveX: mx,
    moveZ: mz,
    sprint: input.keys.has('ShiftLeft') || input.keys.has('ShiftRight'),
    press: input.keys.has('KeyE'),
    aimX: input.aimWorldX,
    aimZ: input.aimWorldZ,
    pass: input.passRequested,
    loft: input.loftRequested,
    volleyTap: input.volleyTap,
    shootPower: input.shootReleased ? Math.max(0.45, input.shootChargeSec) : 0,
    switchPlayer: input.switchRequested,
    enter: input.enterRequested,
    pause: input.pauseToggled,
    rematch: input.rematchRequested,
    formationSelect: input.formationSelect,
    cycleFormation: input.cycleFormation,
    cyclePress: input.cyclePress,
  };

  input.passRequested = false;
  input.loftRequested = false;
  input.volleyTap = false;
  input.shootReleased = false;
  if (!input.shootCharging) input.shootChargeSec = 0;
  input.switchRequested = false;
  input.enterRequested = false;
  input.pauseToggled = false;
  input.rematchRequested = false;
  input.formationSelect = null;
  input.cycleFormation = false;
  input.cyclePress = false;
  return intent;
}

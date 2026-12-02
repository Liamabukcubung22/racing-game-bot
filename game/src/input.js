// Keyboard and mouse: the keys are read every frame, and single presses
// (Enter, R, P, M, digits) are consumed once as events.

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'handbrake',
};

export class Input {
  constructor(canvas) {
    this.down = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false };
    this.onFirstGesture = null;
    window.addEventListener('keydown', (event) => {
      if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
      if (!event.repeat) {
        this.pressed.add(event.code);
        if (this.onFirstGesture) this.onFirstGesture();
      }
      this.down.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.down.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.down.clear();
    });
    canvas.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
      this.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
    });
    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
      this.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
      this.mouse.clicked = true;
      if (this.onFirstGesture) this.onFirstGesture();
    });
  }

  // Driving input for one frame, in the shape Car.step expects.
  driving() {
    let steer = 0;
    if (this.down.has('ArrowLeft') || this.down.has('KeyA')) steer -= 1;
    if (this.down.has('ArrowRight') || this.down.has('KeyD')) steer += 1;
    return {
      throttle: this.down.has('ArrowUp') || this.down.has('KeyW'),
      brake: this.down.has('ArrowDown') || this.down.has('KeyS'),
      steer,
      handbrake: this.down.has('Space'),
    };
  }

  anyDrivingKey() {
    for (const code of Object.keys(KEYMAP)) {
      if (this.down.has(code)) return true;
    }
    return false;
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  consumeClick() {
    const clicked = this.mouse.clicked;
    this.mouse.clicked = false;
    return clicked;
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}

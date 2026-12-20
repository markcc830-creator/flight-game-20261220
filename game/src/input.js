// Keyboard and mouse flight controls. Keys set target deflections; the
// aircraft model eases toward them, so a tapped key is a nudge and a held
// key is a committed turn. Mouse position steers too, when held down.

export class Controls {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = null; // {x, y} in -1..1 while the button is held
    this.pressed = new Set(); // one-shot keys, consumed by the game loop
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('mousedown', (e) => this.setMouse(e, canvas));
    addEventListener('mousemove', (e) => { if (this.mouse) this.setMouse(e, canvas); });
    addEventListener('mouseup', () => { this.mouse = null; });
  }

  setMouse(e, canvas) {
    const r = canvas.getBoundingClientRect();
    this.mouse = {
      x: ((e.clientX - r.left) / r.width) * 2 - 1,
      y: ((e.clientY - r.top) / r.height) * 2 - 1,
    };
  }

  down(...names) { return names.some((n) => this.keys.has(n)); }

  takePressed(name) {
    if (!this.pressed.has(name)) return false;
    this.pressed.delete(name);
    return true;
  }

  // Current stick: pitch -1 (push, descend) .. 1 (pull, climb),
  // roll -1 (bank left) .. 1 (bank right), throttle delta per second.
  read() {
    let pitch = 0, roll = 0, throttle = 0;
    if (this.down('arrowup', 'w')) pitch += 1;
    if (this.down('arrowdown', 's')) pitch -= 1;
    if (this.down('arrowleft', 'a')) roll -= 1;
    if (this.down('arrowright', 'd')) roll += 1;
    if (this.down('shift')) throttle += 0.55;
    if (this.down('control', 'c')) throttle -= 0.55;
    if (this.mouse) {
      roll += this.mouse.x * 1.15;
      pitch += -this.mouse.y * 1.15;
    }
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    return { pitch: clamp(pitch), roll: clamp(roll), throttle };
  }
}

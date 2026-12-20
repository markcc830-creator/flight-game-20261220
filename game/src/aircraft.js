// The mail plane and how she flies. A gentle arcade model: throttle sets
// thrust, speed follows with lag, pitch trades speed for height, banking
// turns the nose and costs a little lift. Stall below 34 m/s: the nose
// drops until speed returns. Forgiving, but the ground is still the ground.

export class Aircraft {
  constructor() { this.reset(); }

  reset() {
    this.x = 0; this.y = 15.2; this.z = 240;   // on the runway, facing north
    this.heading = 0;        // radians, 0 = north (-z), clockwise from above
    this.pitch = 0;          // radians, + = nose up
    this.bank = 0;           // radians, + = right wing down
    this.speed = 0;          // m/s
    this.throttle = 0;
    this.vy = 0;             // vertical speed m/s, for the HUD
    this.onGround = true;
    this.stalled = false;
  }

  get airborne() { return !this.onGround; }

  step(dt, stick) {
    this.throttle = Math.max(0, Math.min(1, this.throttle + stick.throttle * dt));

    // Control surfaces ease toward the stick; authority grows with speed.
    const authority = Math.min(1, this.speed / 55);
    const targetBank = stick.roll * 1.05 * (0.25 + 0.75 * authority);
    this.bank += (targetBank - this.bank) * Math.min(1, dt * 3.2);
    const targetPitch = stick.pitch * 0.42 * (0.2 + 0.8 * authority);
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 2.4);

    // Thrust, drag and gravity along the flight path.
    const thrust = this.throttle * 26;
    const drag = 0.0038 * this.speed * this.speed + (this.onGround ? 2.2 : 0.4);
    const gravityAlong = -9.8 * Math.sin(this.pitch) * (this.onGround ? 0 : 1);
    this.speed = Math.max(0, this.speed + (thrust - drag + gravityAlong) * dt);

    this.stalled = this.airborne && this.speed < 34;
    if (this.stalled) this.pitch -= dt * 0.55; // nose drops, speed returns

    // Banked lift turns the aircraft; on the ground the rudder steers.
    if (this.airborne) {
      this.heading += Math.tan(this.bank) * 9.8 / Math.max(30, this.speed) * dt;
    } else if (this.speed > 4) {
      this.heading += stick.roll * 0.35 * dt * Math.min(1, this.speed / 25);
    }

    const climb = this.onGround ? 0 : Math.sin(this.pitch) * this.speed
      - Math.max(0, 1 - Math.cos(this.bank)) * 6
      - (this.stalled ? 7 : 0);
    this.vy = climb;
    const fwd = Math.cos(this.pitch) * this.speed;
    this.x += Math.sin(this.heading) * fwd * dt;
    this.z -= Math.cos(this.heading) * fwd * dt;
    this.y += climb * dt;
  }

  // Try to leave the ground: enough speed and a pull on the stick.
  tryTakeoff(stick) {
    if (this.onGround && this.speed > 42 && stick.pitch > 0.15) {
      this.onGround = false;
      this.y += 0.6;
      return true;
    }
    return false;
  }
}

// Draw the plane from the chase camera: a cream-and-crimson biplane mail
// carrier, banked with the aircraft, propeller a translucent disc. Drawn
// big and low in frame so screenshots read "aircraft" at a glance.
export function drawAircraft(ctx, cx, cy, scale, bank, pitch, throttle, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank * 0.85);
  const s = scale;
  const bob = Math.sin(t * 7) * 1.6;
  ctx.translate(0, bob - pitch * 26 * s);

  const cream = '#f3e5c8', crimson = '#b3372f', dark = '#5a2d24', wood = '#8a5a34';

  // Tailplane and fin, behind the fuselage.
  ctx.fillStyle = crimson;
  ctx.beginPath();
  ctx.moveTo(-58 * s, 6 * s); ctx.lineTo(58 * s, 6 * s);
  ctx.lineTo(44 * s, 20 * s); ctx.lineTo(-44 * s, 20 * s);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7 * s, 8 * s); ctx.lineTo(0, -34 * s); ctx.lineTo(9 * s, 8 * s);
  ctx.closePath(); ctx.fill();

  // Lower wing, then struts, then the great upper wing.
  const wing = (y, half, thick, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-half * s, y * s);
    ctx.quadraticCurveTo(0, (y - thick) * s, half * s, y * s);
    ctx.lineTo(half * 0.94 * s, (y + thick * 1.5) * s);
    ctx.quadraticCurveTo(0, (y + thick * 0.4) * s, -half * 0.94 * s, (y + thick * 1.5) * s);
    ctx.closePath(); ctx.fill();
  };
  wing(16, 118, 7, cream);
  ctx.strokeStyle = wood; ctx.lineWidth = 3.4 * s;
  for (const sx of [-86, -38, 38, 86]) {
    ctx.beginPath();
    ctx.moveTo(sx * s, 18 * s); ctx.lineTo(sx * 1.04 * s, -26 * s);
    ctx.stroke();
  }
  wing(-30, 138, 8, crimson);
  ctx.fillStyle = 'rgba(255,235,200,0.85)';
  ctx.font = `bold ${15 * s}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('A U R O R A   P O S T', 0, -24 * s);

  // Fuselage: a tapered body with a mail sack bulge and an open cockpit.
  const body = ctx.createLinearGradient(0, -22 * s, 0, 26 * s);
  body.addColorStop(0, '#f8ecd2'); body.addColorStop(0.55, cream); body.addColorStop(1, '#c9a877');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-17 * s, 22 * s);
  ctx.quadraticCurveTo(-20 * s, -8 * s, -10 * s, -18 * s);
  ctx.quadraticCurveTo(0, -24 * s, 10 * s, -18 * s);
  ctx.quadraticCurveTo(20 * s, -8 * s, 17 * s, 22 * s);
  ctx.quadraticCurveTo(0, 30 * s, -17 * s, 22 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = crimson;
  ctx.fillRect(-17 * s, 12 * s, 34 * s, 5 * s);
  // Cockpit with the pilot's helmet and scarf.
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.ellipse(0, -13 * s, 9 * s, 6.5 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath(); ctx.arc(0, -16 * s, 6.4 * s, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(4 * s, -13 * s);
  ctx.quadraticCurveTo(20 * s, -10 * s + Math.sin(t * 11) * 3 * s, 30 * s, -5 * s);
  ctx.stroke();

  // Landing gear.
  ctx.strokeStyle = dark; ctx.lineWidth = 3.6 * s;
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 8 * s, 24 * s); ctx.lineTo(sx * 30 * s, 42 * s);
    ctx.stroke();
    ctx.fillStyle = '#2c2c30';
    ctx.beginPath(); ctx.ellipse(sx * 32 * s, 46 * s, 8 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8c9a3';
    ctx.beginPath(); ctx.arc(sx * 32 * s, 46 * s, 3.4 * s, 0, Math.PI * 2); ctx.fill();
  }

  // Propeller disc ahead of the nose, brighter with throttle.
  const blur = 0.10 + throttle * 0.22;
  ctx.fillStyle = `rgba(240,230,210,${blur})`;
  ctx.beginPath(); ctx.ellipse(0, -4 * s, 52 * s, 15 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(90,60,40,${0.35 + throttle * 0.4})`;
  ctx.lineWidth = 4 * s;
  const a = t * (6 + throttle * 40);
  ctx.beginPath();
  ctx.moveTo(Math.cos(a) * 50 * s, -4 * s + Math.sin(a) * 13 * s);
  ctx.lineTo(-Math.cos(a) * 50 * s, -4 * s - Math.sin(a) * 13 * s);
  ctx.stroke();

  ctx.restore();
}

// Cockpit instruments, lit amber on dark glass: airspeed and altitude
// tapes flanking the view, a heading ribbon across the top, an artificial
// horizon ball, throttle arc, and the route card that counts the lanterns.

const AMBER = '#ffcf7d';
const GLASS = 'rgba(16,22,38,0.62)';
const LINE = 'rgba(255,207,125,0.55)';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = GLASS;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
}

function tape(ctx, x, y, w, h, value, step, label, unit, fmt) {
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.fillStyle = AMBER;
  ctx.font = '600 15px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  const pxPerUnit = h / (step * 6);
  const base = Math.floor(value / step) * step;
  for (let v = base - step * 4; v <= base + step * 4; v += step) {
    if (v < 0) continue;
    const yy = y + h / 2 - (v - value) * pxPerUnit;
    if (yy < y + 8 || yy > y + h - 8) continue;
    ctx.globalAlpha = 0.75;
    ctx.fillText(fmt(v), x + w / 2, yy + 5);
    ctx.globalAlpha = 1;
    ctx.fillRect(x + 6, yy - 1, 10, 2);
    ctx.fillRect(x + w - 16, yy - 1, 10, 2);
  }
  ctx.restore();
  // Current value window.
  ctx.fillStyle = '#2a1f10';
  ctx.strokeStyle = AMBER;
  ctx.beginPath(); ctx.roundRect(x + 4, y + h / 2 - 17, w - 8, 34, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe6b0';
  ctx.font = '700 21px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(fmt(Math.round(value)), x + w / 2, y + h / 2 + 7);
  ctx.fillStyle = AMBER;
  ctx.font = '600 12px ui-monospace, Menlo, monospace';
  ctx.fillText(`${label} ${unit}`, x + w / 2, y + h - 10);
}

export function drawHud(ctx, w, h, plane, game) {
  const knots = plane.speed * 1.944;
  const feet = Math.max(0, plane.y) * 3.281;
  tape(ctx, 26, h / 2 - 150, 92, 300, knots, 20, 'SPEED', 'kt', (v) => String(v));
  tape(ctx, w - 118, h / 2 - 150, 92, 300, feet, 200, 'ALT', 'ft', (v) => String(v));

  // Heading ribbon.
  const hw = 420, hx = w / 2 - hw / 2, hy = 22;
  panel(ctx, hx, hy, hw, 44);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(hx, hy, hw, 44, 10); ctx.clip();
  const deg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.fillStyle = AMBER;
  ctx.font = '700 17px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const heading = ((Math.round(deg / 15) * 15 + d) % 360 + 360) % 360;
    const xx = w / 2 + (heading - deg + (Math.abs(heading - deg) > 180 ? (heading > deg ? -360 : 360) : 0)) * 3.4;
    if (xx < hx + 14 || xx > hx + hw - 14) continue;
    ctx.fillText(names[heading] ?? String(Math.round(heading / 10) % 36), xx, hy + 29);
    ctx.fillRect(xx - 1, hy + 36, 2, 6);
  }
  ctx.restore();
  // Gold tick: bearing of the next lantern on the ribbon.
  if (game.targetDeg !== undefined) {
    let rel = game.targetDeg - deg;
    if (rel > 180) rel -= 360;
    if (rel < -180) rel += 360;
    const tx2 = Math.max(hx + 12, Math.min(hx + hw - 12, w / 2 + rel * 3.4));
    ctx.fillStyle = '#ffcf6a';
    ctx.beginPath();
    ctx.moveTo(tx2, hy + 6); ctx.lineTo(tx2 - 7, hy + 18); ctx.lineTo(tx2 + 7, hy + 18);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffe6b0';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, hy + 44); ctx.lineTo(w / 2 + 8, hy + 44); ctx.lineTo(w / 2, hy + 56);
  ctx.closePath(); ctx.fill();

  // Artificial horizon.
  const ax = 92, ay = h - 96, ar = 54;
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.clip();
  ctx.translate(ax, ay);
  ctx.rotate(-plane.bank);
  const pitchPx = plane.pitch * 90;
  ctx.fillStyle = '#3d6ea5';
  ctx.fillRect(-ar * 1.6, -ar * 1.6 + pitchPx, ar * 3.2, ar * 1.6);
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(-ar * 1.6, pitchPx, ar * 3.2, ar * 1.6);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-ar * 1.6, pitchPx); ctx.lineTo(ar * 1.6, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = LINE; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffe6b0'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(ax - 30, ay); ctx.lineTo(ax - 9, ay); ctx.lineTo(ax, ay + 7);
  ctx.lineTo(ax + 9, ay); ctx.lineTo(ax + 30, ay);
  ctx.stroke();

  // Throttle arc and vertical speed.
  const tx = w - 92, ty = h - 96;
  panel(ctx, tx - 62, ty - 62, 124, 124);
  ctx.strokeStyle = 'rgba(255,207,125,0.3)';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(tx, ty, 42, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  ctx.strokeStyle = AMBER;
  ctx.beginPath();
  ctx.arc(tx, ty, 42, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * plane.throttle));
  ctx.stroke();
  ctx.fillStyle = '#ffe6b0';
  ctx.font = '700 20px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, tx, ty + 2);
  ctx.fillStyle = AMBER;
  ctx.font = '600 12px ui-monospace, Menlo, monospace';
  ctx.fillText('THROTTLE', tx, ty + 24);
  const vs = Math.round(plane.vy * 196.85 / 10) * 10;
  ctx.fillText(`VS ${vs > 0 ? '+' : ''}${vs}`, tx, ty + 44);

  // Route card: lanterns lit, clock, score.
  panel(ctx, w / 2 - 190, h - 74, 380, 54);
  ctx.fillStyle = '#ffe6b0';
  ctx.font = '700 19px Georgia, serif';
  ctx.textAlign = 'center';
  const mins = Math.floor(game.time / 60), secs = Math.floor(game.time % 60);
  ctx.fillText(
    `Lanterns ${game.lit}/${game.total}   ·   ${mins}:${String(secs).padStart(2, '0')}   ·   Score ${game.score}`,
    w / 2, h - 40,
  );

  if (plane.stalled) {
    ctx.fillStyle = 'rgba(160,30,25,0.85)';
    ctx.beginPath(); ctx.roundRect(w / 2 - 90, 92, 180, 40, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 22px ui-monospace, Menlo, monospace';
    ctx.fillText('STALL', w / 2, 120);
  }
}

// Arrow at the screen edge pointing to the next lantern (or home).
export function drawTargetArrow(ctx, w, h, screen, label, dist) {
  if (!screen) return;
  const margin = 90;
  const inside = screen.x > margin && screen.x < w - margin && screen.y > margin && screen.y < h - margin;
  const x = Math.max(margin, Math.min(w - margin, screen.x));
  const y = Math.max(margin, Math.min(h - margin, screen.y));
  ctx.save();
  ctx.translate(x, y);
  if (!inside) {
    const ang = Math.atan2(screen.y - h / 2, screen.x - w / 2);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffcf6a';
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-12, -11); ctx.lineTo(-6, 0); ctx.lineTo(-12, 11);
    ctx.closePath(); ctx.fill();
    ctx.rotate(-ang);
  } else {
    ctx.strokeStyle = 'rgba(255,207,106,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-16, 0); ctx.lineTo(-6, 0); ctx.moveTo(6, 0); ctx.lineTo(16, 0);
    ctx.moveTo(0, -16); ctx.lineTo(0, -6); ctx.moveTo(0, 6); ctx.lineTo(0, 16);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffe6b0';
  ctx.font = '700 15px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${label} ${(dist / 1000).toFixed(1)} km`, 0, 36);
  ctx.restore();
}

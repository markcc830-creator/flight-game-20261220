// Chase-camera renderer. The camera rides behind and above the plane,
// looking along its heading with a whisper of bank and pitch follow, so
// the horizon tilts as you turn. Terrain is a projected heightfield mesh
// drawn far-to-near; rings, runway, clouds and the sun are billboards and
// polygons in the same projection.

import { groundHeight, terrainColour, RUNWAY, SEA_COLOUR, SEA_GLINT } from './terrain.js';
import { RINGS, CLOUDS, STARS } from './world.js';

export class Camera {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.focal = h * 1.05;
  }

  place(plane) {
    const back = 46, up = 13;
    this.x = plane.x - Math.sin(plane.heading) * back;
    this.z = plane.z + Math.cos(plane.heading) * back;
    this.y = plane.y + up;
    this.heading = plane.heading;
    this.bank = plane.bank * 0.55;
    this.pitch = plane.pitch * 0.45 - 0.045;
    this.sinH = Math.sin(this.heading); this.cosH = Math.cos(this.heading);
  }

  // World point -> screen {x, y, d} (d = metres ahead), or null if behind.
  project(x, y, z) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    const fwd = -dx * this.sinH - dz * this.cosH;
    if (fwd < 4) return null;
    let right = dx * this.cosH - dz * this.sinH;
    let up = dy + fwd * this.pitch;
    // Roll the whole frame by the camera bank.
    const cb = Math.cos(this.bank), sb = Math.sin(this.bank);
    const r2 = right * cb - up * sb;
    const u2 = right * sb + up * cb;
    right = r2; up = u2;
    return {
      x: this.w / 2 + (right / fwd) * this.focal,
      y: this.h / 2 - (up / fwd) * this.focal,
      d: fwd,
    };
  }

  scaleAt(d) { return this.focal / Math.max(1, d); }
}

export function drawSky(ctx, cam, t) {
  const { w, h } = cam;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1c2a52');
  grad.addColorStop(0.34, '#4a4a7d');
  grad.addColorStop(0.52, '#c96f5a');
  grad.addColorStop(0.62, '#f2a65e');
  grad.addColorStop(0.72, '#f7c873');
  grad.addColorStop(1, '#2e6f8e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Stars, thinning toward the bright east.
  ctx.fillStyle = '#ffffff';
  for (const s of STARS) {
    const rel = wrapAngle(s.az - cam.heading);
    if (Math.abs(rel) > 1.1) continue;
    const sx = w / 2 + Math.tan(rel) * cam.focal;
    const sy = h / 2 - Math.tan(s.el - 0.32) * cam.focal;
    if (sy < 0 || sy > h * 0.5) continue;
    ctx.globalAlpha = s.m * Math.max(0, 1 - sy / (h * 0.5)) * 0.8;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // The rising sun, low in the east-north-east, with a halo.
  const sunAz = 0.62; // radians east of north
  const rel = wrapAngle(sunAz - cam.heading);
  if (Math.abs(rel) < 1.25) {
    const sx = w / 2 + Math.tan(rel) * cam.focal;
    const sy = h / 2 - Math.tan(0.035 + cam.pitch) * cam.focal;
    const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 330);
    halo.addColorStop(0, 'rgba(255,226,160,0.95)');
    halo.addColorStop(0.18, 'rgba(255,190,110,0.55)');
    halo.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sx - 340, sy - 340, 680, 680);
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.arc(sx, sy, 30, 0, Math.PI * 2); ctx.fill();
  }
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Heightfield mesh in camera space: rows step outward with growing gaps,
// columns fan wider with distance. Each quad is flat-shaded by its mean
// height and slope; sea quads get a glinting blue.
export function drawTerrain(ctx, cam) {
  const rows = [];
  let d = 30;
  while (d < 15000) { rows.push(d); d += 26 + d * 0.075; }
  const cols = 64;
  const grid = rows.map((dist) => {
    const half = dist * 1.95 + 80;
    const pts = [];
    for (let i = 0; i <= cols; i++) {
      const side = -half + (2 * half * i) / cols;
      const wx = cam.x + cam.sinH * dist + cam.cosH * side;
      const wz = cam.z - cam.cosH * dist + cam.sinH * side;
      const hgt = groundHeight(wx, wz);
      pts.push({ wx, wz, hgt, p: cam.project(wx, Math.max(hgt, 0), wz) });
    }
    return pts;
  });

  for (let r = grid.length - 2; r >= 0; r--) {
    const near = grid[r], far = grid[r + 1];
    for (let c = 0; c < cols; c++) {
      const a = near[c], b = near[c + 1], e = far[c + 1], f = far[c];
      if (!a.p || !b.p || !e.p || !f.p) continue;
      const meanH = (a.hgt + b.hgt + e.hgt + f.hgt) / 4;
      const slope = Math.min(1, Math.abs(a.hgt - e.hgt) / 90 + Math.abs(a.hgt - b.hgt) / 90);
      ctx.fillStyle = meanH <= 0.5
        ? ((c * 3 + r * 7) % 23 === 0 ? SEA_GLINT : SEA_COLOUR)
        : terrainColour(meanH, slope);
      // Aerial perspective: distant land melts into the dawn haze.
      const dist = rows[r];
      ctx.globalAlpha = dist > 6000 ? Math.max(0.35, 1 - (dist - 6000) / 12000) : 1;
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(e.p.x, e.p.y); ctx.lineTo(f.p.x, f.p.y);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawRunway(ctx, cam) {
  const { x, zNear, zFar, halfWidth, height } = RUNWAY;
  const corners = [
    [x - halfWidth, zNear], [x + halfWidth, zNear],
    [x + halfWidth, zFar], [x - halfWidth, zFar],
  ].map(([cx, cz]) => cam.project(cx, height + 0.4, cz));
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = '#4a4a50';
  poly(ctx, corners);
  // Threshold bars and centreline dashes.
  ctx.fillStyle = '#f2ead2';
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const a = cam.project(x + i * 6 - 1.6, height + 0.6, zFar + 26);
    const b = cam.project(x + i * 6 + 1.6, height + 0.6, zFar + 26);
    const c = cam.project(x + i * 6 + 1.6, height + 0.6, zFar + 58);
    const e = cam.project(x + i * 6 - 1.6, height + 0.6, zFar + 58);
    if (a && b && c && e) poly(ctx, [a, b, c, e]);
  }
  for (let z = zNear - 40; z > zFar + 80; z -= 64) {
    const a = cam.project(x - 1.5, height + 0.6, z);
    const b = cam.project(x + 1.5, height + 0.6, z);
    const c = cam.project(x + 1.5, height + 0.6, z - 30);
    const e = cam.project(x - 1.5, height + 0.6, z - 30);
    if (a && b && c && e) poly(ctx, [a, b, c, e]);
  }
  // Edge lanterns, lit for the dawn departure.
  for (let z = zNear; z >= zFar; z -= 75) {
    for (const sx of [-halfWidth - 4, halfWidth + 4]) {
      const p = cam.project(x + sx, height + 2.4, z);
      if (!p) continue;
      const r = Math.max(1.6, cam.scaleAt(p.d) * 1.1);
      ctx.fillStyle = 'rgba(255,196,92,0.35)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fill();
}

// Lantern rings: the next one burns gold and pulses, flown rings dim to
// embers, later rings wait as faint hoops. A light pillar marks the target.
export function drawRings(ctx, cam, nextIndex, t) {
  const order = RINGS.map((ring, i) => ({ ring, i, d: Math.hypot(ring.x - cam.x, ring.z - cam.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { ring, i } of order) {
    const centre = cam.project(ring.x, ring.y, ring.z);
    if (!centre || centre.d > 9000) continue;
    const isNext = i === nextIndex;
    const done = i < nextIndex;
    if (isNext) {
      const base = cam.project(ring.x, 0, ring.z);
      if (base) {
        const grad = ctx.createLinearGradient(0, centre.y, 0, base.y);
        grad.addColorStop(0, 'rgba(255,205,100,0.30)');
        grad.addColorStop(1, 'rgba(255,205,100,0)');
        ctx.fillStyle = grad;
        const wdt = Math.max(3, cam.scaleAt(centre.d) * ring.r * 0.5);
        ctx.fillRect(centre.x - wdt / 2, centre.y, wdt, base.y - centre.y);
      }
    }
    const pulse = isNext ? 1 + Math.sin(t * 3.4) * 0.045 : 1;
    ctx.beginPath();
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const p = cam.project(
        ring.x + Math.cos(a) * ring.r * pulse,
        ring.y + Math.sin(a) * ring.r * pulse,
        ring.z,
      );
      if (!p) continue;
      if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = isNext ? '#ffcf6a' : done ? 'rgba(255,150,90,0.35)' : 'rgba(220,230,255,0.4)';
    ctx.lineWidth = Math.max(1.6, cam.scaleAt(centre.d) * (isNext ? 3.4 : 2));
    ctx.shadowColor = isNext ? 'rgba(255,180,70,0.9)' : 'transparent';
    ctx.shadowBlur = isNext ? 22 : 0;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Lanterns strung around the hoop.
    if (centre.d < 2600) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 + t * 0.15;
        const p = cam.project(ring.x + Math.cos(a) * ring.r, ring.y + Math.sin(a) * ring.r, ring.z);
        if (!p) continue;
        const r = Math.max(1.8, cam.scaleAt(p.d) * 2.2);
        ctx.fillStyle = isNext ? '#ffe6a8' : 'rgba(255,214,150,0.55)';
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

// Authored landmarks on the mail route: the red-and-cream lighthouse on
// Lantern Reach, its beam sweeping the dawn, and a mail beacon by the
// home strip. Postal red ties them to the aircraft and the rings.
export function drawLandmarks(ctx, cam, t) {
  const lh = { x: 980, z: -3050 };
  const baseY = Math.max(0, groundHeight(lh.x, lh.z));
  const base = cam.project(lh.x, baseY, lh.z);
  const top = cam.project(lh.x, baseY + 120, lh.z);
  if (base && top && base.d < 9000) {
    const wdt = Math.max(3, cam.scaleAt(base.d) * 13);
    // Beam first, behind the tower.
    const sweep = Math.sin(t * 0.45) * 0.9;
    ctx.fillStyle = 'rgba(255,230,170,0.20)';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x + Math.sin(sweep + 0.16) * cam.scaleAt(base.d) * 620,
      top.y + Math.cos(sweep) * cam.scaleAt(base.d) * 60);
    ctx.lineTo(top.x + Math.sin(sweep - 0.16) * cam.scaleAt(base.d) * 620,
      top.y + Math.cos(sweep) * cam.scaleAt(base.d) * 60);
    ctx.closePath(); ctx.fill();
    // Striped tower.
    for (let i = 0; i < 5; i++) {
      const y0 = base.y + (top.y - base.y) * (i / 5);
      const y1 = base.y + (top.y - base.y) * ((i + 1) / 5);
      const w0 = wdt * (1 - i * 0.09), w1 = wdt * (1 - (i + 1) * 0.09);
      ctx.fillStyle = i % 2 ? '#f3e5c8' : '#b3372f';
      ctx.beginPath();
      ctx.moveTo(base.x - w0, y0); ctx.lineTo(base.x + w0, y0);
      ctx.lineTo(base.x + w1, y1); ctx.lineTo(base.x - w1, y1);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffe6a8';
    ctx.beginPath(); ctx.arc(top.x, top.y, Math.max(2.4, wdt * 0.5), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a2d24';
    ctx.beginPath();
    ctx.moveTo(top.x - wdt * 0.8, top.y - wdt * 0.4);
    ctx.lineTo(top.x, top.y - wdt * 1.5);
    ctx.lineTo(top.x + wdt * 0.8, top.y - wdt * 0.4);
    ctx.closePath(); ctx.fill();
  }
  // Home mail beacon: a red pylon with a pulsing lantern by the strip.
  const bc = { x: -90, z: -120 };
  const bBase = cam.project(bc.x, RUNWAY.height, bc.z);
  const bTop = cam.project(bc.x, RUNWAY.height + 54, bc.z);
  if (bBase && bTop && bBase.d < 6000) {
    ctx.strokeStyle = '#b3372f';
    ctx.lineWidth = Math.max(2, cam.scaleAt(bBase.d) * 2.4);
    ctx.beginPath(); ctx.moveTo(bBase.x, bBase.y); ctx.lineTo(bTop.x, bTop.y); ctx.stroke();
    const pulse = 1 + Math.sin(t * 2.6) * 0.25;
    ctx.fillStyle = 'rgba(255,205,100,0.35)';
    ctx.beginPath(); ctx.arc(bTop.x, bTop.y, Math.max(4, cam.scaleAt(bBase.d) * 7 * pulse), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe6a8';
    ctx.beginPath(); ctx.arc(bTop.x, bTop.y, Math.max(2, cam.scaleAt(bBase.d) * 3), 0, Math.PI * 2); ctx.fill();
  }
}

export function drawClouds(ctx, cam) {
  const sorted = CLOUDS
    .map((c) => ({ c, p: cam.project(c.x, c.y, c.z) }))
    .filter((o) => o.p && o.p.d < 11000)
    .sort((a, b) => b.p.d - a.p.d);
  for (const { c, p } of sorted) {
    const s = cam.scaleAt(p.d) * c.s;
    if (s < 6) continue;
    const grad = ctx.createRadialGradient(p.x, p.y, s * 0.1, p.x, p.y, s);
    grad.addColorStop(0, `rgba(255,224,196,${c.a})`);
    grad.addColorStop(0.6, `rgba(244,196,178,${c.a * 0.55})`);
    grad.addColorStop(1, 'rgba(244,196,178,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, s, s * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

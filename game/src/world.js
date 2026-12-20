// The delivery route: eight lantern rings strung over the archipelago,
// then home to the runway. Rings are gates in the sky; fly through the
// lit one, in order, and the next lantern kindles.

export const RINGS = [
  { x: 0,     y: 150, z: -900,  r: 62 },
  { x: -520,  y: 210, z: -1900, r: 58 },
  { x: 480,   y: 300, z: -3000, r: 58 },
  { x: -350,  y: 380, z: -4300, r: 54 },
  { x: 620,   y: 330, z: -5600, r: 54 },
  { x: -700,  y: 430, z: -7000, r: 50 },
  { x: 300,   y: 500, z: -8500, r: 50 },
  { x: -150,  y: 420, z: -10100, r: 46 },
];

// Clouds: fixed puffs scattered along the route, drawn as soft billboards.
export const CLOUDS = [];
{
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 90; i++) {
    CLOUDS.push({
      x: (rnd() - 0.5) * 9000,
      y: 420 + rnd() * 420,
      z: 600 - rnd() * 13000,
      s: 140 + rnd() * 320,
      a: 0.16 + rnd() * 0.3,
    });
  }
}

// Stars fading out of the dawn sky, fixed on the celestial dome.
export const STARS = [];
{
  let seed = 987654;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 160; i++) {
    STARS.push({ az: rnd() * Math.PI * 2, el: 0.12 + rnd() * 1.2, m: 0.3 + rnd() * 0.7 });
  }
}

// Did the segment p0->p1 pass through this ring's disc? Rings face the
// route direction (roughly north), so the disc plane is z = ring.z and we
// test where the segment crosses it.
export function crossedRing(p0, p1, ring) {
  const dz = p1.z - p0.z;
  if (Math.abs(dz) < 1e-6) return null;
  const t = (ring.z - p0.z) / dz;
  if (t < 0 || t > 1) return null;
  const x = p0.x + (p1.x - p0.x) * t;
  const y = p0.y + (p1.y - p0.y) * t;
  const off = Math.sqrt((x - ring.x) ** 2 + (y - ring.y) ** 2);
  return off <= ring.r ? { offset: off, centred: 1 - off / ring.r } : null;
}

export const ROUTE_LENGTH = 11200; // metres, rings plus the run home

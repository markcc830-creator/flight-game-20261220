// The archipelago: a sum of island cones over a calm sea, plus one flat
// airfield island where the runway sits. Pure functions of (x, z) so the
// renderer, the collision check and the minimap all agree on the ground.

const ISLANDS = [
  // x, z, radius, peak height, seed
  [-900, -1400, 1500, 210, 1.7],
  [1600, -2600, 1900, 300, 4.2],
  [-2400, -3600, 1700, 260, 2.9],
  [700, -4800, 2200, 380, 5.6],
  [-1500, -6200, 1800, 290, 3.3],
  [2600, -7000, 2000, 340, 6.1],
  [-600, -8200, 2400, 420, 0.8],
  [1800, -9600, 1900, 300, 7.4],
  [-2800, -10400, 2100, 360, 8.9],
  [400, -11800, 2600, 460, 9.5],
  [3400, -4200, 1500, 230, 11.2],
  [-3600, -5600, 1600, 250, 12.6],
  [4200, -8800, 1800, 280, 13.8],
  [-4200, -9000, 1900, 310, 14.4],
];

// The home airfield: a low, flat-topped island at the origin. The runway
// runs north (toward -z) from z = 260 to z = -340 at x = 0, height 14.
export const RUNWAY = { x: 0, zNear: 260, zFar: -340, halfWidth: 26, height: 14 };

function islandHeight(x, z, isl) {
  const dx = x - isl[0], dz = z - isl[1];
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > isl[2]) return -30;
  const t = 1 - d / isl[2];
  // Ridged cone: smooth dome plus angular ridges so slopes read as terrain,
  // not as a perfect volcano.
  const ang = Math.atan2(dz, dx);
  const ridge = 0.72 + 0.28 * Math.sin(ang * 5 + isl[4]) * Math.sin(ang * 3 - isl[4] * 2);
  const dome = Math.pow(t, 1.6) * isl[3] * ridge;
  const detail = Math.sin(x * 0.011 + isl[4]) * Math.cos(z * 0.009 - isl[4]) * 14 * t;
  return dome + detail - 26 * (1 - t);
}

export function groundHeight(x, z) {
  let h = -30; // sea floor; the water surface itself is y = 0
  for (const isl of ISLANDS) {
    const v = islandHeight(x, z, isl);
    if (v > h) h = v;
  }
  // Airfield island: a flattened disc blended into the sea.
  const dHome = Math.sqrt(x * x + (z + 40) * (z + 40));
  if (dHome < 720) {
    const t = Math.min(1, Math.max(0, (720 - dHome) / 260));
    const flat = RUNWAY.height - 2 + Math.sin(x * 0.02) * Math.cos(z * 0.017) * 1.5;
    h = Math.max(h, -30 + (flat + 30) * t * t);
    // The runway strip itself is dead level.
    if (Math.abs(x) < RUNWAY.halfWidth + 14 && z < RUNWAY.zNear + 60 && z > RUNWAY.zFar - 60) {
      h = RUNWAY.height;
    }
  }
  return h;
}

// Colour ramp for a terrain quad: sand at the waterline, meadow, pine
// forest, rock, then snow on the high peaks. Dawn light warms the top.
export function terrainColour(height, slope) {
  if (height < 2) return '#d9c08a';            // wet sand
  if (height < 26) return '#8fae5c';           // meadow
  if (height < 90) return slope > 0.55 ? '#6d7a52' : '#5d8a4a'; // forest / scrub
  if (height < 190) return slope > 0.5 ? '#7a6a5e' : '#6f7d55'; // rock shoulder
  if (height < 300) return '#8b7d72';          // bare rock
  return '#e8e4da';                            // snow
}

export const SEA_COLOUR = '#2e6f8e';
export const SEA_GLINT = '#4789a6';

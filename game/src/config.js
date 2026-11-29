// Shared constants for Ampera Lift.
// The bridge is built in a local frame (u = across the road, s = along the road)
// and placed over the real Ampera Bridge crossing in the extracted Palembang world.

export const DECK_Y = -32;        // walkable road surface height
export const ROAD_HALF = 5.5;     // road is 11 blocks wide
export const BRIDGE_LEN = 300;    // s = 0 (start) .. 300 (far end)
export const LIFT_A = 135;        // lifting span start
export const LIFT_B = 163;        // lifting span end
export const TOWER_S = [131, 167];
export const TOWER_HALF_S = 4;    // towers are 8 blocks deep along the road
export const LIFT_HEIGHT = 12;
export const EYE_HEIGHT = 1.62;
export const WALK_SPEED = 6.4;
export const SPRINT_SPEED = 9.2;

export const TOTAL_ROUNDS = 8;
export const DOWN_TIME_START = 45;
export const ROUND_SHRINK = 0.85;
export const WARN_TIME = 5;
export const RISE_TIME = 5;
export const UP_TIME = 20;
export const LOWER_TIME = 5;

// Real Ampera crossing: (1790,1410) -> (2000,1770) in extracted world coordinates.
const IX = 210;
const IZ = 360;
const IL = Math.hypot(IX, IZ);
export const DX = IX / IL; // 0.5039
export const DZ = IZ / IL; // 0.8638
export const OX = 1800;    // world position of local (u=0, s=0)
export const OZ = 1427;
export const BRIDGE_ANGLE = Math.atan2(DX, DZ);

export function localToWorld(u, s) {
  return { x: OX + u * DZ + s * DX, z: OZ - u * DX + s * DZ };
}

export function worldToLocal(x, z) {
  const rx = x - OX;
  const rz = z - OZ;
  return { u: rx * DZ - rz * DX, s: rx * DX + rz * DZ };
}

export interface CircleCollider2D {
  id: string;
  x: number;
  z: number;
  radius: number;
  clearanceHeight?: number;
}

export const ISLAND_STATIC_COLLIDERS: readonly CircleCollider2D[] = [
  { id: 'buster', x: 0, z: -1.34, radius: 0.48 },
  { id: 'cove_sandcastle', x: 1.24, z: -1.18, radius: 0.48 },
  { id: 'grand_sandcastle', x: 12.2, z: 3.6, radius: 2.8 },
  { id: 'shell_pavilion_table', x: 7.1, z: 1.8, radius: 1.15 },
  { id: 'pinchy', x: 5.08, z: 2.75, radius: 0.42 },
  { id: 'sammy', x: -12.5, z: -2.05, radius: 0.48 },
  { id: 'pip', x: -10.5, z: -1.95, radius: 0.36 },
  { id: 'tide_pool_rock', x: 17.5, z: 2.0, radius: 1.85 },
  { id: 'barnacle', x: 15.75, z: 4.25, radius: 0.65 },
  { id: 'shrine_pedestal', x: 15.0, z: 12.0, radius: 0.95 },
  { id: 'connect4_frame', x: 18.15, z: 4.95, radius: 1.25 },
  { id: 'trophy_rack', x: 9.2, z: 4.8, radius: 0.85 },
  { id: 'skill_totem', x: 11.8, z: 11.2, radius: 0.5 },
  { id: 'signpost', x: -3.4, z: 4.8, radius: 0.35 },
  { id: 'camp_umbrella', x: -4.1, z: 12.3, radius: 0.45 },
  { id: 'arch_west_pillar', x: -5.0, z: 9.2, radius: 0.45 },
  { id: 'arch_east_pillar', x: -1.4, z: 9.2, radius: 0.45 },
];

/**
 * Walkable surface height across the 45m x 35m island:
 * Pier deck + ramp, Shrine terrace, Climbable Driftwood Log Perch, shallow water, and dry sand.
 */
export function getIslandSurfaceHeight(x: number, z: number, timeSec = 0): number {
  if (Math.abs(x + 14.0) <= 1.15) {
    if (z >= 1.45 && z <= 5.92) {
      return 0.41;
    }
    if (z > 5.92 && z <= 7.48) {
      const t = (z - 5.92) / (7.48 - 5.92);
      return 0.41 * (1 - t);
    }
  }

  const shrineDist = Math.hypot(x - 15.0, z - 12.0);
  if (shrineDist <= 2.3) return 0.24;
  if (shrineDist <= 3.3) return 0.12;

  const logDx = 5.8 - 2.4;
  const logDz = 9.4 - 7.6;
  const logLenSq = logDx * logDx + logDz * logDz;
  const proj = ((x - 2.4) * logDx + (z - 7.6) * logDz) / logLenSq;
  if (proj >= 0 && proj <= 1) {
    const closestX = 2.4 + proj * logDx;
    const closestZ = 7.6 + proj * logDz;
    const perpDist = Math.hypot(x - closestX, z - closestZ);
    if (perpDist <= 0.42) {
      return proj * 0.58;
    }
  }

  if (z < -2.35) {
    return 0.08 + Math.sin(2.4 * timeSec + 0.4 * x) * 0.025;
  }

  return 0;
}

export function resolveCircleCollisions(
  x: number,
  z: number,
  feetClearance: number,
  catRadius: number,
  colliders: readonly CircleCollider2D[],
): { x: number; z: number } {
  let rx = x;
  let rz = z;

  for (const col of colliders) {
    if (col.clearanceHeight !== undefined && feetClearance >= col.clearanceHeight) {
      continue;
    }
    const dx = rx - col.x;
    const dz = rz - col.z;
    const minDist = col.radius + catRadius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq);
      if (dist > 1e-5) {
        const push = minDist - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        rz += minDist;
      }
    }
  }

  return { x: rx, z: rz };
}

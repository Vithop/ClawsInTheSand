import * as THREE from 'three';

function createGroundRingMarker(
  geo: THREE.BufferGeometry,
  color: number,
  opacity: number,
  y: number,
  doubleSided = true
): { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial } {
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    ...(doubleSided ? { side: THREE.DoubleSide } : {}),
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  return { mesh, mat };
}

/**
 * Owns lightweight ground markers, motion trails, and squash/pulse VFX for 3D Beach Volleyball Pong:
 * ball drop shadow, coral/cyan impact shock-ring, golden match-point court glow, velocity trails, and ball squash.
 */
export class VolleyballVfxController {
  private readonly ballShadow: THREE.Mesh;
  private readonly bounceRing: THREE.Mesh;
  private readonly bounceRingMat: THREE.MeshBasicMaterial;
  private readonly spikeRing: THREE.Mesh;
  private readonly spikeRingMat: THREE.MeshBasicMaterial;
  private readonly matchPointGlow: THREE.Mesh;
  private readonly matchPointGlowMat: THREE.MeshBasicMaterial;
  private readonly trailMeshes: THREE.Mesh[] = [];
  private readonly trailMats: THREE.MeshBasicMaterial[] = [];
  private bounceRingTimer = 0;
  private spikeRingTimer = 0;
  private ballPopTimer = 0;

  constructor(parentGroup: THREE.Group) {
    this.ballShadow = createGroundRingMarker(
      new THREE.CircleGeometry(0.24, 18),
      0x3b2313,
      0.36,
      0.025,
      false
    ).mesh;
    parentGroup.add(this.ballShadow);

    const ringGeo = new THREE.RingGeometry(0.32, 0.52, 24);
    const bounceMarker = createGroundRingMarker(ringGeo, 0x0284c7, 0, 0.045);
    this.bounceRingMat = bounceMarker.mat;
    this.bounceRing = bounceMarker.mesh;
    this.bounceRing.visible = false;
    parentGroup.add(this.bounceRing);

    const spikeMarker = createGroundRingMarker(ringGeo, 0xea580c, 0, 0.048);
    this.spikeRingMat = spikeMarker.mat;
    this.spikeRing = spikeMarker.mesh;
    this.spikeRing.visible = false;
    parentGroup.add(this.spikeRing);

    const mpMarker = createGroundRingMarker(
      new THREE.RingGeometry(1.05, 1.24, 32),
      0xfbbf24,
      0.45,
      0.02
    );
    this.matchPointGlowMat = mpMarker.mat;
    this.matchPointGlow = mpMarker.mesh;
    this.matchPointGlow.visible = false;
    parentGroup.add(this.matchPointGlow);

    const trailGeo = new THREE.SphereGeometry(0.18, 10, 8);
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const ghost = new THREE.Mesh(trailGeo, mat);
      ghost.visible = false;
      this.trailMeshes.push(ghost);
      this.trailMats.push(mat);
      parentGroup.add(ghost);
    }
  }

  public reset(ball: THREE.Object3D): void {
    this.bounceRingTimer = 0;
    this.spikeRingTimer = 0;
    this.ballPopTimer = 0;
    this.bounceRing.visible = false;
    this.spikeRing.visible = false;
    this.matchPointGlow.visible = false;
    this.hideTrails();
    ball.scale.setScalar(0.86);
  }

  public hideTrails(): void {
    for (const ghost of this.trailMeshes) {
      ghost.visible = false;
    }
  }

  public setBallTrail(ball: THREE.Object3D, vx: number, vz: number, isPowerSpike: boolean): void {
    const speed = Math.hypot(vx, vz);
    if (speed < 0.8) {
      this.hideTrails();
      return;
    }
    const dirX = vx / speed;
    const dirZ = vz / speed;
    for (let i = 0; i < this.trailMeshes.length; i++) {
      const ghost = this.trailMeshes[i];
      const mat = this.trailMats[i];
      const stepDist = (i + 1) * (isPowerSpike ? 0.28 : 0.2);
      ghost.position.set(
        ball.position.x - dirX * stepDist,
        Math.max(0.28, ball.position.y - (i + 1) * 0.04),
        ball.position.z - dirZ * stepDist
      );
      ghost.scale.setScalar(0.72 - i * 0.2);
      mat.color.setHex(isPowerSpike ? 0xfb923c : 0xfef08a);
      mat.opacity = (isPowerSpike ? 0.42 : 0.26) * (1 - i * 0.42);
      ghost.visible = true;
    }
  }

  public setBallShadow(x: number, z: number, heightScale = 1): void {
    this.ballShadow.position.set(x, 0.025, z);
    this.ballShadow.scale.setScalar(heightScale);
  }

  public triggerImpactRing(x: number, z: number, power: boolean): void {
    if (power) {
      this.spikeRingTimer = 0.34;
      this.spikeRingMat.color.setHex(0xea580c);
      this.spikeRingMat.opacity = 0.94;
      this.spikeRing.position.set(x, 0.048, z);
      this.spikeRing.scale.setScalar(1);
      this.spikeRing.visible = true;
    } else {
      this.bounceRingTimer = 0.34;
      this.bounceRingMat.color.setHex(0x0284c7);
      this.bounceRingMat.opacity = 0.78;
      this.bounceRing.position.set(x, 0.045, z);
      this.bounceRing.scale.setScalar(1);
      this.bounceRing.visible = true;
    }
  }

  public triggerBallPop(duration = 0.2): void {
    this.ballPopTimer = duration;
  }

  public setMatchPointActive(active: boolean, totalTime: number): void {
    this.matchPointGlow.visible = active;
    if (!active) return;
    const pulse = 0.5 + 0.5 * Math.sin(totalTime * 5.2);
    this.matchPointGlow.scale.setScalar(1 + pulse * 0.08);
    this.matchPointGlowMat.opacity = 0.25 + pulse * 0.3;
  }

  public update(dt: number, ball: THREE.Object3D): void {
    if (this.spikeRingTimer > 0) {
      this.spikeRingTimer = Math.max(0, this.spikeRingTimer - dt);
      const t = 1 - this.spikeRingTimer / 0.34;
      this.spikeRing.scale.setScalar(1 + t * 1.4);
      this.spikeRingMat.opacity = 0.92 * (1 - t);
      if (this.spikeRingTimer <= 0) this.spikeRing.visible = false;
    }

    if (this.bounceRingTimer > 0) {
      this.bounceRingTimer = Math.max(0, this.bounceRingTimer - dt);
      const t = 1 - this.bounceRingTimer / 0.34;
      this.bounceRing.scale.setScalar(1 + t * 0.65);
      this.bounceRingMat.opacity = 0.72 * (1 - t);
      if (this.bounceRingTimer <= 0) this.bounceRing.visible = false;
    }

    if (this.ballPopTimer > 0) {
      this.ballPopTimer = Math.max(0, this.ballPopTimer - dt);
      const pop = this.ballPopTimer / 0.2;
      ball.scale.set(0.86 * (1 + pop * 0.22), 0.86 * (1 - pop * 0.18), 0.86 * (1 + pop * 0.22));
    } else {
      ball.scale.setScalar(0.86);
    }
  }
}

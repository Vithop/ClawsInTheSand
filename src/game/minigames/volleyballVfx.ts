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
 * Owns lightweight ground markers and squash/pulse VFX for 3D Beach Volleyball Pong:
 * ball drop shadow, coral/cyan impact shock-ring, golden match-point court glow, and ball squash.
 */
export class VolleyballVfxController {
  private readonly ballShadow: THREE.Mesh;
  private readonly impactRing: THREE.Mesh;
  private readonly impactRingMat: THREE.MeshBasicMaterial;
  private readonly matchPointGlow: THREE.Mesh;
  private readonly matchPointGlowMat: THREE.MeshBasicMaterial;
  private impactRingTimer = 0;
  private impactRingPower = false;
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

    const impactMarker = createGroundRingMarker(
      new THREE.RingGeometry(0.32, 0.52, 24),
      0xea580c,
      0,
      0.045
    );
    this.impactRingMat = impactMarker.mat;
    this.impactRing = impactMarker.mesh;
    this.impactRing.visible = false;
    parentGroup.add(this.impactRing);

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
  }

  public reset(ball: THREE.Object3D): void {
    this.impactRingTimer = 0;
    this.ballPopTimer = 0;
    this.impactRing.visible = false;
    this.matchPointGlow.visible = false;
    ball.scale.setScalar(0.86);
  }

  public setBallShadow(x: number, z: number, heightScale = 1): void {
    this.ballShadow.position.set(x, 0.025, z);
    this.ballShadow.scale.setScalar(heightScale);
  }

  public triggerImpactRing(x: number, z: number, power: boolean): void {
    this.impactRingPower = power;
    this.impactRingTimer = 0.34;
    this.impactRingMat.color.setHex(power ? 0xea580c : 0x0284c7);
    this.impactRingMat.opacity = power ? 0.94 : 0.76;
    this.impactRing.position.set(x, 0.045, z);
    this.impactRing.scale.setScalar(1);
    this.impactRing.visible = true;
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
    if (this.impactRingTimer > 0) {
      this.impactRingTimer = Math.max(0, this.impactRingTimer - dt);
      const t = 1 - this.impactRingTimer / 0.34;
      const maxScale = this.impactRingPower ? 2.4 : 1.65;
      this.impactRing.scale.setScalar(1 + t * (maxScale - 1));
      this.impactRingMat.opacity = (this.impactRingPower ? 0.92 : 0.72) * (1 - t);
      if (this.impactRingTimer <= 0) {
        this.impactRing.visible = false;
      }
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

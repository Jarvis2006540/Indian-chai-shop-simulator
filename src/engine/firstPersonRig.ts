import * as THREE from 'three';

const _localOffset = new THREE.Vector3();
const _targetWorld = new THREE.Vector3();
const _localQuat = new THREE.Quaternion();
const _actionQuat = new THREE.Quaternion();
const _targetQuat = new THREE.Quaternion();
const _actionEuler = new THREE.Euler();
const _streamOrigin = new THREE.Vector3();
const _dropPos = new THREE.Vector3();
const _dropQuat = new THREE.Quaternion();
const _dropScale = new THREE.Vector3();
const _dropMatrix = new THREE.Matrix4();

export interface FirstPersonRigUpdate {
  camera: THREE.PerspectiveCamera;
  isPlaying: boolean;
  holdingItem: boolean;
  walkDistance: number;
  swayX: number;
  swayY: number;
  tSec: number;
  dt: number;
  verticalVelY?: number;
}

/**
 * First-person articulated forearm/hand rig + live 3D pouring liquid stream & droplet VFX.
 * Gives physical weight, sway inertia, and tactile pouring/scooping feedback to every held prop.
 */
export class FirstPersonRig {
  private readonly handRoot = new THREE.Group();
  private readonly leftFistRoot = new THREE.Group();
  private readonly rightFistRoot = new THREE.Group();
  private readonly streamGroup = new THREE.Group();
  private readonly streamMesh: THREE.Mesh;
  private readonly streamMat: THREE.MeshPhysicalMaterial;
  private readonly dropletsMesh: THREE.InstancedMesh;
  private readonly dropletsMat: THREE.MeshStandardMaterial;

  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];

  private equipProgress = 0; // 0 = lowered, 1 = raised holding prop
  private pourTimer = 0;
  private pourDuration = 0.58;
  private actionPulseTimer = 0;
  private punchTimer = 0;
  private punchDuration = 0.34;
  private punchHand: 'left' | 'right' = 'right';
  private punchIsHeavy = false;
  private blocking = false;
  private combatGuardTimer = 0;
  private readonly dropletSeeds = new Float32Array(10);

  constructor(scene: THREE.Scene) {
    this.handRoot.name = 'FirstPersonHandRig';

    const tg = <T extends THREE.BufferGeometry>(g: T): T => {
      this.disposableGeos.push(g);
      return g;
    };
    const tm = <T extends THREE.Material>(m: T): T => {
      this.disposableMats.push(m);
      return m;
    };

    // Warm South Indian skin & rolled-up cotton khadi kurta sleeve materials
    const skinMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0xa6714d,
        roughness: 0.62,
        metalness: 0.02,
      }),
    );
    const sleeveMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0xe9dfd0,
        roughness: 0.88,
        metalness: 0.01,
      }),
    );
    const cuffTrimMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0x9e532b,
        roughness: 0.82,
        metalness: 0.02,
      }),
    );
    const watchStrapMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0x3b2416,
        roughness: 0.45,
        metalness: 0.08,
      }),
    );
    const watchDialMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0xd9a13b,
        roughness: 0.25,
        metalness: 0.85,
      }),
    );

    // Rolled cotton sleeve + brass-trimmed cuff
    const sleeve = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.048, 0.056, 0.22, 12)), sleeveMat);
    sleeve.rotation.x = Math.PI * 0.44;
    sleeve.rotation.z = -0.18;
    sleeve.position.set(0.09, -0.15, 0.24);
    this.handRoot.add(sleeve);

    const cuff = new THREE.Mesh(tg(new THREE.TorusGeometry(0.048, 0.008, 8, 16)), cuffTrimMat);
    cuff.rotation.x = Math.PI * 0.06;
    cuff.position.set(0.068, -0.118, 0.145);
    this.handRoot.add(cuff);

    // Forearm & wrist
    const forearm = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.034, 0.044, 0.18, 12)), skinMat);
    forearm.rotation.x = Math.PI * 0.46;
    forearm.rotation.z = -0.16;
    forearm.position.set(0.052, -0.095, 0.1);
    this.handRoot.add(forearm);

    // Classic leather wristwatch on wrist
    const watchBand = new THREE.Mesh(tg(new THREE.TorusGeometry(0.036, 0.006, 8, 16)), watchStrapMat);
    watchBand.rotation.x = Math.PI * 0.04;
    watchBand.position.set(0.042, -0.082, 0.062);
    const watchFace = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.015, 0.015, 0.006, 12)), watchDialMat);
    watchFace.position.set(0.036, -0.052, 0.06);
    this.handRoot.add(watchBand, watchFace);

    // Sculpted palm + thumb + 4 curled gripping fingers
    const palm = new THREE.Mesh(tg(new THREE.BoxGeometry(0.068, 0.036, 0.086)), skinMat);
    palm.position.set(0.018, -0.062, 0.008);
    palm.rotation.set(0.12, -0.2, 0.14);
    this.handRoot.add(palm);

    const thumb = new THREE.Mesh(tg(new THREE.CapsuleGeometry(0.011, 0.034, 5, 8)), skinMat);
    thumb.position.set(-0.022, -0.034, 0.004);
    thumb.rotation.set(0.65, 0.35, -0.52);
    this.handRoot.add(thumb);

    const fingerGeo = tg(new THREE.CapsuleGeometry(0.009, 0.038, 5, 8));
    for (let i = 0; i < 4; i++) {
      const finger = new THREE.Mesh(fingerGeo, skinMat);
      finger.position.set(0.046 - i * 0.004, -0.046 + i * 0.003, -0.026 + i * 0.014);
      finger.rotation.set(0.45, -0.22, 1.18);
      this.handRoot.add(finger);
    }

    this.handRoot.visible = false;
    scene.add(this.handRoot);

    // First-person Left & Right Combat Fists (shown during Punch / Fight Guard when empty-handed)
    const buildCombatFist = (side: -1 | 1, root: THREE.Group) => {
      const fSleeve = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.044, 0.052, 0.2, 10)), sleeveMat);
      fSleeve.rotation.x = Math.PI * 0.45;
      fSleeve.rotation.z = side * -0.15;
      fSleeve.position.set(side * 0.03, -0.05, 0.2);

      const fArm = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.034, 0.042, 0.19, 10)), skinMat);
      fArm.rotation.x = Math.PI * 0.46;
      fArm.rotation.z = side * -0.12;
      fArm.position.set(side * 0.01, -0.02, 0.07);

      const fist = new THREE.Mesh(tg(new THREE.BoxGeometry(0.072, 0.068, 0.084)), skinMat);
      fist.position.set(0, 0.0, -0.02);

      const knuckles = new THREE.Mesh(tg(new THREE.BoxGeometry(0.068, 0.034, 0.024)), skinMat);
      knuckles.position.set(0, 0.015, -0.058);

      root.add(fSleeve, fArm, fist, knuckles);
      root.visible = false;
      scene.add(root);
    };
    buildCombatFist(-1, this.leftFistRoot);
    buildCombatFist(1, this.rightFistRoot);

    // Dynamic 3D Pouring Liquid Arc Stream (milk, water, golden steaming chai)
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.06, -0.04, -0.05),
      new THREE.Vector3(-0.11, -0.17, -0.08),
      new THREE.Vector3(-0.13, -0.34, -0.09),
    ]);
    const streamGeo = tg(new THREE.TubeGeometry(curve, 16, 0.011, 8, false));
    this.streamMat = tm(
      new THREE.MeshPhysicalMaterial({
        color: 0xfff8ec,
        roughness: 0.12,
        metalness: 0.02,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.88,
      }),
    );
    this.streamMesh = new THREE.Mesh(streamGeo, this.streamMat);
    this.streamGroup.add(this.streamMesh);

    const dropGeo = tg(new THREE.SphereGeometry(0.0085, 6, 6));
    this.dropletsMat = tm(
      new THREE.MeshStandardMaterial({
        color: 0xfff8ec,
        roughness: 0.18,
        metalness: 0.04,
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.dropletsMesh = new THREE.InstancedMesh(dropGeo, this.dropletsMat, 10);
    this.dropletsMesh.frustumCulled = false;
    for (let i = 0; i < 10; i++) {
      this.dropletSeeds[i] = i / 10;
    }
    this.streamGroup.add(this.dropletsMesh);
    this.streamGroup.visible = false;
    scene.add(this.streamGroup);
  }

  public triggerPour(liquidColorHex: number, duration = 0.58): void {
    this.streamMat.color.setHex(liquidColorHex);
    this.dropletsMat.color.setHex(liquidColorHex);
    this.pourDuration = duration;
    this.pourTimer = duration;
  }

  public triggerActionPulse(): void {
    this.actionPulseTimer = 0.24;
  }

  public triggerPunch(hand?: 'left' | 'right', isHeavy = false): 'left' | 'right' {
    this.punchHand = hand ?? (this.punchHand === 'right' ? 'left' : 'right');
    this.punchIsHeavy = isHeavy;
    this.punchDuration = isHeavy ? 0.42 : 0.34;
    this.punchTimer = this.punchDuration;
    this.combatGuardTimer = 2.6;
    return this.punchHand;
  }

  public setBlocking(active: boolean): void {
    this.blocking = active;
    if (active) {
      this.combatGuardTimer = Math.max(this.combatGuardTimer, 0.35);
    }
  }

  public isBlocking(): boolean {
    return this.blocking;
  }

  public isPunching(): boolean {
    return this.punchTimer > 0.05;
  }

  /**
   * Returns current additive tilt/lunge euler & position offsets for the held prop
   * so held pitchers, jars, and patilas physically lean forward when pouring or scooping.
   */
  public getHeldActionOffset(): { posY: number; posZ: number; rotX: number; rotZ: number } {
    let posY = 0;
    let posZ = 0;
    let rotX = 0;
    let rotZ = 0;

    if (this.pourTimer > 0) {
      const p = 1 - this.pourTimer / this.pourDuration;
      const bell = Math.sin(p * Math.PI);
      posY += bell * 0.04;
      posZ -= bell * 0.085;
      rotX -= bell * 0.42;
      rotZ += bell * 0.68;
    }

    if (this.actionPulseTimer > 0) {
      const p = 1 - this.actionPulseTimer / 0.24;
      const pulse = Math.sin(p * Math.PI);
      posZ -= pulse * 0.055;
      rotX -= pulse * 0.18;
    }

    return { posY, posZ, rotX, rotZ };
  }

  public update(u: FirstPersonRigUpdate): void {
    if (this.pourTimer > 0) {
      this.pourTimer = Math.max(0, this.pourTimer - u.dt);
    }
    if (this.actionPulseTimer > 0) {
      this.actionPulseTimer = Math.max(0, this.actionPulseTimer - u.dt);
    }
    if (this.punchTimer > 0) {
      this.punchTimer = Math.max(0, this.punchTimer - u.dt);
    }
    if (this.combatGuardTimer > 0) {
      this.combatGuardTimer = Math.max(0, this.combatGuardTimer - u.dt);
    }

    const wantVisible = u.isPlaying && u.holdingItem;
    const targetEquip = wantVisible ? 1 : 0;
    this.equipProgress = THREE.MathUtils.lerp(
      this.equipProgress,
      targetEquip,
      1 - Math.exp(-13 * u.dt),
    );

    // Update First-Person Punch & Guard Fists when empty-handed
    const showFists =
      u.isPlaying &&
      !u.holdingItem &&
      (this.blocking || this.punchTimer > 0 || this.combatGuardTimer > 0);
    if (showFists) {
      u.camera.updateMatrixWorld();
      const guardFade =
        this.blocking || this.punchTimer > 0 ? 1 : Math.min(1, this.combatGuardTimer / 0.45);
      const jumpLift = THREE.MathUtils.clamp((u.verticalVelY ?? 0) * 0.012, -0.05, 0.07);
      const pProg = this.punchTimer > 0 ? 1 - this.punchTimer / this.punchDuration : 0;
      const strikeCurve =
        pProg < 0.38
          ? Math.sin((pProg / 0.38) * (Math.PI / 2))
          : Math.cos(((pProg - 0.38) / 0.62) * (Math.PI / 2));
      const guardBob = Math.sin(u.tSec * 6.5) * 0.008;
      const blockRaiseY = this.blocking ? 0.1 : 0;
      const blockInwardX = this.blocking ? 0.08 : 0;

      for (const side of [-1, 1] as const) {
        const isStriking =
          this.punchTimer > 0 && ((side === -1 && this.punchHand === 'left') || (side === 1 && this.punchHand === 'right'));
        const root = side === -1 ? this.leftFistRoot : this.rightFistRoot;
        root.visible = true;

        const thrustMax = this.punchIsHeavy ? 0.52 : 0.42;
        const thrust = isStriking ? strikeCurve * thrustMax : 0;
        const inward = isStriking ? -side * strikeCurve * (this.punchIsHeavy ? 0.2 : 0.14) : 0;
        const lift = isStriking ? strikeCurve * (this.punchIsHeavy ? 0.14 : 0.08) : 0;
        const drop = (1 - guardFade) * -0.22;

        _localOffset.set(
          side * 0.24 - side * blockInwardX + inward + u.swayX * 0.7,
          -0.2 + drop + blockRaiseY + guardBob * side + lift + jumpLift + u.swayY * 0.7,
          -0.42 - thrust,
        );
        _targetWorld.copy(_localOffset).applyMatrix4(u.camera.matrixWorld);

        _actionEuler.set(
          isStriking ? 0.28 * strikeCurve : this.blocking ? 0.34 : 0.12,
          isStriking ? -side * 0.35 * strikeCurve : side * (this.blocking ? 0.36 : 0.18),
          isStriking ? side * 0.42 * strikeCurve : side * (this.blocking ? -0.45 : -0.15),
          'YXZ',
        );
        _actionQuat.setFromEuler(_actionEuler);
        _targetQuat.copy(u.camera.quaternion).multiply(_actionQuat);
        const fAlpha = 1 - Math.exp(-28 * u.dt);
        root.position.lerp(_targetWorld, fAlpha);
        root.quaternion.slerp(_targetQuat, fAlpha);
      }
    } else {
      this.leftFistRoot.visible = false;
      this.rightFistRoot.visible = false;
    }

    if (this.equipProgress < 0.02) {
      this.handRoot.visible = false;
      this.streamGroup.visible = false;
      return;
    }

    this.handRoot.visible = true;
    u.camera.updateMatrixWorld();

    const breathY = Math.sin(u.tSec * 2.1) * 0.004;
    const strideY = Math.sin(u.walkDistance * 5.2) * 0.011;
    const strideX = Math.cos(u.walkDistance * 2.6) * 0.009;
    const lowerDrop = (1 - this.equipProgress) * -0.24;
    const action = this.getHeldActionOffset();

    // Anchor right hand neatly under the held prop offset (~0.30, -0.22, -0.44)
    _localOffset.set(
      0.31 + u.swayX + strideX,
      -0.23 + lowerDrop + u.swayY + strideY + breathY + action.posY,
      -0.44 + action.posZ,
    );
    _targetWorld.copy(_localOffset).applyMatrix4(u.camera.matrixWorld);

    _actionEuler.set(action.rotX, 0, action.rotZ, 'YXZ');
    _actionQuat.setFromEuler(_actionEuler);
    _localQuat.copy(u.camera.quaternion).multiply(_actionQuat);
    _targetQuat.copy(_localQuat);

    const alpha = 1 - Math.exp(-22 * u.dt);
    this.handRoot.position.lerp(_targetWorld, alpha);
    this.handRoot.quaternion.slerp(_targetQuat, alpha);

    // Pouring liquid arc & splash droplets
    if (this.pourTimer > 0) {
      this.streamGroup.visible = true;
      const p = 1 - this.pourTimer / this.pourDuration;
      const flowIntensity = Math.sin(p * Math.PI);

      _streamOrigin.set(0.22 + u.swayX, -0.17 + action.posY, -0.54 + action.posZ);
      _streamOrigin.applyMatrix4(u.camera.matrixWorld);
      this.streamGroup.position.copy(_streamOrigin);
      this.streamGroup.quaternion.copy(u.camera.quaternion);
      this.streamMesh.scale.set(
        0.5 + flowIntensity * 0.7,
        0.75 + flowIntensity * 0.35,
        0.5 + flowIntensity * 0.7,
      );
      this.streamMat.opacity = 0.25 + flowIntensity * 0.68;

      for (let i = 0; i < 10; i++) {
        const dp = (this.dropletSeeds[i] + u.tSec * 2.8) % 1;
        const angle = i * 1.9 + u.tSec * 6;
        const spread = dp * 0.075;
        _dropPos.set(
          -0.13 + Math.cos(angle) * spread,
          -0.33 + Math.sin(dp * Math.PI) * 0.055 - dp * 0.04,
          -0.09 + Math.sin(angle) * spread,
        );
        _dropScale.setScalar(Math.max(0.01, (1 - dp) * flowIntensity * 1.15));
        _dropMatrix.compose(_dropPos, _dropQuat, _dropScale);
        this.dropletsMesh.setMatrixAt(i, _dropMatrix);
      }
      this.dropletsMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.streamGroup.visible = false;
    }
  }

  public dispose(): void {
    this.handRoot.parent?.remove(this.handRoot);
    this.leftFistRoot.parent?.remove(this.leftFistRoot);
    this.rightFistRoot.parent?.remove(this.rightFistRoot);
    this.streamGroup.parent?.remove(this.streamGroup);
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
  }
}

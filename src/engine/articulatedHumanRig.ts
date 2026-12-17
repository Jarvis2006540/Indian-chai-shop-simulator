import * as THREE from 'three';

export type ArticulatedAccessory = 'none' | 'apron' | 'bag' | 'cap' | 'turban';

export interface ArticulatedHumanOptions {
  targetHeight?: number;
  shirtColor?: number;
  pantsColor?: number;
  skinColor?: number;
  hairColor?: number;
  shoeColor?: number;
  accessory?: ArticulatedAccessory;
  accessoryColor?: number;
  seed?: number;
}

export interface ArticulatedHumanInstance {
  root: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  leftUpLeg: THREE.Group;
  leftLeg: THREE.Group;
  leftFoot: THREE.Group;
  rightUpLeg: THREE.Group;
  rightLeg: THREE.Group;
  rightFoot: THREE.Group;
  leftArm: THREE.Group;
  leftForeArm: THREE.Group;
  rightArm: THREE.Group;
  rightForeArm: THREE.Group;
  rightHandCupMount: THREE.Group;
  castShadow: (enabled: boolean) => void;
}

export interface ArticulatedAnimOptions {
  isMoving: boolean;
  walkCycle: number;
  tSec: number;
  holdingCup?: boolean;
  sipping?: boolean;
  impatient?: boolean;
  workingAction?: 'brew' | 'sweep' | 'serve' | 'idle';
  talking?: boolean;
  carryingBag?: boolean;
  seed?: number;
}

interface SharedRigGeometries {
  pelvis: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  apron: THREE.BufferGeometry;
  neck: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  hair: THREE.BufferGeometry;
  cap: THREE.BufferGeometry;
  capBrim: THREE.BufferGeometry;
  turban: THREE.BufferGeometry;
  eye: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  shin: THREE.BufferGeometry;
  foot: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  foreArm: THREE.BufferGeometry;
  hand: THREE.BufferGeometry;
  bag: THREE.BufferGeometry;
  bagStrap: THREE.BufferGeometry;
}

let sharedGeos: SharedRigGeometries | null = null;
const materialCache = new Map<string, THREE.MeshStandardMaterial>();

function getSharedGeometries(): SharedRigGeometries {
  if (sharedGeos) return sharedGeos;

  const pelvis = new THREE.BoxGeometry(0.27, 0.14, 0.17);
  const torso = new THREE.CylinderGeometry(0.165, 0.135, 0.42, 8);
  const apron = new THREE.BoxGeometry(0.26, 0.48, 0.04);
  const neck = new THREE.CylinderGeometry(0.052, 0.06, 0.09, 6);
  const head = new THREE.SphereGeometry(0.115, 10, 8);
  const hair = new THREE.SphereGeometry(0.121, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const cap = new THREE.SphereGeometry(0.124, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.48);
  const capBrim = new THREE.CylinderGeometry(0.13, 0.13, 0.018, 8, 1, false, -0.75, 1.5);
  const turban = new THREE.TorusGeometry(0.108, 0.045, 5, 10);
  const eye = new THREE.BoxGeometry(0.022, 0.018, 0.02);

  // Segment geometries are offset from each joint pivot so rotations happen at real hip/knee/ankle/shoulder/elbow.
  const thigh = new THREE.CylinderGeometry(0.066, 0.054, 0.39, 6);
  thigh.translate(0, -0.195, 0);

  const shin = new THREE.CylinderGeometry(0.052, 0.041, 0.38, 6);
  shin.translate(0, -0.19, 0);

  const foot = new THREE.BoxGeometry(0.09, 0.068, 0.21);
  foot.translate(0, -0.036, 0.042);

  const upperArm = new THREE.CylinderGeometry(0.048, 0.041, 0.26, 6);
  upperArm.translate(0, -0.13, 0);

  const foreArm = new THREE.CylinderGeometry(0.04, 0.033, 0.24, 6);
  foreArm.translate(0, -0.12, 0);

  const hand = new THREE.BoxGeometry(0.058, 0.075, 0.058);
  hand.translate(0, -0.035, 0);

  const bag = new THREE.BoxGeometry(0.09, 0.24, 0.22);
  const bagStrap = new THREE.BoxGeometry(0.025, 0.14, 0.025);

  sharedGeos = {
    pelvis,
    torso,
    apron,
    neck,
    head,
    hair,
    cap,
    capBrim,
    turban,
    eye,
    thigh,
    shin,
    foot,
    upperArm,
    foreArm,
    hand,
    bag,
    bagStrap,
  };
  return sharedGeos;
}

function getStdMaterial(colorHex: number, roughness = 0.85, metalness = 0.02): THREE.MeshStandardMaterial {
  const key = `${colorHex}_${roughness.toFixed(2)}_${metalness.toFixed(2)}`;
  const existing = materialCache.get(key);
  if (existing) return existing;
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness,
    metalness,
  });
  materialCache.set(key, mat);
  return mat;
}

const DEFAULT_SHIRTS = [0x3b6e8c, 0xc96444, 0x3b7a57, 0xd8a33a, 0x6c4f8a, 0xdce4ea, 0xa8414b, 0x2c6f78];
const DEFAULT_PANTS = [0x263242, 0x3c3630, 0x1e2530, 0x4f463d, 0x2a3b34];
const DEFAULT_SKINS = [0x8d5a3b, 0xa8714e, 0x77492f, 0xbc865f];
const DEFAULT_HAIRS = [0x1c1715, 0x2b211b, 0x3a2d24, 0x565456];

export function createArticulatedHuman(opts: ArticulatedHumanOptions = {}): ArticulatedHumanInstance {
  const geos = getSharedGeometries();
  const seed = Math.abs(Math.floor(opts.seed ?? 7));

  const shirtColor = opts.shirtColor ?? DEFAULT_SHIRTS[seed % DEFAULT_SHIRTS.length];
  const pantsColor = opts.pantsColor ?? DEFAULT_PANTS[(seed * 3) % DEFAULT_PANTS.length];
  const skinColor = opts.skinColor ?? DEFAULT_SKINS[(seed * 5) % DEFAULT_SKINS.length];
  const hairColor = opts.hairColor ?? DEFAULT_HAIRS[(seed * 7) % DEFAULT_HAIRS.length];
  const shoeColor = opts.shoeColor ?? 0x1e1d20;
  const accessory = opts.accessory ?? 'none';
  const accessoryColor = opts.accessoryColor ?? 0xf3ead8;

  const shirtMat = getStdMaterial(shirtColor, 0.84, 0.02);
  const pantsMat = getStdMaterial(pantsColor, 0.88, 0.02);
  const skinMat = getStdMaterial(skinColor, 0.72, 0.0);
  const hairMat = getStdMaterial(hairColor, 0.86, 0.04);
  const shoeMat = getStdMaterial(shoeColor, 0.8, 0.05);
  const eyeMat = getStdMaterial(0x161414, 0.4, 0.0);

  const root = new THREE.Group();
  const scale = (opts.targetHeight ?? 1.7) / 1.7;
  root.scale.setScalar(scale);

  // Pelvis pivot at 0.88m (legs beneath sum to 0.04 + 0.39 + 0.38 + 0.07 = 0.88m)
  const hips = new THREE.Group();
  hips.position.set(0, 0.88, 0);
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(geos.pelvis, pantsMat);
  pelvisMesh.position.set(0, 0.01, 0);
  hips.add(pelvisMesh);

  const spine = new THREE.Group();
  spine.position.set(0, 0.08, 0);
  hips.add(spine);

  const torsoMesh = new THREE.Mesh(geos.torso, shirtMat);
  torsoMesh.position.set(0, 0.21, 0);
  spine.add(torsoMesh);

  if (accessory === 'apron') {
    const apronMat = getStdMaterial(accessoryColor, 0.78, 0.01);
    const apronFront = new THREE.Mesh(geos.apron, apronMat);
    apronFront.position.set(0, 0.06, 0.145);
    spine.add(apronFront);
  }

  // Head & neck
  const head = new THREE.Group();
  head.position.set(0, 0.42, 0);
  spine.add(head);

  const neckMesh = new THREE.Mesh(geos.neck, skinMat);
  neckMesh.position.set(0, 0.04, 0);
  head.add(neckMesh);

  const headMesh = new THREE.Mesh(geos.head, skinMat);
  headMesh.position.set(0, 0.175, 0);
  head.add(headMesh);

  const eyeL = new THREE.Mesh(geos.eye, eyeMat);
  eyeL.position.set(-0.04, 0.185, 0.105);
  head.add(eyeL);
  const eyeR = new THREE.Mesh(geos.eye, eyeMat);
  eyeR.position.set(0.04, 0.185, 0.105);
  head.add(eyeR);

  if (accessory === 'cap') {
    const capMat = getStdMaterial(accessoryColor, 0.82, 0.03);
    const capCrown = new THREE.Mesh(geos.cap, capMat);
    capCrown.position.set(0, 0.185, 0);
    head.add(capCrown);
    const capBrim = new THREE.Mesh(geos.capBrim, capMat);
    capBrim.position.set(0, 0.205, 0.055);
    capBrim.rotation.x = 0.16;
    head.add(capBrim);
  } else if (accessory === 'turban') {
    const turbMat = getStdMaterial(accessoryColor, 0.86, 0.01);
    const turb = new THREE.Mesh(geos.turban, turbMat);
    turb.position.set(0, 0.24, 0);
    turb.rotation.x = Math.PI * 0.5;
    head.add(turb);
  } else {
    const hairMesh = new THREE.Mesh(geos.hair, hairMat);
    hairMesh.position.set(0, 0.182, -0.008);
    hairMesh.rotation.x = -0.18;
    head.add(hairMesh);
  }

  // Left & Right Legs (Thigh -> Knee -> Shin -> Ankle -> Foot)
  const buildLeg = (sideX: number) => {
    const upLeg = new THREE.Group();
    upLeg.position.set(sideX, -0.04, 0);
    hips.add(upLeg);

    const thighMesh = new THREE.Mesh(geos.thigh, pantsMat);
    upLeg.add(thighMesh);

    const leg = new THREE.Group();
    leg.position.set(0, -0.39, 0);
    upLeg.add(leg);

    const shinMesh = new THREE.Mesh(geos.shin, pantsMat);
    leg.add(shinMesh);

    const foot = new THREE.Group();
    foot.position.set(0, -0.38, 0);
    leg.add(foot);

    const footMesh = new THREE.Mesh(geos.foot, shoeMat);
    foot.add(footMesh);

    return { upLeg, leg, foot };
  };

  const leftL = buildLeg(-0.102);
  const rightL = buildLeg(0.102);

  // Left & Right Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  const buildArm = (sideX: number, withBag: boolean) => {
    const arm = new THREE.Group();
    arm.position.set(sideX, 0.37, 0);
    spine.add(arm);

    const upperMesh = new THREE.Mesh(geos.upperArm, shirtMat);
    arm.add(upperMesh);

    const foreArm = new THREE.Group();
    foreArm.position.set(0, -0.26, 0);
    arm.add(foreArm);

    const foreMesh = new THREE.Mesh(geos.foreArm, skinMat);
    foreArm.add(foreMesh);

    const handMesh = new THREE.Mesh(geos.hand, skinMat);
    handMesh.position.set(0, -0.24, 0);
    foreArm.add(handMesh);

    const cupMount = new THREE.Group();
    cupMount.position.set(0, -0.275, 0.045);
    foreArm.add(cupMount);

    if (withBag) {
      const bagMat = getStdMaterial(0xc88747, 0.85, 0.02);
      const strapMat = getStdMaterial(0x52341c, 0.88, 0.02);
      const strap = new THREE.Mesh(geos.bagStrap, strapMat);
      strap.position.set(0, -0.32, 0);
      foreArm.add(strap);
      const bag = new THREE.Mesh(geos.bag, bagMat);
      bag.position.set(sideX < 0 ? -0.02 : 0.02, -0.45, 0);
      foreArm.add(bag);
    }

    return { arm, foreArm, cupMount };
  };

  const leftA = buildArm(-0.215, accessory === 'bag');
  const rightA = buildArm(0.215, false);

  const castShadow = (enabled: boolean) => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = enabled;
        obj.receiveShadow = false;
      }
    });
  };
  castShadow(true);

  return {
    root,
    hips,
    spine,
    head,
    leftUpLeg: leftL.upLeg,
    leftLeg: leftL.leg,
    leftFoot: leftL.foot,
    rightUpLeg: rightL.upLeg,
    rightLeg: rightL.leg,
    rightFoot: rightL.foot,
    leftArm: leftA.arm,
    leftForeArm: leftA.foreArm,
    rightArm: rightA.arm,
    rightForeArm: rightA.foreArm,
    rightHandCupMount: rightA.cupMount,
    castShadow,
  };
}

export function animateArticulatedHuman(
  inst: ArticulatedHumanInstance,
  opts: ArticulatedAnimOptions,
): void {
  const seed = opts.seed ?? 0;

  // Reset rotations smoothly
  inst.hips.position.y = 0.88;
  inst.hips.rotation.set(0, 0, 0);
  inst.spine.rotation.set(0, 0, 0);
  inst.head.rotation.set(0, 0, 0);

  if (opts.isMoving) {
    const ph = opts.walkCycle;
    const s = Math.sin(ph);
    const c = Math.cos(ph);

    // Natural hip bob + pelvic twist
    inst.hips.position.y = 0.88 + Math.abs(c) * 0.032 - 0.015;
    inst.hips.rotation.y = s * 0.08;
    inst.hips.rotation.z = c * 0.025;

    // Legs: thigh swing + knee bends backward on swing phase + ankle dorsi/plantar flexion
    inst.leftUpLeg.rotation.x = -s * 0.56;
    inst.rightUpLeg.rotation.x = s * 0.56;

    // Positive rotation.x on child leg bends shin backward (+Z -> behind) in Three.js? Wait:
    // +Z is forward (face looks +Z, toes point +Z). Rotating around +X by positive angle pushes bottom (-Y) toward +Z!
    // Wait: right-hand rule around +X: thumb +X, fingers curl +Y -> +Z -> -Y -> -Z.
    // So +X rotation moves -Y vector toward -Z! Let's verify: (0,-1,0) rotated by +theta around X:
    // y' = -cos(theta), z' = -sin(theta) -> points BACKWARD (-Z)! Yes!
    // Therefore NEGATIVE rotation.x moves leg FORWARD (+Z), and POSITIVE rotation.x bends knee BACKWARD (-Z)!
    inst.leftLeg.rotation.x = Math.max(0.05, s * 0.62 + (c > 0 ? c * 0.25 : 0));
    inst.rightLeg.rotation.x = Math.max(0.05, -s * 0.62 + (c < 0 ? -c * 0.25 : 0));

    inst.leftFoot.rotation.x = s * 0.18;
    inst.rightFoot.rotation.x = -s * 0.18;

    // Counter-twist torso & shoulder arm swing
    inst.spine.rotation.y = -s * 0.1;
    inst.spine.rotation.x = 0.05;

    inst.leftArm.rotation.set(s * 0.48, 0, -0.06);
    inst.leftForeArm.rotation.set(-0.28 - Math.max(0, -s) * 0.25, 0, 0);

    if (opts.holdingCup) {
      inst.rightArm.rotation.set(-0.52, -0.1, 0.06);
      inst.rightForeArm.rotation.set(-0.78, 0, 0);
    } else {
      inst.rightArm.rotation.set(-s * 0.48, 0, 0.06);
      inst.rightForeArm.rotation.set(-0.28 - Math.max(0, s) * 0.25, 0, 0);
    }

    inst.head.rotation.y = Math.sin(opts.tSec * 0.7 + seed) * 0.08;
    inst.head.rotation.x = -0.03;
    return;
  }

  // Standing / idle / working
  const breathe = Math.sin(opts.tSec * 2.1 + seed) * 0.015;
  inst.leftUpLeg.rotation.set(0, 0, 0);
  inst.rightUpLeg.rotation.set(0, 0, 0);
  inst.leftLeg.rotation.set(0.03, 0, 0);
  inst.rightLeg.rotation.set(0.03, 0, 0);
  inst.leftFoot.rotation.set(0, 0, 0);
  inst.rightFoot.rotation.set(0, 0, 0);
  inst.spine.rotation.x = 0.02 + breathe;

  if (opts.sipping) {
    const sip = (Math.sin(opts.tSec * 3.1 + seed) + 1) * 0.5;
    inst.rightArm.rotation.set(-0.62 - sip * 0.35, -0.18, 0.06);
    inst.rightForeArm.rotation.set(-0.88 - sip * 0.35, 0, 0);
    inst.leftArm.rotation.set(0.05, 0, -0.08);
    inst.leftForeArm.rotation.set(-0.18, 0, 0);
    inst.head.rotation.x = sip * 0.14;
    return;
  }

  if (opts.holdingCup) {
    inst.rightArm.rotation.set(-0.52, -0.12, 0.06);
    inst.rightForeArm.rotation.set(-0.82, 0, 0);
    inst.leftArm.rotation.set(0.04, 0, -0.08);
    inst.leftForeArm.rotation.set(-0.18, 0, 0);
    inst.head.rotation.y = Math.sin(opts.tSec * 0.9 + seed) * 0.14;
    return;
  }

  if (opts.workingAction === 'brew') {
    const lad = Math.sin(opts.tSec * 4.4 + seed);
    inst.spine.rotation.x = 0.08;
    inst.rightArm.rotation.set(-0.7 + lad * 0.18, -0.18, 0.08);
    inst.rightForeArm.rotation.set(-0.72 + lad * 0.22, 0, 0);
    inst.leftArm.rotation.set(-0.55 - lad * 0.1, 0.15, -0.08);
    inst.leftForeArm.rotation.set(-0.65, 0, 0);
    inst.head.rotation.x = 0.22;
    return;
  }

  if (opts.workingAction === 'sweep') {
    const sw = Math.sin(opts.tSec * 3.8 + seed);
    inst.spine.rotation.y = sw * 0.18;
    inst.spine.rotation.x = 0.14;
    inst.leftArm.rotation.set(-0.55 + sw * 0.25, 0.12, -0.06);
    inst.leftForeArm.rotation.set(-0.4, 0, 0);
    inst.rightArm.rotation.set(-0.55 - sw * 0.25, -0.12, 0.06);
    inst.rightForeArm.rotation.set(-0.4, 0, 0);
    inst.head.rotation.x = 0.25;
    return;
  }

  if (opts.impatient) {
    const tap = Math.max(0, Math.sin(opts.tSec * 6.5 + seed));
    inst.rightFoot.rotation.x = -tap * 0.18;
    inst.leftArm.rotation.set(-0.42, 0.2, -0.05);
    inst.leftForeArm.rotation.set(-0.7, 0.4, 0);
    inst.rightArm.rotation.set(-0.42, -0.2, 0.05);
    inst.rightForeArm.rotation.set(-0.7, -0.4, 0);
    inst.head.rotation.y = Math.sin(opts.tSec * 1.9 + seed) * 0.25;
    return;
  }

  // Natural relaxed idle or shopkeeper greeting
  const gesture = opts.talking ? Math.sin(opts.tSec * 3.2 + seed) * 0.22 : 0;
  inst.leftArm.rotation.set(-0.08 + gesture * 0.5, 0, -0.08);
  inst.leftForeArm.rotation.set(-0.22 - Math.abs(gesture) * 0.4, 0, 0);
  inst.rightArm.rotation.set(-0.14 - gesture * 0.8, 0, 0.08);
  inst.rightForeArm.rotation.set(-0.28 - Math.abs(gesture) * 0.5, 0, 0);
  inst.head.rotation.y = Math.sin(opts.tSec * 0.85 + seed) * 0.22;
  inst.head.rotation.x = Math.sin(opts.tSec * 1.3 + seed) * 0.05;
}

export function poseArticulatedDriver(
  inst: ArticulatedHumanInstance,
  vehicleType: 'auto' | 'cycle' | 'scooter' | 'autorickshaw' | 'bicycle' | 'mini_truck' | 'city_bus',
  steerAngle = 0,
): void {
  const isTruckOrBus = vehicleType === 'mini_truck' || vehicleType === 'city_bus';
  const isRickshaw = vehicleType === 'autorickshaw' || vehicleType === 'auto';

  inst.hips.position.y = isTruckOrBus ? 0.54 : 0.48;
  inst.hips.rotation.set(0, 0, 0);
  inst.spine.rotation.set(isTruckOrBus ? 0.05 : 0.16, 0, 0);
  inst.head.rotation.set(-0.05, steerAngle * 0.35, 0);

  // Seated hip/knee bend (~85-100 deg forward thighs, vertical shins)
  inst.leftUpLeg.rotation.set(-1.38, 0, -0.08);
  inst.rightUpLeg.rotation.set(-1.38, 0, 0.08);
  inst.leftLeg.rotation.set(1.22, 0, 0);
  inst.rightLeg.rotation.set(1.22, 0, 0);
  inst.leftFoot.rotation.set(0.16, 0, 0);
  inst.rightFoot.rotation.set(0.16, 0, 0);

  const reach = isTruckOrBus ? -0.95 : isRickshaw ? -0.82 : -0.9;
  inst.leftArm.rotation.set(reach, 0.12 + steerAngle * 0.2, -0.06);
  inst.rightArm.rotation.set(reach, -0.12 + steerAngle * 0.2, 0.06);
  inst.leftForeArm.rotation.set(-0.45, 0, 0);
  inst.rightForeArm.rotation.set(-0.45, 0, 0);
}

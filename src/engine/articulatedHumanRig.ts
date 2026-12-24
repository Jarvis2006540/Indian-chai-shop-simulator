import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { NpcAnimAction } from '../core/policeAndMedical';
import type { VehicleKind } from '../core/vehicles';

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
  skinnedMesh: THREE.SkinnedMesh;
  hips: THREE.Bone;
  spine: THREE.Bone;
  head: THREE.Bone;
  leftUpLeg: THREE.Bone;
  leftLeg: THREE.Bone;
  leftFoot: THREE.Bone;
  rightUpLeg: THREE.Bone;
  rightLeg: THREE.Bone;
  rightFoot: THREE.Bone;
  leftArm: THREE.Bone;
  leftForeArm: THREE.Bone;
  rightArm: THREE.Bone;
  rightForeArm: THREE.Bone;
  rightHandCupMount: THREE.Group;
  castShadow: (enabled: boolean) => void;
}

export interface ArticulatedAnimOptions {
  isMoving: boolean;
  walkCycle: number;
  tSec: number;
  holdingCup?: boolean;
  sipping?: boolean;
  seated?: boolean;
  impatient?: boolean;
  workingAction?: 'brew' | 'sweep' | 'serve' | 'idle';
  talking?: boolean;
  carryingBag?: boolean;
  animAction?: NpcAnimAction;
  seed?: number;
}

type PartRole = 'shirt' | 'pants' | 'skin' | 'hair' | 'shoe' | 'eye' | 'acc';

interface SkinnedTemplate {
  geometry: THREE.BufferGeometry;
  vertexRoles: Uint8Array; // maps each vertex -> PartRole index (0..6)
  accessoryMask: Uint8Array; // 0 = always shown, 1 = apron, 2 = cap
  material: THREE.MeshStandardMaterial;
}

const ROLE_INDEX: Record<PartRole, number> = {
  shirt: 0,
  pants: 1,
  skin: 2,
  hair: 3,
  shoe: 4,
  eye: 5,
  acc: 6,
};

// Bone layout: 0 hips, 1 spine, 2 head, 3 lUpLeg, 4 lLeg, 5 lFoot, 6 rUpLeg, 7 rLeg, 8 rFoot, 9 lArm, 10 lFore, 11 rArm, 12 rFore
let cachedTemplate: SkinnedTemplate | null = null;

function createPartGeo(
  rawGeo: THREE.BufferGeometry,
  boneIdx: number,
  worldPos: [number, number, number],
  role: PartRole,
  accMask = 0,
): { geo: THREE.BufferGeometry; roles: number[]; masks: number[] } {
  const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  g.deleteAttribute('uv');
  g.translate(worldPos[0], worldPos[1], worldPos[2]);
  const vCount = g.attributes.position.count;
  const skinIndices = new Uint16Array(vCount * 4);
  const skinWeights = new Float32Array(vCount * 4);
  for (let i = 0; i < vCount; i++) {
    skinIndices[i * 4] = boneIdx;
    skinWeights[i * 4] = 1;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));

  const roles = new Array<number>(vCount).fill(ROLE_INDEX[role]);
  const masks = new Array<number>(vCount).fill(accMask);
  rawGeo.dispose();
  return { geo: g, roles, masks };
}

function getSkinnedTemplate(): SkinnedTemplate {
  if (cachedTemplate) return cachedTemplate;

  const parts: { geo: THREE.BufferGeometry; roles: number[]; masks: number[] }[] = [
    // Hips & Spine (bones 0, 1)
    createPartGeo(new THREE.BoxGeometry(0.27, 0.14, 0.17), 0, [0, 0.89, 0], 'pants'),
    createPartGeo(new THREE.CylinderGeometry(0.165, 0.135, 0.42, 8), 1, [0, 1.17, 0], 'shirt'),

    // Head, Neck, Hair & Eyes (bone 2: head pivot at y=1.38)
    createPartGeo(new THREE.CylinderGeometry(0.052, 0.06, 0.09, 6), 2, [0, 1.42, 0], 'skin'),
    createPartGeo(new THREE.SphereGeometry(0.115, 8, 6), 2, [0, 1.555, 0], 'skin'),
    createPartGeo(new THREE.BoxGeometry(0.022, 0.018, 0.02), 2, [-0.04, 1.565, 0.105], 'eye'),
    createPartGeo(new THREE.BoxGeometry(0.022, 0.018, 0.02), 2, [0.04, 1.565, 0.105], 'eye'),
    createPartGeo(
      new THREE.SphereGeometry(0.121, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.6),
      2,
      [0, 1.568, -0.012],
      'hair',
    ),

    // Left Leg (bones 3 hip=-0.102,0.84; 4 knee=0.45; 5 ankle=0.07)
    createPartGeo(new THREE.CylinderGeometry(0.066, 0.054, 0.39, 6), 3, [-0.102, 0.645, 0], 'pants'),
    createPartGeo(new THREE.CylinderGeometry(0.052, 0.041, 0.38, 6), 4, [-0.102, 0.26, 0], 'pants'),
    createPartGeo(new THREE.BoxGeometry(0.09, 0.068, 0.21), 5, [-0.102, 0.034, 0.042], 'shoe'),

    // Right Leg (bones 6, 7, 8)
    createPartGeo(new THREE.CylinderGeometry(0.066, 0.054, 0.39, 6), 6, [0.102, 0.645, 0], 'pants'),
    createPartGeo(new THREE.CylinderGeometry(0.052, 0.041, 0.38, 6), 7, [0.102, 0.26, 0], 'pants'),
    createPartGeo(new THREE.BoxGeometry(0.09, 0.068, 0.21), 8, [0.102, 0.034, 0.042], 'shoe'),

    // Left Arm (bones 9 shoulder=-0.215,1.33; 10 elbow=1.07)
    createPartGeo(new THREE.CylinderGeometry(0.048, 0.041, 0.26, 6), 9, [-0.215, 1.2, 0], 'shirt'),
    createPartGeo(new THREE.CylinderGeometry(0.04, 0.033, 0.24, 6), 10, [-0.215, 0.95, 0], 'skin'),
    createPartGeo(new THREE.BoxGeometry(0.058, 0.075, 0.058), 10, [-0.215, 0.795, 0], 'skin'),

    // Right Arm (bones 11, 12)
    createPartGeo(new THREE.CylinderGeometry(0.048, 0.041, 0.26, 6), 11, [0.215, 1.2, 0], 'shirt'),
    createPartGeo(new THREE.CylinderGeometry(0.04, 0.033, 0.24, 6), 12, [0.215, 0.95, 0], 'skin'),
    createPartGeo(new THREE.BoxGeometry(0.058, 0.075, 0.058), 12, [0.215, 0.795, 0], 'skin'),
  ];

  const merged = mergeGeometries(parts.map((p) => p.geo), false);
  for (const p of parts) p.geo.dispose();
  if (!merged) {
    throw new Error('Failed to build SkinnedMesh humanoid template geometry');
  }

  const totalVerts = merged.attributes.position.count;
  const vertexRoles = new Uint8Array(totalVerts);
  const accessoryMask = new Uint8Array(totalVerts);
  let offset = 0;
  for (const p of parts) {
    for (let i = 0; i < p.roles.length; i++) {
      vertexRoles[offset] = p.roles[i];
      accessoryMask[offset] = p.masks[i];
      offset++;
    }
  }

  // Dummy zeroed color attribute on shared template; cloned lightly per character instance
  merged.computeBoundingSphere();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.0,
  });

  cachedTemplate = { geometry: merged, vertexRoles, accessoryMask, material };
  return cachedTemplate;
}

const DEFAULT_SHIRTS = [0x3b6e8c, 0xc96444, 0x3b7a57, 0xd8a33a, 0x6c4f8a, 0xdce4ea, 0xa8414b, 0x2c6f78];
const DEFAULT_PANTS = [0x263242, 0x3c3630, 0x1e2530, 0x4f463d, 0x2a3b34];
const DEFAULT_SKINS = [0x8d5a3b, 0xa8714e, 0x77492f, 0xbc865f];
const DEFAULT_HAIRS = [0x1c1715, 0x2b211b, 0x3a2d24, 0x565456];
const _colorTmp = new THREE.Color();

export function createArticulatedHuman(opts: ArticulatedHumanOptions = {}): ArticulatedHumanInstance {
  const tpl = getSkinnedTemplate();
  const seed = Math.abs(Math.floor(opts.seed ?? 7));

  const palette = [
    opts.shirtColor ?? DEFAULT_SHIRTS[seed % DEFAULT_SHIRTS.length],
    opts.pantsColor ?? DEFAULT_PANTS[(seed * 3) % DEFAULT_PANTS.length],
    opts.skinColor ?? DEFAULT_SKINS[(seed * 5) % DEFAULT_SKINS.length],
    opts.hairColor ?? DEFAULT_HAIRS[(seed * 7) % DEFAULT_HAIRS.length],
    opts.shoeColor ?? 0x1e1d20,
    0x161414,
    opts.accessoryColor ?? 0xf3ead8,
  ];

  // Share position, normal, skinIndex, skinWeight directly across instances — only allocate compact vertex colors!
  const instGeo = new THREE.BufferGeometry();
  instGeo.setAttribute('position', tpl.geometry.attributes.position);
  instGeo.setAttribute('normal', tpl.geometry.attributes.normal);
  instGeo.setAttribute('skinIndex', tpl.geometry.attributes.skinIndex);
  instGeo.setAttribute('skinWeight', tpl.geometry.attributes.skinWeight);

  const vCount = tpl.vertexRoles.length;
  const colors = new Float32Array(vCount * 3);
  const rgbPalette = palette.map((hex) => {
    _colorTmp.setHex(hex);
    return [_colorTmp.r, _colorTmp.g, _colorTmp.b] as const;
  });
  for (let i = 0; i < vCount; i++) {
    const rgb = rgbPalette[tpl.vertexRoles[i]];
    colors[i * 3] = rgb[0];
    colors[i * 3 + 1] = rgb[1];
    colors[i * 3 + 2] = rgb[2];
  }
  instGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  instGeo.boundingSphere = tpl.geometry.boundingSphere;

  // Build 13-bone articulated skeleton matching exact world rest heights
  const hips = new THREE.Bone();
  hips.position.set(0, 0.88, 0);

  const spine = new THREE.Bone();
  spine.position.set(0, 0.08, 0);
  hips.add(spine);

  const head = new THREE.Bone();
  head.position.set(0, 0.42, 0);
  spine.add(head);

  const makeLeg = (sx: number) => {
    const up = new THREE.Bone();
    up.position.set(sx, -0.04, 0);
    hips.add(up);
    const knee = new THREE.Bone();
    knee.position.set(0, -0.39, 0);
    up.add(knee);
    const ankle = new THREE.Bone();
    ankle.position.set(0, -0.38, 0);
    knee.add(ankle);
    return { up, knee, ankle };
  };
  const leftL = makeLeg(-0.102);
  const rightL = makeLeg(0.102);

  const makeArm = (sx: number) => {
    const arm = new THREE.Bone();
    arm.position.set(sx, 0.37, 0);
    spine.add(arm);
    const fore = new THREE.Bone();
    fore.position.set(0, -0.26, 0);
    arm.add(fore);
    return { arm, fore };
  };
  const leftA = makeArm(-0.215);
  const rightA = makeArm(0.215);

  const bones = [
    hips,
    spine,
    head,
    leftL.up,
    leftL.knee,
    leftL.ankle,
    rightL.up,
    rightL.knee,
    rightL.ankle,
    leftA.arm,
    leftA.fore,
    rightA.arm,
    rightA.fore,
  ];
  const skeleton = new THREE.Skeleton(bones);

  const root = new THREE.Group();
  const scale = (opts.targetHeight ?? 1.7) / 1.7;
  root.scale.setScalar(scale);

  const skinnedMesh = new THREE.SkinnedMesh(instGeo, tpl.material);
  skinnedMesh.add(hips);
  skinnedMesh.bind(skeleton);
  skinnedMesh.frustumCulled = false;
  skinnedMesh.castShadow = true;
  skinnedMesh.receiveShadow = false;
  root.add(skinnedMesh);

  const rightHandCupMount = new THREE.Group();
  rightHandCupMount.position.set(0, -0.275, 0.045);
  rightA.fore.add(rightHandCupMount);

  const castShadow = (enabled: boolean) => {
    skinnedMesh.castShadow = enabled;
  };

  return {
    root,
    skinnedMesh,
    hips,
    spine,
    head,
    leftUpLeg: leftL.up,
    leftLeg: leftL.knee,
    leftFoot: leftL.ankle,
    rightUpLeg: rightL.up,
    rightLeg: rightL.knee,
    rightFoot: rightL.ankle,
    leftArm: leftA.arm,
    leftForeArm: leftA.fore,
    rightArm: rightA.arm,
    rightForeArm: rightA.fore,
    rightHandCupMount,
    castShadow,
  };
}

export function animateArticulatedHuman(
  inst: ArticulatedHumanInstance,
  opts: ArticulatedAnimOptions,
): void {
  const seed = opts.seed ?? 0;

  inst.hips.position.y = 0.88;
  inst.hips.rotation.set(0, 0, 0);
  inst.spine.rotation.set(0, 0, 0);
  inst.head.rotation.set(0, 0, 0);

  // Explicit combat / jump / police / medical animations
  if (opts.animAction === 'knockdown' || opts.animAction === 'admitted_bed') {
    const isBed = opts.animAction === 'admitted_bed';
    inst.hips.position.y = isBed ? 0.14 : 0.15;
    inst.hips.rotation.set(-Math.PI / 2, 0, 0);
    inst.spine.rotation.set(Math.sin(opts.tSec * 2.2 + seed) * 0.03, 0, 0);
    inst.head.rotation.set(0.18, Math.sin(opts.tSec * 0.9 + seed) * 0.12, 0);
    inst.leftUpLeg.rotation.set(0.06, 0, -0.08);
    inst.rightUpLeg.rotation.set(0.04, 0, 0.08);
    inst.leftLeg.rotation.set(0.12, 0, 0);
    inst.rightLeg.rotation.set(0.18, 0, 0);
    inst.leftFoot.rotation.set(0.15, 0, 0);
    inst.rightFoot.rotation.set(0.15, 0, 0);
    inst.leftArm.rotation.set(0.1, 0, isBed ? -0.18 : -0.45);
    inst.rightArm.rotation.set(0.1, 0, isBed ? 0.18 : 0.45);
    inst.leftForeArm.rotation.set(-0.2, 0, 0);
    inst.rightForeArm.rotation.set(-0.2, 0, 0);
    return;
  }

  if (opts.animAction === 'jump') {
    const hop = Math.abs(Math.sin(opts.tSec * 5.2 + seed));
    inst.hips.position.y = 0.88 + hop * 0.36;
    inst.spine.rotation.set(0.12, 0, 0);
    inst.leftUpLeg.rotation.set(-0.68, 0, -0.06);
    inst.rightUpLeg.rotation.set(-0.52, 0, 0.06);
    inst.leftLeg.rotation.set(0.92, 0, 0);
    inst.rightLeg.rotation.set(0.75, 0, 0);
    inst.leftFoot.rotation.set(-0.2, 0, 0);
    inst.rightFoot.rotation.set(-0.2, 0, 0);
    inst.leftArm.rotation.set(-1.35, 0, -0.25);
    inst.rightArm.rotation.set(-1.35, 0, 0.25);
    inst.leftForeArm.rotation.set(-0.45, 0, 0);
    inst.rightForeArm.rotation.set(-0.45, 0, 0);
    inst.head.rotation.set(-0.1, 0, 0);
    return;
  }

  if (opts.animAction === 'hit_react') {
    const recoil = Math.sin(opts.tSec * 14 + seed) * 0.1;
    inst.hips.position.y = 0.84;
    inst.spine.rotation.set(-0.28 + recoil, 0.15, 0);
    inst.head.rotation.set(-0.32, -0.18, 0);
    inst.leftUpLeg.rotation.set(-0.22, 0, -0.12);
    inst.rightUpLeg.rotation.set(0.18, 0, 0.12);
    inst.leftLeg.rotation.set(0.28, 0, 0);
    inst.rightLeg.rotation.set(0.18, 0, 0);
    inst.leftArm.rotation.set(-0.85, 0.2, -0.35);
    inst.rightArm.rotation.set(-0.85, -0.2, 0.35);
    inst.leftForeArm.rotation.set(-1.1, 0, 0);
    inst.rightForeArm.rotation.set(-1.1, 0, 0);
    return;
  }

  if (opts.animAction === 'fight_idle' || opts.animAction === 'punch_left' || opts.animAction === 'punch_right' || opts.animAction === 'kick') {
    const bob = Math.sin(opts.tSec * 7.5 + seed) * 0.035;
    inst.hips.position.y = 0.82 + Math.abs(bob) * 0.4;
    inst.hips.rotation.y = -0.32;
    inst.spine.rotation.set(0.14, 0.18, 0);
    inst.head.rotation.set(-0.08, 0.12, 0);

    // Boxer footwork stance
    inst.leftUpLeg.rotation.set(-0.32, 0, -0.1);
    inst.leftLeg.rotation.set(0.42, 0, 0);
    inst.leftFoot.rotation.set(-0.1, 0, 0);
    inst.rightUpLeg.rotation.set(0.22, 0, 0.12);
    inst.rightLeg.rotation.set(0.28, 0, 0);
    inst.rightFoot.rotation.set(-0.12, 0, 0);

    // Raised guard fists
    inst.leftArm.rotation.set(-1.05 + bob * 1.4, 0.22, -0.16);
    inst.leftForeArm.rotation.set(-1.35, 0, 0);
    inst.rightArm.rotation.set(-1.05 - bob * 1.4, -0.22, 0.16);
    inst.rightForeArm.rotation.set(-1.35, 0, 0);

    if (opts.animAction === 'punch_left') {
      const snap = (Math.sin(opts.tSec * 15) + 1) * 0.5;
      inst.spine.rotation.y = 0.45 * snap;
      inst.leftArm.rotation.set(-1.55, 0.08, -0.05);
      inst.leftForeArm.rotation.set(-0.12, 0, 0);
    } else if (opts.animAction === 'punch_right') {
      const snap = (Math.sin(opts.tSec * 15) + 1) * 0.5;
      inst.spine.rotation.y = -0.45 * snap;
      inst.rightArm.rotation.set(-1.58, -0.08, 0.05);
      inst.rightForeArm.rotation.set(-0.12, 0, 0);
    } else if (opts.animAction === 'kick') {
      const snap = (Math.sin(opts.tSec * 13) + 1) * 0.5;
      inst.spine.rotation.x = -0.16;
      inst.rightUpLeg.rotation.set(-1.35 * snap, 0, 0.05);
      inst.rightLeg.rotation.set(0.22, 0, 0);
    }
    return;
  }

  if (opts.animAction === 'police_halt') {
    inst.spine.rotation.set(0.03, 0, 0);
    inst.leftUpLeg.rotation.set(0, 0, -0.06);
    inst.rightUpLeg.rotation.set(0, 0, 0.06);
    inst.leftLeg.rotation.set(0.04, 0, 0);
    inst.rightLeg.rotation.set(0.04, 0, 0);
    // Right arm raised in police stop/halt gesture
    inst.rightArm.rotation.set(-1.55, -0.1, 0.14);
    inst.rightForeArm.rotation.set(-0.45, 0, 0);
    inst.leftArm.rotation.set(-0.2, 0, -0.1);
    inst.leftForeArm.rotation.set(-0.45, 0, 0);
    return;
  }

  if (opts.animAction === 'run' || (opts.isMoving && opts.animAction === 'police_patrol')) {
    const isRun = opts.animAction === 'run';
    const ph = opts.walkCycle * (isRun ? 1.35 : 1.0);
    const s = Math.sin(ph);
    const c = Math.cos(ph);

    inst.hips.position.y = 0.88 + Math.abs(c) * (isRun ? 0.055 : 0.032) - 0.015;
    inst.hips.rotation.y = s * (isRun ? 0.12 : 0.08);
    inst.hips.rotation.z = c * 0.03;

    const legAmp = isRun ? 0.88 : 0.56;
    const kneeAmp = isRun ? 1.05 : 0.62;
    inst.leftUpLeg.rotation.x = -s * legAmp;
    inst.rightUpLeg.rotation.x = s * legAmp;
    inst.leftLeg.rotation.x = Math.max(0.08, s * kneeAmp + (c > 0 ? c * 0.35 : 0));
    inst.rightLeg.rotation.x = Math.max(0.08, -s * kneeAmp + (c < 0 ? -c * 0.35 : 0));
    inst.leftFoot.rotation.x = s * 0.22;
    inst.rightFoot.rotation.x = -s * 0.22;

    inst.spine.rotation.y = -s * (isRun ? 0.16 : 0.1);
    inst.spine.rotation.x = isRun ? 0.16 : 0.05;

    const armAmp = isRun ? 0.82 : 0.48;
    inst.leftArm.rotation.set(s * armAmp, 0, -0.08);
    inst.leftForeArm.rotation.set(isRun ? -1.15 : -0.35, 0, 0);
    inst.rightArm.rotation.set(-s * armAmp, 0, 0.08);
    inst.rightForeArm.rotation.set(isRun ? -1.15 : -0.35, 0, 0);
    inst.head.rotation.x = isRun ? -0.08 : -0.02;
    return;
  }

  if (opts.isMoving) {
    const ph = opts.walkCycle;
    const s = Math.sin(ph);
    const c = Math.cos(ph);

    inst.hips.position.y = 0.88 + Math.abs(c) * 0.032 - 0.015;
    inst.hips.rotation.y = s * 0.08;
    inst.hips.rotation.z = c * 0.025;

    inst.leftUpLeg.rotation.x = -s * 0.56;
    inst.rightUpLeg.rotation.x = s * 0.56;
    inst.leftLeg.rotation.x = Math.max(0.05, s * 0.62 + (c > 0 ? c * 0.25 : 0));
    inst.rightLeg.rotation.x = Math.max(0.05, -s * 0.62 + (c < 0 ? -c * 0.25 : 0));
    inst.leftFoot.rotation.x = s * 0.18;
    inst.rightFoot.rotation.x = -s * 0.18;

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

  const breathe = Math.sin(opts.tSec * 2.1 + seed) * 0.015;
  if (opts.seated) {
    inst.hips.position.y = 0.52;
    inst.leftUpLeg.rotation.set(-1.35, 0, -0.06);
    inst.rightUpLeg.rotation.set(-1.35, 0, 0.06);
    inst.leftLeg.rotation.set(1.32, 0, 0);
    inst.rightLeg.rotation.set(1.32, 0, 0);
    inst.leftFoot.rotation.set(0.03, 0, 0);
    inst.rightFoot.rotation.set(0.03, 0, 0);
  } else {
    inst.leftUpLeg.rotation.set(0, 0, 0);
    inst.rightUpLeg.rotation.set(0, 0, 0);
    inst.leftLeg.rotation.set(0.03, 0, 0);
    inst.rightLeg.rotation.set(0.03, 0, 0);
    inst.leftFoot.rotation.set(0, 0, 0);
    inst.rightFoot.rotation.set(0, 0, 0);
  }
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
  vehicleType: VehicleKind,
  steerAngle = 0,
): void {
  const isCabFourWheeler =
    vehicleType === 'omni_van' ||
    vehicleType === 'tata_ace' ||
    vehicleType === 'bolero_pikup' ||
    vehicleType === 'ashok_leyland_lorry' ||
    vehicleType === 'town_bus' ||
    vehicleType === 'ambulance' ||
    vehicleType === 'police_jeep' ||
    vehicleType === 'dzire' ||
    vehicleType === 'swift' ||
    vehicleType === 'wagonr' ||
    vehicleType === 'tata_nexon' ||
    vehicleType === 'mahindra_bolero' ||
    vehicleType === 'mahindra_thar' ||
    vehicleType === 'scorpio_classic' ||
    vehicleType === 'innova_crysta';
  const isThreeWheeler =
    vehicleType === 'auto_rickshaw' ||
    vehicleType === 'cargo_auto' ||
    vehicleType === 'ice_cream_cart';

  inst.hips.position.y = isCabFourWheeler ? 0.54 : 0.48;
  inst.hips.rotation.set(0, 0, 0);
  inst.spine.rotation.set(isCabFourWheeler ? 0.05 : 0.16, 0, 0);
  inst.head.rotation.set(-0.05, steerAngle * 0.35, 0);

  inst.leftUpLeg.rotation.set(-1.38, 0, -0.08);
  inst.rightUpLeg.rotation.set(-1.38, 0, 0.08);
  inst.leftLeg.rotation.set(1.22, 0, 0);
  inst.rightLeg.rotation.set(1.22, 0, 0);
  inst.leftFoot.rotation.set(0.16, 0, 0);
  inst.rightFoot.rotation.set(0.16, 0, 0);

  const reach = isCabFourWheeler ? -0.95 : isThreeWheeler ? -0.82 : -0.9;
  inst.leftArm.rotation.set(reach, 0.12 + steerAngle * 0.2, -0.06);
  inst.rightArm.rotation.set(reach, -0.12 + steerAngle * 0.2, 0.06);
  inst.leftForeArm.rotation.set(-0.45, 0, 0);
  inst.rightForeArm.rotation.set(-0.45, 0, 0);
}

/**
 * Builds an authentic Tamil Nadu / Indian Police Officer rig in khaki uniform,
 * khaki peak cap with navy/red band & brass Ashoka crest, Sam Browne cross-belt,
 * and wooden lathi baton mounted in right hand.
 */
export function createIndianPoliceOfficerRig(seed = 1): ArticulatedHumanInstance {
  const inst = createArticulatedHuman({
    targetHeight: 1.76,
    shirtColor: 0xc29b61, // Indian Police Khaki shirt
    pantsColor: 0xa47d47, // Khaki trousers
    skinColor: seed % 2 === 0 ? 0x9c623d : 0x8d5533,
    shoeColor: 0x1e1815,
    seed,
  });

  // Khaki Peak Cap on Head bone
  const khakiCapMat = new THREE.MeshStandardMaterial({ color: 0xb68d52, roughness: 0.72 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x1e2c54, roughness: 0.55 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe3b145, roughness: 0.28, metalness: 0.78 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.58 });
  const lathiMat = new THREE.MeshStandardMaterial({ color: 0x6f4524, roughness: 0.76 });

  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.116, 0.075, 12), khakiCapMat);
  capCrown.position.set(0, 0.275, 0);
  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.119, 0.119, 0.028, 12), bandMat);
  capBand.position.set(0, 0.235, 0);
  const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.015, 0.09), leatherMat);
  capVisor.position.set(0, 0.222, 0.115);
  capVisor.rotation.x = 0.22;
  const capBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 8), brassMat);
  capBadge.rotation.x = Math.PI / 2;
  capBadge.position.set(0, 0.265, 0.125);
  inst.head.add(capCrown, capBand, capVisor, capBadge);

  // Sam Browne waist belt & cross-strap + shoulder brass stars on Spine bone
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.045, 0.19), leatherMat);
  belt.position.set(0, 0.06, 0);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), brassMat);
  buckle.position.set(0, 0.06, 0.10);
  const crossStrap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.195), leatherMat);
  crossStrap.position.set(0.02, 0.24, 0);
  crossStrap.rotation.z = -0.58;
  inst.spine.add(belt, buckle, crossStrap);

  // Wooden Lathi baton in right hand
  const lathi = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.68, 8), lathiMat);
  lathi.rotation.x = Math.PI * 0.45;
  lathi.position.set(0, -0.02, 0.26);
  inst.rightHandCupMount.add(lathi);

  return inst;
}

/**
 * Builds an Indian Hospital Doctor (white coat + stethoscope) or Nurse (clinical teal uniform).
 */
export function createHospitalMedicalRig(role: 'doctor' | 'nurse', seed = 3): ArticulatedHumanInstance {
  const isDoc = role === 'doctor';
  const inst = createArticulatedHuman({
    targetHeight: isDoc ? 1.73 : 1.65,
    shirtColor: isDoc ? 0xf6f8fa : 0x2f8f82,
    pantsColor: isDoc ? 0x2a3b4c : 0xeef5f4,
    skinColor: 0xa8714e,
    seed,
  });

  if (isDoc) {
    const stethMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.45, metalness: 0.35 });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.01, 6, 14, Math.PI * 1.4), stethMat);
    collar.rotation.x = Math.PI / 2;
    collar.rotation.z = -Math.PI * 0.2;
    collar.position.set(0, 0.40, 0.04);
    inst.spine.add(collar);
  } else {
    const capMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xd93025, roughness: 0.5 });
    const nurseCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.06), capMat);
    nurseCap.position.set(0, 0.285, 0);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.015), crossMat);
    cross.position.set(0, 0.285, 0.032);
    inst.head.add(nurseCap, cross);
  }
  return inst;
}

/**
 * Shared lightweight loader & animator pool for the 14 authentic rigged
 * Coimbatore character GLBs (~2k verts each, 20-bone hierarchical rig,
 * embedded Idle / Walk / Wave / Talk / Pray / Sit animation clips).
 *
 * Used across Customers, Employees, Shop Owners, and Ambient Pedestrians
 * so the game displays authentic Coimbatore people on every quality tier
 * (including Potato / software WebGL) with zero blocky fallback boxes.
 */

import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { NpcAnimAction } from '../core/policeAndMedical';
import type { CoimbatoreActionName } from './coimbatoreCharacterScripts';

/** Solo standing character GLBs suitable for customers, staff, shop owners & pedestrians */
export const COIMBATORE_SOLO_CHARACTER_URLS = [
  '/models/coimbatore/characters/person-01-college-girl.glb',
  '/models/coimbatore/characters/person-02-college-boy.glb',
  '/models/coimbatore/characters/person-04-lungi-man.glb',
  '/models/coimbatore/characters/person-05-flower-seller.glb',
  '/models/coimbatore/characters/person-06-office-watch.glb',
  '/models/coimbatore/characters/person-07-grandmother.glb',
  '/models/coimbatore/characters/person-09-elder-dhoti.glb',
  '/models/coimbatore/characters/person-10-silk-saree-woman.glb',
  '/models/coimbatore/characters/person-11-walking-student.glb',
  '/models/coimbatore/characters/person-13-briefcase-man.glb',
  '/models/coimbatore/characters/person-14-turban-farmer.glb',
] as const;

export const COIMBATORE_BY_LEGACY_KEY: Record<string, string> = {
  woman_saree: '/models/coimbatore/characters/person-10-silk-saree-woman.glb',
  man_kurta: '/models/coimbatore/characters/person-09-elder-dhoti.glb',
  man_kurta_2: '/models/coimbatore/characters/person-14-turban-farmer.glb',
  office_woman: '/models/coimbatore/characters/person-01-college-girl.glb',
  man_dhoti: '/models/coimbatore/characters/person-04-lungi-man.glb',
  man_sunglasses: '/models/coimbatore/characters/person-13-briefcase-man.glb',
  teenager: '/models/coimbatore/characters/person-02-college-boy.glb',
  man_casual: '/models/coimbatore/characters/person-11-walking-student.glb',
  woman_hoodie: '/models/coimbatore/characters/person-05-flower-seller.glb',
  man_shaven: '/models/coimbatore/characters/person-06-office-watch.glb',
};

export interface CoimbatoreRigBones {
  hips?: THREE.Object3D;
  spine?: THREE.Object3D;
  chest?: THREE.Object3D;
  head?: THREE.Object3D;
  leftUpperArm?: THREE.Object3D;
  leftLowerArm?: THREE.Object3D;
  rightUpperArm?: THREE.Object3D;
  rightLowerArm?: THREE.Object3D;
  leftUpperLeg?: THREE.Object3D;
  leftLowerLeg?: THREE.Object3D;
  rightUpperLeg?: THREE.Object3D;
  rightLowerLeg?: THREE.Object3D;
}

export function collectCoimbatoreRigBones(root: THREE.Object3D): CoimbatoreRigBones {
  const bones: CoimbatoreRigBones = {};
  root.traverse((obj) => {
    const n = obj.name.toLowerCase();
    if (!bones.hips && (n === 'hips' || n.endsWith('_hips'))) bones.hips = obj;
    else if (!bones.spine && (n === 'spine' || n.endsWith('_spine'))) bones.spine = obj;
    else if (!bones.chest && (n === 'chest' || n.endsWith('_chest'))) bones.chest = obj;
    else if (!bones.head && (n === 'head' || n.endsWith('_head'))) bones.head = obj;
    else if (!bones.leftUpperArm && (n === 'leftupperarm' || n === 'leftarm')) bones.leftUpperArm = obj;
    else if (!bones.leftLowerArm && (n === 'leftlowerarm' || n === 'leftforearm')) bones.leftLowerArm = obj;
    else if (!bones.rightUpperArm && (n === 'rightupperarm' || n === 'rightarm')) bones.rightUpperArm = obj;
    else if (!bones.rightLowerArm && (n === 'rightlowerarm' || n === 'rightforearm')) bones.rightLowerArm = obj;
    else if (!bones.leftUpperLeg && (n === 'leftupperleg' || n === 'leftupleg')) bones.leftUpperLeg = obj;
    else if (!bones.leftLowerLeg && (n === 'leftlowerleg' || n === 'leftleg')) bones.leftLowerLeg = obj;
    else if (!bones.rightUpperLeg && (n === 'rightupperleg' || n === 'rightupleg')) bones.rightUpperLeg = obj;
    else if (!bones.rightLowerLeg && (n === 'rightlowerleg' || n === 'rightleg')) bones.rightLowerLeg = obj;
  });
  return bones;
}

export function applyCoimbatorePoseOverlay(
  model: THREE.Object3D,
  bones: CoimbatoreRigBones,
  action: NpcAnimAction,
  tSec: number,
  seed = 0,
): void {
  model.rotation.x = 0;
  model.position.y = 0;
  if (action === 'idle' || action === 'walk' || action === 'police_patrol') return;

  if (action === 'knockdown' || action === 'admitted_bed') {
    model.rotation.x = -Math.PI / 2;
    model.position.y = action === 'admitted_bed' ? 0.14 : 0.16;
    if (bones.leftUpperArm) bones.leftUpperArm.rotation.z = -0.35;
    if (bones.rightUpperArm) bones.rightUpperArm.rotation.z = 0.35;
    return;
  }

  if (action === 'jump') {
    const hop = Math.abs(Math.sin(tSec * 5.2 + seed));
    model.position.y = hop * 0.34;
    if (bones.leftUpperArm) bones.leftUpperArm.rotation.x = -1.2;
    if (bones.rightUpperArm) bones.rightUpperArm.rotation.x = -1.2;
    if (bones.leftUpperLeg) bones.leftUpperLeg.rotation.x = -0.55;
    if (bones.rightUpperLeg) bones.rightUpperLeg.rotation.x = -0.45;
    if (bones.leftLowerLeg) bones.leftLowerLeg.rotation.x = 0.8;
    if (bones.rightLowerLeg) bones.rightLowerLeg.rotation.x = 0.7;
    return;
  }

  if (action === 'hit_react') {
    if (bones.spine) bones.spine.rotation.x = -0.26;
    if (bones.chest) bones.chest.rotation.x = -0.2;
    if (bones.head) bones.head.rotation.x = -0.3;
    if (bones.leftUpperArm) bones.leftUpperArm.rotation.set(-0.7, 0, -0.35);
    if (bones.rightUpperArm) bones.rightUpperArm.rotation.set(-0.7, 0, 0.35);
    return;
  }

  if (action === 'fight_idle' || action === 'punch_left' || action === 'punch_right' || action === 'kick') {
    const bob = Math.sin(tSec * 8 + seed) * 0.04;
    if (bones.spine) bones.spine.rotation.set(0.12, -0.18, 0);
    if (bones.leftUpperArm) bones.leftUpperArm.rotation.set(-1.1 + bob, 0.2, -0.2);
    if (bones.leftLowerArm) bones.leftLowerArm.rotation.set(-1.25, 0, 0);
    if (bones.rightUpperArm) bones.rightUpperArm.rotation.set(-1.1 - bob, -0.2, 0.2);
    if (bones.rightLowerArm) bones.rightLowerArm.rotation.set(-1.25, 0, 0);

    if (action === 'punch_left') {
      if (bones.spine) bones.spine.rotation.y = 0.38;
      if (bones.leftUpperArm) bones.leftUpperArm.rotation.set(-1.52, 0.08, -0.05);
      if (bones.leftLowerArm) bones.leftLowerArm.rotation.set(-0.1, 0, 0);
    } else if (action === 'punch_right') {
      if (bones.spine) bones.spine.rotation.y = -0.38;
      if (bones.rightUpperArm) bones.rightUpperArm.rotation.set(-1.52, -0.08, 0.05);
      if (bones.rightLowerArm) bones.rightLowerArm.rotation.set(-0.1, 0, 0);
    } else if (action === 'kick') {
      const snap = (Math.sin(tSec * 13) + 1) * 0.5;
      if (bones.rightUpperLeg) bones.rightUpperLeg.rotation.set(-1.2 * snap, 0, 0);
      if (bones.rightLowerLeg) bones.rightLowerLeg.rotation.set(0.2, 0, 0);
    }
  }
}

export interface CoimbatoreRigInstance {
  root: THREE.Group;
  model: THREE.Object3D;
  bones: CoimbatoreRigBones;
  mixer: THREE.AnimationMixer;
  actions: Map<CoimbatoreActionName, THREE.AnimationAction>;
  currentAction: CoimbatoreActionName;
  rightHandCupMount: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  play: (name: CoimbatoreActionName, fadeSeconds?: number, timeScale?: number) => void;
  update: (dt: number, overlayAction?: NpcAnimAction, tSec?: number, seed?: number) => void;
  setCastShadow: (cast: boolean) => void;
  dispose: () => void;
}

const _loader = new GLTFLoader();
const _promiseCache = new Map<string, Promise<GLTF | null>>();
const _readyCache = new Map<string, GLTF>();

function loadCached(url: string): Promise<GLTF | null> {
  const existing = _promiseCache.get(url);
  if (existing) return existing;
  const p = _loader
    .loadAsync(url)
    .then((gltf) => {
      _readyCache.set(url, gltf);
      return gltf;
    })
    .catch((err) => {
      console.warn(`[coimbatoreHumanRig] Failed to load ${url}:`, err);
      return null;
    });
  _promiseCache.set(url, p);
  return p;
}

export function pickCoimbatoreCharacterUrl(seedOrKey: string | number): string {
  if (typeof seedOrKey === 'string') {
    const mapped = COIMBATORE_BY_LEGACY_KEY[seedOrKey];
    if (mapped) return mapped;
    let h = 0;
    for (let i = 0; i < seedOrKey.length; i++) {
      h = (h * 31 + seedOrKey.charCodeAt(i)) >>> 0;
    }
    return COIMBATORE_SOLO_CHARACTER_URLS[h % COIMBATORE_SOLO_CHARACTER_URLS.length];
  }
  const idx = Math.abs(Math.floor(seedOrKey)) % COIMBATORE_SOLO_CHARACTER_URLS.length;
  return COIMBATORE_SOLO_CHARACTER_URLS[idx];
}

export function preloadCoimbatoreHumans(): void {
  void (async () => {
    const chunk = 4;
    for (let i = 0; i < COIMBATORE_SOLO_CHARACTER_URLS.length; i += chunk) {
      await Promise.all(COIMBATORE_SOLO_CHARACTER_URLS.slice(i, i + chunk).map((url) => loadCached(url)));
      await new Promise((r) => setTimeout(r, 15));
    }
  })();
}

export function requestCoimbatoreHuman(url: string): void {
  loadCached(url);
}

export function tryInstantiateCoimbatoreHuman(
  url: string,
  opts: { targetHeight?: number; castShadow?: boolean; cloneMaterials?: boolean } = {},
): CoimbatoreRigInstance | null {
  const gltf = _readyCache.get(url);
  if (!gltf) {
    loadCached(url);
    return null;
  }

  const root = new THREE.Group();
  const model = gltf.scene.clone(true);
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);

  const targetH = opts.targetHeight ?? 1.7;
  const scale = size.y > 0.001 ? targetH / size.y : 1;
  model.scale.multiplyScalar(scale);
  model.updateMatrixWorld(true);
  box.setFromObject(model);
  box.getCenter(center);

  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box.min.y;

  const materials: THREE.MeshStandardMaterial[] = [];
  const meshes: THREE.Mesh[] = [];
  const cast = opts.castShadow ?? false;
  let rightHandNode: THREE.Object3D | null = null;

  model.traverse((obj) => {
    if (!rightHandNode && /RightHand/i.test(obj.name)) {
      rightHandNode = obj;
    }
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      meshes.push(mesh);
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      if (opts.cloneMaterials && mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => {
            const c = m.clone() as THREE.MeshStandardMaterial;
            if (c.envMapIntensity !== undefined) c.envMapIntensity = 0.7;
            materials.push(c);
            return c;
          });
        } else {
          const c = mesh.material.clone() as THREE.MeshStandardMaterial;
          if (c.envMapIntensity !== undefined) c.envMapIntensity = 0.7;
          mesh.material = c;
          materials.push(c);
        }
      }
    }
  });

  root.add(model);

  const rightHandCupMount = new THREE.Group();
  if (rightHandNode) {
    (rightHandNode as THREE.Object3D).add(rightHandCupMount);
    rightHandCupMount.position.set(0, -0.02, 0.04);
  } else {
    root.add(rightHandCupMount);
    rightHandCupMount.position.set(0.22, 1.05, 0.24);
  }

  const bones = collectCoimbatoreRigBones(model);
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map<CoimbatoreActionName, THREE.AnimationAction>();
  for (const clip of gltf.animations) {
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopRepeat, Infinity);
    actions.set(clip.name as CoimbatoreActionName, action);
  }

  const inst: CoimbatoreRigInstance = {
    root,
    model,
    bones,
    mixer,
    actions,
    currentAction: 'Idle',
    rightHandCupMount,
    materials,
    play(name: CoimbatoreActionName, fadeSeconds = 0.24, timeScale = 1) {
      const next = actions.get(name);
      if (!next) return;
      if (inst.currentAction === name && next.isRunning()) {
        next.setEffectiveTimeScale(timeScale);
        return;
      }
      const prev = actions.get(inst.currentAction);
      next.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1).fadeIn(fadeSeconds).play();
      if (prev && prev !== next) prev.fadeOut(fadeSeconds);
      inst.currentAction = name;
    },
    update(dt: number, overlayAction?: NpcAnimAction, tSec = 0, seed = 0) {
      mixer.update(dt);
      if (overlayAction) {
        applyCoimbatorePoseOverlay(model, bones, overlayAction, tSec, seed);
      } else {
        model.rotation.x = 0;
        model.position.y = 0;
      }
    },
    setCastShadow(nextCast: boolean) {
      for (let i = 0; i < meshes.length; i++) {
        meshes[i].castShadow = nextCast;
      }
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      for (const m of materials) m.dispose();
    },
  };

  inst.play('Idle', 0);
  mixer.update(Math.random() * 1.1);
  return inst;
}

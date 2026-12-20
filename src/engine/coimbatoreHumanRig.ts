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
import type { CoimbatoreActionName } from './coimbatoreCharacterScripts';
import { waitForHeroAssetsReady } from './shopInteriorPropsBuilder';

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

export interface CoimbatoreRigInstance {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Map<CoimbatoreActionName, THREE.AnimationAction>;
  currentAction: CoimbatoreActionName;
  rightHandCupMount: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  play: (name: CoimbatoreActionName, fadeSeconds?: number) => void;
  update: (dt: number) => void;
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
  void waitForHeroAssetsReady().then(async () => {
    const chunk = 3;
    for (let i = 0; i < COIMBATORE_SOLO_CHARACTER_URLS.length; i += chunk) {
      await Promise.all(COIMBATORE_SOLO_CHARACTER_URLS.slice(i, i + chunk).map((url) => loadCached(url)));
      await new Promise((r) => setTimeout(r, 20));
    }
  });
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

  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map<CoimbatoreActionName, THREE.AnimationAction>();
  for (const clip of gltf.animations) {
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopRepeat, Infinity);
    actions.set(clip.name as CoimbatoreActionName, action);
  }

  const inst: CoimbatoreRigInstance = {
    root,
    mixer,
    actions,
    currentAction: 'Idle',
    rightHandCupMount,
    materials,
    play(name: CoimbatoreActionName, fadeSeconds = 0.24) {
      const next = actions.get(name);
      if (!next || (inst.currentAction === name && next.isRunning())) return;
      const prev = actions.get(inst.currentAction);
      next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(fadeSeconds).play();
      if (prev && prev !== next) prev.fadeOut(fadeSeconds);
      inst.currentAction = name;
    },
    update(dt: number) {
      mixer.update(dt);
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

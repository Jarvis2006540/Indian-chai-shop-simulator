/**
 * Chai Empire 3D — Unified Coimbatore Rigged Character Controller Module
 * Integrates all 14 authored character animation scripts from `Character animations/`
 * with the matching 20-bone animated GLBs in `/models/coimbatore/characters/`.
 *
 * Embedded Animation Clips on every GLB: Idle, Walk, Wave, Talk, Pray, Sit
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sampleCityGroundElevation } from '../core/cityMapLayout';
import type { CombatantNpcState, NpcAnimAction } from '../core/policeAndMedical';
import {
  applyCoimbatorePoseOverlay,
  collectCoimbatoreRigBones,
  type CoimbatoreRigBones,
} from './coimbatoreHumanRig';

export type CoimbatoreActionName = 'Idle' | 'Walk' | 'Wave' | 'Talk' | 'Pray' | 'Sit';

export interface CoimbatoreWaypoint {
  x: number;
  z: number;
  action: CoimbatoreActionName;
  dwellSeconds: number;
  facingY?: number;
}

export interface CoimbatoreCharacterScript {
  id: string;
  modelFile: string;
  label: string;
  role: string;
  walkSpeed: number;
  defaultAction: CoimbatoreActionName;
  startY: number;
  startYaw: number;
  hasLongGarment?: boolean;
  waypoints: CoimbatoreWaypoint[];
}

/**
 * All 14 authentic Coimbatore citizen scripts with waypoints aligned to real
 * Grand Ave north sidewalk (z ~ 4.9..6.45), south sidewalk (z ~ 14.3..15.1),
 * and Temple Shrine Plaza (x ~ -36..-31, z ~ 4.6..5.7).
 */
export const COIMBATORE_CHARACTER_SCRIPTS: readonly CoimbatoreCharacterScript[] = [
  // --- Grand Ave North Curb Sidewalk Helpers (Clear z=4.65 walkway off curb vehicles!) ---
  {
    id: 'char_college_girl',
    modelFile: '/models/coimbatore/characters/person-01-college-girl.glb',
    label: 'College Girl (Kurti & Notebook)',
    role: 'Student',
    defaultAction: 'Talk',
    walkSpeed: 1.15,
    startY: 0.04,
    startYaw: 0.35,
    waypoints: [
      { x: -16.2, z: 4.65, action: 'Talk', dwellSeconds: 4.5, facingY: 0.35 },
      { x: -12.0, z: 4.65, action: 'Wave', dwellSeconds: 2.8, facingY: 0 },
      { x: -8.6, z: 4.85, action: 'Idle', dwellSeconds: 3.5, facingY: 3.1 },
    ],
  },
  {
    id: 'char_college_boy',
    modelFile: '/models/coimbatore/characters/person-02-college-boy.glb',
    label: 'College Boy (Backpack & Phone)',
    role: 'Student',
    defaultAction: 'Idle',
    walkSpeed: 1.25,
    startY: 0.04,
    startYaw: -0.55,
    waypoints: [
      { x: -15.1, z: 4.75, action: 'Idle', dwellSeconds: 4.2, facingY: -0.55 },
      { x: -19.2, z: 4.65, action: 'Talk', dwellSeconds: 3.0, facingY: 3.1 },
      { x: -13.6, z: 4.7, action: 'Wave', dwellSeconds: 2.2, facingY: 0.4 },
    ],
  },

  // --- Temple Shrine Plaza (West Grand Ave, facing Dravidian Temple Shrine at -35.8, 1.0) ---
  {
    id: 'char_elder_dhoti',
    modelFile: '/models/coimbatore/characters/person-09-elder-dhoti.glb',
    label: 'Elder Man (Veshti, Towel & Umbrella)',
    role: 'Devotee',
    defaultAction: 'Pray',
    walkSpeed: 0.72,
    startY: 0.04,
    startYaw: Math.PI,
    hasLongGarment: true,
    waypoints: [
      { x: -35.4, z: 4.65, action: 'Pray', dwellSeconds: 5.4, facingY: Math.PI },
      { x: -33.2, z: 4.85, action: 'Talk', dwellSeconds: 3.2, facingY: 0.8 },
      { x: -37.8, z: 4.75, action: 'Idle', dwellSeconds: 3.0, facingY: -0.5 },
    ],
  },
  {
    id: 'char_flower_seller',
    modelFile: '/models/coimbatore/characters/person-05-flower-seller.glb',
    label: 'Flower Seller Woman (Jasmine Basket)',
    role: 'Vendor',
    defaultAction: 'Talk',
    walkSpeed: 0.85,
    startY: 0.04,
    startYaw: 0.4,
    hasLongGarment: true,
    waypoints: [
      { x: -32.2, z: 4.75, action: 'Talk', dwellSeconds: 4.0, facingY: 0.4 },
      { x: -34.2, z: 4.65, action: 'Pray', dwellSeconds: 4.5, facingY: Math.PI },
      { x: -29.2, z: 4.75, action: 'Wave', dwellSeconds: 2.8, facingY: 0.1 },
    ],
  },
  {
    id: 'char_grandmother',
    modelFile: '/models/coimbatore/characters/person-07-grandmother.glb',
    label: 'Grandmother with Cane & Glasses',
    role: 'Elder',
    defaultAction: 'Pray',
    walkSpeed: 0.58,
    startY: 0.04,
    startYaw: 0.9,
    hasLongGarment: true,
    waypoints: [
      { x: -37.4, z: 4.75, action: 'Idle', dwellSeconds: 4.5, facingY: 0.9 },
      { x: -36.5, z: 4.65, action: 'Pray', dwellSeconds: 5.2, facingY: Math.PI },
      { x: -38.8, z: 4.7, action: 'Idle', dwellSeconds: 4.0, facingY: 0.4 },
    ],
  },
  {
    id: 'char_silk_saree_woman',
    modelFile: '/models/coimbatore/characters/person-10-silk-saree-woman.glb',
    label: 'Woman in Maroon Gold Silk Saree',
    role: 'Devotee',
    defaultAction: 'Pray',
    walkSpeed: 0.88,
    startY: 0.04,
    startYaw: -2.5,
    hasLongGarment: true,
    waypoints: [
      { x: -34.8, z: 4.65, action: 'Pray', dwellSeconds: 4.8, facingY: Math.PI },
      { x: -29.8, z: 4.75, action: 'Wave', dwellSeconds: 2.8, facingY: 0.1 },
      { x: -23.5, z: 4.75, action: 'Talk', dwellSeconds: 3.6, facingY: Math.PI },
    ],
  },

  // --- Chai Shop Front & Grand Ave North Curb ---
  {
    id: 'char_office_watch',
    modelFile: '/models/coimbatore/characters/person-06-office-watch.glb',
    label: 'Office Worker Checking Watch',
    role: 'Commuter',
    defaultAction: 'Idle',
    walkSpeed: 1.38,
    startY: 0.04,
    startYaw: -1.5,
    waypoints: [
      { x: -13.5, z: 4.7, action: 'Idle', dwellSeconds: 3.2, facingY: Math.PI },
      { x: -8.5, z: 4.7, action: 'Idle', dwellSeconds: 2.6, facingY: 0 },
      { x: 13.5, z: 4.7, action: 'Wave', dwellSeconds: 2.4, facingY: Math.PI },
    ],
  },
  {
    id: 'char_pushcart_vendor',
    modelFile: '/models/coimbatore/characters/person-08-pushcart-vendor.glb',
    label: 'Vendor Pushing Wooden Handcart',
    role: 'Cart Vendor',
    defaultAction: 'Walk',
    walkSpeed: 0.78,
    startY: 0.04,
    startYaw: -Math.PI / 2,
    waypoints: [
      { x: 19.5, z: 15.85, action: 'Idle', dwellSeconds: 2.6, facingY: -Math.PI / 2 },
      { x: -4.0, z: 15.85, action: 'Talk', dwellSeconds: 3.0, facingY: Math.PI },
      { x: 8.5, z: 15.85, action: 'Idle', dwellSeconds: 2.2, facingY: Math.PI / 2 },
    ],
  },

  // --- East Market Row (Dairy, Provisions & Canal Corner) ---
  {
    id: 'char_lungi_man',
    modelFile: '/models/coimbatore/characters/person-04-lungi-man.glb',
    label: 'Uncle in Striped Polo & Lungi',
    role: 'Shopper',
    defaultAction: 'Talk',
    walkSpeed: 1.0,
    startY: 0.04,
    startYaw: -0.2,
    waypoints: [
      { x: 15.8, z: 4.65, action: 'Talk', dwellSeconds: 3.8, facingY: Math.PI },
      { x: 21.8, z: 4.65, action: 'Idle', dwellSeconds: 3.2, facingY: Math.PI },
      { x: 11.8, z: 4.65, action: 'Wave', dwellSeconds: 2.5, facingY: 0.2 },
    ],
  },
  {
    id: 'char_turban_farmer',
    modelFile: '/models/coimbatore/characters/person-14-turban-farmer.glb',
    label: 'Farmer/Vendor with Woven Basket',
    role: 'Produce Vendor',
    defaultAction: 'Talk',
    walkSpeed: 0.9,
    startY: 0.04,
    startYaw: 0.25,
    waypoints: [
      { x: 19.6, z: 4.75, action: 'Talk', dwellSeconds: 4.0, facingY: Math.PI },
      { x: 14.5, z: 4.75, action: 'Wave', dwellSeconds: 2.8, facingY: 0.15 },
      { x: 23.8, z: 4.7, action: 'Idle', dwellSeconds: 3.2, facingY: Math.PI },
    ],
  },
  {
    id: 'char_briefcase_man',
    modelFile: '/models/coimbatore/characters/person-13-briefcase-man.glb',
    label: 'Office Man with Leather Briefcase',
    role: 'Executive',
    defaultAction: 'Walk',
    walkSpeed: 1.32,
    startY: 0.04,
    startYaw: -1.2,
    waypoints: [
      { x: 22.8, z: 4.65, action: 'Idle', dwellSeconds: 2.6, facingY: -1.2 },
      { x: 12.6, z: 4.65, action: 'Talk', dwellSeconds: 3.0, facingY: Math.PI },
      { x: 24.4, z: 4.65, action: 'Idle', dwellSeconds: 2.6, facingY: 0 },
    ],
  },

  // --- South Sidewalk (Kovai Bakery, Banyan Plaza, Tiffin & Samovar Row) ---
  {
    id: 'char_mother_toddler',
    modelFile: '/models/coimbatore/characters/person-03-mother-toddler.glb',
    label: 'Mother in Green Saree & Toddler',
    role: 'Resident',
    defaultAction: 'Idle',
    walkSpeed: 0.92,
    startY: 0.04,
    startYaw: 2.85,
    hasLongGarment: true,
    waypoints: [
      { x: -16.2, z: 15.95, action: 'Idle', dwellSeconds: 4.0, facingY: 0.0 },
      { x: -8.4, z: 15.95, action: 'Wave', dwellSeconds: 3.0, facingY: Math.PI },
      { x: -3.2, z: 15.95, action: 'Idle', dwellSeconds: 3.2, facingY: 2.6 },
    ],
  },
  {
    id: 'char_mother_schoolboy',
    modelFile: '/models/coimbatore/characters/person-12-mother-schoolboy.glb',
    label: 'Mother & Schoolboy Holding Hands',
    role: 'Family',
    defaultAction: 'Walk',
    walkSpeed: 0.94,
    startY: 0.04,
    startYaw: -Math.PI / 2,
    waypoints: [
      { x: 14.2, z: 14.8, action: 'Talk', dwellSeconds: 3.0, facingY: -Math.PI / 2 },
      { x: 3.5, z: 14.85, action: 'Wave', dwellSeconds: 2.8, facingY: Math.PI },
      { x: 21.5, z: 14.75, action: 'Idle', dwellSeconds: 3.0, facingY: -Math.PI / 2 },
    ],
  },
  {
    id: 'char_walking_student',
    modelFile: '/models/coimbatore/characters/person-11-walking-student.glb',
    label: 'Walking Young Man (Plaid Shirt)',
    role: 'Commuter',
    defaultAction: 'Walk',
    walkSpeed: 1.42,
    startY: 0.04,
    startYaw: Math.PI / 2,
    waypoints: [
      { x: 4.5, z: 14.45, action: 'Idle', dwellSeconds: 1.6, facingY: Math.PI / 2 },
      { x: 20.5, z: 14.45, action: 'Wave', dwellSeconds: 2.2, facingY: Math.PI },
      { x: -9.5, z: 14.45, action: 'Idle', dwellSeconds: 1.8, facingY: 0 },
    ],
  },
];

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export class RiggedCoimbatoreCharacter {
  public readonly root: THREE.Object3D;
  public readonly mixer: THREE.AnimationMixer;
  public readonly actions = new Map<CoimbatoreActionName, THREE.AnimationAction>();
  public currentAction: CoimbatoreActionName = 'Idle';
  public readonly shadowMesh: THREE.Mesh;
  public readonly proxyMesh: THREE.Mesh;
  private readonly modelInner: THREE.Object3D;
  private readonly bones: CoimbatoreRigBones;

  private wpIndex = 0;
  private dwell: number;
  private targetYaw: number;
  private readonly groundYOffset: number;
  private readonly matList: THREE.Material[] = [];
  private isMovingNow = false;

  constructor(
    public readonly script: CoimbatoreCharacterScript,
    gltfScene: THREE.Object3D,
    clips: THREE.AnimationClip[],
    shadowGeo: THREE.BufferGeometry,
    shadowMat: THREE.Material,
    proxyGeo: THREE.BufferGeometry,
    proxyMat: THREE.Material,
    castShadow: boolean,
  ) {
    this.root = new THREE.Group();
    this.root.name = `CoimbatoreNPC_${script.id}`;
    this.modelInner = gltfScene;
    this.root.add(gltfScene);
    this.bones = collectCoimbatoreRigBones(gltfScene);

    // Ground the character cleanly & configure shadows
    const box = new THREE.Box3().setFromObject(gltfScene);
    this.groundYOffset = Number.isFinite(box.min.y) ? -box.min.y : 0;
    const yOffset = this.groundYOffset;
    gltfScene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              m.envMapIntensity = 0.7;
            }
          }
        }
      }
    });

    // Attach soft contact shadow underneath character flush with ground
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.02;
    this.root.add(this.shadowMesh);

    this.proxyMesh = new THREE.Mesh(proxyGeo, proxyMat);
    this.proxyMesh.position.y = 0.9;
    this.proxyMesh.userData.interactKey = `citizen:${script.id}`;
    this.proxyMesh.userData.citizenId = script.id;
    this.root.add(this.proxyMesh);

    this.mixer = new THREE.AnimationMixer(gltfScene);
    for (const clip of clips) {
      const name = clip.name as CoimbatoreActionName;
      const action = this.mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      this.actions.set(name, action);
    }

    const start = script.waypoints[0];
    this.dwell = start ? start.dwellSeconds * (0.45 + Math.random() * 0.55) : 1.5;
    this.targetYaw = start?.facingY ?? script.startYaw;
    if (start) {
      const gy = sampleCityGroundElevation(start.x, start.z);
      this.root.position.set(start.x, Math.max(script.startY, gy) + yOffset, start.z);
      this.root.rotation.y = this.targetYaw;
    }

    // Stagger animation phase slightly so citizens never move in lockstep
    this.play(script.defaultAction, 0);
    this.mixer.update(Math.random() * 1.4);
  }

  public isStationary(): boolean {
    return !this.isMovingNow;
  }

  public setPositionXZ(x: number, z: number): void {
    const gy = sampleCityGroundElevation(x, z);
    this.root.position.set(x, Math.max(this.script.startY, gy) + this.groundYOffset, z);
  }

  public play(name: CoimbatoreActionName, fadeSeconds = 0.28, timeScale = 1): void {
    const next = this.actions.get(name);
    if (!next) return;
    if (this.currentAction === name && next.isRunning()) {
      next.setEffectiveTimeScale(timeScale);
      return;
    }
    const prev = this.actions.get(this.currentAction);
    next.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1).fadeIn(fadeSeconds).play();
    if (prev && prev !== next) prev.fadeOut(fadeSeconds);
    this.currentAction = name;
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    combatState?: CombatantNpcState,
    tSec = 0,
  ): void {
    if (combatState) {
      if (combatState.state === 'loaded_in_ambulance') {
        this.root.visible = false;
        this.proxyMesh.visible = false;
        return;
      }
      this.root.visible = true;
      this.proxyMesh.visible = combatState.state !== 'injured';
      this.isMovingNow = combatState.speed > 0.1;
      const gy = sampleCityGroundElevation(combatState.x, combatState.z);
      this.root.position.set(combatState.x, gy + this.groundYOffset, combatState.z);
      this.root.rotation.y = combatState.yaw;

      const clipName: CoimbatoreActionName =
        combatState.anim === 'run' ? 'Walk' : 'Idle';
      this.play(clipName, 0.18, combatState.anim === 'run' ? 1.65 : 1.0);
      this.mixer.update(dt);
      applyCoimbatorePoseOverlay(
        this.modelInner,
        this.bones,
        combatState.anim as NpcAnimAction,
        tSec,
        combatState.seed,
      );
      return;
    }

    this.root.visible = true;
    this.proxyMesh.visible = true;
    this.modelInner.rotation.x = 0;
    this.modelInner.position.y = 0;

    const wp = this.script.waypoints[this.wpIndex % this.script.waypoints.length];
    if (!wp) return;

    const dxP = playerX - this.root.position.x;
    const dzP = playerZ - this.root.position.z;
    const distP = Math.hypot(dxP, dzP);
    const playerGreeting =
      distP < 3.4 && this.script.role !== 'Devotee' && this.currentAction !== 'Pray';

    if (this.dwell > 0) {
      this.dwell -= dt;
      this.isMovingNow = false;
      if (playerGreeting && distP < 2.6) {
        this.targetYaw = Math.atan2(dxP, dzP);
        this.play('Wave', 0.3);
      } else {
        if (wp.facingY !== undefined) {
          this.targetYaw = wp.facingY;
        }
        this.play(wp.action, 0.28);
      }
      if (this.dwell <= 0) {
        this.wpIndex = (this.wpIndex + 1) % this.script.waypoints.length;
      }
    } else {
      const dx = wp.x - this.root.position.x;
      const dz = wp.z - this.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.1) {
        this.isMovingNow = false;
        this.dwell = wp.dwellSeconds;
        if (wp.facingY !== undefined) {
          this.targetYaw = wp.facingY;
        }
        this.play(wp.action, 0.28);
      } else if (distP < 1.35) {
        // Politely pause if player stands directly in path
        this.isMovingNow = false;
        this.targetYaw = Math.atan2(dxP, dzP);
        this.play('Idle', 0.25);
      } else {
        this.isMovingNow = true;
        const step = Math.min(dist, this.script.walkSpeed * dt);
        const nx = this.root.position.x + (dx / dist) * step;
        const nz = this.root.position.z + (dz / dist) * step;
        const gy = sampleCityGroundElevation(nx, nz);
        this.root.position.set(nx, Math.max(this.script.startY, gy) + this.groundYOffset, nz);
        this.targetYaw = Math.atan2(dx, dz);
        this.play('Walk', 0.25);
      }
    }

    this.root.rotation.y = lerpAngle(this.root.rotation.y, this.targetYaw, Math.min(1, dt * 6.5));
    this.mixer.update(dt);
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.modelInner);
    for (const m of this.matList) m.dispose();
  }
}

export class CoimbatoreCitizenCrowd {
  public readonly group = new THREE.Group();
  public readonly citizens: RiggedCoimbatoreCharacter[] = [];
  public readonly interactProxies: THREE.Mesh[] = [];

  private readonly shadowGeo: THREE.CircleGeometry;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly proxyGeo: THREE.CylinderGeometry;
  private readonly proxyMat: THREE.MeshBasicMaterial;
  private readonly loader = new GLTFLoader();
  private disposed = false;

  constructor(parent: THREE.Group, contactShadowAlpha: THREE.Texture, castShadow = true) {
    this.group.name = 'CoimbatoreRiggedCitizensLayer';
    parent.add(this.group);

    this.shadowGeo = new THREE.CircleGeometry(0.4, 14);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowAlpha,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.proxyGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.72, 8);
    this.proxyMat = new THREE.MeshBasicMaterial({ visible: false });

    this.spawnAll(castShadow);
  }

  private async spawnAll(castShadow: boolean): Promise<void> {
    // Load citizens sequentially in small parallel waves so frame rate stays silky
    const batchSize = 4;
    for (let i = 0; i < COIMBATORE_CHARACTER_SCRIPTS.length; i += batchSize) {
      if (this.disposed) return;
      const slice = COIMBATORE_CHARACTER_SCRIPTS.slice(i, i + batchSize);
      await Promise.all(
        slice.map(async (script) => {
          try {
            const gltf = await this.loader.loadAsync(script.modelFile);
            if (this.disposed) return;
            const controller = new RiggedCoimbatoreCharacter(
              script,
              gltf.scene,
              gltf.animations,
              this.shadowGeo,
              this.shadowMat,
              this.proxyGeo,
              this.proxyMat,
              castShadow,
            );
            this.group.add(controller.root);
            this.citizens.push(controller);
            this.interactProxies.push(controller.proxyMesh);
          } catch (err) {
            console.warn(`[CoimbatoreCitizenCrowd] Failed to load ${script.id}:`, err);
          }
        }),
      );
    }
  }

  public getCitizenById(id: string): RiggedCoimbatoreCharacter | undefined {
    return this.citizens.find((c) => c.script.id === id);
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    getCombatState?: (citizenId: string) => CombatantNpcState | undefined,
    tSec = 0,
  ): void {
    for (let i = 0; i < this.citizens.length; i++) {
      const c = this.citizens[i];
      c.update(dt, playerX, playerZ, getCombatState?.(c.script.id), tSec);
    }
  }

  public getStatusSummary(): { count: number; ids: string[] } {
    return {
      count: this.citizens.length,
      ids: this.citizens.map((c) => `${c.script.id}:${c.currentAction}`),
    };
  }

  public dispose(): void {
    this.disposed = true;
    for (const c of this.citizens) {
      this.group.remove(c.root);
      c.dispose();
    }
    this.citizens.length = 0;
    this.interactProxies.length = 0;
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.proxyGeo.dispose();
    this.proxyMat.dispose();
  }
}

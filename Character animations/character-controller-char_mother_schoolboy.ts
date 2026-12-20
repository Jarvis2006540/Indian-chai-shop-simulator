/**
 * Chai Empire 3D — Rigged Humanoid Character Controller Script
 * Target: char_mother_schoolboy
 * Compatible with Three.js GLTFLoader + AnimationMixer (Blender / Unity / Unreal / Godot .glb exports)
 *
 * Bone Hierarchy (20 Bones):
 *   - Root (root)
  - Hips (parent: Root)
  - Spine (parent: Hips)
  - Chest (parent: Spine)
  - Neck (parent: Chest)
  - Head (parent: Neck)
  - LeftShoulder (parent: Chest)
  - LeftUpperArm (parent: LeftShoulder)
  - LeftLowerArm (parent: LeftUpperArm)
  - LeftHand (parent: LeftLowerArm)
  - RightShoulder (parent: Chest)
  - RightUpperArm (parent: RightShoulder)
  - RightLowerArm (parent: RightUpperArm)
  - RightHand (parent: RightLowerArm)
  - LeftUpperLeg (parent: Hips)
  - LeftLowerLeg (parent: LeftUpperLeg)
  - LeftFoot (parent: LeftLowerLeg)
  - RightUpperLeg (parent: Hips)
  - RightLowerLeg (parent: RightUpperLeg)
  - RightFoot (parent: RightLowerLeg)
 *
 * Embedded Animation Clips: Idle, Walk, Wave, Talk, Pray, Sit
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type ActionName = 'Idle' | 'Walk' | 'Wave' | 'Talk' | 'Pray' | 'Sit';

export interface Waypoint {
  x: number;
  z: number;
  action: ActionName;
  dwellSeconds: number;
  facingY?: number;
}

export interface CharacterScript {
  id: string;
  label: string;
  role: string;
  walkSpeed: number;
  defaultAction: ActionName;
  waypoints: Waypoint[];
}

export const CHARACTER_SCRIPTS: CharacterScript[] = [
  {
    "id": "char_mother_schoolboy",
    "label": "Mother & Schoolboy Holding Hands",
    "role": "Family",
    "defaultAction": "Walk",
    "walkSpeed": 0.94,
    "startY": 0.14,
    "startYaw": -1.5707963267948966,
    "waypoints": [
      {
        "x": 14.2,
        "z": 17.6,
        "action": "Talk",
        "dwellSeconds": 3,
        "facingY": -1.5707963267948966
      },
      {
        "x": 2.5,
        "z": 17.65,
        "action": "Wave",
        "dwellSeconds": 2.8,
        "facingY": 3.141592653589793
      },
      {
        "x": 24.5,
        "z": 17.55,
        "action": "Idle",
        "dwellSeconds": 3,
        "facingY": -1.5707963267948966
      }
    ]
  }
];

export class RiggedCharacterController {
  public readonly root: THREE.Object3D;
  public readonly mixer: THREE.AnimationMixer;
  public readonly actions = new Map<ActionName, THREE.AnimationAction>();
  private currentAction: ActionName = 'Idle';
  private wpIndex = 0;
  private dwell = 1.5;

  constructor(
    public readonly script: CharacterScript,
    gltfScene: THREE.Object3D,
    clips: THREE.AnimationClip[],
  ) {
    this.root = gltfScene;
    this.mixer = new THREE.AnimationMixer(gltfScene);
    for (const clip of clips) {
      const name = clip.name as ActionName;
      this.actions.set(name, this.mixer.clipAction(clip));
    }
    const start = script.waypoints[0];
    if (start) {
      this.root.position.set(start.x, 0.14, start.z);
      if (start.facingY !== undefined) this.root.rotation.y = start.facingY;
    }
    this.play(script.defaultAction, 0);
  }

  public play(name: ActionName, fadeSeconds = 0.28): void {
    const next = this.actions.get(name);
    if (!next || (this.currentAction === name && next.isRunning())) return;
    const prev = this.actions.get(this.currentAction);
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(fadeSeconds).play();
    if (prev && prev !== next) prev.fadeOut(fadeSeconds);
    this.currentAction = name;
  }

  public update(dt: number): void {
    const wp = this.script.waypoints[this.wpIndex % this.script.waypoints.length];
    if (!wp) return;

    if (this.dwell > 0) {
      this.dwell -= dt;
      this.play(wp.action);
      if (this.dwell <= 0) {
        this.wpIndex = (this.wpIndex + 1) % this.script.waypoints.length;
      }
    } else {
      const dx = wp.x - this.root.position.x;
      const dz = wp.z - this.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08) {
        this.dwell = wp.dwellSeconds;
        this.play(wp.action);
      } else {
        const step = Math.min(dist, this.script.walkSpeed * dt);
        this.root.position.x += (dx / dist) * step;
        this.root.position.z += (dz / dist) * step;
        this.root.rotation.y = Math.atan2(dx, dz);
        this.play('Walk');
      }
    }
    this.mixer.update(dt);
  }
}

/** Quick loader helper for any exported Chai Empire character .glb */
export async function loadRiggedCharacter(
  url: string,
  characterId: string,
  scene: THREE.Scene,
): Promise<RiggedCharacterController> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  const script = CHARACTER_SCRIPTS.find((c) => c.id === characterId) ?? CHARACTER_SCRIPTS[0];
  scene.add(gltf.scene);
  return new RiggedCharacterController(script, gltf.scene, gltf.animations);
}

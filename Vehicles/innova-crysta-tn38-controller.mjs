/**
 * Coimbatore TN-38 Vehicle Controller Script
 * Vehicle: Toyota Innova Crysta (Highway MPV) — Plate: TN 38 TY 7007
 * Asset: ./innova-crysta-tn38.glb
 *
 * Usage in any Three.js web app:
 *   import { loadCoimbatoreVehicle } from './innova-crysta-tn38-controller.mjs';
 *   const rig = await loadCoimbatoreVehicle('./innova-crysta-tn38.glb', scene);
 *   rig.toggleDoors(); // Plays embedded 'DoorsOpenClose' AnimationClip
 *   // Inside your animation loop:
 *   rig.update(dt, { speedMetersPerSec: 8, steerRad: 0.2 });
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const VEHICLE_META = {
  "id": "innova-crysta",
  "name": "Toyota Innova Crysta",
  "category": "Highway MPV",
  "plateNumber": "TN 38 TY 7007",
  "glbFile": "innova-crysta-tn38.glb",
  "dimensions": {
    "length": 4.73,
    "width": 1.83,
    "height": 1.79
  },
  "maxSteerRad": 0.48,
  "wheels": [
    {
      "id": "fl",
      "radius": 0.34,
      "steerable": true
    },
    {
      "id": "fr",
      "radius": 0.34,
      "steerable": true
    },
    {
      "id": "rl",
      "radius": 0.34,
      "steerable": false
    },
    {
      "id": "rr",
      "radius": 0.34,
      "steerable": false
    }
  ]
};

export async function loadCoimbatoreVehicle(glbUrl = './innova-crysta-tn38.glb', parentScene = null) {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(glbUrl);
  const root = gltf.scene;

  if (parentScene) {
    parentScene.add(root);
  }

  const mixer = new THREE.AnimationMixer(root);
  const doorClip =
    THREE.AnimationClip.findByName(gltf.animations, 'DoorsOpenClose') || gltf.animations[0] || null;
  const doorAction = doorClip ? mixer.clipAction(doorClip) : null;
  if (doorAction) {
    doorAction.setLoop(THREE.LoopOnce, 1);
    doorAction.clampWhenFinished = true;
  }

  const wheelBindings = VEHICLE_META.wheels.map((w) => ({
    ...w,
    pivot: root.getObjectByName(`WheelPivot_${w.id}`) || null,
    spin: root.getObjectByName(`Wheel_${w.id}`) || null,
  }));

  let doorsOpen = false;
  let wheelSpinAngle = 0;

  function setDoorsOpen(open) {
    doorsOpen = Boolean(open);
    if (!doorAction) return;
    doorAction.paused = false;
    doorAction.enabled = true;
    doorAction.timeScale = doorsOpen ? 1 : -1;
    if (doorsOpen && doorAction.time === 0) {
      doorAction.reset();
    } else if (!doorsOpen && doorAction.time === 0 && doorClip) {
      doorAction.time = doorClip.duration;
    }
    doorAction.play();
  }

  function toggleDoors() {
    setDoorsOpen(!doorsOpen);
    return doorsOpen;
  }

  function update(dt, driveState = { speedMetersPerSec: 0, steerRad: 0 }) {
    mixer.update(dt);

    const speed = driveState.speedMetersPerSec || 0;
    const steer = THREE.MathUtils.clamp(
      driveState.steerRad || 0,
      -VEHICLE_META.maxSteerRad,
      VEHICLE_META.maxSteerRad
    );

    for (const w of wheelBindings) {
      if (w.steerable && w.pivot) {
        w.pivot.rotation.y = steer;
      }
      if (w.spin) {
        wheelSpinAngle += (speed / Math.max(0.15, w.radius)) * dt;
        w.spin.rotation.x = wheelSpinAngle;
      }
    }
  }

  function bindKeyboardShortcut(targetWindow = window) {
    const onKeyDown = (event) => {
      if (event.code === 'KeyO') {
        toggleDoors();
      }
    };
    targetWindow.addEventListener('keydown', onKeyDown);
    return () => targetWindow.removeEventListener('keydown', onKeyDown);
  }

  return {
    gltf,
    root,
    mixer,
    doorClip,
    doorAction,
    wheelBindings,
    get doorsOpen() {
      return doorsOpen;
    },
    setDoorsOpen,
    toggleDoors,
    update,
    bindKeyboardShortcut,
  };
}

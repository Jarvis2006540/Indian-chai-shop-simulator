/**
 * Coimbatore TN-38 Vehicle Controller Script
 * Vehicle: Coimbatore Town Bus (TN-38 City Transit) — Plate: TN 38 AB 4022
 * Asset: ./town-bus-tn38.glb
 *
 * Usage in any Three.js web app:
 *   import { loadCoimbatoreVehicle } from './town-bus-tn38-controller.mjs';
 *   const rig = await loadCoimbatoreVehicle('./town-bus-tn38.glb', scene);
 *   rig.toggleDoors(); // Plays embedded 'DoorsOpenClose' AnimationClip
 *   // Inside your animation loop:
 *   rig.update(dt, { speedMetersPerSec: 8, steerRad: 0.2 });
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const VEHICLE_META = {
  "id": "town-bus",
  "name": "Coimbatore Town Bus",
  "category": "TN-38 City Transit",
  "plateNumber": "TN 38 AB 4022",
  "glbFile": "town-bus-tn38.glb",
  "dimensions": {
    "length": 8.4,
    "width": 2.42,
    "height": 3.18
  },
  "maxSteerRad": 0.43,
  "wheels": [
    {
      "id": "fl",
      "radius": 0.48,
      "steerable": true
    },
    {
      "id": "fr",
      "radius": 0.48,
      "steerable": true
    },
    {
      "id": "rl",
      "radius": 0.48,
      "steerable": false
    },
    {
      "id": "rr",
      "radius": 0.48,
      "steerable": false
    }
  ]
};

export async function loadCoimbatoreVehicle(glbUrl = './town-bus-tn38.glb', parentScene = null) {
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

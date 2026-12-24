/**
 * Coimbatore TN-38 Vehicle Controller Script
 * Vehicle: Mahindra Bolero (Utility Cruiser) — Plate: TN 38 BL 8008
 * Asset: ./mahindra-bolero-tn38.glb
 *
 * Usage in any Three.js web app:
 *   import { loadCoimbatoreVehicle } from './mahindra-bolero-tn38-controller.mjs';
 *   const rig = await loadCoimbatoreVehicle('./mahindra-bolero-tn38.glb', scene);
 *   rig.toggleDoors(); // Plays embedded 'DoorsOpenClose' AnimationClip
 *   // Inside your animation loop:
 *   rig.update(dt, { speedMetersPerSec: 8, steerRad: 0.2 });
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const VEHICLE_META = {
  "id": "mahindra-bolero",
  "name": "Mahindra Bolero",
  "category": "Utility Cruiser",
  "plateNumber": "TN 38 BL 8008",
  "glbFile": "mahindra-bolero-tn38.glb",
  "dimensions": {
    "length": 3.99,
    "width": 1.74,
    "height": 1.88
  },
  "maxSteerRad": 0.47,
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

export async function loadCoimbatoreVehicle(glbUrl = './mahindra-bolero-tn38.glb', parentScene = null) {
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

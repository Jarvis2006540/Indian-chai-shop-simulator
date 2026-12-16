import * as THREE from 'three';
import type { DrivableVehicleState, DrivableVehicleSystem, VehicleKind } from '../core/vehicles';
import {
  poseSeatedDriverCharacter,
  VEHICLE_MODEL_FORWARD_YAW,
  type CharacterModelKey,
  type ModelKey,
  type RealAssetLibrary,
  type RealCharacterInstance,
} from './assetLoader';
import type { ProceduralTextureSet } from './textures';

interface VehicleVisualUnit {
  id: string;
  kind: VehicleKind;
  root: THREE.Group;
  tiltGroup: THREE.Group;
  fallbackBody: THREE.Group;
  realVehicleLoaded: boolean;
  driverMount: THREE.Group;
  driverChar: RealCharacterInstance | null;
  driverCharRequested: boolean;
  driverFallback: THREE.Group;
  proxyMesh: THREE.Mesh;
  highlightRing: THREE.Mesh;
}

export class DrivableVehicleVisuals {
  public readonly group = new THREE.Group();
  public readonly interactProxies: THREE.Mesh[] = [];

  private readonly units = new Map<string, VehicleVisualUnit>();
  private readonly assets: RealAssetLibrary;
  private readonly textures: ProceduralTextureSet;
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly assetUnsubs: (() => void)[] = [];

  constructor(parent: THREE.Group, textures: ProceduralTextureSet, assets: RealAssetLibrary) {
    this.textures = textures;
    this.assets = assets;
    this.group.name = 'DrivableVehiclesLayer';
    parent.add(this.group);
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private whenReady(key: ModelKey, cb: () => void): void {
    if (this.assets.isLoaded(key)) {
      cb();
      return;
    }
    const unsub = this.assets.onModelReady((k) => {
      if (k === key) {
        cb();
        unsub();
      }
    });
    this.assetUnsubs.push(unsub);
    this.assets.loadModel(key);
  }

  private createFallbackBody(kind: VehicleKind, colorHex: number): THREE.Group {
    const g = new THREE.Group();
    const paintMat = this.tm(new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.36, metalness: 0.3 }));
    const darkMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.8 }));

    if (kind === 'auto') {
      const body = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.18, 0.6, 2.0)), paintMat);
      body.position.y = 0.55;
      const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.14, 0.55, 1.5)), darkMat);
      roof.position.set(0, 1.25, -0.1);
      g.add(body, roof);
    } else {
      const body = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.4, 0.5, 1.45)), paintMat);
      body.position.y = 0.5;
      g.add(body);
    }
    return g;
  }

  private createDriverFallback(): THREE.Group {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(0.32, 0.42, 0.2)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x355f73, roughness: 0.75 })),
    );
    torso.position.set(0, 0.84, 0.1);
    const head = new THREE.Mesh(
      this.tg(new THREE.SphereGeometry(0.11, 8, 8)),
      this.tm(new THREE.MeshStandardMaterial({ color: 0x9b6440, roughness: 0.72 })),
    );
    head.position.set(0, 1.18, 0.12);
    g.add(torso, head);
    return g;
  }

  private createVehicleUnit(v: DrivableVehicleState): VehicleVisualUnit {
    const root = new THREE.Group();
    const tiltGroup = new THREE.Group();
    root.add(tiltGroup);

    const shadow = new THREE.Mesh(
      this.tg(new THREE.CircleGeometry(v.kind === 'auto' ? 1.15 : 0.75, 18)),
      this.tm(
        new THREE.MeshBasicMaterial({
          map: this.textures.contactShadowAlpha,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        }),
      ),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.014;
    root.add(shadow);

    const fallbackBody = this.createFallbackBody(v.kind, v.bodyColorHex);
    tiltGroup.add(fallbackBody);

    const driverMount = new THREE.Group();
    const driverFallback = this.createDriverFallback();
    driverMount.add(driverFallback);
    tiltGroup.add(driverMount);

    const proxy = new THREE.Mesh(
      this.tg(
        new THREE.BoxGeometry(
          v.kind === 'auto' ? 1.45 : 0.85,
          v.kind === 'auto' ? 1.75 : 1.25,
          v.kind === 'auto' ? 2.55 : 1.95,
        ),
      ),
      this.tm(new THREE.MeshBasicMaterial({ visible: false })),
    );
    proxy.position.y = v.kind === 'auto' ? 0.88 : 0.65;
    proxy.userData.interactKey = `vehicle:${v.id}`;
    proxy.userData.vehicleId = v.id;
    tiltGroup.add(proxy);
    this.interactProxies.push(proxy);

    const ring = new THREE.Mesh(
      this.tg(new THREE.RingGeometry(v.kind === 'auto' ? 1.22 : 0.85, v.kind === 'auto' ? 1.42 : 1.02, 28)),
      this.tm(
        new THREE.MeshBasicMaterial({
          color: 0xf4b956,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    root.add(ring);

    this.group.add(root);

    const unit: VehicleVisualUnit = {
      id: v.id,
      kind: v.kind,
      root,
      tiltGroup,
      fallbackBody,
      realVehicleLoaded: false,
      driverMount,
      driverChar: null,
      driverCharRequested: false,
      driverFallback,
      proxyMesh: proxy,
      highlightRing: ring,
    };

    const modelKey: ModelKey =
      v.kind === 'auto' ? 'autorikshaw' : v.kind === 'cycle' ? 'cycle_bike' : 'scooter_vespa';
    const targetHeight = v.kind === 'auto' ? 1.74 : v.kind === 'cycle' ? 1.08 : 1.1;

    this.whenReady(modelKey, () => {
      const realVeh = this.assets.instantiateStaticModel(modelKey, {
        targetHeight,
        rotationY: VEHICLE_MODEL_FORWARD_YAW[modelKey],
        castShadow: true,
        receiveShadow: true,
      });
      if (realVeh) {
        fallbackBody.visible = false;
        tiltGroup.add(realVeh);
        unit.realVehicleLoaded = true;
      }
    });

    return unit;
  }

  public sync(
    sys: DrivableVehicleSystem,
    focusedVehicleId: string | null,
    isFirstPersonDriving: boolean,
    tSec: number,
  ): void {
    const vehicles = sys.getAllVehicles();
    for (const v of vehicles) {
      let unit = this.units.get(v.id);
      if (!unit) {
        unit = this.createVehicleUnit(v);
        this.units.set(v.id, unit);
      }

      unit.root.position.set(v.x, v.y, v.z);
      unit.root.rotation.y = v.yaw;
      unit.tiltGroup.rotation.z = v.leanAngle;

      // Subtle engine vibration / suspension bounce when moving
      const vib = Math.abs(v.speed) > 0.2 ? Math.sin(tSec * 28) * 0.008 : 0;
      unit.tiltGroup.position.y = vib;

      // Show seated driver when NPC drives OR when player drives in 3rd-person chase camera
      const showDriver = v.hasNpcDriver || (v.occupiedByPlayer && !isFirstPersonDriving);
      unit.driverMount.visible = showDriver;
      unit.proxyMesh.visible = !v.occupiedByPlayer;

      if (showDriver && !unit.driverChar && !unit.driverCharRequested) {
        unit.driverCharRequested = true;
        const charKey: CharacterModelKey = (v.occupiedByPlayer
          ? 'man_kurta'
          : v.npcDriverModel) as CharacterModelKey;
        const seatSpec =
          v.kind === 'auto'
            ? { height: 1.64, y: -0.27, z: 0.14 }
            : v.kind === 'cycle'
              ? { height: 1.64, y: 0.08, z: -0.35 }
              : { height: 1.66, y: -0.07, z: -0.26 };

        this.whenReady(charKey, () => {
          const inst = this.assets.instantiateCharacter(charKey, seatSpec.height, true);
          if (inst) {
            inst.root.position.set(0, seatSpec.y, seatSpec.z);
            poseSeatedDriverCharacter(inst, v.kind);
            unit!.driverFallback.visible = false;
            unit!.driverMount.add(inst.root);
            unit!.driverChar = inst;
          }
        });
      }

      if (showDriver && unit.driverChar && v.kind === 'cycle') {
        poseSeatedDriverCharacter(unit.driverChar, 'cycle', { pedalPhase: v.pedalPhase, tSec });
      }

      const isFocused = focusedVehicleId === v.id && !v.occupiedByPlayer;
      (unit.highlightRing.material as THREE.MeshBasicMaterial).opacity = isFocused ? 0.78 : 0;
    }
  }

  public dispose(): void {
    for (const u of this.assetUnsubs) u();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
  }
}

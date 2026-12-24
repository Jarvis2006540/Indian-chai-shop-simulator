import * as THREE from 'three';
import { localToWorldBox } from '../core/civicFacilities';
import type { AabbCollider } from '../core/playerController';
import {
  KAVERI_AISLE_LX,
  KAVERI_THEATRE_SPEC,
  THEATRE_MOVIES,
  THEATRE_SEAT_LAYOUT,
  THEATRE_TOTAL_SEATS,
  type CinemaLightZones,
  type CinemaPlaybackState,
  type TheatreSnapshot,
} from '../core/theatreSystem';
import { getIndoorRoleNpcsForTheatre } from '../core/buildingInteriorNpcs';
import {
  RoleBadgeCache,
  spawnIndoorRoleNpcCluster,
  updateIndoorRoleNpcActors,
  type IndoorRoleNpcActor,
} from './indoorNpcVisuals';
import {
  animateArticulatedHuman,
  createArticulatedHuman,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';
import type { RealAssetLibrary } from './assetLoader';
import {
  KaveriBannerManager,
  type BannerSummary,
} from './theatreBannerRenderer';

interface AnimatedDoorPair {
  leftPivot: THREE.Object3D;
  rightPivot: THREE.Object3D;
}

export class KaveriTheatreVisuals {
  public readonly group = new THREE.Group();
  public readonly interactProxies: THREE.Mesh[] = [];

  private readonly assets: RealAssetLibrary;
  private readonly assetUnsubs: (() => void)[] = [];
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];
  private readonly bannerManager: KaveriBannerManager;

  private readonly frontDoors: AnimatedDoorPair[] = [];
  private readonly interiorOpenDoors: AnimatedDoorPair[] = [];
  private doorsOpen = false;
  private doorAngle = 0;
  private readonly doorColliders: AabbCollider[];

  private housefullCanvas!: HTMLCanvasElement;
  private housefullTex!: THREE.CanvasTexture;
  private lastHousefullSig = '';
  private lastMovieId = '';

  // Auditorium Multi-Zone Lights
  private readonly stageSpots: THREE.PointLight[] = [];
  private readonly orchestraLights: THREE.PointLight[] = [];
  private readonly balconyLights: THREE.PointLight[] = [];
  private screenGlowLight!: THREE.PointLight;
  private cinemaLightZones: CinemaLightZones = {
    stageSpot: 0.65,
    screenGlow: 0.85,
    orchestraHouse: 0.32,
    balconyHouse: 0.45,
  };
  private cinemaDimmedLights = true;

  // Audience silhouettes + booked seat highlight + queue NPCs
  private seatAudienceBodyInst!: THREE.InstancedMesh;
  private seatAudienceInst!: THREE.InstancedMesh;
  private assignedSeatGroup!: THREE.Group;
  private assignedSeatRing!: THREE.Mesh;
  private assignedSeatBeacon!: THREE.Mesh;
  private readonly queueNpcs: { rig: ArticulatedHumanInstance; x: number; z: number; seed: number }[] = [];
  private readonly theatreWorkers: IndoorRoleNpcActor[] = [];
  private readonly roleBadges = new RoleBadgeCache();

  // Screen & Video/Demo playback state
  private cinemaScreenMesh: THREE.Mesh | null = null;
  private demoCanvas!: HTMLCanvasElement;
  private demoCtx!: CanvasRenderingContext2D;
  private demoTex!: THREE.CanvasTexture;
  private demoScreenMat!: THREE.MeshBasicMaterial;
  private demoElapsed = 0;

  private videoEl: HTMLVideoElement | null = null;
  private videoTex: THREE.VideoTexture | null = null;
  private videoScreenMat: THREE.MeshBasicMaterial | null = null;

  private cinemaSourceKind: 'demo' | 'video' = 'video';
  private cinemaPlaying = false;
  private cinemaTitle = THEATRE_MOVIES[0].title;
  private currentVideoUrl = THEATRE_MOVIES[0].videoUrl;
  private customVideoOverride = false;
  private theatreAudioUnlocked = false;
  private audioMuted = true;
  private disposed = false;

  constructor(parent: THREE.Group, assets: RealAssetLibrary, isLowPower = false) {
    this.assets = assets;
    this.bannerManager = new KaveriBannerManager(isLowPower ? 2 : 8);
    this.group.name = 'KaveriCinemas4K';
    parent.add(this.group);

    const spec = KAVERI_THEATRE_SPEC;
    const theatreRoot = new THREE.Group();
    theatreRoot.position.set(spec.centerX, 0, spec.centerZ);
    theatreRoot.rotation.y = spec.facingYaw; // Math.PI (+Z front faces Grand Ave north -Z world)
    this.group.add(theatreRoot);

    this.doorColliders = [
      localToWorldBox(spec.centerX, spec.centerZ, spec.facingYaw, -7.65, -5.55, 10.65, 10.95, {
        minY: 0.4,
        maxY: 3.2,
      }),
      localToWorldBox(spec.centerX, spec.centerZ, spec.facingYaw, -3.85, -1.75, 10.65, 10.95, {
        minY: 0.4,
        maxY: 3.2,
      }),
    ];

    // === 1. DEMO CANVAS REEL + HTML5 VIDEO TEXTURE FOR CINEMA SCREEN ===
    this.demoCanvas = document.createElement('canvas');
    this.demoCanvas.width = 1024;
    this.demoCanvas.height = 460;
    this.demoCtx = this.demoCanvas.getContext('2d')!;
    this.drawDemoFrame(0);
    this.demoTex = new THREE.CanvasTexture(this.demoCanvas);
    this.demoTex.colorSpace = THREE.SRGBColorSpace;
    this.disposableTexs.push(this.demoTex);
    this.demoScreenMat = this.tm(
      new THREE.MeshBasicMaterial({
        map: this.demoTex,
        toneMapped: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );

    this.videoEl = document.createElement('video');
    this.videoEl.crossOrigin = 'anonymous';
    this.videoEl.loop = true;
    this.videoEl.playsInline = true;
    this.videoEl.muted = true;
    this.videoEl.preload = 'metadata';
    this.videoEl.src = THEATRE_MOVIES[0].videoUrl;
    this.currentVideoUrl = THEATRE_MOVIES[0].videoUrl;

    this.videoTex = new THREE.VideoTexture(this.videoEl);
    this.videoTex.colorSpace = THREE.SRGBColorSpace;
    this.videoTex.minFilter = THREE.LinearFilter;
    this.videoTex.magFilter = THREE.LinearFilter;
    this.disposableTexs.push(this.videoTex);
    this.videoScreenMat = this.tm(
      new THREE.MeshBasicMaterial({
        map: this.videoTex,
        toneMapped: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );

    // === 2. MULTI-ZONE LIGHTING (Stage Spots, Screen Glow, Orchestra Wash, Balcony & Foyer) ===
    const spotL = new THREE.PointLight(0xfbbf24, 1.4, 16, 1.5);
    spotL.position.set(-6.0, 6.1, -12.6);
    const spotR = new THREE.PointLight(0xfbbf24, 1.4, 16, 1.5);
    spotR.position.set(1.5, 6.1, -12.6);
    this.stageSpots.push(spotL, spotR);

    this.screenGlowLight = new THREE.PointLight(0x88c8ff, isLowPower ? 1.2 : 2.3, 24, 1.4);
    this.screenGlowLight.position.set(KAVERI_AISLE_LX, 4.1, -12.0);

    const orchLight = new THREE.PointLight(0xffcf88, isLowPower ? 0.5 : 0.9, 18, 1.6);
    orchLight.position.set(KAVERI_AISLE_LX, 4.0, -3.2);
    this.orchestraLights.push(orchLight);

    const balcLight = new THREE.PointLight(0xffcb77, isLowPower ? 0.7 : 1.3, 18, 1.5);
    balcLight.position.set(-1.5, 7.6, 5.2);
    const foyerLight = new THREE.PointLight(0xffe4b8, isLowPower ? 0.9 : 1.5, 16, 1.5);
    foyerLight.position.set(0.0, 3.6, 8.2);
    const stairLight = new THREE.PointLight(0xffe4b8, isLowPower ? 0.8 : 1.4, 14, 1.5);
    stairLight.position.set(9.6, 5.2, 3.2);
    this.balconyLights.push(balcLight, foyerLight, stairLight);

    theatreRoot.add(spotL, spotR, this.screenGlowLight, orchLight, balcLight, foyerLight, stairLight);
    this.syncZoneLights();

    // === 3. BOX OFFICE STATUS BOARD, QUEUE CITIZENS & INTERACTION PROXIES ===
    this.housefullCanvas = document.createElement('canvas');
    this.housefullCanvas.width = 512;
    this.housefullCanvas.height = 160;
    this.housefullTex = new THREE.CanvasTexture(this.housefullCanvas);
    this.housefullTex.colorSpace = THREE.SRGBColorSpace;
    this.disposableTexs.push(this.housefullTex);

    const ticketBoard = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(2.8, 0.88)),
      this.tm(new THREE.MeshBasicMaterial({ map: this.housefullTex })),
    );
    ticketBoard.position.set(5.1, 3.05, 10.98);
    theatreRoot.add(ticketBoard);

    const proxyMat = this.tm(new THREE.MeshBasicMaterial({ visible: false }));
    const doorProxy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(6.4, 2.8, 1.8)), proxyMat);
    doorProxy.position.set(-4.7, 1.6, 10.85);
    doorProxy.userData.interactKey = 'theatredoor:main';
    theatreRoot.add(doorProxy);
    this.interactProxies.push(doorProxy);

    const ticketProxy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.4, 2.5, 2.2)), proxyMat);
    ticketProxy.position.set(5.1, 1.6, 11.4);
    ticketProxy.userData.interactKey = 'ticket_counter:kaveri';
    theatreRoot.add(ticketProxy);
    this.interactProxies.push(ticketProxy);

    const projPcProxy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.4, 1.8, 2.0)), proxyMat);
    projPcProxy.position.set(-2.2, 5.55, 8.6);
    projPcProxy.userData.interactKey = 'win10pc:theatre_kaveri_4k:Kaveri Cinemas 4K:Projection Control PC:theatre';
    theatreRoot.add(projPcProxy);
    this.interactProxies.push(projPcProxy);

    spawnIndoorRoleNpcCluster(
      theatreRoot,
      spec.centerX,
      spec.centerZ,
      spec.facingYaw,
      getIndoorRoleNpcsForTheatre(),
      this.roleBadges,
      this.theatreWorkers,
    );

    // Waiting Ticket Queue Line along GLB Ticket_Queue_Railings (lx = 3.6..6.8, lz = 11.0..13.5)
    const queueColors = [0x2563eb, 0xd97706, 0x059669];
    const queuePositions = [
      [4.12, 11.9],
      [5.22, 12.4],
      [6.25, 12.1],
    ] as const;
    for (let qi = 0; qi < queuePositions.length; qi++) {
      const [qx, qz] = queuePositions[qi];
      const rig = createArticulatedHuman({
        targetHeight: 1.66 + (qi % 2) * 0.04,
        shirtColor: queueColors[qi],
        skinColor: qi === 1 ? 0xc88d65 : 0xa56c4a,
        seed: 700 + qi,
      });
      rig.root.position.set(qx, 0.45, qz);
      rig.root.rotation.y = Math.PI; // facing ticket booth window (-Z local)
      theatreRoot.add(rig.root);
      this.queueNpcs.push({ rig, x: qx, z: qz, seed: 70 + qi * 11 });
    }

    // === 4. AUDIENCE SILHOUETTES (170 GLB SEATS) + GLOWING BOOKED SEAT BEACON + AISLE SIT PROXIES ===
    const audHeadMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x1e1824, roughness: 0.85 }));
    const audBodyMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x263246, roughness: 0.82 }));
    this.seatAudienceBodyInst = new THREE.InstancedMesh(
      this.tg(new THREE.CylinderGeometry(0.175, 0.155, 0.44, 7)),
      audBodyMat,
      THEATRE_TOTAL_SEATS,
    );
    this.seatAudienceInst = new THREE.InstancedMesh(
      this.tg(new THREE.SphereGeometry(0.135, 7, 7)),
      audHeadMat,
      THEATRE_TOTAL_SEATS,
    );
    const dummy = new THREE.Object3D();
    for (const s of THEATRE_SEAT_LAYOUT) {
      dummy.position.set(s.lx, s.ly + 0.54, s.lz + 0.02);
      dummy.updateMatrix();
      this.seatAudienceBodyInst.setMatrixAt(s.index, dummy.matrix);
      dummy.position.set(s.lx, s.ly + 0.87, s.lz + 0.02);
      dummy.updateMatrix();
      this.seatAudienceInst.setMatrixAt(s.index, dummy.matrix);
    }
    this.seatAudienceBodyInst.instanceMatrix.needsUpdate = true;
    this.seatAudienceBodyInst.count = 128;
    this.seatAudienceInst.instanceMatrix.needsUpdate = true;
    this.seatAudienceInst.count = 128;
    theatreRoot.add(this.seatAudienceBodyInst, this.seatAudienceInst);

    this.assignedSeatGroup = new THREE.Group();
    this.assignedSeatGroup.visible = false;
    this.assignedSeatRing = new THREE.Mesh(
      this.tg(new THREE.RingGeometry(0.28, 0.42, 20)),
      this.tm(
        new THREE.MeshBasicMaterial({
          color: 0x22c55e,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    this.assignedSeatRing.rotation.x = -Math.PI / 2;
    this.assignedSeatRing.position.y = 0.06;
    this.assignedSeatBeacon = new THREE.Mesh(
      this.tg(new THREE.CylinderGeometry(0.06, 0.22, 1.4, 12, 1, true)),
      this.tm(
        new THREE.MeshBasicMaterial({
          color: 0x4ade80,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    this.assignedSeatBeacon.position.y = 0.95;
    this.assignedSeatGroup.add(this.assignedSeatRing, this.assignedSeatBeacon);
    this.group.add(this.assignedSeatGroup);

    // Interactive "Sit & Watch Movie [E]" tier proxies reachable from central aisle (lx = -2.25)
    for (const [tierKey, px, py, pz] of [
      ['stall', KAVERI_AISLE_LX, 1.0, -7.23],
      ['circle', KAVERI_AISLE_LX, 1.35, -0.51],
      ['balcony', KAVERI_AISLE_LX, 5.05, 1.44],
    ] as const) {
      const sitProxy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.1, 1.5, 2.8)), proxyMat);
      sitProxy.position.set(px, py, pz);
      sitProxy.userData.interactKey = `theatresit:${tierKey}`;
      theatreRoot.add(sitProxy);
      this.interactProxies.push(sitProxy);
    }

    // === 5. MOUNT AUTHENTIC KAVERI CINEMAS 1m GLB + WIRE SCREEN, BANNERS & DOORS ===
    this.whenReady('kaveri_theatre', () => {
      if (this.disposed) return;
      const glbModel = this.assets.instantiateWalkableBuildingModel('kaveri_theatre', {
        compoundScaleX: 0.88,
        compoundScaleZ: 0.78,
        buildingHalfX: 12.0,
        buildingFrontZ: 14.2,
        compoundHalfX: 18.0,
        compoundHalfZ: 19.0,
        castShadow: !isLowPower,
        receiveShadow: true,
      });
      if (!glbModel) return;
      theatreRoot.add(glbModel);
      this.bindKaveriGlbFeatures(glbModel);
    });
  }

  private whenReady(key: 'kaveri_theatre', cb: () => void): void {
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

  private bindKaveriGlbFeatures(glbModel: THREE.Group): void {
    glbModel.updateMatrixWorld(true);

    // 1. Bind Screen Mesh (`Cinema_Movie_Screen`)
    const screenObj = glbModel.getObjectByName('Cinema_Movie_Screen');
    if (screenObj && (screenObj as THREE.Mesh).isMesh) {
      this.cinemaScreenMesh = screenObj as THREE.Mesh;
      this.applyCurrentScreenMaterial();
    }

    // 2. Bind Rooftop Flex Banner (`Top_Flex_Banner_Sheet`), Facade Nameplate (`Kaveri_Cinemas_Parapet_Nameplate`)
    //    and the 2 Portico Posters (`Exterior_Portico_Posters_Signage`)
    const topFlex = glbModel.getObjectByName('Top_Flex_Banner_Sheet') as THREE.Mesh | undefined;
    if (topFlex?.isMesh) {
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 });
      topFlex.material = mat;
      this.bannerManager.registerSlot({
        id: 'flex',
        label: 'Roof Steel-Rod Flex Banner',
        kind: 'flex',
        mesh: topFlex,
        material: mat,
        defaultTitle: THEATRE_MOVIES[0].title,
        defaultSubtitle: `${THEATRE_MOVIES[0].tamilTag} · ${THEATRE_MOVIES[0].durationLabel}`,
        defaultBg: '#580a16',
        defaultFg: '#fde047',
        defaultAccent: '#991b1b',
        mode: 'text',
        title: THEATRE_MOVIES[0].title,
        subtitle: `${THEATRE_MOVIES[0].tamilTag} · ${THEATRE_MOVIES[0].durationLabel}`,
        bgHex: '#580a16',
        fgHex: '#fde047',
        accentHex: '#991b1b',
      });
    }

    const nameplate = glbModel.getObjectByName('Kaveri_Cinemas_Parapet_Nameplate') as
      | THREE.Mesh
      | undefined;
    if (nameplate?.isMesh) {
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.15 });
      nameplate.material = mat;
      this.bannerManager.registerSlot({
        id: 'main',
        label: 'Parapet Nameplate',
        kind: 'sign',
        mesh: nameplate,
        material: mat,
        defaultTitle: 'KAVERI CINEMAS · 4K LASER',
        defaultSubtitle: 'DOLBY ATMOS · KOVAI NAGAR',
        defaultBg: '#1c0b10',
        defaultFg: '#fde047',
        defaultAccent: '#d97706',
        mode: 'text',
        title: 'KAVERI CINEMAS · 4K LASER',
        subtitle: 'DOLBY ATMOS · KOVAI NAGAR',
        bgHex: '#1c0b10',
        fgHex: '#fde047',
        accentHex: '#d97706',
      });
    }

    const portico = glbModel.getObjectByName('Exterior_Portico_Posters_Signage');
    if (portico) {
      const box = new THREE.Box3();
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      const posterCandidates: { mesh: THREE.Mesh; cx: number }[] = [];
      portico.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (!m.isMesh || m.name === 'Kaveri_Cinemas_Parapet_Nameplate') return;
        box.setFromObject(m);
        box.getSize(size);
        box.getCenter(center);
        // Inner poster display sheets measure ~4.02m × 3.38m × 0.04m at z ~ 11.04
        if (size.x > 3.6 && size.x < 4.15 && size.y > 3.0 && size.y < 3.5 && size.z < 0.08) {
          posterCandidates.push({ mesh: m, cx: center.x });
        }
      });
      posterCandidates.sort((a, b) => a.cx - b.cx);
      posterCandidates.slice(0, 2).forEach((cand, idx) => {
        const mov = THEATRE_MOVIES[idx % THEATRE_MOVIES.length];
        const id = `poster_${idx + 1}`;
        const mat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.06 });
        cand.mesh.material = mat;
        this.bannerManager.registerSlot({
          id,
          label: idx === 0 ? 'Left Portico Poster' : 'Right Portico Poster',
          kind: 'poster',
          mesh: cand.mesh,
          material: mat,
          defaultTitle: mov.title,
          defaultSubtitle: mov.tamilTag,
          defaultBg: idx === 0 ? '#580a16' : '#0f172a',
          defaultFg: '#fde047',
          defaultAccent: idx === 0 ? '#991b1b' : '#1d4ed8',
          mode: 'text',
          title: mov.title,
          subtitle: mov.tamilTag,
          bgHex: idx === 0 ? '#580a16' : '#0f172a',
          fgHex: '#fde047',
          accentHex: idx === 0 ? '#991b1b' : '#1d4ed8',
        });
        this.bannerManager.setDefaultImageIfUnedited(id, mov.bannerUrl, mov.title);
      });
    }

    this.bannerManager.restoreSaved();

    // 2b. Lower F2 Balcony Front Glass & Top Handrail so Balcony Rows J-L have an unobstructed view of the screen
    const invGlbMat = new THREE.Matrix4().copy(glbModel.matrixWorld).invert();
    const localBox = new THREE.Box3();
    const localSize = new THREE.Vector3();
    const localCenter = new THREE.Vector3();
    let loweredGlassTopY: number | null = null;
    let balconyRailBarMesh: { mesh: THREE.Mesh; centerY: number; height: number } | null = null;

    glbModel.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh || !m.geometry) return;
      m.geometry.computeBoundingBox();
      if (!m.geometry.boundingBox) return;
      localBox.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld).applyMatrix4(invGlbMat);
      localBox.getSize(localSize);
      localBox.getCenter(localCenter);

      if (localSize.x > 14 && localSize.z < 0.25 && localCenter.z > -0.5 && localCenter.z < 1.2) {
        if (localSize.y > 0.35 && localCenter.y > 4.6 && localCenter.y < 5.5) {
          const glassScale = 0.42;
          const oldBottomY = localBox.min.y;
          const newHeight = localSize.y * glassScale;
          m.scale.y *= glassScale;
          m.position.y += oldBottomY + newHeight * 0.5 - localCenter.y;
          m.updateMatrixWorld(true);
          loweredGlassTopY = oldBottomY + newHeight;
        } else if (localSize.y <= 0.2 && localCenter.y > 5.2 && localCenter.y < 5.8) {
          balconyRailBarMesh = { mesh: m, centerY: localCenter.y, height: localSize.y };
        }
      }
    });
    if (balconyRailBarMesh !== null && loweredGlassTopY !== null) {
      const bar = balconyRailBarMesh as { mesh: THREE.Mesh; centerY: number; height: number };
      bar.mesh.position.y += loweredGlassTopY + bar.height * 0.5 - bar.centerY;
      bar.mesh.updateMatrixWorld(true);
    }

    // 3. Collect animated Front Entrance Double Doors & prop open interior Auditorium/Balcony doors
    const frontPairs = new Map<string, Partial<AnimatedDoorPair>>();
    const interiorPairs = new Map<string, Partial<AnimatedDoorPair>>();
    glbModel.traverse((obj) => {
      if (!obj.name) return;
      const mFront = /^Door_Pivot_(KC_Front_F1_Door_\d+)_(L|R)$/i.exec(obj.name);
      if (mFront) {
        const entry = frontPairs.get(mFront[1]) ?? {};
        if (mFront[2].toUpperCase() === 'L') entry.leftPivot = obj;
        else entry.rightPivot = obj;
        frontPairs.set(mFront[1], entry);
        return;
      }
      const mInt = /^Door_Pivot_(KC_(?:Auditorium_Entry_Wall|Balcony_WestEntry|Balcony_EastEntry)_Door_\d+)_(L|R)$/i.exec(
        obj.name,
      );
      if (mInt) {
        const entry = interiorPairs.get(mInt[1]) ?? {};
        if (mInt[2].toUpperCase() === 'L') entry.leftPivot = obj;
        else entry.rightPivot = obj;
        interiorPairs.set(mInt[1], entry);
      }
    });

    for (const pair of frontPairs.values()) {
      if (pair.leftPivot && pair.rightPivot) {
        if (!this.doorsOpen) {
          pair.leftPivot.rotation.y = 0;
          pair.rightPivot.rotation.y = 0;
        }
        this.frontDoors.push(pair as AnimatedDoorPair);
      }
    }
    for (const pair of interiorPairs.values()) {
      if (pair.leftPivot && pair.rightPivot) {
        const lOpen =
          typeof pair.leftPivot.userData.openRotY === 'number'
            ? pair.leftPivot.userData.openRotY
            : 1.42;
        const rOpen =
          typeof pair.rightPivot.userData.openRotY === 'number'
            ? pair.rightPivot.userData.openRotY
            : -1.42;
        pair.leftPivot.rotation.y = lOpen;
        pair.rightPivot.rotation.y = rOpen;
        this.interiorOpenDoors.push(pair as AnimatedDoorPair);
      }
    }
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private syncZoneLights(): void {
    const z = this.cinemaLightZones;
    for (const s of this.stageSpots) {
      s.intensity = 2.2 * z.stageSpot;
    }
    for (const o of this.orchestraLights) {
      o.intensity = 1.6 * z.orchestraHouse;
    }
    for (const b of this.balconyLights) {
      b.intensity = 2.0 * z.balconyHouse;
    }
    const baseScreen = this.cinemaPlaying ? 3.2 : 1.4;
    this.screenGlowLight.intensity = baseScreen * z.screenGlow;
  }

  private drawDemoFrame(t: number): void {
    const ctx = this.demoCtx;
    const w = this.demoCanvas.width;
    const h = this.demoCanvas.height;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#090d16');
    grad.addColorStop(0.5, '#1e1b4b');
    grad.addColorStop(1, '#3b0764');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 4; i++) {
      const cx = w * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.9 + i * 1.4)));
      const beam = ctx.createRadialGradient(cx, h * 0.38, 12, cx, h * 0.38, 250);
      beam.addColorStop(0, i % 2 === 0 ? 'rgba(251, 191, 36, 0.32)' : 'rgba(56, 189, 248, 0.25)');
      beam.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 130 + Math.sin(t * 2) * 8, t, t + Math.PI * 1.4);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 52px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KAVERI CINEMAS 4K', w / 2, h / 2 - 18);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('காவேரி சினிமாஸ் · DOLBY ATMOS EXPERIENCE', w / 2, h / 2 + 28);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px sans-serif';
    ctx.fillText('Upload any MP4 / WebM movie in Theatre Controls to play on screen', w / 2, h / 2 + 72);

    for (let b = 0; b < 32; b++) {
      const barH = 12 + Math.abs(Math.sin(t * 5.2 + b * 0.45)) * 40;
      ctx.fillStyle = b % 2 === 0 ? '#fbbf24' : '#38bdf8';
      ctx.fillRect(112 + b * 25, h - 22 - barH, 14, barH);
    }
  }

  private applyCurrentScreenMaterial(): void {
    if (!this.cinemaScreenMesh) return;
    if (this.cinemaSourceKind === 'video' && this.videoScreenMat) {
      this.cinemaScreenMesh.material = this.videoScreenMat;
    } else {
      this.cinemaScreenMesh.material = this.demoScreenMat;
    }
  }

  public toggleMainDoors(): { isOpen: boolean; message: string } {
    this.doorsOpen = !this.doorsOpen;
    this.theatreAudioUnlocked = true;
    return {
      isOpen: this.doorsOpen,
      message: this.doorsOpen
        ? 'Kaveri Cinemas Main Entrance Doors opened — Step into the Foyer & Auditorium!'
        : 'Kaveri Cinemas Main Entrance Doors closed.',
    };
  }

  public isDoorsOpen(): boolean {
    return this.doorsOpen;
  }

  public appendClosedDoorColliders(out: AabbCollider[]): void {
    if (!this.doorsOpen && this.doorAngle < 0.7) {
      out.push(...this.doorColliders);
    }
  }

  public unlockTheatreAudio(): void {
    this.theatreAudioUnlocked = true;
    if (this.audioMuted && this.cinemaSourceKind === 'video') {
      this.audioMuted = false;
    }
  }

  public getCinemaPlaybackState(): CinemaPlaybackState {
    const dur =
      this.cinemaSourceKind === 'video' && this.videoEl
        ? Number.isFinite(this.videoEl.duration)
          ? this.videoEl.duration
          : 0
        : 60;
    const cur =
      this.cinemaSourceKind === 'video' && this.videoEl
        ? this.videoEl.currentTime || 0
        : this.demoElapsed % 60;
    return {
      sourceKind: this.cinemaSourceKind,
      playing: this.cinemaPlaying,
      muted: this.audioMuted,
      dimmedLights: this.cinemaDimmedLights,
      lights: { ...this.cinemaLightZones },
      currentTime: cur,
      duration: dur,
      title: this.cinemaTitle,
      url: this.cinemaSourceKind === 'video' ? this.currentVideoUrl : 'demo://kaveri',
    };
  }

  public loadCinemaDemo(): CinemaPlaybackState {
    this.videoEl?.pause();
    this.customVideoOverride = true;
    this.cinemaSourceKind = 'demo';
    this.cinemaTitle = 'Kaveri Cinemas 4K Demo Reel';
    this.cinemaPlaying = true;
    this.applyCurrentScreenMaterial();
    this.syncZoneLights();
    return this.getCinemaPlaybackState();
  }

  public async loadCinemaVideo(
    url: string,
    title: string,
    isCustomOverride = true,
  ): Promise<CinemaPlaybackState> {
    this.customVideoOverride = isCustomOverride;
    this.cinemaSourceKind = 'video';
    this.cinemaTitle = title;
    this.currentVideoUrl = url;
    if (this.videoEl) {
      this.videoEl.src = url;
      this.videoEl.load();
      this.videoEl.muted = this.audioMuted;
      this.applyCurrentScreenMaterial();
      try {
        await this.videoEl.play();
        this.cinemaPlaying = true;
      } catch {
        this.videoEl.muted = true;
        this.audioMuted = true;
        await this.videoEl.play().catch(() => undefined);
        this.cinemaPlaying = !this.videoEl.paused;
      }
    }
    this.syncZoneLights();
    return this.getCinemaPlaybackState();
  }

  public toggleCinemaPlay(): CinemaPlaybackState {
    if (this.cinemaPlaying) {
      this.videoEl?.pause();
      this.cinemaPlaying = false;
    } else {
      if (this.cinemaSourceKind === 'video') {
        void this.videoEl?.play().catch(() => undefined);
      }
      this.cinemaPlaying = true;
    }
    this.syncZoneLights();
    return this.getCinemaPlaybackState();
  }

  public setCinemaMuted(muted: boolean): CinemaPlaybackState {
    this.audioMuted = muted;
    this.theatreAudioUnlocked = !muted;
    if (this.videoEl) {
      this.videoEl.muted = muted;
    }
    return this.getCinemaPlaybackState();
  }

  public seekCinema(seconds: number): CinemaPlaybackState {
    if (this.cinemaSourceKind === 'video' && this.videoEl && Number.isFinite(this.videoEl.duration)) {
      this.videoEl.currentTime = THREE.MathUtils.clamp(seconds, 0, this.videoEl.duration);
    } else {
      this.demoElapsed = Math.max(0, seconds);
      this.drawDemoFrame(this.demoElapsed);
      this.demoTex.needsUpdate = true;
    }
    return this.getCinemaPlaybackState();
  }

  public setCinemaLightZone(zone: keyof CinemaLightZones, value: number): CinemaPlaybackState {
    this.cinemaLightZones = {
      ...this.cinemaLightZones,
      [zone]: THREE.MathUtils.clamp(value, 0, 1),
    };
    this.syncZoneLights();
    return this.getCinemaPlaybackState();
  }

  public applyCinemaLightingPreset(
    preset: 'showtime' | 'intermission' | 'housefull',
  ): CinemaPlaybackState {
    if (preset === 'showtime') {
      this.cinemaDimmedLights = true;
      this.cinemaLightZones = {
        stageSpot: 0.15,
        screenGlow: 1.0,
        orchestraHouse: 0.05,
        balconyHouse: 0.08,
      };
    } else if (preset === 'intermission') {
      this.cinemaDimmedLights = true;
      this.cinemaLightZones = {
        stageSpot: 0.85,
        screenGlow: 0.45,
        orchestraHouse: 0.48,
        balconyHouse: 0.72,
      };
    } else {
      this.cinemaDimmedLights = false;
      this.cinemaLightZones = {
        stageSpot: 0.65,
        screenGlow: 0.6,
        orchestraHouse: 0.9,
        balconyHouse: 0.95,
      };
    }
    this.syncZoneLights();
    return this.getCinemaPlaybackState();
  }

  public getBannerSummaries(): BannerSummary[] {
    return this.bannerManager.getSummaries();
  }

  public updateBannerText(
    bannerId: string,
    patch: { title?: string; subtitle?: string; bgHex?: string; fgHex?: string; accentHex?: string },
  ): BannerSummary[] {
    return this.bannerManager.updateBannerText(bannerId, patch);
  }

  public async updateBannerImage(
    bannerId: string,
    imageDataUrl: string,
    imageName: string,
  ): Promise<BannerSummary[]> {
    return this.bannerManager.updateBannerImage(bannerId, imageDataUrl, imageName);
  }

  public resetBanner(bannerId: string): BannerSummary[] {
    return this.bannerManager.resetBanner(bannerId);
  }

  public update(
    dt: number,
    tSec: number,
    playerX: number,
    playerZ: number,
    snapshot: TheatreSnapshot,
    isPlaying: boolean,
    globalMuted: boolean,
    isPlayerSeated = false,
  ): void {
    // 1. Animate Front Glass Entrance Doors (openFactor 0 = closed, 1 = authored GLB openRotY)
    const targetFactor = this.doorsOpen ? 1 : 0;
    this.doorAngle += (targetFactor - this.doorAngle) * Math.min(1, 7 * dt);
    for (const pair of this.frontDoors) {
      const lOpen =
        typeof pair.leftPivot.userData.openRotY === 'number'
          ? pair.leftPivot.userData.openRotY
          : 1.42;
      const rOpen =
        typeof pair.rightPivot.userData.openRotY === 'number'
          ? pair.rightPivot.userData.openRotY
          : -1.42;
      pair.leftPivot.rotation.y = lOpen * this.doorAngle;
      pair.rightPivot.rotation.y = rOpen * this.doorAngle;
    }

    // 2. Booked Seat Beacon & Audience Count (hide beacon once player sits in seat)
    if (snapshot.playerAssignedSeat && !isPlayerSeated) {
      this.assignedSeatGroup.visible = true;
      this.assignedSeatGroup.position.set(
        snapshot.playerAssignedSeat.worldX,
        snapshot.playerAssignedSeat.worldY,
        snapshot.playerAssignedSeat.worldZ,
      );
      this.assignedSeatRing.rotation.z = tSec * 1.4;
      const pulse = 0.88 + 0.2 * Math.sin(tSec * 4.5);
      this.assignedSeatBeacon.scale.set(pulse, 1, pulse);
    } else {
      this.assignedSeatGroup.visible = false;
    }

    const hSig = `${snapshot.movie.id}|${snapshot.activeShowSlotLabel}|${snapshot.occupiedSeats}|${snapshot.isHousefull}`;
    if (hSig !== this.lastHousefullSig) {
      this.lastHousefullSig = hSig;
      const seatedCount = Math.max(0, Math.min(THEATRE_TOTAL_SEATS, snapshot.occupiedSeats));
      this.seatAudienceBodyInst.count = seatedCount;
      this.seatAudienceInst.count = seatedCount;

      const ctx = this.housefullCanvas.getContext('2d')!;
      ctx.fillStyle = snapshot.isHousefull ? '#7f1d1d' : '#14261c';
      ctx.fillRect(0, 0, 512, 160);
      ctx.strokeStyle = snapshot.isHousefull ? '#f87171' : '#facc15';
      ctx.lineWidth = 7;
      ctx.strokeRect(5, 5, 502, 150);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `KAVERI: ${snapshot.movie.title.slice(0, 20)} (${snapshot.activeShowSlotLabel.split('·')[0].trim()})`,
        256,
        42,
      );
      ctx.fillStyle = snapshot.isHousefull ? '#fde047' : '#86efac';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(
        snapshot.isHousefull ? 'BOARD: HOUSEFULL' : `SEATS OPEN: ${snapshot.availableSeats}/${snapshot.totalSeats}`,
        256,
        96,
      );
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 17px sans-serif';
      ctx.fillText('Stall ₹80 · Circle ₹120 · Balcony ₹180 [E]', 256, 136);
      this.housefullTex.needsUpdate = true;

      if (snapshot.movie.id !== this.lastMovieId) {
        this.lastMovieId = snapshot.movie.id;
        this.bannerManager.syncScheduledMovieIfUnedited(
          snapshot.movie.title,
          `${snapshot.movie.tamilTag} · ${snapshot.activeShowSlotLabel}`,
        );
      }
    }

    // 3. Animate Box Office Waiting Queue NPCs & Real-Life Theatre Staff
    const dist = Math.hypot(playerX - KAVERI_THEATRE_SPEC.centerX, playerZ - KAVERI_THEATRE_SPEC.centerZ);
    const near = dist <= 64;
    updateIndoorRoleNpcActors(this.theatreWorkers, dt, tSec, playerX, playerZ, 54);
    for (let i = 0; i < this.queueNpcs.length; i++) {
      const q = this.queueNpcs[i];
      q.rig.root.visible = near;
      if (near) {
        q.rig.root.position.y = 0.45;
        animateArticulatedHuman(q.rig, {
          isMoving: false,
          walkCycle: 0,
          tSec,
          talking: i === 0,
          seed: q.seed,
        });
      }
    }

    // 4. Sync scheduled movie trailer (unless user uploaded/picked a custom video or Demo Reel)
    if (!this.customVideoOverride && this.currentVideoUrl !== snapshot.movie.videoUrl && this.videoEl) {
      this.currentVideoUrl = snapshot.movie.videoUrl;
      this.cinemaTitle = snapshot.movie.title;
      this.cinemaSourceKind = 'video';
      this.videoEl.src = snapshot.movie.videoUrl;
      this.videoEl.load();
      this.applyCurrentScreenMaterial();
    }

    if (this.cinemaSourceKind === 'demo') {
      if (isPlaying && near && this.cinemaPlaying) {
        this.demoElapsed += dt;
        this.drawDemoFrame(this.demoElapsed);
        this.demoTex.needsUpdate = true;
      }
    } else if (this.videoEl) {
      const insideAuditorium =
        Math.abs(playerX - KAVERI_THEATRE_SPEC.centerX) <= 13.5 &&
        Math.abs(playerZ - KAVERI_THEATRE_SPEC.centerZ) <= 16.5;
      const shouldPlay = isPlaying && dist < 40;
      if (shouldPlay && this.videoEl.paused) {
        this.cinemaPlaying = true;
        void this.videoEl.play().catch(() => {
          this.cinemaPlaying = false;
        });
      } else if (!shouldPlay && !this.videoEl.paused) {
        this.videoEl.pause();
        this.cinemaPlaying = false;
      }
      if (!isPlaying || globalMuted || this.audioMuted || !this.theatreAudioUnlocked || dist > 28) {
        this.videoEl.muted = true;
        this.videoEl.volume = 0;
      } else {
        this.videoEl.muted = false;
        const vol = insideAuditorium ? 0.65 : Math.max(0.05, 0.35 * (1 - dist / 28));
        this.videoEl.volume = Math.min(1, Math.max(0, vol));
      }
    }

    // 5. Subtle Screen Glow Pulse modulated by dimmer setting
    if (near) {
      const r = 0.45 + 0.35 * Math.sin(tSec * 2.1);
      const b = 0.65 + 0.25 * Math.cos(tSec * 1.4);
      this.screenGlowLight.color.setRGB(r, 0.55, b);
      const base = 1.6 + Math.sin(tSec * 4.2) * 0.28;
      this.screenGlowLight.intensity = base * (0.4 + this.cinemaLightZones.screenGlow * 1.4);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.roleBadges.dispose();
    for (const unsub of this.assetUnsubs) unsub();
    this.assetUnsubs.length = 0;
    this.bannerManager.dispose();
    if (this.videoEl) {
      this.videoEl.pause();
      this.videoEl.removeAttribute('src');
      this.videoEl.load();
      this.videoEl = null;
    }
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTexs) t.dispose();
  }
}

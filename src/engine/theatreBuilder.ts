import * as THREE from 'three';
import type { AabbCollider } from '../core/playerController';
import {
  SHANTHI_THEATRE_SPEC,
  THEATRE_MOVIES,
  THEATRE_SEAT_LAYOUT,
  THEATRE_TOTAL_SEATS,
  type TheatreSnapshot,
} from '../core/theatreSystem';
import {
  animateArticulatedHuman,
  createArticulatedHuman,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';

export class IndianTheatreVisuals {
  public readonly group = new THREE.Group();
  public readonly interactProxies: THREE.Mesh[] = [];

  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];

  private leftDoorPivot!: THREE.Group;
  private rightDoorPivot!: THREE.Group;
  private doorsOpen = false;
  private doorAngle = 0;
  private readonly doorCollider: AabbCollider;

  private housefullCanvas!: HTMLCanvasElement;
  private housefullTex!: THREE.CanvasTexture;
  private marqueeCanvas!: HTMLCanvasElement;
  private marqueeTex!: THREE.CanvasTexture;
  private lastHousefullSig = '';

  private screenGlowLight!: THREE.PointLight;
  private lobbyWarmLight!: THREE.PointLight;
  private seatAudienceInst!: THREE.InstancedMesh;
  private readonly queueNpcs: { rig: ArticulatedHumanInstance; x: number; z: number; seed: number }[] = [];

  // Real HTML5 Video playback for big CinemaScope screen + auditorium sound
  private videoEl: HTMLVideoElement | null = null;
  private videoTex: THREE.VideoTexture | null = null;
  private screenMat!: THREE.MeshBasicMaterial;
  private currentVideoUrl = '';
  private theatreAudioUnlocked = false;
  private disposed = false;

  constructor(parent: THREE.Group, isLowPower = false) {
    this.group.name = 'ShanthiCinemas70mm';
    parent.add(this.group);

    const spec = SHANTHI_THEATRE_SPEC;
    const hw = spec.width * 0.5; // 10.0m
    const hd = spec.depth * 0.5; // 13.0m
    const h = spec.height; // 10.0m
    const doorHalf = 1.65;

    const theatreRoot = new THREE.Group();
    theatreRoot.position.set(spec.centerX, 0, spec.centerZ);
    theatreRoot.rotation.y = spec.facingYaw; // Math.PI (+Z local -> Grand Ave -Z world)
    this.group.add(theatreRoot);

    const wallMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xe6d4b8, roughness: 0.85 }));
    const darkWallMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x161215, roughness: 0.88 }));
    const acousticMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x26161d, roughness: 0.92 }));
    const crimsonMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x8e1e22, roughness: 0.62 }));
    const brassMat = this.tm(new THREE.MeshStandardMaterial({ color: 0xd4963a, metalness: 0.65, roughness: 0.32 }));
    const woodMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x62391d, roughness: 0.72 }));
    const steelMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.45, metalness: 0.6 }));
    const glassMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xaad4ec,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    );
    const bulbMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xffeba0,
        emissive: 0xffb740,
        emissiveIntensity: 1.0,
      }),
    );
    const exitSignMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x16a34a,
        emissiveIntensity: 1.4,
      }),
    );
    const stepStripMat = this.tm(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.15,
      }),
    );

    // === 1. 3-TIER SHELL & FLOORS ===
    // Ground floor slab (0.08m across lobby + stalls + entrance porch)
    const baseFloor = new THREE.Mesh(this.tg(new THREE.BoxGeometry(spec.width - 0.1, 0.14, spec.depth + 2.2)), steelMat);
    baseFloor.position.set(0, 0.01, 1.0);
    // Exterior Maroon Carpet & Portico Floor
    const carpet = new THREE.Mesh(this.tg(new THREE.BoxGeometry(3.4, 0.025, 2.2)), crimsonMat);
    carpet.position.set(0, 0.095, hd + 1.1);
    theatreRoot.add(baseFloor, carpet);

    // Perimeter Auditorium Walls & Roof (side walls trimmed to avoid corner overlap)
    const backWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(spec.width, h, 0.35)), darkWallMat);
    backWall.position.set(0, h * 0.5, -hd + 0.18);
    const leftWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.35, h, spec.depth - 0.72)), darkWallMat);
    leftWall.position.set(-hw + 0.18, h * 0.5, 0);
    const rightWall = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.35, h, spec.depth - 0.72)), darkWallMat);
    rightWall.position.set(hw - 0.18, h * 0.5, 0);
    const roof = new THREE.Mesh(this.tg(new THREE.BoxGeometry(spec.width + 0.4, 0.32, spec.depth + 0.4)), crimsonMat);
    roof.position.set(0, h + 0.16, 0);

    // Front Facade around open 3.3m Entrance Doors (+hd = +13.0)
    const sideW = hw - doorHalf;
    for (const s of [-1, 1]) {
      const fx = s * (doorHalf + sideW * 0.5);
      const low = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW, 3.2, 0.35)), wallMat);
      low.position.set(fx, 1.6, hd - 0.18);
      const upper = new THREE.Mesh(this.tg(new THREE.BoxGeometry(sideW, h - 3.2, 0.35)), wallMat);
      upper.position.set(fx, 3.2 + (h - 3.2) * 0.5, hd - 0.18);
      theatreRoot.add(low, upper);
    }
    const frontTransom = new THREE.Mesh(this.tg(new THREE.BoxGeometry(doorHalf * 2, h - 3.0, 0.35)), wallMat);
    frontTransom.position.set(0, 3.0 + (h - 3.0) * 0.5, hd - 0.18);
    const parCrown = new THREE.Mesh(this.tg(new THREE.BoxGeometry(spec.width + 0.6, 0.6, 1.2)), crimsonMat);
    parCrown.position.set(0, h + 0.45, hd - 0.2);

    // Projecting Front Marquee Canopy (+Z exterior) with Glowing Bulbs
    const canopy = new THREE.Mesh(this.tg(new THREE.BoxGeometry(11.4, 0.55, 2.5)), crimsonMat);
    canopy.position.set(0, 3.65, hd + 1.25);
    const canopyRim = new THREE.Mesh(this.tg(new THREE.BoxGeometry(11.6, 0.14, 2.65)), brassMat);
    canopyRim.position.set(0, 3.96, hd + 1.25);
    theatreRoot.add(backWall, leftWall, rightWall, roof, frontTransom, parCrown, canopy, canopyRim);

    const bulbGeo = this.tg(new THREE.SphereGeometry(0.07, 6, 6));
    for (let i = -9; i <= 9; i++) {
      const b = new THREE.Mesh(bulbGeo, bulbMat);
      b.position.set(i * 0.58, 3.38, hd + 2.52);
      theatreRoot.add(b);
    }

    // Dynamic Marquee Title Signboard facing street (+Z local) updated automatically per showtime
    this.marqueeCanvas = document.createElement('canvas');
    this.marqueeCanvas.width = 512;
    this.marqueeCanvas.height = 128;
    this.marqueeTex = new THREE.CanvasTexture(this.marqueeCanvas);
    this.marqueeTex.colorSpace = THREE.SRGBColorSpace;
    this.disposableTexs.push(this.marqueeTex);
    const marqueeSign = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(10.8, 1.65)),
      this.tm(new THREE.MeshBasicMaterial({ map: this.marqueeTex })),
    );
    marqueeSign.position.set(0, 5.5, hd + 0.08);
    theatreRoot.add(marqueeSign);

    // === OUTSIDE: 3 REAL MOVIE BANNERS from User's Folder! ===
    const texLoader = new THREE.TextureLoader();
    const bannerOffsets = [-6.8, 0.0, 6.8];
    for (let bIdx = 0; bIdx < 3; bIdx++) {
      const mov = THEATRE_MOVIES[bIdx];
      const bx = bannerOffsets[bIdx];
      const by = bIdx === 1 ? 8.15 : 2.1;
      const bz = bIdx === 1 ? hd + 0.08 : hd + 0.06;
      const bw = bIdx === 1 ? 7.4 : 2.8;
      const bh = bIdx === 1 ? 2.4 : 2.55;

      const fallbackTex = this.paintTextSign(mov.title, mov.tamilTag, '#2a0e14', '#f59e0b');
      const bannerMat = this.tm(
        new THREE.MeshBasicMaterial({ map: fallbackTex }),
      );
      texLoader.load(
        mov.bannerUrl,
        (loaded) => {
          if (this.disposed) return;
          loaded.colorSpace = THREE.SRGBColorSpace;
          this.disposableTexs.push(loaded);
          bannerMat.map = loaded;
          bannerMat.needsUpdate = true;
        },
        undefined,
        () => {
          // keep clean fallback canvas banner if network fails
        },
      );

      const frame = new THREE.Mesh(this.tg(new THREE.BoxGeometry(bw + 0.22, bh + 0.22, 0.14)), brassMat);
      frame.position.set(bx, by, bz - 0.05);
      const poster = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(bw, bh)), bannerMat);
      poster.position.set(bx, by, bz + 0.03);
      theatreRoot.add(frame, poster);
    }

    // === REAL HINGED GLASS DOUBLE ENTRANCE DOORS ===
    this.leftDoorPivot = new THREE.Group();
    this.leftDoorPivot.position.set(-doorHalf, 0.08, hd - 0.18);
    this.rightDoorPivot = new THREE.Group();
    this.rightDoorPivot.position.set(doorHalf, 0.08, hd - 0.18);

    const leafW = doorHalf - 0.04;
    for (const [piv, sign] of [
      [this.leftDoorPivot, 1],
      [this.rightDoorPivot, -1],
    ] as const) {
      const fr = new THREE.Mesh(this.tg(new THREE.BoxGeometry(leafW, 2.85, 0.08)), brassMat);
      fr.position.set(sign * leafW * 0.5, 1.42, 0);
      const gl = new THREE.Mesh(this.tg(new THREE.BoxGeometry(leafW * 0.78, 2.1, 0.1)), glassMat);
      gl.position.set(sign * leafW * 0.5, 1.5, 0);
      const handle = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 8)), steelMat);
      handle.position.set(sign * (leafW - 0.18), 1.1, 0.07);
      piv.add(fr, gl, handle);
      theatreRoot.add(piv);
    }

    const doorProxy = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(doorHalf * 2.2, 2.9, 1.6)),
      this.tm(new THREE.MeshBasicMaterial({ visible: false })),
    );
    doorProxy.position.set(0, 1.45, hd - 0.15);
    doorProxy.userData.interactKey = 'theatredoor:main';
    theatreRoot.add(doorProxy);
    this.interactProxies.push(doorProxy);

    const dWx = spec.centerX + (hd - 0.18) * Math.sin(spec.facingYaw);
    const dWz = spec.centerZ + (hd - 0.18) * Math.cos(spec.facingYaw);
    this.doorCollider = {
      minX: dWx - 1.65,
      maxX: dWx + 1.65,
      minZ: dWz - 0.35,
      maxZ: dWz + 0.35,
    };

    // === REAL BOX OFFICE TICKET COUNTER + QUEUE + HOUSEFULL BOARD ===
    const booth = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.1, 2.55, 1.3)), woodMat);
    booth.position.set(-4.1, 1.35, hd + 0.8);
    const boothGlass = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(1.4, 0.9)), glassMat);
    boothGlass.position.set(-4.1, 1.55, hd + 1.46);
    const counterLedge = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.8, 0.08, 0.42)), brassMat);
    counterLedge.position.set(-4.1, 1.08, hd + 1.52);

    this.housefullCanvas = document.createElement('canvas');
    this.housefullCanvas.width = 512;
    this.housefullCanvas.height = 160;
    this.housefullTex = new THREE.CanvasTexture(this.housefullCanvas);
    this.housefullTex.colorSpace = THREE.SRGBColorSpace;
    this.disposableTexs.push(this.housefullTex);
    const ticketStatusBoard = new THREE.Mesh(
      this.tg(new THREE.PlaneGeometry(1.95, 0.62)),
      this.tm(new THREE.MeshBasicMaterial({ map: this.housefullTex })),
    );
    ticketStatusBoard.position.set(-4.1, 2.38, hd + 1.47);
    const ticketProxy = new THREE.Mesh(
      this.tg(new THREE.BoxGeometry(2.2, 2.4, 1.8)),
      this.tm(new THREE.MeshBasicMaterial({ visible: false })),
    );
    ticketProxy.position.set(-4.1, 1.2, hd + 1.2);
    ticketProxy.userData.interactKey = 'ticket_counter:shanthi';
    theatreRoot.add(booth, boothGlass, counterLedge, ticketStatusBoard, ticketProxy);
    this.interactProxies.push(ticketProxy);

    // Waiting Ticket Queue Line (3 articulated citizens queuing outside Box Office)
    const ropePostGeo = this.tg(new THREE.CylinderGeometry(0.03, 0.04, 0.9, 8));
    for (const qz of [hd + 2.1, hd + 3.4]) {
      const rp = new THREE.Mesh(ropePostGeo, brassMat);
      rp.position.set(-3.1, 0.45, qz);
      theatreRoot.add(rp);
    }
    const queueColors = [0x2563eb, 0xd97706, 0x059669];
    for (let qi = 0; qi < 3; qi++) {
      const rig = createArticulatedHuman({
        targetHeight: 1.66 + (qi % 2) * 0.04,
        shirtColor: queueColors[qi],
        skinColor: qi === 1 ? 0xc88d65 : 0xa56c4a,
        seed: 700 + qi,
      });
      const qx = -4.1;
      const qz = hd + 2.1 + qi * 0.95;
      rig.root.position.set(qx, 0.06, qz);
      rig.root.rotation.y = Math.PI; // facing ticket window (-Z local)
      theatreRoot.add(rig.root);
      this.queueNpcs.push({ rig, x: qx, z: qz, seed: 70 + qi * 11 });
    }

    // Lobby Snack Counter + Warm Spill Point Light + Auditorium Divider Wall
    const snackCounter = new THREE.Mesh(this.tg(new THREE.BoxGeometry(4.4, 1.02, 0.85)), woodMat);
    snackCounter.position.set(6.0, 0.59, 11.4);
    const popcornBox = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.75, 0.85, 0.65)), glassMat);
    popcornBox.position.set(5.4, 1.52, 11.4);
    const lobbyDivL = new THREE.Mesh(this.tg(new THREE.BoxGeometry(hw - 2.35, 3.3, 0.2)), acousticMat);
    lobbyDivL.position.set(-hw + (hw - 2.35) * 0.5 + 0.35, 1.7, 8.5);
    const lobbyDivR = new THREE.Mesh(this.tg(new THREE.BoxGeometry(hw - 2.35, 3.3, 0.2)), acousticMat);
    lobbyDivR.position.set(hw - (hw - 2.35) * 0.5 - 0.35, 1.7, 8.5);
    theatreRoot.add(snackCounter, popcornBox, lobbyDivL, lobbyDivR);

    this.lobbyWarmLight = new THREE.PointLight(0xffcb77, isLowPower ? 0.8 : 1.5, 12, 1.6);
    this.lobbyWarmLight.position.set(0, 2.8, 10.6);
    theatreRoot.add(this.lobbyWarmLight);

    // === 3-TIER FLOORS, RAMPS, BALCONY OVERHANG & SIDE STAIRS ===
    // Circle Sloped Floor (lz: -3.5..+2.4 rising 0.08..1.43)
    const circleSlope = new THREE.Mesh(this.tg(new THREE.BoxGeometry(17.8, 0.22, 6.2)), steelMat);
    circleSlope.position.set(0, 0.72, -0.55);
    circleSlope.rotation.x = Math.atan2(1.35, 5.9);
    // Balcony Overhang Slab (y=3.88, lz: +3.2..+8.5) + Parapet + Stepped balcony stairs
    const balconySlab = new THREE.Mesh(this.tg(new THREE.BoxGeometry(17.0, 0.22, 5.4)), steelMat);
    balconySlab.position.set(1.1, 3.77, 5.85);
    const balconyRail = new THREE.Mesh(this.tg(new THREE.BoxGeometry(17.0, 0.96, 0.14)), brassMat);
    balconyRail.position.set(1.1, 4.35, 3.22);
    const balconyGlass = new THREE.Mesh(this.tg(new THREE.BoxGeometry(16.8, 0.65, 0.06)), glassMat);
    balconyGlass.position.set(1.1, 4.45, 3.22);
    theatreRoot.add(circleSlope, balconySlab, balconyRail, balconyGlass);

    // Walkable Side Balcony Staircase (lx: -8.6, lz: 8.4 -> 3.5)
    for (let st = 0; st < 14; st++) {
      const fr = (st + 0.5) / 14;
      const tread = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.75, 0.14, 0.36)), wallMat);
      tread.position.set(-8.6, 0.08 + (st + 1) * (3.8 / 14) - 0.06, 8.4 - fr * 4.9);
      theatreRoot.add(tread);
    }

    // Glowing Aisle Step Strips along Central Aisle & Side Aisles
    for (const ax of [-0.95, 0.95, -7.8, 7.8]) {
      const strip = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.06, 0.03, 14.2)), stepStripMat);
      strip.position.set(ax, 0.12, -2.5);
      theatreRoot.add(strip);
    }

    // === STEP 2: BIG CINEMASCOPE SCREEN, STAGE, CURTAINS & REAL MOVIE VIDEO ===
    const stage = new THREE.Mesh(this.tg(new THREE.BoxGeometry(16.6, 0.6, 1.4)), darkWallMat);
    stage.position.set(0, 0.38, -hd + 1.0);
    const frameMask = new THREE.Mesh(this.tg(new THREE.BoxGeometry(15.2, 6.8, 0.14)), darkWallMat);
    frameMask.position.set(0, 4.4, -hd + 0.44);

    // Setup HTML5 Video Texture for real MP4 playback
    this.videoEl = document.createElement('video');
    this.videoEl.crossOrigin = 'anonymous';
    this.videoEl.loop = true;
    this.videoEl.playsInline = true;
    this.videoEl.muted = true; // Auto-unmutes inside auditorium when audio unlocked
    this.videoEl.preload = 'metadata';
    this.videoEl.src = THEATRE_MOVIES[0].videoUrl;
    this.currentVideoUrl = THEATRE_MOVIES[0].videoUrl;
    this.videoTex = new THREE.VideoTexture(this.videoEl);
    this.videoTex.colorSpace = THREE.SRGBColorSpace;
    this.videoTex.minFilter = THREE.LinearFilter;
    this.videoTex.magFilter = THREE.LinearFilter;
    this.disposableTexs.push(this.videoTex);

    this.screenMat = this.tm(new THREE.MeshBasicMaterial({ map: this.videoTex, color: 0xffffff }));
    const bigScreen = new THREE.Mesh(this.tg(new THREE.PlaneGeometry(14.2, 6.1)), this.screenMat);
    bigScreen.position.set(0, 4.4, -hd + 0.54);

    // Pleated Velvet Maroon Curtains framing Left & Right of screen
    const curtainTex = this.paintCurtainTexture();
    const curtainMat = this.tm(new THREE.MeshStandardMaterial({ map: curtainTex, roughness: 0.85 }));
    for (const cx of [-7.75, 7.75]) {
      const curtain = new THREE.Mesh(this.tg(new THREE.CylinderGeometry(0.65, 0.72, 7.4, 12, 1, false, 0, Math.PI)), curtainMat);
      curtain.position.set(cx, 4.4, -hd + 0.72);
      theatreRoot.add(curtain);
    }

    // Screen Glow Dynamic Point Light (non-shadow-casting!)
    this.screenGlowLight = new THREE.PointLight(0x88c8ff, isLowPower ? 1.2 : 2.2, 24, 1.4);
    this.screenGlowLight.position.set(0, 4.5, -hd + 3.4);
    theatreRoot.add(stage, frameMask, bigScreen, this.screenGlowLight);

    // === STEP 3: INSTANCEDMESH 154 SEATS + AUDIENCE + ROW LETTERS A-L ===
    const seatFabricMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x8c1620, roughness: 0.78 }));
    const seatMetalMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.5 }));
    const fabricInst = new THREE.InstancedMesh(
      this.tg(new THREE.BoxGeometry(0.54, 0.52, 0.5)),
      seatFabricMat,
      THEATRE_TOTAL_SEATS,
    );
    const armInst = new THREE.InstancedMesh(
      this.tg(new THREE.BoxGeometry(0.62, 0.28, 0.54)),
      seatMetalMat,
      THEATRE_TOTAL_SEATS,
    );
    const audHeadMat = this.tm(new THREE.MeshStandardMaterial({ color: 0x1e1824, roughness: 0.85 }));
    this.seatAudienceInst = new THREE.InstancedMesh(
      this.tg(new THREE.SphereGeometry(0.16, 7, 7)),
      audHeadMat,
      THEATRE_TOTAL_SEATS,
    );

    const dummy = new THREE.Object3D();
    const seenRowLetters = new Set<string>();
    for (const s of THEATRE_SEAT_LAYOUT) {
      dummy.position.set(s.lx, s.ly + 0.36, s.lz);
      dummy.updateMatrix();
      fabricInst.setMatrixAt(s.index, dummy.matrix);

      dummy.position.set(s.lx, s.ly + 0.22, s.lz);
      dummy.updateMatrix();
      armInst.setMatrixAt(s.index, dummy.matrix);

      dummy.position.set(s.lx, s.ly + 0.82, s.lz + 0.04);
      dummy.updateMatrix();
      this.seatAudienceInst.setMatrixAt(s.index, dummy.matrix);

      if (!seenRowLetters.has(s.rowLetter)) {
        seenRowLetters.add(s.rowLetter);
        const rTex = this.paintRowLetterTexture(s.rowLetter);
        const rMesh = new THREE.Mesh(
          this.tg(new THREE.PlaneGeometry(0.28, 0.28)),
          this.tm(new THREE.MeshBasicMaterial({ map: rTex, side: THREE.DoubleSide })),
        );
        rMesh.position.set(-0.98, s.ly + 0.45, s.lz);
        rMesh.rotation.y = Math.PI / 2;
        theatreRoot.add(rMesh);
      }
    }
    fabricInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    this.seatAudienceInst.instanceMatrix.needsUpdate = true;
    this.seatAudienceInst.count = 118;
    theatreRoot.add(fabricInst, armInst, this.seatAudienceInst);

    // Interactive "Sit & Watch Movie [E]" tier proxies reachable from central aisle (Stalls, Circle, Balcony)
    for (const [tierKey, px, py, pz] of [
      ['stall', -1.25, 0.72, -7.65],
      ['circle', -1.25, 1.15, -2.15],
      ['balcony', -1.25, 4.42, 4.25],
    ] as const) {
      const sitProxy = new THREE.Mesh(
        this.tg(new THREE.BoxGeometry(1.7, 1.25, 2.6)),
        this.tm(new THREE.MeshBasicMaterial({ visible: false })),
      );
      sitProxy.position.set(px, py, pz);
      sitProxy.userData.interactKey = `theatresit:${tierKey}`;
      theatreRoot.add(sitProxy);
      this.interactProxies.push(sitProxy);
    }

    // === STEP 4: WALL ACOUSTICS, SURROUND SPEAKERS, GREEN EXIT DOORS & PROJECTION BEAM ===
    for (const az of [-9.5, -6.5, -3.5, -0.5, 2.5, 5.5]) {
      for (const sx of [-hw + 0.42, hw - 0.42]) {
        const panel = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.1, 3.6, 2.1)), acousticMat);
        panel.position.set(sx, 2.4, az);
        const sconce = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.12, 0.45, 0.16)), stepStripMat);
        sconce.position.set(sx, 2.8, az);
        const spk = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.26, 0.44, 0.34)), steelMat);
        spk.position.set(sx * 0.96, 4.4, az);
        theatreRoot.add(panel, sconce, spk);
      }
    }

    // Illuminated Green EXIT doors at front & rear corners
    for (const [ex, ez, ry] of [
      [-hw + 0.4, -9.8, Math.PI / 2],
      [hw - 0.4, -9.8, -Math.PI / 2],
      [hw - 0.4, 7.6, -Math.PI / 2],
    ] as const) {
      const exDoor = new THREE.Mesh(this.tg(new THREE.BoxGeometry(1.3, 2.2, 0.1)), crimsonMat);
      exDoor.position.set(ex, 1.18, ez);
      exDoor.rotation.y = ry;
      const exSign = new THREE.Mesh(this.tg(new THREE.BoxGeometry(0.75, 0.24, 0.12)), exitSignMat);
      exSign.position.set(ex, 2.45, ez);
      exSign.rotation.y = ry;
      theatreRoot.add(exDoor, exSign);
    }

    // Projection Booth Window + Faint Light Cone pointing onto Big Screen
    const boothGlassWin = new THREE.Mesh(this.tg(new THREE.BoxGeometry(2.4, 0.85, 0.1)), glassMat);
    boothGlassWin.position.set(0, 7.8, 8.45);
    const beamMat = this.tm(
      new THREE.MeshBasicMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.085,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const beamCone = new THREE.Mesh(this.tg(new THREE.ConeGeometry(4.4, 21.0, 16, 1, true)), beamMat);
    beamCone.position.set(0, 6.1, -2.0);
    beamCone.rotation.x = Math.PI * 0.455;
    theatreRoot.add(boothGlassWin, beamCone);
  }

  private tm<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private tg<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private paintTextSign(title: string, sub: string, bg: string, accent: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.fillStyle = '#fff5dc';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(title.slice(0, 28), 256, 54);
    ctx.fillStyle = accent;
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(sub.slice(0, 44), 256, 94);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.disposableTexs.push(tex);
    return tex;
  }

  private paintCurtainTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    for (let x = 0; x < 128; x++) {
      const shade = Math.round(55 + Math.sin(x * 0.45) * 35);
      ctx.fillStyle = `rgb(${shade + 55}, 12, 18)`;
      ctx.fillRect(x, 0, 1, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposableTexs.push(tex);
    return tex;
  }

  private paintRowLetterTexture(letter: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#181014';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 58, 58);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 38px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 32, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposableTexs.push(tex);
    return tex;
  }

  public toggleMainDoors(): { isOpen: boolean; message: string } {
    this.doorsOpen = !this.doorsOpen;
    this.theatreAudioUnlocked = true;
    return {
      isOpen: this.doorsOpen,
      message: this.doorsOpen
        ? 'Shanthi Cinemas Main Doors opened — Step into the 3-Tier Auditorium!'
        : 'Shanthi Cinemas Main Doors closed.',
    };
  }

  public isDoorsOpen(): boolean {
    return this.doorsOpen;
  }

  public appendClosedDoorColliders(out: AabbCollider[]): void {
    if (!this.doorsOpen && this.doorAngle < 0.7) {
      out.push(this.doorCollider);
    }
  }

  public unlockTheatreAudio(): void {
    this.theatreAudioUnlocked = true;
  }

  public update(
    dt: number,
    tSec: number,
    playerX: number,
    playerZ: number,
    snapshot: TheatreSnapshot,
    isPlaying: boolean,
    audioMuted: boolean,
  ): void {
    // 1. Animate Front Glass Entrance Doors cleanly INWARD so opened leaves never obstruct outside paths
    const target = this.doorsOpen ? 1.46 : 0;
    this.doorAngle += (target - this.doorAngle) * Math.min(1, 7 * dt);
    this.leftDoorPivot.rotation.y = this.doorAngle;
    this.rightDoorPivot.rotation.y = -this.doorAngle;

    // 2. Dynamic Housefull / Box Office Board + Marquee Now-Showing Sign + Audience Crowd Count
    const hSig = `${snapshot.movie.id}|${snapshot.activeShowSlotLabel}|${snapshot.occupiedSeats}|${snapshot.isHousefull}`;
    if (hSig !== this.lastHousefullSig) {
      this.lastHousefullSig = hSig;
      this.seatAudienceInst.count = Math.max(0, Math.min(THEATRE_TOTAL_SEATS, snapshot.occupiedSeats));

      // Update Front Exterior Marquee Sign with Current Scheduled Movie
      const mctx = this.marqueeCanvas.getContext('2d')!;
      mctx.fillStyle = '#1d070a';
      mctx.fillRect(0, 0, 512, 128);
      mctx.strokeStyle = '#f4b942';
      mctx.lineWidth = 6;
      mctx.strokeRect(4, 4, 504, 120);
      mctx.fillStyle = '#fde68a';
      mctx.font = 'bold 24px sans-serif';
      mctx.textAlign = 'center';
      mctx.fillText(`SHANTHI CINEMAS · NOW PLAYING: ${snapshot.movie.title}`.slice(0, 38), 256, 52);
      mctx.fillStyle = '#86efac';
      mctx.font = 'bold 18px sans-serif';
      mctx.fillText(`${snapshot.activeShowSlotLabel} · 4K LASER DOLBY ATMOS`, 256, 94);
      this.marqueeTex.needsUpdate = true;

      // Update Ticket Counter Status & Housefull Board
      const ctx = this.housefullCanvas.getContext('2d')!;
      ctx.fillStyle = snapshot.isHousefull ? '#7f1d1d' : '#14261c';
      ctx.fillRect(0, 0, 512, 160);
      ctx.strokeStyle = snapshot.isHousefull ? '#f87171' : '#facc15';
      ctx.lineWidth = 7;
      ctx.strokeRect(5, 5, 502, 150);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${snapshot.movie.title.slice(0, 22)} (${snapshot.activeShowSlotLabel.split('·')[0].trim()})`, 256, 42);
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
    }

    // 3. Animate Box Office Waiting Queue NPCs
    const dist = Math.hypot(playerX - SHANTHI_THEATRE_SPEC.centerX, playerZ - SHANTHI_THEATRE_SPEC.centerZ);
    const near = dist <= 62;
    for (let i = 0; i < this.queueNpcs.length; i++) {
      const q = this.queueNpcs[i];
      q.rig.root.visible = near;
      if (near) {
        q.rig.root.position.y = 0.08;
        animateArticulatedHuman(q.rig, {
          isMoving: false,
          walkCycle: 0,
          tSec,
          talking: i === 0,
          seed: q.seed,
        });
      }
    }

    // 4. Real Video Playback + Proximity Auditorium Sound + Subtle Dynamic Screen Glow
    if (this.videoEl) {
      if (this.currentVideoUrl !== snapshot.movie.videoUrl) {
        this.currentVideoUrl = snapshot.movie.videoUrl;
        this.videoEl.src = snapshot.movie.videoUrl;
        this.videoEl.load();
      }
      const insideAuditorium =
        Math.abs(playerX - SHANTHI_THEATRE_SPEC.centerX) <= 12.5 &&
        Math.abs(playerZ - SHANTHI_THEATRE_SPEC.centerZ) <= 16.5;
      const shouldPlay = isPlaying && dist < 38;
      if (shouldPlay && this.videoEl.paused) {
        void this.videoEl.play().catch(() => {
          // Ignore autoplay restriction until interaction unlocks audio/playback
        });
      } else if (!shouldPlay && !this.videoEl.paused) {
        this.videoEl.pause();
      }
      // Spatial volume: loud inside dark auditorium, faint muffled lobby spill at doorway!
      if (!isPlaying || audioMuted || !this.theatreAudioUnlocked || dist > 26) {
        this.videoEl.muted = true;
        this.videoEl.volume = 0;
      } else {
        this.videoEl.muted = false;
        const vol = insideAuditorium ? 0.65 : Math.max(0.05, 0.35 * (1 - dist / 26));
        this.videoEl.volume = Math.min(1, Math.max(0, vol));
      }
    }

    // Subtle non-shadow screen glow pulse matching theatre ambiance
    if (near) {
      const r = 0.45 + 0.35 * Math.sin(tSec * 2.1);
      const b = 0.65 + 0.25 * Math.cos(tSec * 1.4);
      this.screenGlowLight.color.setRGB(r, 0.55, b);
      this.screenGlowLight.intensity = 1.6 + Math.sin(tSec * 4.2) * 0.28;
    }
  }

  public dispose(): void {
    this.disposed = true;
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

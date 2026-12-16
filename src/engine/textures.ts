import * as THREE from 'three';
import athangudiTileUrl from '../assets/images/tex_athangudi_tile_1797389313857.jpg';
import coimbatorePlasterUrl from '../assets/images/tex_coimbatore_plaster_1797389314385.jpg';
import indianAsphaltUrl from '../assets/images/tex_indian_asphalt_1797389312933.jpg';

export interface ProceduralTextureSet {
  floorColor: THREE.Texture;
  floorBump: THREE.CanvasTexture;
  plasterColor: THREE.Texture;
  plasterBump: THREE.CanvasTexture;
  asphaltColor: THREE.Texture;
  asphaltBump: THREE.CanvasTexture;
  paverColor: THREE.CanvasTexture;
  paverBump: THREE.CanvasTexture;
  teakColor: THREE.CanvasTexture;
  teakBump: THREE.CanvasTexture;
  tileApronColor: THREE.CanvasTexture;
  brassBump: THREE.CanvasTexture;
  shutterBump: THREE.CanvasTexture;
  chalkboardColor: THREE.CanvasTexture;
  signboardColor: THREE.CanvasTexture;
  contactShadowAlpha: THREE.CanvasTexture;
  softSteamSprite: THREE.CanvasTexture;
  cloudSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function loadSeamlessImageTexture(
  loader: THREE.TextureLoader,
  url: string,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.Texture {
  const tex = loader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createShopTextures(maxAnisotropy: number): ProceduralTextureSet {
  const created: THREE.Texture[] = [];
  const loader = new THREE.TextureLoader();

  // 1. Photorealistic Seamless Athangudi Heritage Floor Tile (local generated PBR albedo + procedural mortar bump)
  const floorColor = loadSeamlessImageTexture(loader, athangudiTileUrl, 4.5, 4.5, maxAnisotropy);
  created.push(floorColor);

  const [fbCanvas, fbCtx] = createCanvas(256, 256);
  fbCtx.fillStyle = '#cfcfcf';
  fbCtx.fillRect(0, 0, 256, 256);
  // Subtle micro-pitting + grout grid
  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    const v = 185 + ((i * 29) % 30);
    fbCtx.fillStyle = `rgb(${v},${v},${v})`;
    fbCtx.fillRect(x, y, 2, 2);
  }
  fbCtx.strokeStyle = '#383838';
  fbCtx.lineWidth = 4;
  for (let g = 0; g < 256; g += 64) {
    fbCtx.beginPath();
    fbCtx.moveTo(g, 0);
    fbCtx.lineTo(g, 256);
    fbCtx.moveTo(0, g);
    fbCtx.lineTo(256, g);
    fbCtx.stroke();
  }
  const floorBump = finalizeTexture(fbCanvas, false, 4.5, 4.5, maxAnisotropy);
  created.push(floorBump);

  // 2. Photorealistic Seamless Coimbatore Lime-Plaster Wall (local generated PBR albedo + stucco relief bump)
  const plasterColor = loadSeamlessImageTexture(loader, coimbatorePlasterUrl, 2.5, 1.8, maxAnisotropy);
  created.push(plasterColor);

  const [pbCanvas, pbCtx] = createCanvas(256, 256);
  pbCtx.fillStyle = '#808080';
  pbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = (i * 89 + 11) % 256;
    const y = (i * 173 + 23) % 256;
    const v = 104 + ((i * 41) % 48);
    pbCtx.fillStyle = `rgb(${v},${v},${v})`;
    pbCtx.fillRect(x, y, 5, 3);
  }
  const plasterBump = finalizeTexture(pbCanvas, false, 2.5, 1.8, maxAnisotropy);
  created.push(plasterBump);

  // 3. Photorealistic Seamless Indian Street Asphalt Tarmac (local generated PBR albedo + aggregate bump)
  const asphaltColor = loadSeamlessImageTexture(loader, indianAsphaltUrl, 12, 2.2, maxAnisotropy);
  created.push(asphaltColor);

  const [abCanvas, abCtx] = createCanvas(256, 256);
  abCtx.fillStyle = '#787878';
  abCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = (i * 97 + 13) % 256;
    const y = (i * 193 + 31) % 256;
    const v = 88 + ((i * 53) % 72);
    abCtx.fillStyle = `rgb(${v},${v},${v})`;
    abCtx.fillRect(x, y, 2, 2);
  }
  const asphaltBump = finalizeTexture(abCanvas, false, 12, 2.2, maxAnisotropy);
  created.push(asphaltBump);

  // 4. Weathered South Indian Concrete Footpath Pavers (albedo + bump)
  const [pvCanvas, pvCtx] = createCanvas(512, 512);
  pvCtx.fillStyle = '#a89a87';
  pvCtx.fillRect(0, 0, 512, 512);
  const slab = 128;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const tint = ((gx * 7 + gy * 13) % 5) * 4 - 8;
      pvCtx.fillStyle = `rgb(${168 + tint}, ${155 + tint}, ${137 + tint})`;
      pvCtx.fillRect(gx * slab + 3, gy * slab + 3, slab - 6, slab - 6);
      pvCtx.strokeStyle = '#6f6457';
      pvCtx.lineWidth = 4;
      pvCtx.strokeRect(gx * slab + 2, gy * slab + 2, slab - 4, slab - 4);
    }
  }
  for (let i = 0; i < 1600; i++) {
    const x = (i * 167) % 512;
    const y = (i * 311) % 512;
    pvCtx.fillStyle = i % 2 === 0 ? 'rgba(65,52,38,0.09)' : 'rgba(245,235,218,0.07)';
    pvCtx.fillRect(x, y, 3, 2);
  }
  const paverColor = finalizeTexture(pvCanvas, true, 14, 1.4, maxAnisotropy);
  created.push(paverColor);

  const [pvbCanvas, pvbCtx] = createCanvas(256, 256);
  pvbCtx.fillStyle = '#bcbcbc';
  pvbCtx.fillRect(0, 0, 256, 256);
  pvbCtx.strokeStyle = '#3c3c3c';
  pvbCtx.lineWidth = 4;
  for (let g = 0; g < 256; g += 64) {
    pvbCtx.beginPath();
    pvbCtx.moveTo(g, 0);
    pvbCtx.lineTo(g, 256);
    pvbCtx.moveTo(0, g);
    pvbCtx.lineTo(256, g);
    pvbCtx.stroke();
  }
  const paverBump = finalizeTexture(pvbCanvas, false, 14, 1.4, maxAnisotropy);
  created.push(paverBump);

  // 5. Rich Hand-Polished Burma Teakwood Grain with Subtle Knots (albedo + bump)
  const [tCanvas, tCtx] = createCanvas(512, 512);
  tCtx.fillStyle = '#4e2e1b';
  tCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.045) * 11 + Math.cos(y * 0.13) * 5 + Math.sin(y * 0.31) * 2;
    const shade = 64 + Math.floor(wave);
    tCtx.fillStyle = `rgb(${shade + 20}, ${Math.floor(shade * 0.61)}, ${Math.floor(shade * 0.34)})`;
    tCtx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 36; i++) {
    tCtx.fillStyle = i % 3 === 0 ? 'rgba(20,10,4,0.22)' : 'rgba(130,82,42,0.12)';
    tCtx.fillRect(0, (i * 19) % 512, 512, 1.5);
  }
  // Organic wood knots
  for (const [kx, ky, kr] of [
    [140, 180, 18],
    [360, 390, 14],
  ]) {
    const kGrad = tCtx.createRadialGradient(kx, ky, 2, kx, ky, kr);
    kGrad.addColorStop(0, 'rgba(26,13,6,0.68)');
    kGrad.addColorStop(0.6, 'rgba(62,34,16,0.35)');
    kGrad.addColorStop(1, 'rgba(62,34,16,0)');
    tCtx.fillStyle = kGrad;
    tCtx.beginPath();
    tCtx.ellipse(kx, ky, kr * 1.9, kr * 0.75, 0.08, 0, Math.PI * 2);
    tCtx.fill();
  }
  const teakColor = finalizeTexture(tCanvas, true, 2, 2, maxAnisotropy);
  created.push(teakColor);

  const [tbCanvas, tbCtx] = createCanvas(256, 256);
  tbCtx.fillStyle = '#808080';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const v = 112 + Math.floor(Math.sin(y * 0.19) * 22 + Math.cos(y * 0.43) * 7);
    tbCtx.fillStyle = `rgb(${v},${v},${v})`;
    tbCtx.fillRect(0, y, 256, 2);
  }
  const teakBump = finalizeTexture(tbCanvas, false, 2, 2, maxAnisotropy);
  created.push(teakBump);

  // 6. Counter Heritage Ceramic Tile Apron
  const [cCanvas, cCtx] = createCanvas(256, 256);
  cCtx.fillStyle = '#e7dcc8';
  cCtx.fillRect(0, 0, 256, 256);
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const alt = (gx + gy) % 2 === 0;
      cCtx.fillStyle = alt ? '#ede3cf' : '#25524b';
      cCtx.fillRect(gx * 64 + 3, gy * 64 + 3, 58, 58);
      if (!alt) {
        cCtx.fillStyle = '#c89446';
        cCtx.beginPath();
        cCtx.arc(gx * 64 + 32, gy * 64 + 32, 8, 0, Math.PI * 2);
        cCtx.fill();
      }
    }
  }
  const tileApronColor = finalizeTexture(cCanvas, true, 4, 1.5, maxAnisotropy);
  created.push(tileApronColor);

  // 7. Hammered Brass & Copper Micro-Relief Bump Map
  const [bCanvas, bCtx] = createCanvas(256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 480; i++) {
    const x = (i * 61) % 256;
    const y = (i * 107) % 256;
    const grad = bCtx.createRadialGradient(x, y, 1, x, y, 10);
    grad.addColorStop(0, 'rgba(186,186,186,0.48)');
    grad.addColorStop(1, 'rgba(102,102,102,0)');
    bCtx.fillStyle = grad;
    bCtx.beginPath();
    bCtx.arc(x, y, 10, 0, Math.PI * 2);
    bCtx.fill();
  }
  const brassBump = finalizeTexture(bCanvas, false, 2, 2, maxAnisotropy);
  created.push(brassBump);

  // 8. Corrugated Rolling Steel Shutter Bump Map
  const [shCanvas, shCtx] = createCanvas(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = Math.round(128 + Math.sin((y / 256) * Math.PI * 22) * 85);
    shCtx.fillStyle = `rgb(${v},${v},${v})`;
    shCtx.fillRect(0, y, 256, 1);
  }
  const shutterBump = finalizeTexture(shCanvas, false, 1, 1, maxAnisotropy);
  created.push(shutterBump);

  // 9. Coimbatore Chai Menu Chalkboard
  const [mCanvas, mCtx] = createCanvas(512, 320);
  mCtx.fillStyle = '#1b2421';
  mCtx.fillRect(0, 0, 512, 320);
  // Subtle chalk dust smudge texture
  for (let i = 0; i < 320; i++) {
    mCtx.fillStyle = 'rgba(245,238,224,0.025)';
    mCtx.fillRect((i * 137) % 512, (i * 97) % 320, 14, 6);
  }
  mCtx.strokeStyle = '#c9934a';
  mCtx.lineWidth = 6;
  mCtx.strokeRect(14, 14, 484, 292);
  mCtx.strokeStyle = 'rgba(245,234,220,0.28)';
  mCtx.lineWidth = 1.5;
  mCtx.strokeRect(24, 24, 464, 272);

  mCtx.fillStyle = '#f2c16b';
  mCtx.font = 'bold 30px Georgia, serif';
  mCtx.textAlign = 'center';
  mCtx.fillText('KOVAI BRASS CHAI MENU', 256, 68);

  mCtx.fillStyle = 'rgba(242,193,107,0.5)';
  mCtx.fillRect(96, 82, 320, 2);

  const items = [
    ['Cutting Chai', 'Rs. 20'],
    ['Fresh Inji (Ginger) Chai', 'Rs. 28'],
    ['Elakkai Masala Special', 'Rs. 35'],
    ['Kulhad Filter Kaapi', 'Rs. 30'],
    ['Osmania & Butter Bun', 'Rs. 25'],
  ];
  mCtx.font = '600 21px sans-serif';
  items.forEach(([name, price], i) => {
    const y = 126 + i * 36;
    mCtx.textAlign = 'left';
    mCtx.fillStyle = '#f5eadc';
    mCtx.fillText(name, 48, y);
    mCtx.textAlign = 'right';
    mCtx.fillStyle = '#f2c16b';
    mCtx.fillText(price, 464, y);
  });
  const chalkboardColor = finalizeTexture(mCanvas, true, 1, 1, maxAnisotropy);
  chalkboardColor.wrapS = THREE.ClampToEdgeWrapping;
  chalkboardColor.wrapT = THREE.ClampToEdgeWrapping;
  created.push(chalkboardColor);

  // 10. Shopfront Signboard Texture
  const [sCanvas, sCtx] = createCanvas(768, 160);
  sCtx.fillStyle = '#244b43';
  sCtx.fillRect(0, 0, 768, 160);
  sCtx.strokeStyle = '#d49a42';
  sCtx.lineWidth = 8;
  sCtx.strokeRect(8, 8, 752, 144);
  sCtx.fillStyle = '#f8d284';
  sCtx.font = 'bold 54px Georgia, serif';
  sCtx.textAlign = 'center';
  sCtx.fillText('KOVAI BRASS CHAI KADAI', 384, 88);
  sCtx.fillStyle = '#ead9be';
  sCtx.font = '600 22px sans-serif';
  sCtx.fillText('RS PURAM  ·  COIMBATORE  ·  EST. 1984', 384, 128);
  const signboardColor = finalizeTexture(sCanvas, true, 1, 1, maxAnisotropy);
  signboardColor.wrapS = THREE.ClampToEdgeWrapping;
  signboardColor.wrapT = THREE.ClampToEdgeWrapping;
  created.push(signboardColor);

  // 11. Soft Radial Contact Shadow Disc
  const [csCanvas, csCtx] = createCanvas(128, 128);
  const grad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.62, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowAlpha = new THREE.CanvasTexture(csCanvas);
  contactShadowAlpha.needsUpdate = true;
  created.push(contactShadowAlpha);

  // 12. Soft Volumetric Feathered Steam Wisp Texture (replaces hard opaque spheres!)
  const [stCanvas, stCtx] = createCanvas(128, 128);
  stCtx.clearRect(0, 0, 128, 128);
  const puffs = [
    [64, 64, 48, 0.42],
    [48, 56, 34, 0.3],
    [80, 62, 32, 0.28],
    [62, 46, 30, 0.25],
    [68, 78, 30, 0.22],
  ];
  for (const [px, py, pr, pa] of puffs) {
    const g = stCtx.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, `rgba(255,252,246,${pa})`);
    g.addColorStop(0.55, `rgba(255,250,242,${pa * 0.45})`);
    g.addColorStop(1, 'rgba(255,250,242,0)');
    stCtx.fillStyle = g;
    stCtx.beginPath();
    stCtx.arc(px, py, pr, 0, Math.PI * 2);
    stCtx.fill();
  }
  const softSteamSprite = new THREE.CanvasTexture(stCanvas);
  softSteamSprite.colorSpace = THREE.SRGBColorSpace;
  softSteamSprite.needsUpdate = true;
  created.push(softSteamSprite);

  // 13. Soft Sunlit Tropical Cloud Puff Texture
  const [clCanvas, clCtx] = createCanvas(256, 128);
  clCtx.clearRect(0, 0, 256, 128);
  const lobes = [
    [82, 74, 52, 0.55],
    [126, 56, 62, 0.65],
    [172, 72, 48, 0.52],
    [110, 80, 56, 0.48],
    [152, 82, 52, 0.45],
  ];
  for (const [cx, cy, cr, ca] of lobes) {
    const g = clCtx.createRadialGradient(cx, cy - cr * 0.2, 4, cx, cy, cr);
    g.addColorStop(0, `rgba(255,252,248,${ca})`);
    g.addColorStop(0.65, `rgba(244,238,232,${ca * 0.5})`);
    g.addColorStop(1, 'rgba(244,238,232,0)');
    clCtx.fillStyle = g;
    clCtx.beginPath();
    clCtx.arc(cx, cy, cr, 0, Math.PI * 2);
    clCtx.fill();
  }
  const cloudSprite = new THREE.CanvasTexture(clCanvas);
  cloudSprite.colorSpace = THREE.SRGBColorSpace;
  cloudSprite.needsUpdate = true;
  created.push(cloudSprite);

  return {
    floorColor,
    floorBump,
    plasterColor,
    plasterBump,
    asphaltColor,
    asphaltBump,
    paverColor,
    paverBump,
    teakColor,
    teakBump,
    tileApronColor,
    brassBump,
    shutterBump,
    chalkboardColor,
    signboardColor,
    contactShadowAlpha,
    softSteamSprite,
    cloudSprite,
    dispose: () => {
      for (const tex of created) {
        tex.dispose();
      }
    },
  };
}

import * as THREE from 'three';

export type BannerKind = 'flex' | 'poster' | 'sign';

export interface BannerTarget {
  id: string;
  label: string;
  kind: BannerKind;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  defaultTitle: string;
  defaultSubtitle: string;
  defaultBg: string;
  defaultFg: string;
  defaultAccent: string;
  mode: 'text' | 'image';
  title: string;
  subtitle: string;
  bgHex: string;
  fgHex: string;
  accentHex: string;
  imageName?: string;
  canvas?: HTMLCanvasElement;
  canvasTexture?: THREE.CanvasTexture;
  imageTexture?: THREE.Texture;
}

export interface BannerSummary {
  id: string;
  label: string;
  kind: BannerKind;
  mode: 'text' | 'image';
  title: string;
  subtitle: string;
  bgHex: string;
  fgHex: string;
  accentHex: string;
  imageName?: string;
}

export const BANNER_THEMES: readonly {
  id: string;
  label: string;
  bg: string;
  fg: string;
  accent: string;
}[] = [
  { id: 'royal_crimson', label: 'Crimson Gold', bg: '#580a16', fg: '#fde047', accent: '#991b1b' },
  { id: 'midnight_gold', label: 'Midnight Blue', bg: '#0f172a', fg: '#facc15', accent: '#1d4ed8' },
  { id: 'emerald_fest', label: 'Temple Emerald', bg: '#064e3b', fg: '#fef08a', accent: '#047857' },
  { id: 'saffron_blockbuster', label: 'Saffron Hit', bg: '#7c2d12', fg: '#ffffff', accent: '#ea580c' },
  { id: 'violet_imax', label: 'Dolby Purple', bg: '#3b0764', fg: '#fde047', accent: '#7e22ce' },
];

export function redrawSignCanvas(
  c: HTMLCanvasElement,
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex: string,
  accentHex: string,
): void {
  const ctx = c.getContext('2d')!;
  const w = c.width;
  const h = c.height;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const safeTitle = title.trim() || 'BANNER';
  let titleSize = 54;
  ctx.font = `700 ${titleSize}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  while (titleSize > 22 && ctx.measureText(safeTitle).width > w - 84) {
    titleSize -= 2;
    ctx.font = `700 ${titleSize}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  }
  ctx.fillText(safeTitle, w / 2, subtitle.trim() ? 104 : 128);

  const safeSub = subtitle.trim();
  if (safeSub) {
    ctx.fillStyle = accentHex;
    let subSize = 30;
    ctx.font = `600 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    while (subSize > 14 && ctx.measureText(safeSub).width > w - 84) {
      subSize -= 2;
      ctx.font = `600 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    }
    ctx.fillText(safeSub, w / 2, 174);
  }
}

export function redrawFlexBannerCanvas(
  c: HTMLCanvasElement,
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex: string,
  accentHex: string,
): void {
  const ctx = c.getContext('2d')!;
  const w = c.width;
  const h = c.height;

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, bgHex);
  bg.addColorStop(0.5, accentHex);
  bg.addColorStop(1, '#090d16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  for (const lx of [w * 0.16, w * 0.39, w * 0.61, w * 0.84]) {
    const glow = ctx.createRadialGradient(lx, 20, 14, lx, 160, 380);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.32)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }

  const medR = Math.min(165, h * 0.27);
  for (const mx of [175, w - 175]) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
    ctx.beginPath();
    ctx.arc(mx, h * 0.5, medR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = fgHex;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(mx, h * 0.41, medR * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mx, h * 0.72, medR * 0.54, Math.PI, 0);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.fillRect(0, 0, w, 34);
  ctx.fillRect(0, h - 34, w, 34);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let x = 28; x < w - 20; x += 56) {
    ctx.fillRect(x, 10, 28, 14);
    ctx.fillRect(x, h - 24, 28, 14);
  }

  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.fillStyle = 'rgba(10, 14, 23, 0.58)';
  ctx.fillRect(340, 62, w - 680, h - 124);

  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const safeTitle = title.trim() || 'NOW SHOWING';
  let titleSize = 132;
  ctx.font = `800 ${titleSize}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  while (titleSize > 42 && ctx.measureText(safeTitle).width > w - 760) {
    titleSize -= 4;
    ctx.font = `800 ${titleSize}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  }
  ctx.fillText(safeTitle, w / 2, subtitle.trim() ? h * 0.4 : h * 0.5);

  const safeSub = subtitle.trim();
  if (safeSub) {
    ctx.fillStyle = '#f8fafc';
    let subSize = 44;
    ctx.font = `700 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    while (subSize > 22 && ctx.measureText(safeSub).width > w - 760) {
      subSize -= 2;
      ctx.font = `700 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    }
    ctx.fillText(safeSub, w / 2, h * 0.68);
  }
}

export function redrawPosterCanvas(
  c: HTMLCanvasElement,
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex: string,
  accentHex: string,
): void {
  const ctx = c.getContext('2d')!;
  const w = c.width;
  const h = c.height;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(0.55, accentHex);
  grad.addColorStop(1, '#111827');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const halo = ctx.createRadialGradient(w * 0.5, h * 0.34, w * 0.04, w * 0.5, h * 0.34, w * 0.48);
  halo.addColorStop(0, 'rgba(253, 224, 71, 0.5)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h * 0.68);

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.27, Math.min(w, h) * 0.125, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(w * 0.31, h * 0.36, w * 0.38, h * 0.3);

  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(w * 0.27, h * 0.39, Math.min(w, h) * 0.082, 0, Math.PI * 2);
  ctx.arc(w * 0.73, h * 0.39, Math.min(w, h) * 0.082, 0, Math.PI * 2);
  ctx.fill();

  const boxX = w * 0.05;
  const boxY = h * 0.66;
  const boxW = w * 0.9;
  const boxH = h * 0.25;
  ctx.fillStyle = 'rgba(0,0,0,0.74)';
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = Math.max(4, w * 0.008);
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const safeTitle = title.trim() || 'NOW SHOWING';
  let tSize = Math.round(h * 0.072);
  ctx.font = `bold ${tSize}px sans-serif`;
  while (tSize > 20 && ctx.measureText(safeTitle).width > boxW * 0.9) {
    tSize -= 2;
    ctx.font = `bold ${tSize}px sans-serif`;
  }
  ctx.fillText(safeTitle, w * 0.5, boxY + boxH * 0.38);

  const safeSub = subtitle.trim() || '4K LASER · DOLBY ATMOS';
  let sSize = Math.round(h * 0.038);
  ctx.font = `bold ${sSize}px sans-serif`;
  while (sSize > 14 && ctx.measureText(safeSub).width > boxW * 0.9) {
    sSize -= 2;
    ctx.font = `bold ${sSize}px sans-serif`;
  }
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(safeSub, w * 0.5, boxY + boxH * 0.66);

  ctx.fillStyle = '#fb923c';
  ctx.font = `bold ${Math.round(h * 0.028)}px sans-serif`;
  ctx.fillText('DAILY 4 SHOWS · KAVERI CINEMAS', w * 0.5, boxY + boxH * 0.88);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = Math.max(8, w * 0.016);
  ctx.strokeRect(5, 5, w - 10, h - 10);
}

const STORAGE_PREFIX = 'kaveri_banner_v1_';

export class KaveriBannerManager {
  private readonly slots: BannerTarget[] = [];
  private readonly anisotropy: number;

  constructor(anisotropy = 4) {
    this.anisotropy = Math.min(8, anisotropy);
  }

  public registerSlot(slot: BannerTarget): void {
    this.slots.push(slot);
    this.applyTextToSlot(slot);
  }

  public restoreSaved(): void {
    for (const slot of this.slots) {
      try {
        const raw = localStorage.getItem(`${STORAGE_PREFIX}${slot.id}`);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as {
          mode?: 'text' | 'image';
          title?: string;
          subtitle?: string;
          bgHex?: string;
          fgHex?: string;
          accentHex?: string;
          imageName?: string;
          imageDataUrl?: string;
        };
        if (typeof parsed.title === 'string') slot.title = parsed.title;
        if (typeof parsed.subtitle === 'string') slot.subtitle = parsed.subtitle;
        if (typeof parsed.bgHex === 'string') slot.bgHex = parsed.bgHex;
        if (typeof parsed.fgHex === 'string') slot.fgHex = parsed.fgHex;
        if (typeof parsed.accentHex === 'string') slot.accentHex = parsed.accentHex;
        if (parsed.mode === 'image' && parsed.imageDataUrl) {
          void this.loadImageTextureOntoSlot(slot, parsed.imageDataUrl, parsed.imageName ?? 'Custom Banner');
        } else {
          slot.mode = 'text';
          this.applyTextToSlot(slot);
        }
      } catch {
        // Ignore malformed saved state
      }
    }
  }

  public hasCustomOverride(bannerId: string): boolean {
    try {
      return localStorage.getItem(`${STORAGE_PREFIX}${bannerId}`) !== null;
    } catch {
      return false;
    }
  }

  public setDefaultImageIfUnedited(bannerId: string, src: string, labelName: string): void {
    const slot = this.slots.find((s) => s.id === bannerId);
    if (!slot || this.hasCustomOverride(bannerId)) return;
    void this.loadImageTextureOntoSlot(slot, src, labelName).catch(() => {
      this.applyTextToSlot(slot);
    });
  }

  public syncScheduledMovieIfUnedited(title: string, subtitle: string): void {
    const flexSlot = this.slots.find((s) => s.id === 'flex');
    if (flexSlot && !this.hasCustomOverride('flex') && flexSlot.mode === 'text') {
      flexSlot.title = title;
      flexSlot.subtitle = subtitle;
      this.applyTextToSlot(flexSlot);
    }
  }

  public getSummaries(): BannerSummary[] {
    return this.slots.map((s) => ({
      id: s.id,
      label: s.label,
      kind: s.kind,
      mode: s.mode,
      title: s.title,
      subtitle: s.subtitle,
      bgHex: s.bgHex,
      fgHex: s.fgHex,
      accentHex: s.accentHex,
      imageName: s.imageName,
    }));
  }

  public updateBannerText(
    bannerId: string,
    patch: { title?: string; subtitle?: string; bgHex?: string; fgHex?: string; accentHex?: string },
  ): BannerSummary[] {
    const slot = this.slots.find((s) => s.id === bannerId);
    if (!slot) return this.getSummaries();
    if (patch.title !== undefined) slot.title = patch.title;
    if (patch.subtitle !== undefined) slot.subtitle = patch.subtitle;
    if (patch.bgHex !== undefined) slot.bgHex = patch.bgHex;
    if (patch.fgHex !== undefined) slot.fgHex = patch.fgHex;
    if (patch.accentHex !== undefined) slot.accentHex = patch.accentHex;
    slot.mode = 'text';
    slot.imageName = undefined;
    this.applyTextToSlot(slot);
    this.saveState(slot);
    return this.getSummaries();
  }

  public async updateBannerImage(
    bannerId: string,
    imageDataUrl: string,
    imageName: string,
  ): Promise<BannerSummary[]> {
    const slot = this.slots.find((s) => s.id === bannerId);
    if (!slot) return this.getSummaries();
    await this.loadImageTextureOntoSlot(slot, imageDataUrl, imageName);
    this.saveState(slot, imageDataUrl);
    return this.getSummaries();
  }

  public resetBanner(bannerId: string): BannerSummary[] {
    const slot = this.slots.find((s) => s.id === bannerId);
    if (!slot) return this.getSummaries();
    slot.mode = 'text';
    slot.title = slot.defaultTitle;
    slot.subtitle = slot.defaultSubtitle;
    slot.bgHex = slot.defaultBg;
    slot.fgHex = slot.defaultFg;
    slot.accentHex = slot.defaultAccent;
    slot.imageName = undefined;
    try {
      localStorage.removeItem(`${STORAGE_PREFIX}${slot.id}`);
    } catch {
      // Ignore storage errors
    }
    this.applyTextToSlot(slot);
    return this.getSummaries();
  }

  public dispose(): void {
    for (const s of this.slots) {
      s.canvasTexture?.dispose();
      s.imageTexture?.dispose();
      s.material.dispose();
    }
    this.slots.length = 0;
  }

  private saveState(slot: BannerTarget, imageDataUrl?: string): void {
    try {
      localStorage.setItem(
        `${STORAGE_PREFIX}${slot.id}`,
        JSON.stringify({
          mode: slot.mode,
          title: slot.title,
          subtitle: slot.subtitle,
          bgHex: slot.bgHex,
          fgHex: slot.fgHex,
          accentHex: slot.accentHex,
          imageName: slot.imageName,
          imageDataUrl: slot.mode === 'image' ? imageDataUrl : undefined,
        }),
      );
    } catch {
      // Ignore storage quota or serialization errors
    }
  }

  private applyTextToSlot(slot: BannerTarget): void {
    if (!slot.canvas || !slot.canvasTexture) {
      const c = document.createElement('canvas');
      if (slot.kind === 'poster') {
        c.width = 768;
        c.height = 672;
      } else if (slot.kind === 'flex') {
        c.width = 2048;
        c.height = 672;
      } else {
        c.width = 1024;
        c.height = 256;
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = this.anisotropy;
      slot.canvas = c;
      slot.canvasTexture = tex;
    }

    if (slot.kind === 'poster') {
      redrawPosterCanvas(slot.canvas, slot.title, slot.subtitle, slot.bgHex, slot.fgHex, slot.accentHex);
    } else if (slot.kind === 'flex') {
      redrawFlexBannerCanvas(slot.canvas, slot.title, slot.subtitle, slot.bgHex, slot.fgHex, slot.accentHex);
    } else {
      redrawSignCanvas(slot.canvas, slot.title, slot.subtitle, slot.bgHex, slot.fgHex, slot.accentHex);
    }
    slot.canvasTexture.needsUpdate = true;
    slot.material.map = slot.canvasTexture;
    slot.material.color.setHex(0xffffff);
    slot.material.needsUpdate = true;
  }

  private loadImageTextureOntoSlot(slot: BannerTarget, src: string, imageName: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        slot.imageTexture?.dispose();

        // Fill 100% of the full banner edge-to-edge in any uploaded image aspect ratio
        const targetW = slot.kind === 'poster' ? 1280 : 2048;
        const targetH = slot.kind === 'poster' ? 1080 : slot.kind === 'flex' ? 672 : 384;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d')!;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.anisotropy = this.anisotropy;
        tex.needsUpdate = true;

        slot.imageTexture = tex;
        slot.mode = 'image';
        slot.imageName = imageName;
        slot.material.map = tex;
        slot.material.color.setHex(0xffffff);
        slot.material.needsUpdate = true;
        resolve();
      };
      img.onerror = () => reject(new Error('Invalid banner image'));
      img.src = src;
    });
  }
}

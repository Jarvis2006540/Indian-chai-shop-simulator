import type { ResolvedQualityTier } from './qualitySettings';

export interface StreamedEntry {
  x: number;
  z: number;
  /** Optional priority tier: landmarks/hero stay loaded slightly farther */
  radiusBias?: number;
  setVisible: (visible: boolean, distSq: number) => void;
}

export interface StreamChunkStats {
  totalChunks: number;
  activeChunks: number;
  activeEntries: number;
  totalEntries: number;
  chunkSize: number;
  loadRadius: number;
}

/**
 * Spatial Grid World Streaming Manager for Kovai Nagar.
 * Groups static/animated district chunks, buildings, colleges, IT offices, and living houses
 * into fixed 56m x 56m spatial cells so distant objects are culled cleanly with zero per-frame
 * distance loops unless the player enters a new chunk or changes quality preset.
 */
export class WorldChunkStreamer<T extends StreamedEntry = StreamedEntry> {
  public readonly chunkSize: number;
  private readonly chunks = new Map<string, { cx: number; cz: number; entries: T[] }>();
  private lastPlayerChunkX = Number.NaN;
  private lastPlayerChunkZ = Number.NaN;
  private lastQualityTier: ResolvedQualityTier | '' = '';
  private activeChunks = 0;
  private activeEntries = 0;
  private totalEntries = 0;
  private lastLoadRadius = 190;

  constructor(chunkSize = 56) {
    this.chunkSize = Math.max(16, chunkSize);
  }

  public static getStreamRadiusForTier(tier: ResolvedQualityTier): number {
    switch (tier) {
      case 'potato':
        return 132;
      case 'balanced':
        return 196;
      case 'high':
        return 275;
    }
  }

  public getChunkCoord(worldCoord: number): number {
    return Math.floor(worldCoord / this.chunkSize);
  }

  public getChunkKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  public register(entry: T): void {
    const cx = this.getChunkCoord(entry.x);
    const cz = this.getChunkCoord(entry.z);
    const key = this.getChunkKey(cx, cz);
    let bucket = this.chunks.get(key);
    if (!bucket) {
      bucket = { cx, cz, entries: [] };
      this.chunks.set(key, bucket);
    }
    bucket.entries.push(entry);
    this.totalEntries += 1;
    // Force clean visibility sync on next update
    this.lastPlayerChunkX = Number.NaN;
  }

  public clear(): void {
    this.chunks.clear();
    this.lastPlayerChunkX = Number.NaN;
    this.lastPlayerChunkZ = Number.NaN;
    this.lastQualityTier = '';
    this.activeChunks = 0;
    this.activeEntries = 0;
    this.totalEntries = 0;
  }

  /**
   * Streams chunks around (playerX, playerZ). Recomputes visibility only when player moves
   * across a chunk boundary or changes quality tier (or forceRefresh is true), maximizing FPS.
   */
  public update(
    playerX: number,
    playerZ: number,
    qualityTier: ResolvedQualityTier,
    forceRefresh = false,
  ): boolean {
    const pCx = this.getChunkCoord(playerX);
    const pCz = this.getChunkCoord(playerZ);
    if (
      !forceRefresh &&
      pCx === this.lastPlayerChunkX &&
      pCz === this.lastPlayerChunkZ &&
      qualityTier === this.lastQualityTier
    ) {
      return false;
    }

    this.lastPlayerChunkX = pCx;
    this.lastPlayerChunkZ = pCz;
    this.lastQualityTier = qualityTier;

    const loadRadius = WorldChunkStreamer.getStreamRadiusForTier(qualityTier);
    this.lastLoadRadius = loadRadius;

    let activeChunkCount = 0;
    let activeEntryCount = 0;

    for (const chunk of this.chunks.values()) {
      const centerX = (chunk.cx + 0.5) * this.chunkSize;
      const centerZ = (chunk.cz + 0.5) * this.chunkSize;
      const chunkDistSq = (centerX - playerX) ** 2 + (centerZ - playerZ) ** 2;
      const maxRange = loadRadius + this.chunkSize * 0.72;
      const chunkPossiblyVisible = chunkDistSq <= maxRange * maxRange;

      if (!chunkPossiblyVisible) {
        for (let i = 0; i < chunk.entries.length; i++) {
          chunk.entries[i].setVisible(false, chunkDistSq);
        }
        continue;
      }

      activeChunkCount += 1;
      for (let i = 0; i < chunk.entries.length; i++) {
        const entry = chunk.entries[i];
        const dSq = (entry.x - playerX) ** 2 + (entry.z - playerZ) ** 2;
        const r = loadRadius + (entry.radiusBias ?? 0);
        const vis = dSq <= r * r;
        entry.setVisible(vis, dSq);
        if (vis) activeEntryCount += 1;
      }
    }

    this.activeChunks = activeChunkCount;
    this.activeEntries = activeEntryCount;
    return true;
  }

  public getStats(): StreamChunkStats {
    return {
      totalChunks: this.chunks.size,
      activeChunks: this.activeChunks,
      activeEntries: this.activeEntries,
      totalEntries: this.totalEntries,
      chunkSize: this.chunkSize,
      loadRadius: this.lastLoadRadius,
    };
  }
}

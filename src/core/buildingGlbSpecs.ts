// Auto-generated exact architectural bounds, floor slabs, stairs, piers, and furniture colliders
// extracted directly from the 4 1-meter building GLBs in public/models/coimbatore/buildings/.

export type BuildingGlbKey =
  | 'govt_college'
  | 'private_uni'
  | 'techpark'
  | 'police_station'
  | 'indianoil_pump'
  | 'kvb_bank'
  | 'maruti_showroom';

export interface GlbBox3 {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface GlbStairSpec {
  westMinX: number;
  westMaxX: number;
  eastMinX: number;
  eastMaxX: number;
  frontZ: number;
  landingFrontZ: number;
  landingBackZ: number;
  dividerMinX: number;
  dividerMaxX: number;
}

export interface GlbBuildingSpec {
  key: BuildingGlbKey;
  floorYs: readonly number[];
  floorHeight: number;
  buildingBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  compoundBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    gateHalfX: number;
    frontWallZ: number;
    wallHeight: number;
  };
  frontDoor: { halfX: number; z: number; height: number };
  frontDoors?: readonly { minX: number; maxX: number }[];
  openForecourt?: boolean;
  entranceSteps: {
    minX: number;
    maxX: number;
    topZ: number;
    bottomZ: number;
    topY: number;
    bottomY: number;
  };
  stairs: GlbStairSpec;
  liftPos: { x: number; z: number };
  interiorPiers: readonly GlbBox3[];
  furnitureBoxes: readonly GlbBox3[];
}

export const BUILDING_GLB_SPECS: Record<BuildingGlbKey, GlbBuildingSpec> = {
  "govt_college": {
    "key": "govt_college",
    "floorYs": [
      0.45,
      4.15,
      7.85,
      11.55
    ],
    "floorHeight": 3.7,
    "buildingBounds": {
      "minX": -15,
      "maxX": 15,
      "minZ": -11.2,
      "maxZ": 6.8
    },
    "compoundBounds": {
      "minX": -20,
      "maxX": 20,
      "minZ": -14,
      "maxZ": 14,
      "gateHalfX": 3.1,
      "frontWallZ": 14,
      "wallHeight": 1.9
    },
    "frontDoor": {
      "halfX": 1.3,
      "z": 6.8,
      "height": 2.5
    },
    "entranceSteps": {
      "minX": -4.2,
      "maxX": 4.2,
      "topZ": 10.2,
      "bottomZ": 11.55,
      "topY": 0.45,
      "bottomY": 0
    },
    "stairs": {
      "westMinX": -2.05,
      "westMaxX": -0.16,
      "eastMinX": 0.16,
      "eastMaxX": 2.05,
      "frontZ": -5.69,
      "landingFrontZ": -9.05,
      "landingBackZ": -10.2,
      "dividerMinX": -0.16,
      "dividerMaxX": 0.16
    },
    "liftPos": {
      "x": 2.6,
      "z": -2.5
    },
    "interiorPiers": [
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": -11.2,
        "maxZ": -7.4,
        "minY": 0.4,
        "maxY": 3.78
      },
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": -6,
        "maxZ": 1.6,
        "minY": 0.4,
        "maxY": 3.78
      },
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": 3,
        "maxZ": 6.8,
        "minY": 0.4,
        "maxY": 3.78
      },
      {
        "minX": 3.11,
        "maxX": 3.29,
        "minZ": -11.2,
        "maxZ": -7.4,
        "minY": 0.4,
        "maxY": 3.78
      },
      {
        "minX": 3.11,
        "maxX": 3.29,
        "minZ": -6,
        "maxZ": 1.6,
        "minY": 0.4,
        "maxY": 3.78
      },
      {
        "minX": 3.11,
        "maxX": 3.29,
        "minZ": 3,
        "maxZ": 6.8,
        "minY": 0.4,
        "maxY": 3.78
      },
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": -11.2,
        "maxZ": -7.4,
        "minY": 4.1,
        "maxY": 7.48
      },
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": -6,
        "maxZ": 1.6,
        "minY": 4.1,
        "maxY": 7.48
      },
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": 3,
        "maxZ": 6.8,
        "minY": 4.1,
        "maxY": 7.48
      },
      {
        "minX": 3.11,
        "maxX": 3.29,
        "minZ": -11.2,
        "maxZ": -7.4,
        "minY": 4.1,
        "maxY": 7.48
      },
      {
        "minX": 3.11,
        "maxX": 3.29,
        "minZ": -6,
        "maxZ": 1.6,
        "minY": 4.1,
        "maxY": 7.48
      },
      {
        "minX": 3.11,
        "maxX": 3.29,
        "minZ": 3,
        "maxZ": 6.8,
        "minY": 4.1,
        "maxY": 7.48
      },
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": -11.2,
        "maxZ": -7.4,
        "minY": 7.8,
        "maxY": 11.18
      },
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": -6,
        "maxZ": 1.6,
        "minY": 7.8,
        "maxY": 11.18
      },
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": 3,
        "maxZ": 6.8,
        "minY": 7.8,
        "maxY": 11.18
      },
      {
        "minX": 3.11,
        "maxX": 3.29,
        "minZ": -11.2,
        "maxZ": -7.4,
        "minY": 7.8,
        "maxY": 11.18
      },
      {
        "minX": 3.11,
        "maxX": 3.29,
        "minZ": -6,
        "maxZ": 1.6,
        "minY": 7.8,
        "maxY": 11.18
      },
      {
        "minX": 3.11,
        "maxX": 3.29,
        "minZ": 3,
        "maxZ": 6.8,
        "minY": 7.8,
        "maxY": 11.18
      },
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": -11.2,
        "maxZ": -7.4,
        "minY": 11.5,
        "maxY": 14.88
      },
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": -6,
        "maxZ": 1.6,
        "minY": 11.5,
        "maxY": 14.88
      },
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": 3,
        "maxZ": 6.8,
        "minY": 11.5,
        "maxY": 14.88
      },
      {
        "minX": 3.11,
        "maxX": 3.29,
        "minZ": -11.2,
        "maxZ": -7.4,
        "minY": 11.5,
        "maxY": 14.88
      },
      {
        "minX": 3.11,
        "maxX": 3.29,
        "minZ": -6,
        "maxZ": 1.6,
        "minY": 11.5,
        "maxY": 14.88
      },
      {
        "minX": 3.11,
        "maxX": 3.29,
        "minZ": 3,
        "maxZ": 6.8,
        "minY": 11.5,
        "maxY": 14.88
      }
    ],
    "furnitureBoxes": [
      {
        "minX": -10.18,
        "maxX": -8.82,
        "minZ": -5.56,
        "maxZ": -4.37,
        "minY": 0.4,
        "maxY": 1.84
      },
      {
        "minX": -10.18,
        "maxX": -8.82,
        "minZ": 0.64,
        "maxZ": 1.83,
        "minY": 0.4,
        "maxY": 1.84
      },
      {
        "minX": -14.47,
        "maxX": -13.93,
        "minZ": -3.2,
        "maxZ": -1.2,
        "minY": 0.4,
        "maxY": 2.7
      },
      {
        "minX": 1.83,
        "maxX": 2.32,
        "minZ": -0.82,
        "maxZ": 0.82,
        "minY": 0.4,
        "maxY": 1.51
      },
      {
        "minX": 12.85,
        "maxX": 13.55,
        "minZ": -8.9,
        "maxZ": -7.5,
        "minY": 0.4,
        "maxY": 2.06
      },
      {
        "minX": 6.37,
        "maxX": 8.03,
        "minZ": -5.03,
        "maxZ": -3.37,
        "minY": 0.4,
        "maxY": 1.44
      },
      {
        "minX": 6.37,
        "maxX": 8.03,
        "minZ": 0.47,
        "maxZ": 2.13,
        "minY": 0.4,
        "maxY": 1.44
      },
      {
        "minX": 10.57,
        "maxX": 12.23,
        "minZ": -5.03,
        "maxZ": -3.37,
        "minY": 0.4,
        "maxY": 1.44
      },
      {
        "minX": 10.57,
        "maxX": 12.23,
        "minZ": 0.47,
        "maxZ": 2.13,
        "minY": 0.4,
        "maxY": 1.44
      },
      {
        "minX": -13.28,
        "maxX": -11.92,
        "minZ": -7.36,
        "maxZ": -6.17,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": -10.28,
        "maxX": -8.92,
        "minZ": -7.36,
        "maxZ": -6.17,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": -7.28,
        "maxX": -5.92,
        "minZ": -7.36,
        "maxZ": -6.17,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": -13.28,
        "maxX": -11.92,
        "minZ": -3.96,
        "maxZ": -2.77,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": -10.28,
        "maxX": -8.92,
        "minZ": -3.96,
        "maxZ": -2.77,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": -7.28,
        "maxX": -5.92,
        "minZ": -3.96,
        "maxZ": -2.77,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": -13.28,
        "maxX": -11.92,
        "minZ": -0.56,
        "maxZ": 0.63,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": -10.28,
        "maxX": -8.92,
        "minZ": -0.56,
        "maxZ": 0.63,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": -7.28,
        "maxX": -5.92,
        "minZ": -0.56,
        "maxZ": 0.63,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": -13.28,
        "maxX": -11.92,
        "minZ": 2.84,
        "maxZ": 4.03,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": -10.28,
        "maxX": -8.92,
        "minZ": 2.84,
        "maxZ": 4.03,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": -7.28,
        "maxX": -5.92,
        "minZ": 2.84,
        "maxZ": 4.03,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": 6.1,
        "maxX": 6.9,
        "minZ": -10.77,
        "maxZ": -9.8,
        "minY": 4.1,
        "maxY": 6.45
      },
      {
        "minX": 8.1,
        "maxX": 8.9,
        "minZ": -10.77,
        "maxZ": -9.8,
        "minY": 4.1,
        "maxY": 6.45
      },
      {
        "minX": 10.1,
        "maxX": 10.9,
        "minZ": -10.77,
        "maxZ": -9.8,
        "minY": 4.1,
        "maxY": 6.45
      },
      {
        "minX": 5.72,
        "maxX": 7.08,
        "minZ": -1.76,
        "maxZ": -0.57,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": 5.72,
        "maxX": 7.08,
        "minZ": 2.24,
        "maxZ": 3.43,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": 10.72,
        "maxX": 12.08,
        "minZ": -1.76,
        "maxZ": -0.57,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": 10.72,
        "maxX": 12.08,
        "minZ": 2.24,
        "maxZ": 3.43,
        "minY": 4.1,
        "maxY": 5.54
      },
      {
        "minX": -12.22,
        "maxX": -10.97,
        "minZ": -6.24,
        "maxZ": -5.38,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": -9.82,
        "maxX": -8.57,
        "minZ": -6.24,
        "maxZ": -5.38,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": -7.42,
        "maxX": -6.17,
        "minZ": -6.24,
        "maxZ": -5.38,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": -12.22,
        "maxX": -10.97,
        "minZ": -3.64,
        "maxZ": -2.78,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": -9.82,
        "maxX": -8.57,
        "minZ": -3.64,
        "maxZ": -2.78,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": -7.42,
        "maxX": -6.17,
        "minZ": -3.64,
        "maxZ": -2.78,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": -12.22,
        "maxX": -10.97,
        "minZ": -1.04,
        "maxZ": -0.18,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": -9.82,
        "maxX": -8.57,
        "minZ": -1.04,
        "maxZ": -0.18,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": -7.42,
        "maxX": -6.17,
        "minZ": -1.04,
        "maxZ": -0.18,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": -12.22,
        "maxX": -10.97,
        "minZ": 1.56,
        "maxZ": 2.42,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": -9.82,
        "maxX": -8.57,
        "minZ": 1.56,
        "maxZ": 2.42,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": -7.42,
        "maxX": -6.17,
        "minZ": 1.56,
        "maxZ": 2.42,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": 6.17,
        "maxX": 7.42,
        "minZ": -6.24,
        "maxZ": -5.38,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": 8.57,
        "maxX": 9.82,
        "minZ": -6.24,
        "maxZ": -5.38,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": 10.98,
        "maxX": 12.23,
        "minZ": -6.24,
        "maxZ": -5.38,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": 6.17,
        "maxX": 7.42,
        "minZ": -3.64,
        "maxZ": -2.78,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": 8.57,
        "maxX": 9.82,
        "minZ": -3.64,
        "maxZ": -2.78,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": 10.98,
        "maxX": 12.23,
        "minZ": -3.64,
        "maxZ": -2.78,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": 6.17,
        "maxX": 7.42,
        "minZ": -1.04,
        "maxZ": -0.18,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": 8.57,
        "maxX": 9.82,
        "minZ": -1.04,
        "maxZ": -0.18,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": 10.98,
        "maxX": 12.23,
        "minZ": -1.04,
        "maxZ": -0.18,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": 6.17,
        "maxX": 7.42,
        "minZ": 1.56,
        "maxZ": 2.42,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": 8.57,
        "maxX": 9.82,
        "minZ": 1.56,
        "maxZ": 2.42,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": 10.98,
        "maxX": 12.23,
        "minZ": 1.56,
        "maxZ": 2.42,
        "minY": 7.8,
        "maxY": 8.86
      },
      {
        "minX": -12.47,
        "maxX": -11.93,
        "minZ": -7.1,
        "maxZ": -4.9,
        "minY": 11.5,
        "maxY": 13.8
      },
      {
        "minX": -9.47,
        "maxX": -8.93,
        "minZ": -7.1,
        "maxZ": -4.9,
        "minY": 11.5,
        "maxY": 13.8
      },
      {
        "minX": -6.47,
        "maxX": -5.93,
        "minZ": -7.1,
        "maxZ": -4.9,
        "minY": 11.5,
        "maxY": 13.8
      }
    ]
  },
  "private_uni": {
    "key": "private_uni",
    "floorYs": [
      0.48,
      4.28,
      8.08,
      11.88
    ],
    "floorHeight": 3.8,
    "buildingBounds": {
      "minX": -17,
      "maxX": 17,
      "minZ": -13.6,
      "maxZ": 8.4
    },
    "compoundBounds": {
      "minX": -23,
      "maxX": 23,
      "minZ": -17,
      "maxZ": 17,
      "gateHalfX": 3.6,
      "frontWallZ": 17,
      "wallHeight": 1.85
    },
    "frontDoor": {
      "halfX": 1.5,
      "z": 8.4,
      "height": 2.6
    },
    "entranceSteps": {
      "minX": -5.3,
      "maxX": 5.3,
      "topZ": 12.4,
      "bottomZ": 13.9,
      "topY": 0.48,
      "bottomY": 0
    },
    "stairs": {
      "westMinX": -2.25,
      "westMaxX": -0.18,
      "eastMinX": 0.18,
      "eastMaxX": 2.25,
      "frontZ": -7.49,
      "landingFrontZ": -11.15,
      "landingBackZ": -12.3,
      "dividerMinX": -0.18,
      "dividerMaxX": 0.18
    },
    "liftPos": {
      "x": 3.2,
      "z": -3.2
    },
    "interiorPiers": [
      {
        "minX": -4.69,
        "maxX": -4.51,
        "minZ": -13.6,
        "maxZ": -8.9,
        "minY": 0.43,
        "maxY": 3.91
      },
      {
        "minX": -4.69,
        "maxX": -4.51,
        "minZ": -7.3,
        "maxZ": 1.6,
        "minY": 0.43,
        "maxY": 3.91
      },
      {
        "minX": -4.69,
        "maxX": -4.51,
        "minZ": 3.2,
        "maxZ": 8.4,
        "minY": 0.43,
        "maxY": 3.91
      },
      {
        "minX": 4.51,
        "maxX": 4.69,
        "minZ": -13.6,
        "maxZ": -8.9,
        "minY": 0.43,
        "maxY": 3.91
      },
      {
        "minX": 4.51,
        "maxX": 4.69,
        "minZ": -7.3,
        "maxZ": 1.6,
        "minY": 0.43,
        "maxY": 3.91
      },
      {
        "minX": 4.51,
        "maxX": 4.69,
        "minZ": 3.2,
        "maxZ": 8.4,
        "minY": 0.43,
        "maxY": 3.91
      },
      {
        "minX": -4.69,
        "maxX": -4.51,
        "minZ": -13.6,
        "maxZ": -8.9,
        "minY": 4.23,
        "maxY": 7.71
      },
      {
        "minX": -4.69,
        "maxX": -4.51,
        "minZ": -7.3,
        "maxZ": 1.6,
        "minY": 4.23,
        "maxY": 7.71
      },
      {
        "minX": -4.69,
        "maxX": -4.51,
        "minZ": 3.2,
        "maxZ": 8.4,
        "minY": 4.23,
        "maxY": 7.71
      },
      {
        "minX": 4.51,
        "maxX": 4.69,
        "minZ": -13.6,
        "maxZ": -8.9,
        "minY": 4.23,
        "maxY": 7.71
      },
      {
        "minX": 4.51,
        "maxX": 4.69,
        "minZ": -7.3,
        "maxZ": 1.6,
        "minY": 4.23,
        "maxY": 7.71
      },
      {
        "minX": 4.51,
        "maxX": 4.69,
        "minZ": 3.2,
        "maxZ": 8.4,
        "minY": 4.23,
        "maxY": 7.71
      },
      {
        "minX": -4.69,
        "maxX": -4.51,
        "minZ": -13.6,
        "maxZ": -8.9,
        "minY": 8.03,
        "maxY": 11.51
      },
      {
        "minX": -4.69,
        "maxX": -4.51,
        "minZ": -7.3,
        "maxZ": 1.6,
        "minY": 8.03,
        "maxY": 11.51
      },
      {
        "minX": -4.69,
        "maxX": -4.51,
        "minZ": 3.2,
        "maxZ": 8.4,
        "minY": 8.03,
        "maxY": 11.51
      },
      {
        "minX": 4.51,
        "maxX": 4.69,
        "minZ": -13.6,
        "maxZ": -8.9,
        "minY": 8.03,
        "maxY": 11.51
      },
      {
        "minX": 4.51,
        "maxX": 4.69,
        "minZ": -7.3,
        "maxZ": 1.6,
        "minY": 8.03,
        "maxY": 11.51
      },
      {
        "minX": 4.51,
        "maxX": 4.69,
        "minZ": 3.2,
        "maxZ": 8.4,
        "minY": 8.03,
        "maxY": 11.51
      },
      {
        "minX": -4.69,
        "maxX": -4.51,
        "minZ": -13.6,
        "maxZ": -8.9,
        "minY": 11.83,
        "maxY": 15.31
      },
      {
        "minX": -4.69,
        "maxX": -4.51,
        "minZ": -7.3,
        "maxZ": 1.6,
        "minY": 11.83,
        "maxY": 15.31
      },
      {
        "minX": -4.69,
        "maxX": -4.51,
        "minZ": 3.2,
        "maxZ": 8.4,
        "minY": 11.83,
        "maxY": 15.31
      },
      {
        "minX": 4.51,
        "maxX": 4.69,
        "minZ": -13.6,
        "maxZ": -8.9,
        "minY": 11.83,
        "maxY": 15.31
      },
      {
        "minX": 4.51,
        "maxX": 4.69,
        "minZ": -7.3,
        "maxZ": 1.6,
        "minY": 11.83,
        "maxY": 15.31
      },
      {
        "minX": 4.51,
        "maxX": 4.69,
        "minZ": 3.2,
        "maxZ": 8.4,
        "minY": 11.83,
        "maxY": 15.31
      },
      {
        "minX": -13.2,
        "maxX": -13,
        "minZ": -5.04,
        "maxZ": -4.96,
        "minY": 11.83,
        "maxY": 14.53
      },
      {
        "minX": -8.6,
        "maxX": -8.4,
        "minZ": -5.04,
        "maxZ": -4.96,
        "minY": 11.83,
        "maxY": 14.53
      },
      {
        "minX": -13.2,
        "maxX": -12.8,
        "minZ": -0.24,
        "maxZ": -0.16,
        "minY": 11.83,
        "maxY": 14.53
      },
      {
        "minX": -11.4,
        "maxX": -11.25,
        "minZ": -0.24,
        "maxZ": -0.16,
        "minY": 11.83,
        "maxY": 14.53
      },
      {
        "minX": -9.95,
        "maxX": -9.9,
        "minZ": -0.24,
        "maxZ": -0.16,
        "minY": 11.83,
        "maxY": 14.53
      },
      {
        "minX": -8.7,
        "maxX": -8.4,
        "minZ": -0.24,
        "maxZ": -0.16,
        "minY": 11.83,
        "maxY": 14.53
      },
      {
        "minX": -13.24,
        "maxX": -13.16,
        "minZ": -5,
        "maxZ": -4.8,
        "minY": 11.83,
        "maxY": 14.53
      },
      {
        "minX": -13.24,
        "maxX": -13.16,
        "minZ": -0.4,
        "maxZ": -0.2,
        "minY": 11.83,
        "maxY": 14.53
      },
      {
        "minX": -8.44,
        "maxX": -8.36,
        "minZ": -5,
        "maxZ": -4.8,
        "minY": 11.83,
        "maxY": 14.53
      },
      {
        "minX": -8.44,
        "maxX": -8.36,
        "minZ": -0.4,
        "maxZ": -0.2,
        "minY": 11.83,
        "maxY": 14.53
      }
    ],
    "furnitureBoxes": [
      {
        "minX": -1.86,
        "maxX": 1.86,
        "minZ": -4.75,
        "maxZ": -3.38,
        "minY": 0.43,
        "maxY": 1.78
      },
      {
        "minX": 3.56,
        "maxX": 4.02,
        "minZ": -0.9,
        "maxZ": 0.5,
        "minY": 0.43,
        "maxY": 2.63
      },
      {
        "minX": -11.16,
        "maxX": -9.97,
        "minZ": -9.48,
        "maxZ": -8.12,
        "minY": 0.43,
        "maxY": 1.87
      },
      {
        "minX": -11.16,
        "maxX": -9.97,
        "minZ": -5.28,
        "maxZ": -3.92,
        "minY": 0.43,
        "maxY": 1.87
      },
      {
        "minX": -13,
        "maxX": -8.6,
        "minZ": 1.78,
        "maxZ": 4.22,
        "minY": 0.43,
        "maxY": 1.64
      },
      {
        "minX": 14.45,
        "maxX": 15.15,
        "minZ": -10.1,
        "maxZ": -8.7,
        "minY": 0.43,
        "maxY": 2.09
      },
      {
        "minX": 7.37,
        "maxX": 9.03,
        "minZ": -5.63,
        "maxZ": -3.97,
        "minY": 0.43,
        "maxY": 1.47
      },
      {
        "minX": 7.37,
        "maxX": 9.03,
        "minZ": -1.03,
        "maxZ": 0.63,
        "minY": 0.43,
        "maxY": 1.47
      },
      {
        "minX": 7.37,
        "maxX": 9.03,
        "minZ": 3.37,
        "maxZ": 5.03,
        "minY": 0.43,
        "maxY": 1.47
      },
      {
        "minX": 12.17,
        "maxX": 13.83,
        "minZ": -5.63,
        "maxZ": -3.97,
        "minY": 0.43,
        "maxY": 1.47
      },
      {
        "minX": 12.17,
        "maxX": 13.83,
        "minZ": -1.03,
        "maxZ": 0.63,
        "minY": 0.43,
        "maxY": 1.47
      },
      {
        "minX": 12.17,
        "maxX": 13.83,
        "minZ": 3.37,
        "maxZ": 5.03,
        "minY": 0.43,
        "maxY": 1.47
      },
      {
        "minX": -14.88,
        "maxX": -13.52,
        "minZ": -8.36,
        "maxZ": -7.17,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": -11.48,
        "maxX": -10.12,
        "minZ": -8.36,
        "maxZ": -7.17,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": -8.08,
        "maxX": -6.72,
        "minZ": -8.36,
        "maxZ": -7.17,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": -14.88,
        "maxX": -13.52,
        "minZ": -4.56,
        "maxZ": -3.37,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": -11.48,
        "maxX": -10.12,
        "minZ": -4.56,
        "maxZ": -3.37,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": -8.08,
        "maxX": -6.72,
        "minZ": -4.56,
        "maxZ": -3.37,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": -14.88,
        "maxX": -13.52,
        "minZ": -0.76,
        "maxZ": 0.43,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": -11.48,
        "maxX": -10.12,
        "minZ": -0.76,
        "maxZ": 0.43,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": -8.08,
        "maxX": -6.72,
        "minZ": -0.76,
        "maxZ": 0.43,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": -14.88,
        "maxX": -13.52,
        "minZ": 3.04,
        "maxZ": 4.23,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": -11.48,
        "maxX": -10.12,
        "minZ": 3.04,
        "maxZ": 4.23,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": -8.08,
        "maxX": -6.72,
        "minZ": 3.04,
        "maxZ": 4.23,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": 6.8,
        "maxX": 7.6,
        "minZ": -13.17,
        "maxZ": -12.2,
        "minY": 4.23,
        "maxY": 6.58
      },
      {
        "minX": 9.2,
        "maxX": 10,
        "minZ": -13.17,
        "maxZ": -12.2,
        "minY": 4.23,
        "maxY": 6.58
      },
      {
        "minX": 11.6,
        "maxX": 12.4,
        "minZ": -13.17,
        "maxZ": -12.2,
        "minY": 4.23,
        "maxY": 6.58
      },
      {
        "minX": 14,
        "maxX": 14.8,
        "minZ": -13.17,
        "maxZ": -12.2,
        "minY": 4.23,
        "maxY": 6.58
      },
      {
        "minX": 6.72,
        "maxX": 8.08,
        "minZ": -3.96,
        "maxZ": -2.77,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": 10.12,
        "maxX": 11.48,
        "minZ": -3.96,
        "maxZ": -2.77,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": 13.52,
        "maxX": 14.88,
        "minZ": -3.96,
        "maxZ": -2.77,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": 6.72,
        "maxX": 8.08,
        "minZ": -0.16,
        "maxZ": 1.03,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": 10.12,
        "maxX": 11.48,
        "minZ": -0.16,
        "maxZ": 1.03,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": 13.52,
        "maxX": 14.88,
        "minZ": -0.16,
        "maxZ": 1.03,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": 6.72,
        "maxX": 8.08,
        "minZ": 3.64,
        "maxZ": 4.83,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": 10.12,
        "maxX": 11.48,
        "minZ": 3.64,
        "maxZ": 4.83,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": 13.52,
        "maxX": 14.88,
        "minZ": 3.64,
        "maxZ": 4.83,
        "minY": 4.23,
        "maxY": 5.67
      },
      {
        "minX": -14.82,
        "maxX": -13.57,
        "minZ": -5.64,
        "maxZ": -4.78,
        "minY": 8.03,
        "maxY": 9.09
      },
      {
        "minX": -11.42,
        "maxX": -10.18,
        "minZ": -5.64,
        "maxZ": -4.78,
        "minY": 8.03,
        "maxY": 9.09
      },
      {
        "minX": -8.02,
        "maxX": -6.77,
        "minZ": -5.64,
        "maxZ": -4.78,
        "minY": 8.03,
        "maxY": 9.09
      },
      {
        "minX": -14.82,
        "maxX": -13.57,
        "minZ": -2.84,
        "maxZ": -1.98,
        "minY": 8.25,
        "maxY": 9.31
      },
      {
        "minX": -11.42,
        "maxX": -10.18,
        "minZ": -2.84,
        "maxZ": -1.98,
        "minY": 8.25,
        "maxY": 9.31
      },
      {
        "minX": -8.02,
        "maxX": -6.77,
        "minZ": -2.84,
        "maxZ": -1.98,
        "minY": 8.25,
        "maxY": 9.31
      },
      {
        "minX": 8.7,
        "maxX": 12.9,
        "minZ": -8.02,
        "maxZ": -5.58,
        "minY": 8.03,
        "maxY": 9.24
      },
      {
        "minX": 10.12,
        "maxX": 11.48,
        "minZ": 1.37,
        "maxZ": 2.56,
        "minY": 8.03,
        "maxY": 9.47
      },
      {
        "minX": -12.3,
        "maxX": -9.3,
        "minZ": -3.82,
        "maxZ": -1.38,
        "minY": 11.83,
        "maxY": 13.04
      },
      {
        "minX": -16.3,
        "maxX": -14.1,
        "minZ": -10.47,
        "maxZ": -9.93,
        "minY": 11.83,
        "maxY": 14.13
      },
      {
        "minX": -16.3,
        "maxX": -14.1,
        "minZ": 4.73,
        "maxZ": 5.27,
        "minY": 11.83,
        "maxY": 14.13
      },
      {
        "minX": -7.5,
        "maxX": -5.3,
        "minZ": -10.47,
        "maxZ": -9.93,
        "minY": 11.83,
        "maxY": 14.13
      },
      {
        "minX": -7.5,
        "maxX": -5.3,
        "minZ": 4.73,
        "maxZ": 5.27,
        "minY": 11.83,
        "maxY": 14.13
      }
    ]
  },
  "techpark": {
    "key": "techpark",
    "floorYs": [
      0.24,
      3.84,
      7.44,
      11.04,
      14.64
    ],
    "floorHeight": 3.6,
    "buildingBounds": {
      "minX": -14,
      "maxX": 14,
      "minZ": -10,
      "maxZ": 10
    },
    "compoundBounds": {
      "minX": -19,
      "maxX": 19,
      "minZ": -15,
      "maxZ": 15,
      "gateHalfX": 3.1,
      "frontWallZ": 15,
      "wallHeight": 1.95
    },
    "frontDoor": {
      "halfX": 1.3,
      "z": 10,
      "height": 2.55
    },
    "entranceSteps": {
      "minX": -2.8,
      "maxX": 2.8,
      "topZ": 11.4,
      "bottomZ": 11.8,
      "topY": 0.24,
      "bottomY": 0
    },
    "stairs": {
      "westMinX": -3.3,
      "westMaxX": -1.18,
      "eastMinX": -0.82,
      "eastMaxX": 1.3,
      "frontZ": -4.29,
      "landingFrontZ": -7.45,
      "landingBackZ": -8.6,
      "dividerMinX": -1.18,
      "dividerMaxX": -0.82
    },
    "liftPos": {
      "x": 3.2,
      "z": -4.2
    },
    "interiorPiers": [
      {
        "minX": 1.8,
        "maxX": 2.6,
        "minZ": -5.49,
        "maxZ": -5.31,
        "minY": 0.19,
        "maxY": 3.47
      },
      {
        "minX": 3.8,
        "maxX": 4.6,
        "minZ": -5.49,
        "maxZ": -5.31,
        "minY": 0.19,
        "maxY": 3.47
      },
      {
        "minX": 4.52,
        "maxX": 4.68,
        "minZ": -9.8,
        "maxZ": -6,
        "minY": 0.19,
        "maxY": 3.47
      },
      {
        "minX": 4.52,
        "maxX": 4.68,
        "minZ": -4.6,
        "maxZ": 2.8,
        "minY": 0.19,
        "maxY": 3.47
      },
      {
        "minX": 4.52,
        "maxX": 4.68,
        "minZ": 4.6,
        "maxZ": 9.8,
        "minY": 0.19,
        "maxY": 3.47
      },
      {
        "minX": -5.08,
        "maxX": -4.92,
        "minZ": -9.8,
        "maxZ": -4.9,
        "minY": 0.19,
        "maxY": 3.47
      },
      {
        "minX": -5.08,
        "maxX": -4.92,
        "minZ": -3.7,
        "maxZ": 3.1,
        "minY": 0.19,
        "maxY": 3.47
      },
      {
        "minX": -5.08,
        "maxX": -4.92,
        "minZ": 4.3,
        "maxZ": 9.8,
        "minY": 0.19,
        "maxY": 3.47
      },
      {
        "minX": 1.8,
        "maxX": 2.6,
        "minZ": -5.49,
        "maxZ": -5.31,
        "minY": 3.79,
        "maxY": 7.07
      },
      {
        "minX": 3.8,
        "maxX": 4.6,
        "minZ": -5.49,
        "maxZ": -5.31,
        "minY": 3.79,
        "maxY": 7.07
      },
      {
        "minX": 5.43,
        "maxX": 5.57,
        "minZ": -9.8,
        "maxZ": -8,
        "minY": 3.79,
        "maxY": 7.07
      },
      {
        "minX": 5.43,
        "maxX": 5.57,
        "minZ": -4.6,
        "maxZ": -2.7,
        "minY": 3.79,
        "maxY": 7.07
      },
      {
        "minX": 5.43,
        "maxX": 5.57,
        "minZ": -1.3,
        "maxZ": 0.5,
        "minY": 3.79,
        "maxY": 7.07
      },
      {
        "minX": 5.5,
        "maxX": 7.2,
        "minZ": 0.43,
        "maxZ": 0.57,
        "minY": 3.79,
        "maxY": 7.07
      },
      {
        "minX": 12,
        "maxX": 13.8,
        "minZ": 0.43,
        "maxZ": 0.57,
        "minY": 3.79,
        "maxY": 7.07
      },
      {
        "minX": 1.8,
        "maxX": 2.6,
        "minZ": -5.49,
        "maxZ": -5.31,
        "minY": 7.39,
        "maxY": 10.67
      },
      {
        "minX": 3.8,
        "maxX": 4.6,
        "minZ": -5.49,
        "maxZ": -5.31,
        "minY": 7.39,
        "maxY": 10.67
      },
      {
        "minX": 4.73,
        "maxX": 4.87,
        "minZ": -9.8,
        "maxZ": -5,
        "minY": 7.39,
        "maxY": 10.67
      },
      {
        "minX": 4.73,
        "maxX": 4.87,
        "minZ": -3.6,
        "maxZ": 1.2,
        "minY": 7.39,
        "maxY": 10.67
      },
      {
        "minX": 4.8,
        "maxX": 7.05,
        "minZ": 1.13,
        "maxZ": 1.27,
        "minY": 7.39,
        "maxY": 10.67
      },
      {
        "minX": 11.55,
        "maxX": 13.8,
        "minZ": 1.13,
        "maxZ": 1.27,
        "minY": 7.39,
        "maxY": 10.67
      },
      {
        "minX": 1.8,
        "maxX": 2.6,
        "minZ": -5.49,
        "maxZ": -5.31,
        "minY": 10.99,
        "maxY": 14.27
      },
      {
        "minX": 3.8,
        "maxX": 4.6,
        "minZ": -5.49,
        "maxZ": -5.31,
        "minY": 10.99,
        "maxY": 14.27
      },
      {
        "minX": -4.58,
        "maxX": -4.42,
        "minZ": -9.8,
        "maxZ": -5.05,
        "minY": 10.99,
        "maxY": 14.27
      },
      {
        "minX": -4.58,
        "maxX": -4.42,
        "minZ": -3.55,
        "maxZ": 2.95,
        "minY": 10.99,
        "maxY": 14.27
      },
      {
        "minX": -4.58,
        "maxX": -4.42,
        "minZ": 4.45,
        "maxZ": 9.8,
        "minY": 10.99,
        "maxY": 14.27
      },
      {
        "minX": 1.8,
        "maxX": 2.6,
        "minZ": -5.49,
        "maxZ": -5.31,
        "minY": 14.59,
        "maxY": 17.87
      },
      {
        "minX": 3.8,
        "maxX": 4.6,
        "minZ": -5.49,
        "maxZ": -5.31,
        "minY": 14.59,
        "maxY": 17.87
      }
    ],
    "furnitureBoxes": [
      {
        "minX": -1.66,
        "maxX": 1.66,
        "minZ": -1.45,
        "maxZ": -0.08,
        "minY": 0.19,
        "maxY": 1.54
      },
      {
        "minX": -4.09,
        "maxX": -2.3,
        "minZ": 5.15,
        "maxZ": 7.25,
        "minY": 0.19,
        "maxY": 1.19
      },
      {
        "minX": -9.96,
        "maxX": -8.77,
        "minZ": -5.88,
        "maxZ": -4.52,
        "minY": 0.19,
        "maxY": 1.63
      },
      {
        "minX": -12.91,
        "maxX": -12.26,
        "minZ": -4.26,
        "maxZ": -3.74,
        "minY": 0.19,
        "maxY": 1.75
      },
      {
        "minX": -9.96,
        "maxX": -8.77,
        "minZ": -0.18,
        "maxZ": 1.18,
        "minY": 0.19,
        "maxY": 1.63
      },
      {
        "minX": -12.91,
        "maxX": -12.26,
        "minZ": 1.44,
        "maxZ": 1.96,
        "minY": 0.19,
        "maxY": 1.75
      },
      {
        "minX": -9.96,
        "maxX": -8.77,
        "minZ": 5.12,
        "maxZ": 6.48,
        "minY": 0.19,
        "maxY": 1.63
      },
      {
        "minX": -12.91,
        "maxX": -12.26,
        "minZ": 6.74,
        "maxZ": 7.26,
        "minY": 0.19,
        "maxY": 1.75
      },
      {
        "minX": 11.85,
        "maxX": 12.55,
        "minZ": -7.9,
        "maxZ": -6.5,
        "minY": 0.19,
        "maxY": 1.85
      },
      {
        "minX": 6.77,
        "maxX": 8.43,
        "minZ": -3.03,
        "maxZ": -1.37,
        "minY": 0.19,
        "maxY": 1.23
      },
      {
        "minX": 6.77,
        "maxX": 8.43,
        "minZ": 1.37,
        "maxZ": 3.03,
        "minY": 0.19,
        "maxY": 1.23
      },
      {
        "minX": 6.77,
        "maxX": 8.43,
        "minZ": 5.57,
        "maxZ": 7.23,
        "minY": 0.19,
        "maxY": 1.23
      },
      {
        "minX": 10.37,
        "maxX": 12.03,
        "minZ": -3.03,
        "maxZ": -1.37,
        "minY": 0.19,
        "maxY": 1.23
      },
      {
        "minX": 10.37,
        "maxX": 12.03,
        "minZ": 1.37,
        "maxZ": 3.03,
        "minY": 0.19,
        "maxY": 1.23
      },
      {
        "minX": 10.37,
        "maxX": 12.03,
        "minZ": 5.57,
        "maxZ": 7.23,
        "minY": 0.19,
        "maxY": 1.23
      },
      {
        "minX": 6.8,
        "maxX": 7.6,
        "minZ": -8.07,
        "maxZ": -7.1,
        "minY": 3.79,
        "maxY": 6.14
      },
      {
        "minX": 6.8,
        "maxX": 7.6,
        "minZ": -4.87,
        "maxZ": -3.9,
        "minY": 3.79,
        "maxY": 6.14
      },
      {
        "minX": 8.8,
        "maxX": 9.6,
        "minZ": -8.07,
        "maxZ": -7.1,
        "minY": 3.79,
        "maxY": 6.14
      },
      {
        "minX": 8.8,
        "maxX": 9.6,
        "minZ": -4.87,
        "maxZ": -3.9,
        "minY": 3.79,
        "maxY": 6.14
      },
      {
        "minX": 10.8,
        "maxX": 11.6,
        "minZ": -8.07,
        "maxZ": -7.1,
        "minY": 3.79,
        "maxY": 6.14
      },
      {
        "minX": 10.8,
        "maxX": 11.6,
        "minZ": -4.87,
        "maxZ": -3.9,
        "minY": 3.79,
        "maxY": 6.14
      },
      {
        "minX": -10.92,
        "maxX": -8.08,
        "minZ": -5.43,
        "maxZ": -2.97,
        "minY": 3.79,
        "maxY": 5.23
      },
      {
        "minX": -10.92,
        "maxX": -8.08,
        "minZ": 0.27,
        "maxZ": 2.73,
        "minY": 3.79,
        "maxY": 5.23
      },
      {
        "minX": -10.92,
        "maxX": -8.08,
        "minZ": 4.97,
        "maxZ": 7.43,
        "minY": 3.79,
        "maxY": 5.23
      },
      {
        "minX": -6.22,
        "maxX": -3.38,
        "minZ": -5.43,
        "maxZ": -2.97,
        "minY": 3.79,
        "maxY": 5.23
      },
      {
        "minX": -6.22,
        "maxX": -3.38,
        "minZ": 0.27,
        "maxZ": 2.73,
        "minY": 3.79,
        "maxY": 5.23
      },
      {
        "minX": -6.22,
        "maxX": -3.38,
        "minZ": 4.97,
        "maxZ": 7.43,
        "minY": 3.79,
        "maxY": 5.23
      },
      {
        "minX": 0.38,
        "maxX": 3.22,
        "minZ": 4.17,
        "maxZ": 6.63,
        "minY": 3.79,
        "maxY": 5.23
      },
      {
        "minX": 7.38,
        "maxX": 10.22,
        "minZ": 4.17,
        "maxZ": 6.63,
        "minY": 3.79,
        "maxY": 5.23
      },
      {
        "minX": 7.6,
        "maxX": 11.2,
        "minZ": -5.62,
        "maxZ": -3.18,
        "minY": 7.39,
        "maxY": 8.6
      },
      {
        "minX": 9.1,
        "maxX": 10.89,
        "minZ": 4.75,
        "maxZ": 6.85,
        "minY": 7.39,
        "maxY": 8.39
      },
      {
        "minX": -10.92,
        "maxX": -8.08,
        "minZ": -4.83,
        "maxZ": -2.37,
        "minY": 7.39,
        "maxY": 8.83
      },
      {
        "minX": -10.92,
        "maxX": -8.08,
        "minZ": 0.77,
        "maxZ": 3.23,
        "minY": 7.39,
        "maxY": 8.83
      },
      {
        "minX": -10.92,
        "maxX": -8.08,
        "minZ": 5.17,
        "maxZ": 7.63,
        "minY": 7.39,
        "maxY": 8.83
      },
      {
        "minX": -6.22,
        "maxX": -3.38,
        "minZ": -4.83,
        "maxZ": -2.37,
        "minY": 7.39,
        "maxY": 8.83
      },
      {
        "minX": -6.22,
        "maxX": -3.38,
        "minZ": 0.77,
        "maxZ": 3.23,
        "minY": 7.39,
        "maxY": 8.83
      },
      {
        "minX": -6.22,
        "maxX": -3.38,
        "minZ": 5.17,
        "maxZ": 7.63,
        "minY": 7.39,
        "maxY": 8.83
      },
      {
        "minX": 1.9,
        "maxX": 7.1,
        "minZ": 1.98,
        "maxZ": 4.42,
        "minY": 10.99,
        "maxY": 12.2
      },
      {
        "minX": -9.76,
        "maxX": -8.57,
        "minZ": -5.48,
        "maxZ": -4.12,
        "minY": 10.99,
        "maxY": 12.43
      },
      {
        "minX": -12.55,
        "maxX": -10.45,
        "minZ": -2.84,
        "maxZ": -1.96,
        "minY": 10.99,
        "maxY": 11.99
      },
      {
        "minX": -9.76,
        "maxX": -8.57,
        "minZ": 3.12,
        "maxZ": 4.48,
        "minY": 10.99,
        "maxY": 12.43
      },
      {
        "minX": -12.55,
        "maxX": -10.45,
        "minZ": 5.76,
        "maxZ": 6.64,
        "minY": 10.99,
        "maxY": 11.99
      },
      {
        "minX": -8.55,
        "maxX": -6.45,
        "minZ": -6.09,
        "maxZ": -4.3,
        "minY": 14.59,
        "maxY": 15.59
      },
      {
        "minX": 6.55,
        "maxX": 8.65,
        "minZ": -6.09,
        "maxZ": -4.3,
        "minY": 14.59,
        "maxY": 15.59
      },
      {
        "minX": 11.45,
        "maxX": 12.15,
        "minZ": -9.2,
        "maxZ": -7.8,
        "minY": 14.59,
        "maxY": 16.25
      }
    ]
  },
  "police_station": {
    "key": "police_station",
    "floorYs": [
      0.36,
      3.96
    ],
    "floorHeight": 3.6,
    "buildingBounds": {
      "minX": -11,
      "maxX": 11,
      "minZ": -11,
      "maxZ": 5
    },
    "compoundBounds": {
      "minX": -16,
      "maxX": 16,
      "minZ": -14,
      "maxZ": 14,
      "gateHalfX": 2.8,
      "frontWallZ": 14,
      "wallHeight": 2
    },
    "frontDoor": {
      "halfX": 1.1,
      "z": 5,
      "height": 2.4
    },
    "entranceSteps": {
      "minX": -3.7,
      "maxX": 3.7,
      "topZ": 8.2,
      "bottomZ": 9.15,
      "topY": 0.36,
      "bottomY": 0
    },
    "stairs": {
      "westMinX": -2.3,
      "westMaxX": -0.64,
      "eastMinX": -0.36,
      "eastMaxX": 1.3,
      "frontZ": -0.49,
      "landingFrontZ": -4.15,
      "landingBackZ": -5.3,
      "dividerMinX": -0.64,
      "dividerMaxX": -0.36
    },
    "liftPos": {
      "x": 0,
      "z": 0
    },
    "interiorPiers": [
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": -11,
        "maxZ": -8.4,
        "minY": 0.31,
        "maxY": 3.59
      },
      {
        "minX": -3.29,
        "maxX": -3.11,
        "minZ": -7.2,
        "maxZ": 0.8,
        "minY": 0.31,
        "maxY": 3.59
      },
      {
        "minX": -10.8,
        "maxX": -7.58,
        "minZ": -4.59,
        "maxZ": -4.41,
        "minY": 0.31,
        "maxY": 3.59
      },
      {
        "minX": -6.42,
        "maxX": -3.2,
        "minZ": -4.59,
        "maxZ": -4.41,
        "minY": 0.31,
        "maxY": 3.59
      },
      {
        "minX": 2.31,
        "maxX": 2.49,
        "minZ": -11,
        "maxZ": -8.5,
        "minY": 0.31,
        "maxY": 3.59
      },
      {
        "minX": 2.31,
        "maxX": 2.49,
        "minZ": -7.1,
        "maxZ": -0.4,
        "minY": 0.31,
        "maxY": 3.59
      },
      {
        "minX": 2.31,
        "maxX": 2.49,
        "minZ": 0.8,
        "maxZ": 5,
        "minY": 0.31,
        "maxY": 3.59
      },
      {
        "minX": 2.4,
        "maxX": 10.8,
        "minZ": -2.59,
        "maxZ": -2.41,
        "minY": 0.31,
        "maxY": 3.59
      },
      {
        "minX": 2.31,
        "maxX": 2.49,
        "minZ": -11,
        "maxZ": -7.8,
        "minY": 3.91,
        "maxY": 7.19
      },
      {
        "minX": 2.31,
        "maxX": 2.49,
        "minZ": -6.6,
        "maxZ": -0.2,
        "minY": 3.91,
        "maxY": 7.19
      },
      {
        "minX": 2.31,
        "maxX": 2.49,
        "minZ": 1,
        "maxZ": 5,
        "minY": 3.91,
        "maxY": 7.19
      },
      {
        "minX": 2.4,
        "maxX": 10.8,
        "minZ": -3.09,
        "maxZ": -2.91,
        "minY": 3.91,
        "maxY": 7.19
      }
    ],
    "furnitureBoxes": [
      {
        "minX": -8.36,
        "maxX": -5.64,
        "minZ": -0.55,
        "maxZ": 0.82,
        "minY": 0.31,
        "maxY": 1.66
      },
      {
        "minX": 1.5,
        "maxX": 1.97,
        "minZ": 1.67,
        "maxZ": 3.53,
        "minY": 0.31,
        "maxY": 1.36
      },
      {
        "minX": -4.13,
        "maxX": -2.27,
        "minZ": 3.65,
        "maxZ": 4.12,
        "minY": 0.31,
        "maxY": 1.36
      },
      {
        "minX": -10.2,
        "maxX": -8.6,
        "minZ": -10.56,
        "maxZ": -10.14,
        "minY": 0.31,
        "maxY": 2.51
      },
      {
        "minX": -8,
        "maxX": -6.4,
        "minZ": -10.56,
        "maxZ": -10.14,
        "minY": 0.31,
        "maxY": 2.51
      },
      {
        "minX": -5.8,
        "maxX": -4.2,
        "minZ": -10.56,
        "maxZ": -10.14,
        "minY": 0.31,
        "maxY": 2.51
      },
      {
        "minX": 5.6,
        "maxX": 8,
        "minZ": -10.83,
        "maxZ": -9.97,
        "minY": 0.31,
        "maxY": 0.96
      },
      {
        "minX": 8.97,
        "maxX": 9.83,
        "minZ": -5.4,
        "maxZ": -3,
        "minY": 0.31,
        "maxY": 0.96
      },
      {
        "minX": 6.12,
        "maxX": 7.48,
        "minZ": 0.57,
        "maxZ": 1.76,
        "minY": 0.31,
        "maxY": 1.75
      },
      {
        "minX": 9.66,
        "maxX": 10.31,
        "minZ": -1.06,
        "maxZ": -0.54,
        "minY": 0.31,
        "maxY": 1.87
      },
      {
        "minX": -9.16,
        "maxX": -7.97,
        "minZ": -7.88,
        "maxZ": -6.52,
        "minY": 3.91,
        "maxY": 5.35
      },
      {
        "minX": -9.16,
        "maxX": -7.97,
        "minZ": -3.28,
        "maxZ": -1.92,
        "minY": 3.91,
        "maxY": 5.35
      },
      {
        "minX": -9.16,
        "maxX": -7.97,
        "minZ": 0.72,
        "maxZ": 2.08,
        "minY": 3.91,
        "maxY": 5.35
      },
      {
        "minX": -5.56,
        "maxX": -4.37,
        "minZ": -7.88,
        "maxZ": -6.52,
        "minY": 3.91,
        "maxY": 5.35
      },
      {
        "minX": -5.56,
        "maxX": -4.37,
        "minZ": -3.28,
        "maxZ": -1.92,
        "minY": 3.91,
        "maxY": 5.35
      },
      {
        "minX": -5.56,
        "maxX": -4.37,
        "minZ": 0.72,
        "maxZ": 2.08,
        "minY": 3.91,
        "maxY": 5.35
      },
      {
        "minX": -8,
        "maxX": -6,
        "minZ": -10.82,
        "maxZ": -10.28,
        "minY": 3.91,
        "maxY": 6.21
      },
      {
        "minX": 6.12,
        "maxX": 7.48,
        "minZ": 0.37,
        "maxZ": 1.56,
        "minY": 3.91,
        "maxY": 5.35
      },
      {
        "minX": -2.32,
        "maxX": -0.68,
        "minZ": 3.83,
        "maxZ": 4.32,
        "minY": 3.91,
        "maxY": 5.02
      },
      {
        "minX": 8.2,
        "maxX": 9,
        "minZ": -10.67,
        "maxZ": -9.7,
        "minY": 3.91,
        "maxY": 6.26
      },
      {
        "minX": 5.94,
        "maxX": 6.46,
        "minZ": -10.71,
        "maxZ": -10.06,
        "minY": 3.91,
        "maxY": 5.47
      }
    ]
  },
  "indianoil_pump": {
    "key": "indianoil_pump",
    "floorYs": [0.28],
    "floorHeight": 3.6,
    "buildingBounds": { "minX": -10.0, "maxX": 10.0, "minZ": -11.2, "maxZ": -2.8 },
    "compoundBounds": { "minX": -17.0, "maxX": 17.0, "minZ": -14.0, "maxZ": 14.0, "gateHalfX": 16.5, "frontWallZ": 14.0, "wallHeight": 0 },
    "openForecourt": true,
    "frontDoor": { "halfX": 1.0, "z": -2.8, "height": 2.4 },
    "frontDoors": [
      { "minX": -6.9, "maxX": -5.5 },
      { "minX": -1.45, "maxX": 0.65 },
      { "minX": 4.1, "maxX": 5.1 },
      { "minX": 6.7, "maxX": 9.5 }
    ],
    "entranceSteps": { "minX": -9.8, "maxX": 9.8, "topZ": -2.8, "bottomZ": -2.0, "topY": 0.28, "bottomY": 0 },
    "stairs": { "westMinX": -999, "westMaxX": -998, "eastMinX": -998, "eastMaxX": -997, "frontZ": -999, "landingFrontZ": -999, "landingBackZ": -999, "dividerMinX": -998.5, "dividerMaxX": -997.5 },
    "liftPos": { "x": -1.0, "z": -5.0 },
    "interiorPiers": [
      { "minX": -3.68, "maxX": -3.52, "minZ": -11.2, "maxZ": -6.3, "minY": 0.28, "maxY": 3.86 },
      { "minX": -3.68, "maxX": -3.52, "minZ": -5.3, "maxZ": -2.8, "minY": 0.28, "maxY": 3.86 },
      { "minX": 2.92, "maxX": 3.08, "minZ": -11.2, "maxZ": -2.8, "minY": 0.28, "maxY": 3.86 },
      { "minX": 6.12, "maxX": 6.28, "minZ": -11.2, "maxZ": -2.8, "minY": 0.28, "maxY": 3.86 },
      { "minX": -10.0, "maxX": -6.9, "minZ": -2.91, "maxZ": -2.69, "minY": 0.28, "maxY": 3.86 },
      { "minX": -5.5, "maxX": -1.45, "minZ": -2.91, "maxZ": -2.69, "minY": 0.28, "maxY": 3.86 },
      { "minX": 0.65, "maxX": 4.1, "minZ": -2.91, "maxZ": -2.69, "minY": 0.28, "maxY": 3.86 },
      { "minX": 5.1, "maxX": 6.7, "minZ": -2.91, "maxZ": -2.69, "minY": 0.28, "maxY": 3.86 },
      { "minX": 9.5, "maxX": 10.0, "minZ": -2.91, "maxZ": -2.69, "minY": 0.28, "maxY": 3.86 }
    ],
    "furnitureBoxes": [
      { "minX": -8.26, "maxX": -7.07, "minZ": -6.48, "maxZ": -5.12, "minY": 0.28, "maxY": 1.52 },
      { "minX": -9.23, "maxX": -8.27, "minZ": -10.53, "maxZ": -9.07, "minY": 0.28, "maxY": 2.26 },
      { "minX": -6.35, "maxX": -4.25, "minZ": -10.14, "maxZ": -9.26, "minY": 0.28, "maxY": 1.08 },
      { "minX": 6.24, "maxX": 9.96, "minZ": -8.89, "maxZ": -4.91, "minY": 0.28, "maxY": 3.74 },
      { "minX": -5.4, "maxX": -3.8, "minZ": 1.1, "maxZ": 8.3, "minY": 0.0, "maxY": 2.4 },
      { "minX": 3.8, "maxX": 5.4, "minZ": 1.1, "maxZ": 8.3, "minY": 0.0, "maxY": 2.4 },
      { "minX": -10.35, "maxX": -8.85, "minZ": 11.03, "maxZ": 11.78, "minY": 0.0, "maxY": 4.07 },
      { "minX": -15.82, "maxX": -12.57, "minZ": 11.47, "maxZ": 12.93, "minY": 0.0, "maxY": 2.45 },
      { "minX": -8.57, "maxX": -6.63, "minZ": 2.71, "maxZ": 6.69, "minY": 0.0, "maxY": 1.45 },
      { "minX": 0.43, "maxX": 2.37, "minZ": 2.56, "maxZ": 6.84, "minY": 0.0, "maxY": 1.45 },
      { "minX": 12.89, "maxX": 14.71, "minZ": 1.97, "maxZ": 5.93, "minY": 0.0, "maxY": 1.95 },
      { "minX": -14.4, "maxX": -13.2, "minZ": -10.45, "maxZ": -7.95, "minY": 0.0, "maxY": 1.9 }
    ]
  },
  "kvb_bank": {
    "key": "kvb_bank",
    "floorYs": [0.42, 4.22],
    "floorHeight": 3.8,
    "buildingBounds": { "minX": -10.0, "maxX": 10.0, "minZ": -9.3, "maxZ": 5.7 },
    "compoundBounds": { "minX": -14.0, "maxX": 14.0, "minZ": -12.5, "maxZ": 12.5, "gateHalfX": 2.5, "frontWallZ": 12.5, "wallHeight": 1.85 },
    "frontDoor": { "halfX": 1.2, "z": 5.7, "height": 2.5 },
    "frontDoors": [
      { "minX": -8.02, "maxX": -6.38 },
      { "minX": -2.8, "maxX": -0.4 }
    ],
    "entranceSteps": { "minX": -8.8, "maxX": 2.6, "topZ": 7.6, "bottomZ": 8.86, "topY": 0.42, "bottomY": 0 },
    "stairs": { "westMinX": 1.5, "westMaxX": 2.6, "eastMinX": 2.8, "eastMaxX": 3.9, "frontZ": -3.8, "landingFrontZ": -7.65, "landingBackZ": -8.8, "dividerMinX": 2.6, "dividerMaxX": 2.8 },
    "liftPos": { "x": -0.2, "z": -5.6 },
    "interiorPiers": [
      { "minX": -10.0, "maxX": -4.4, "minZ": 1.51, "maxZ": 1.69, "minY": 0.42, "maxY": 4.0 },
      { "minX": -4.49, "maxX": -4.31, "minZ": 1.6, "maxZ": 3.02, "minY": 0.42, "maxY": 4.0 },
      { "minX": -4.49, "maxX": -4.31, "minZ": 4.37, "maxZ": 5.7, "minY": 0.42, "maxY": 4.0 },
      { "minX": 4.7, "maxX": 4.9, "minZ": -9.3, "maxZ": -7.65, "minY": 0.42, "maxY": 4.0 },
      { "minX": 4.7, "maxX": 4.9, "minZ": -6.35, "maxZ": -2.6, "minY": 0.42, "maxY": 4.0 },
      { "minX": 4.7, "maxX": 4.9, "minZ": -1.2, "maxZ": 1.4, "minY": 0.42, "maxY": 4.0 },
      { "minX": 4.7, "maxX": 4.9, "minZ": 2.8, "maxZ": 5.7, "minY": 0.42, "maxY": 4.0 },
      { "minX": 4.8, "maxX": 10.0, "minZ": -1.69, "maxZ": -1.51, "minY": 0.42, "maxY": 4.0 },
      { "minX": 4.8, "maxX": 10.0, "minZ": -4.94, "maxZ": -4.66, "minY": 0.42, "maxY": 4.0 },
      { "minX": -10.0, "maxX": -8.38, "minZ": -4.89, "maxZ": -4.71, "minY": 0.42, "maxY": 4.0 },
      { "minX": -7.22, "maxX": -5.6, "minZ": -4.89, "maxZ": -4.71, "minY": 0.42, "maxY": 4.0 },
      { "minX": -5.69, "maxX": -5.51, "minZ": -9.3, "maxZ": -4.8, "minY": 0.42, "maxY": 4.0 },
      { "minX": -5.6, "maxX": -4.5, "minZ": -5.68, "maxZ": -5.52, "minY": 0.42, "maxY": 4.0 },
      { "minX": -3.5, "maxX": -1.6, "minZ": -5.68, "maxZ": -5.52, "minY": 0.42, "maxY": 4.0 },
      { "minX": -1.68, "maxX": -1.52, "minZ": -9.3, "maxZ": -5.6, "minY": 0.42, "maxY": 4.0 },
      { "minX": 4.51, "maxX": 4.69, "minZ": -9.3, "maxZ": -6.5, "minY": 4.22, "maxY": 7.8 },
      { "minX": 4.51, "maxX": 4.69, "minZ": -5.3, "maxZ": 0.75, "minY": 4.22, "maxY": 7.8 },
      { "minX": 4.51, "maxX": 4.69, "minZ": 2.25, "maxZ": 5.7, "minY": 4.22, "maxY": 7.8 },
      { "minX": 4.6, "maxX": 10.0, "minZ": -1.69, "maxZ": -1.51, "minY": 4.22, "maxY": 7.8 }
    ],
    "furnitureBoxes": [
      { "minX": -8.98, "maxX": -6.82, "minZ": 1.91, "maxZ": 2.66, "minY": 0.42, "maxY": 1.98 },
      { "minX": -3.61, "maxX": -2.99, "minZ": 0.21, "maxZ": 1.79, "minY": 0.42, "maxY": 1.72 },
      { "minX": -4.25, "maxX": 1.40, "minZ": -3.54, "maxZ": -1.92, "minY": 0.42, "maxY": 2.76 },
      { "minX": 5.35, "maxX": 7.45, "minZ": -1.29, "maxZ": -0.41, "minY": 0.42, "maxY": 1.22 },
      { "minX": -7.02, "maxX": -4.18, "minZ": 0.17, "maxZ": 2.63, "minY": 4.22, "maxY": 5.46 },
      { "minX": -6.48, "maxX": -5.12, "minZ": -5.96, "maxZ": -4.77, "minY": 4.22, "maxY": 5.46 },
      { "minX": 5.5, "maxX": 9.1, "minZ": 0.78, "maxZ": 3.22, "minY": 4.22, "maxY": 5.23 }
    ]
  },
  "maruti_showroom": {
    "key": "maruti_showroom",
    "floorYs": [0.38, 4.38],
    "floorHeight": 4.0,
    "buildingBounds": { "minX": -12.0, "maxX": 12.0, "minZ": -11.6, "maxZ": 8.4 },
    "compoundBounds": { "minX": -17.0, "maxX": 17.0, "minZ": -15.0, "maxZ": 15.0, "gateHalfX": 3.1, "frontWallZ": 15.0, "wallHeight": 1.85 },
    "frontDoor": { "halfX": 1.4, "z": 8.4, "height": 2.7 },
    "entranceSteps": { "minX": -2.7, "maxX": 2.7, "topZ": 10.8, "bottomZ": 11.65, "topY": 0.38, "bottomY": 0 },
    "stairs": { "westMinX": 7.1, "westMaxX": 8.2, "eastMinX": 8.4, "eastMaxX": 9.5, "frontZ": -2.0, "landingFrontZ": -5.85, "landingBackZ": -7.0, "dividerMinX": 8.2, "dividerMaxX": 8.4 },
    "liftPos": { "x": 5.2, "z": -5.6 },
    "interiorPiers": [
      { "minX": -12.0, "maxX": -10.5, "minZ": -1.09, "maxZ": -0.91, "minY": 0.38, "maxY": 4.16 },
      { "minX": -6.5, "maxX": -3.15, "minZ": -1.09, "maxZ": -0.91, "minY": 0.38, "maxY": 4.16 },
      { "minX": -0.85, "maxX": 2.0, "minZ": -1.09, "maxZ": -0.91, "minY": 0.38, "maxY": 4.16 },
      { "minX": 5.2, "maxX": 7.15, "minZ": -1.09, "maxZ": -0.91, "minY": 0.38, "maxY": 4.16 },
      { "minX": 9.1, "maxX": 12.0, "minZ": -1.09, "maxZ": -0.91, "minY": 0.38, "maxY": 4.16 },
      { "minX": 6.71, "maxX": 6.89, "minZ": -11.6, "maxZ": -10.18, "minY": 0.38, "maxY": 4.16 },
      { "minX": 6.71, "maxX": 6.89, "minZ": -9.02, "maxZ": -7.6, "minY": 0.38, "maxY": 4.16 },
      { "minX": 6.8, "maxX": 12.0, "minZ": -7.69, "maxZ": -7.51, "minY": 0.38, "maxY": 4.16 },
      { "minX": -12.0, "maxX": -9.17, "minZ": -4.09, "maxZ": -3.91, "minY": 4.38, "maxY": 8.16 },
      { "minX": -7.83, "maxX": -2.17, "minZ": -4.09, "maxZ": -3.91, "minY": 4.38, "maxY": 8.16 },
      { "minX": -0.83, "maxX": 3.33, "minZ": -4.09, "maxZ": -3.91, "minY": 4.38, "maxY": 8.16 },
      { "minX": 4.68, "maxX": 6.8, "minZ": -4.09, "maxZ": -3.91, "minY": 4.38, "maxY": 8.16 },
      { "minX": -3.59, "maxX": -3.41, "minZ": -11.6, "maxZ": -4.0, "minY": 4.38, "maxY": 8.16 },
      { "minX": 2.11, "maxX": 2.29, "minZ": -11.6, "maxZ": -4.0, "minY": 4.38, "maxY": 8.16 },
      { "minX": -11.45, "maxX": 6.45, "minZ": -0.68, "maxZ": -0.45, "minY": 4.38, "maxY": 5.8 },
      { "minX": -11.45, "maxX": 6.45, "minZ": 2.65, "maxZ": 2.88, "minY": 4.38, "maxY": 5.8 }
    ],
    "furnitureBoxes": [
      { "minX": -1.86, "maxX": 1.46, "minZ": -0.55, "maxZ": 0.82, "minY": 0.38, "maxY": 1.53 },
      { "minX": -9.28, "maxX": -7.92, "minZ": -0.01, "maxZ": 1.18, "minY": 0.38, "maxY": 1.62 },
      { "minX": -6.48, "maxX": -5.12, "minZ": -0.01, "maxZ": 1.18, "minY": 0.38, "maxY": 1.62 },
      { "minX": 6.75, "maxX": 8.85, "minZ": -0.74, "maxZ": 1.05, "minY": 0.38, "maxY": 1.18 },
      { "minX": -8.66, "maxX": -4.94, "minZ": -9.19, "maxZ": -5.21, "minY": 0.38, "maxY": 3.84 },
      { "minX": -3.26, "maxX": 0.46, "minZ": -9.19, "maxZ": -5.21, "minY": 0.38, "maxY": 3.84 },
      { "minX": 3.72, "maxX": 5.08, "minZ": -3.86, "maxZ": -2.67, "minY": 0.38, "maxY": 1.62 },
      { "minX": -8.95, "maxX": -6.25, "minZ": 3.45, "maxZ": 7.75, "minY": 4.38, "maxY": 5.74 },
      { "minX": -1.35, "maxX": 1.35, "minZ": 3.45, "maxZ": 7.75, "minY": 4.38, "maxY": 5.74 },
      { "minX": 6.25, "maxX": 8.95, "minZ": 3.45, "maxZ": 7.75, "minY": 4.38, "maxY": 5.74 },
      { "minX": -2.3, "maxX": 1.1, "minZ": -9.02, "maxZ": -6.58, "minY": 4.38, "maxY": 5.39 },
      { "minX": -6.33, "maxX": -4.17, "minZ": 12.57, "maxZ": 14.73, "minY": 0.0, "maxY": 2.64 }
    ]
  }
} as const;

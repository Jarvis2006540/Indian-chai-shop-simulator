import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SimplifyModifier } from 'three/addons/modifiers/SimplifyModifier.js';

function shouldSkipSubtree(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.userData?.noMerge === true) return true;
    cur = cur.parent;
  }
  return false;
}

function getAttributeSignature(geo: THREE.BufferGeometry): string {
  const keys = Object.keys(geo.attributes).sort();
  return keys.join('|');
}

function normalizeAttributeToFloat32(
  attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
): THREE.Float32BufferAttribute {
  const itemSize = attr.itemSize;
  const count = attr.count;
  const out = new Float32Array(count * itemSize);
  const isInterleaved = Boolean((attr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute);

  if (
    !isInterleaved &&
    !attr.normalized &&
    attr.array instanceof Float32Array &&
    attr.array.length === out.length
  ) {
    out.set(attr.array);
  } else {
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < itemSize; c++) {
        out[i * itemSize + c] = attr.getComponent(i, c);
      }
    }
  }

  const normalizedAttr = new THREE.Float32BufferAttribute(out, itemSize);
  normalizedAttr.gpuType = THREE.FloatType;
  return normalizedAttr;
}

function cloneNormalizedGeometry(
  source: THREE.BufferGeometry,
  targetKeys: readonly string[],
  makeNonIndexed: boolean,
): THREE.BufferGeometry {
  const base = makeNonIndexed && source.index ? source.toNonIndexed() : source.clone();
  const g = new THREE.BufferGeometry();
  g.morphAttributes = {};
  if (!makeNonIndexed && base.index) {
    g.setIndex(base.index.clone());
  }
  for (const key of targetKeys) {
    const attr = base.attributes[key] as
      | THREE.BufferAttribute
      | THREE.InterleavedBufferAttribute
      | undefined;
    if (attr) {
      g.setAttribute(key, normalizeAttributeToFloat32(attr));
    }
  }
  base.dispose();
  return g;
}

/**
 * Collapses static non-interactive child meshes under `root` into one merged mesh per
 * `(material, castShadow, receiveShadow, attributes)` bucket using `mergeGeometries`.
 * Preserves any object whose ancestor chain has `userData.noMerge === true`, `InstancedMesh`,
 * `SkinnedMesh`, `Sprite`, or `Points`.
 */
const _matColorHex = new THREE.Color();

function materialSignature(mat: THREE.Material): string | null {
  if (!(mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) return null;
  const m = mat as THREE.MeshStandardMaterial;
  const phys = mat as THREE.MeshPhysicalMaterial;
  if (phys.isMeshPhysicalMaterial && (phys.transmission > 0 || phys.clearcoat > 0 || phys.sheen > 0)) {
    // Compare physical params cleanly too if not stripped
    return [
      'phys',
      _matColorHex.copy(m.color).getHexString(),
      Math.round(m.roughness * 100),
      Math.round(m.metalness * 100),
      m.transparent ? 1 : 0,
      Math.round(m.opacity * 100),
      m.depthWrite ? 1 : 0,
      m.side,
      m.map?.uuid ?? '',
      m.normalMap?.uuid ?? '',
      m.bumpMap?.uuid ?? '',
      m.roughnessMap?.uuid ?? '',
      m.emissive ? m.emissive.getHexString() : '',
      Math.round((m.emissiveIntensity ?? 1) * 100),
      Math.round((phys.transmission ?? 0) * 100),
      Math.round((phys.clearcoat ?? 0) * 100),
    ].join('|');
  }
  return [
    'std',
    _matColorHex.copy(m.color).getHexString(),
    Math.round(m.roughness * 100),
    Math.round(m.metalness * 100),
    m.transparent ? 1 : 0,
    Math.round(m.opacity * 100),
    m.depthWrite ? 1 : 0,
    m.side,
    m.vertexColors ? 1 : 0,
    m.map?.uuid ?? '',
    m.normalMap?.uuid ?? '',
    m.bumpMap?.uuid ?? '',
    m.roughnessMap?.uuid ?? '',
    m.emissive ? m.emissive.getHexString() : '',
    Math.round((m.emissiveIntensity ?? 1) * 100),
  ].join('|');
}

/**
 * Strips expensive KHR_materials_transmission multi-pass glass into crisp alpha-blended PBR glass
 * (preventing duplicate full-scene transmission render passes on weak GPUs), and deduplicates
 * identical materials so GLB props batch into minimal draw calls.
 */
export function mergeOpaqueUntexturedWithVertexColors(
  root: THREE.Object3D,
  createdMats: THREE.Material[],
  chunkSize = 0,
  mergeUntexturedGlass = false,
): { mergedCount: number; originalCount: number; createdGeos: THREE.BufferGeometry[] } {
  root.updateMatrixWorld(true);
  const invRootWorld = new THREE.Matrix4().copy(root.matrixWorld).invert();

  const isMergedSkip = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== root) {
      if (!cur.visible || cur.userData?.noMerge === true) return true;
      cur = cur.parent;
    }
    return false;
  };

  interface BucketItem {
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    rangeStart?: number;
    rangeCount?: number;
  }

  interface Bucket {
    isGlass: boolean;
    opacityBucket: number;
    metalBucket: number;
    roughBucket: number;
    side: THREE.Side;
    castShadow: boolean;
    receiveShadow: boolean;
    items: BucketItem[];
  }

  const buckets = new Map<string, Bucket>();
  const multiMeshBuckets = new Map<THREE.Mesh, Bucket[]>();
  const tmpCenter = new THREE.Vector3();

  const classifyMaterial = (
    rawMat: THREE.Material,
  ): { mat: THREE.MeshStandardMaterial; isGlass: boolean } | null => {
    const mat = rawMat as THREE.MeshStandardMaterial & { transmission?: number };
    if (!mat || !mat.isMeshStandardMaterial) return null;
    const noSurfaceMaps =
      mat.alphaTest <= 0 &&
      (mat.transmission ?? 0) <= 0.01 &&
      !mat.map &&
      !mat.normalMap &&
      !mat.roughnessMap &&
      !mat.metalnessMap &&
      !mat.aoMap &&
      !mat.emissiveMap &&
      !mat.alphaMap &&
      !mat.bumpMap &&
      !mat.wireframe &&
      !mat.flatShading &&
      (!mat.emissive || mat.emissive.r + mat.emissive.g + mat.emissive.b < 0.01);
    const isOpaqueUntextured = !mat.transparent && mat.opacity >= 0.99 && noSurfaceMaps;
    const isGlassUntextured =
      mergeUntexturedGlass &&
      mat.transparent &&
      !mat.depthWrite &&
      mat.opacity > 0.02 &&
      mat.opacity < 0.92 &&
      noSurfaceMaps;
    if (!isOpaqueUntextured && !isGlassUntextured) return null;
    return { mat, isGlass: isGlassUntextured };
  };

  const pushToBucket = (
    mesh: THREE.Mesh,
    mat: THREE.MeshStandardMaterial,
    isGlassUntextured: boolean,
    rangeStart?: number,
    rangeCount?: number,
  ): Bucket => {
    const isMetallic = !isGlassUntextured && (mat.metalness ?? 0) >= 0.4;
    const roughBucket = isGlassUntextured ? 0.14 : isMetallic ? 0.44 : (mat.roughness ?? 0.5) < 0.45 ? 0.38 : 0.85;
    const metalBucket = isGlassUntextured ? 0.06 : isMetallic ? 0.52 : 0;
    const opacityBucket = isGlassUntextured ? Math.round(mat.opacity * 20) / 20 : 1;

    let cellKey = 'all';
    if (chunkSize > 0) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) {
        mesh.geometry.boundingBox.getCenter(tmpCenter);
        tmpCenter.applyMatrix4(mesh.matrixWorld).applyMatrix4(invRootWorld);
        cellKey = `${Math.floor(tmpCenter.x / chunkSize)},${Math.floor(tmpCenter.z / chunkSize)}`;
      }
    }

    const effectiveCastShadow = isGlassUntextured ? false : mesh.castShadow;
    const key = `${isGlassUntextured ? 'g' : 'o'}|${opacityBucket.toFixed(2)}|${metalBucket.toFixed(2)}|${roughBucket.toFixed(2)}|${mat.side}|${effectiveCastShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${cellKey}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        isGlass: isGlassUntextured,
        opacityBucket,
        metalBucket,
        roughBucket,
        side: mat.side,
        castShadow: effectiveCastShadow,
        receiveShadow: mesh.receiveShadow,
        items: [],
      };
      buckets.set(key, bucket);
    }
    bucket.items.push({ mesh, mat, rangeStart, rangeCount });
    return bucket;
  };

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (
      !mesh.isMesh ||
      (mesh as THREE.InstancedMesh).isInstancedMesh ||
      (mesh as THREE.SkinnedMesh).isSkinnedMesh
    ) {
      return;
    }
    if (isMergedSkip(mesh)) return;
    if (mesh.morphTargetInfluences && mesh.morphTargetInfluences.length > 0) return;
    if (!mesh.geometry || !mesh.geometry.getAttribute('position')) return;

    if (Array.isArray(mesh.material)) {
      const groups = mesh.geometry.groups;
      if (!groups || groups.length === 0) return;
      const classified: { mat: THREE.MeshStandardMaterial; isGlass: boolean; start: number; count: number }[] = [];
      for (const grp of groups) {
        const grpMat = mesh.material[grp.materialIndex ?? 0];
        const res = grpMat ? classifyMaterial(grpMat) : null;
        if (!res) return;
        if (grp.count > 0) {
          classified.push({ ...res, start: grp.start, count: grp.count });
        }
      }
      if (classified.length === 0) return;
      const touched: Bucket[] = [];
      for (const c of classified) {
        touched.push(pushToBucket(mesh, c.mat, c.isGlass, c.start, c.count));
      }
      multiMeshBuckets.set(mesh, touched);
      return;
    }

    const res = mesh.material ? classifyMaterial(mesh.material) : null;
    if (!res) return;
    pushToBucket(mesh, res.mat, res.isGlass);
  });

  // Never partially remove a multi-material mesh unless every group bucket can merge (>= 2 entries)
  let pruned = true;
  while (pruned) {
    pruned = false;
    for (const [m, bs] of multiMeshBuckets) {
      if (bs.some((b) => b.items.length < 2)) {
        for (const b of bs) {
          b.items = b.items.filter((it) => it.mesh !== m);
        }
        multiMeshBuckets.delete(m);
        pruned = true;
      }
    }
  }

  const createdGeos: THREE.BufferGeometry[] = [];
  let originalCount = 0;
  let mergedCount = 0;

  const relMat = new THREE.Matrix4();
  const normMat = new THREE.Matrix3();
  const tmpPos = new THREE.Vector3();
  const tmpNorm = new THREE.Vector3();

  for (const bucket of buckets.values()) {
    if (bucket.items.length < 2) continue;

    const prepared: {
      geo: THREE.BufferGeometry;
      disposeGeo: boolean;
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      startVert: number;
      vertCount: number;
    }[] = [];
    const nonIndexedCache = new Map<THREE.Mesh, THREE.BufferGeometry>();
    let totalVerts = 0;

    for (const item of bucket.items) {
      let srcGeo = nonIndexedCache.get(item.mesh);
      let disposeGeo = false;
      if (!srcGeo) {
        disposeGeo = Boolean(item.mesh.geometry.index);
        srcGeo = disposeGeo ? item.mesh.geometry.toNonIndexed() : item.mesh.geometry;
        if (disposeGeo) nonIndexedCache.set(item.mesh, srcGeo);
      }
      const posAttr = srcGeo.getAttribute('position');
      const totalAttrVerts = posAttr ? posAttr.count : 0;
      const startVert = item.rangeStart ?? 0;
      const rawVerts = item.rangeCount !== undefined ? Math.min(item.rangeCount, totalAttrVerts - startVert) : totalAttrVerts - startVert;
      const vCount = Math.floor(Math.max(0, rawVerts) / 3) * 3;
      if (vCount <= 0) continue;
      if (!srcGeo.getAttribute('normal')) srcGeo.computeVertexNormals();
      prepared.push({
        geo: srcGeo,
        disposeGeo: disposeGeo && !prepared.some((x) => x.geo === srcGeo),
        mesh: item.mesh,
        mat: item.mat,
        startVert,
        vertCount: vCount,
      });
      totalVerts += vCount;
    }

    if (prepared.length < 2 || totalVerts <= 0) {
      for (const p of prepared) if (p.disposeGeo) p.geo.dispose();
      continue;
    }

    const posArr = new Float32Array(totalVerts * 3);
    const normArr = new Float32Array(totalVerts * 3);
    const uvArr = new Float32Array(totalVerts * 2);
    const colArr = new Float32Array(totalVerts * 3);

    let offset = 0;
    for (const p of prepared) {
      relMat.multiplyMatrices(invRootWorld, p.mesh.matrixWorld);
      normMat.getNormalMatrix(relMat);
      const flipWinding = relMat.determinant() < 0;

      const posAttr = p.geo.getAttribute('position');
      const normAttr = p.geo.getAttribute('normal');
      const uvAttr = p.geo.getAttribute('uv');
      const colAttr = p.mat.vertexColors ? p.geo.getAttribute('color') : undefined;
      const mr = p.mat.color.r;
      const mg = p.mat.color.g;
      const mb = p.mat.color.b;

      for (let t = p.startVert; t < p.startVert + p.vertCount; t += 3) {
        for (let k = 0; k < 3; k++) {
          const s = flipWinding && k > 0 ? (k === 1 ? t + 2 : t + 1) : t + k;

          tmpPos.set(posAttr.getX(s), posAttr.getY(s), posAttr.getZ(s)).applyMatrix4(relMat);
          posArr[offset * 3] = tmpPos.x;
          posArr[offset * 3 + 1] = tmpPos.y;
          posArr[offset * 3 + 2] = tmpPos.z;

          if (normAttr) {
            tmpNorm.set(normAttr.getX(s), normAttr.getY(s), normAttr.getZ(s)).applyMatrix3(normMat);
            const len = tmpNorm.length();
            if (len > 1e-6) tmpNorm.divideScalar(len);
            else tmpNorm.set(0, 1, 0);
          } else {
            tmpNorm.set(0, 1, 0);
          }
          normArr[offset * 3] = tmpNorm.x;
          normArr[offset * 3 + 1] = tmpNorm.y;
          normArr[offset * 3 + 2] = tmpNorm.z;

          if (uvAttr) {
            uvArr[offset * 2] = uvAttr.getX(s);
            uvArr[offset * 2 + 1] = uvAttr.getY(s);
          }

          if (colAttr) {
            colArr[offset * 3] = mr * colAttr.getX(s);
            colArr[offset * 3 + 1] = mg * colAttr.getY(s);
            colArr[offset * 3 + 2] = mb * colAttr.getZ(s);
          } else {
            colArr[offset * 3] = mr;
            colArr[offset * 3 + 1] = mg;
            colArr[offset * 3 + 2] = mb;
          }

          offset++;
        }
      }

      p.mesh.parent?.remove(p.mesh);
      if (p.disposeGeo) p.geo.dispose();
      originalCount++;
    }

    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    mergedGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    mergedGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    mergedGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    mergedGeo.computeBoundingBox();
    mergedGeo.computeBoundingSphere();

    const batchedMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: bucket.roughBucket,
      metalness: bucket.metalBucket,
      side: bucket.side,
      transparent: bucket.isGlass,
      opacity: bucket.opacityBucket,
      depthWrite: !bucket.isGlass,
    });

    createdGeos.push(mergedGeo);
    createdMats.push(batchedMat);

    const batchedMesh = new THREE.Mesh(mergedGeo, batchedMat);
    batchedMesh.castShadow = bucket.castShadow;
    batchedMesh.receiveShadow = bucket.receiveShadow;
    batchedMesh.name = 'BatchedVertexColorMesh';
    root.add(batchedMesh);
    mergedCount++;
  }

  return { mergedCount, originalCount, createdGeos };
}

/**
 * Bakes small InstancedMesh clusters (e.g. spice granules inside jars) into static
 * BufferGeometry meshes so they can merge with surrounding prop geometry on weak GPUs.
 */
export function bakeSmallInstancedMeshes(
  root: THREE.Object3D,
  createdGeos: THREE.BufferGeometry[],
  createdMats: THREE.Material[],
  maxTotalTris = 2500,
): number {
  const targets: THREE.InstancedMesh[] = [];
  root.traverse((obj) => {
    const im = obj as THREE.InstancedMesh;
    if (!im.isInstancedMesh || !im.visible || !im.geometry || im.count <= 0) return;
    if (Array.isArray(im.material) || !im.material) return;
    const pos = im.geometry.getAttribute('position');
    const idx = im.geometry.getIndex();
    const baseTris = idx ? Math.floor(idx.count / 3) : pos ? Math.floor(pos.count / 3) : 0;
    if (baseTris <= 0 || baseTris * im.count > maxTotalTris) return;
    targets.push(im);
  });

  if (targets.length === 0) return 0;

  const instMat = new THREE.Matrix4();
  const normMat = new THREE.Matrix3();
  const tmpPos = new THREE.Vector3();
  const tmpNorm = new THREE.Vector3();
  const instCol = new THREE.Color();
  let bakedCount = 0;

  for (const im of targets) {
    const parent = im.parent;
    if (!parent) continue;
    const src = im.geometry.index ? im.geometry.toNonIndexed() : im.geometry;
    const posAttr = src.getAttribute('position');
    if (!posAttr || posAttr.count < 3) {
      if (src !== im.geometry) src.dispose();
      continue;
    }
    if (!src.getAttribute('normal')) src.computeVertexNormals();
    const normAttr = src.getAttribute('normal');
    const uvAttr = src.getAttribute('uv');
    const colAttr = src.getAttribute('color');
    const vPerInst = Math.floor(posAttr.count / 3) * 3;
    const totalVerts = vPerInst * im.count;

    const posArr = new Float32Array(totalVerts * 3);
    const normArr = new Float32Array(totalVerts * 3);
    const uvArr = new Float32Array(totalVerts * 2);
    const colArr = im.instanceColor || colAttr ? new Float32Array(totalVerts * 3) : null;

    let offset = 0;
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, instMat);
      normMat.getNormalMatrix(instMat);
      const flip = instMat.determinant() < 0;
      if (im.instanceColor) im.getColorAt(i, instCol);
      else instCol.setRGB(1, 1, 1);

      for (let t = 0; t < vPerInst; t += 3) {
        for (let k = 0; k < 3; k++) {
          const s = flip && k > 0 ? (k === 1 ? t + 2 : t + 1) : t + k;
          tmpPos.set(posAttr.getX(s), posAttr.getY(s), posAttr.getZ(s)).applyMatrix4(instMat);
          posArr[offset * 3] = tmpPos.x;
          posArr[offset * 3 + 1] = tmpPos.y;
          posArr[offset * 3 + 2] = tmpPos.z;

          tmpNorm.set(normAttr.getX(s), normAttr.getY(s), normAttr.getZ(s)).applyMatrix3(normMat);
          const nlen = tmpNorm.length();
          if (nlen > 1e-6) tmpNorm.divideScalar(nlen);
          else tmpNorm.set(0, 1, 0);
          normArr[offset * 3] = tmpNorm.x;
          normArr[offset * 3 + 1] = tmpNorm.y;
          normArr[offset * 3 + 2] = tmpNorm.z;

          if (uvAttr) {
            uvArr[offset * 2] = uvAttr.getX(s);
            uvArr[offset * 2 + 1] = uvAttr.getY(s);
          }
          if (colArr) {
            const cr = colAttr ? colAttr.getX(s) : 1;
            const cg = colAttr ? colAttr.getY(s) : 1;
            const cb = colAttr ? colAttr.getZ(s) : 1;
            colArr[offset * 3] = cr * instCol.r;
            colArr[offset * 3 + 1] = cg * instCol.g;
            colArr[offset * 3 + 2] = cb * instCol.b;
          }
          offset++;
        }
      }
    }

    if (src !== im.geometry) src.dispose();

    const bakedGeo = new THREE.BufferGeometry();
    bakedGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    bakedGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    bakedGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    if (colArr) bakedGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    bakedGeo.computeBoundingBox();
    bakedGeo.computeBoundingSphere();
    createdGeos.push(bakedGeo);

    let useMat = im.material as THREE.MeshStandardMaterial;
    if (colArr && !useMat.vertexColors) {
      useMat = useMat.clone();
      useMat.vertexColors = true;
      useMat.needsUpdate = true;
      createdMats.push(useMat);
    }

    const bakedMesh = new THREE.Mesh(bakedGeo, useMat);
    bakedMesh.name = im.name;
    bakedMesh.position.copy(im.position);
    bakedMesh.quaternion.copy(im.quaternion);
    bakedMesh.scale.copy(im.scale);
    bakedMesh.castShadow = im.castShadow;
    bakedMesh.receiveShadow = im.receiveShadow;

    parent.add(bakedMesh);
    parent.remove(im);
    bakedCount++;
  }

  return bakedCount;
}

export function mergeStaticMeshesWithVertexColors(
  root: THREE.Object3D,
  createdMats: THREE.Material[],
  chunkSize = 0,
  mergeUntexturedGlass = false,
): { mergedCount: number; originalCount: number; createdGeos: THREE.BufferGeometry[] } {
  const vc = mergeOpaqueUntexturedWithVertexColors(root, createdMats, chunkSize, mergeUntexturedGlass);
  const std = mergeStaticMeshesByMaterial(root);
  return {
    mergedCount: vc.mergedCount + std.mergedCount,
    originalCount: vc.originalCount + std.originalCount,
    createdGeos: [...vc.createdGeos, ...std.createdGeos],
  };
}

let _sharedPotatoSimplifier: SimplifyModifier | null = null;

/**
 * Uses Meshoptimizer WASM (`SimplifyModifier`) on low-power ("Potato") GPUs to safely
 * decimate dense sculpted/beveled meshes while keeping sharp corners and vertex colors intact.
 */
export async function simplifyGroupForPotato(
  root: THREE.Object3D,
  options: {
    keepRatio?: number;
    minTris?: number;
    createdGeos?: THREE.BufferGeometry[];
  } = {},
): Promise<void> {
  const keepRatio = options.keepRatio ?? 0.38;
  const minTris = options.minTris ?? 400;

  const targets: { mesh: THREE.Mesh; geo: THREE.BufferGeometry; ratio: number }[] = [];
  const instTargets: { im: THREE.InstancedMesh; geo: THREE.BufferGeometry; triCount: number }[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || !mesh.geometry) {
      return;
    }
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;
    const triCount = mesh.geometry.index ? mesh.geometry.index.count / 3 : pos.count / 3;
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
      const im = mesh as THREE.InstancedMesh;
      if (triCount * im.count >= minTris || im.count > 12) {
        instTargets.push({ im, geo: im.geometry, triCount });
      }
      return;
    }
    if (triCount >= minTris) {
      targets.push({ mesh, geo: mesh.geometry, ratio: keepRatio });
    }
  });

  if (targets.length === 0 && instTargets.length === 0) return;
  if (!_sharedPotatoSimplifier) {
    _sharedPotatoSimplifier = new SimplifyModifier();
  }

  for (const { mesh, geo, ratio } of targets) {
    let welded: THREE.BufferGeometry | null = null;
    try {
      welded = geo.index ? geo : mergeVertices(geo, 1e-4);
      const posAttr = welded.getAttribute('position');
      const idxAttr = welded.getIndex();
      if (!posAttr || !idxAttr || posAttr.count < 24 || idxAttr.count < 120) {
        if (welded !== geo) welded.dispose();
        continue;
      }
      const removeCount = Math.floor(posAttr.count * (1 - ratio));
      if (removeCount <= 0) {
        if (welded !== geo) welded.dispose();
        continue;
      }
      const simplified = await _sharedPotatoSimplifier.modify(welded, removeCount);
      if (simplified && simplified.getAttribute('position')?.count >= 12) {
        simplified.computeBoundingBox();
        simplified.computeBoundingSphere();
        mesh.geometry = simplified;
        options.createdGeos?.push(simplified);
      }
      if (welded !== geo) welded.dispose();
    } catch {
      if (welded && welded !== geo) welded.dispose();
    }
  }

  const instMat = new THREE.Matrix4();
  const instCol = new THREE.Color();
  for (const { im, geo, triCount } of instTargets) {
    // 1. Subsample dense filler instances (peppercorns, cardamom pods, biscuits, rusks) while keeping evenly spread silhouette
    if (im.count > 10) {
      const targetCount = Math.max(7, Math.min(20, Math.ceil(im.count * 0.34)));
      if (targetCount < im.count) {
        const stride = im.count / targetCount;
        for (let w = 0; w < targetCount; w++) {
          const srcIdx = Math.min(im.count - 1, Math.floor(w * stride));
          if (w !== srcIdx) {
            im.getMatrixAt(srcIdx, instMat);
            im.setMatrixAt(w, instMat);
            if (im.instanceColor) {
              im.getColorAt(srcIdx, instCol);
              im.setColorAt(w, instCol);
            }
          }
        }
        im.count = targetCount;
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingBox();
        im.computeBoundingSphere();
      }
    }
    // 2. Simplify base instanced geometry if moderately dense (>= 72 tris per instance)
    if (triCount >= 72) {
      let welded: THREE.BufferGeometry | null = null;
      try {
        welded = geo.index ? geo : mergeVertices(geo, 1e-4);
        const posAttr = welded.getAttribute('position');
        const idxAttr = welded.getIndex();
        if (posAttr && idxAttr && posAttr.count >= 24 && idxAttr.count >= 120) {
          const instKeep = Math.max(0.24, keepRatio * 0.78);
          const removeCount = Math.floor(posAttr.count * (1 - instKeep));
          if (removeCount > 0) {
            const simplified = await _sharedPotatoSimplifier.modify(welded, removeCount);
            if (simplified && simplified.getAttribute('position')?.count >= 12) {
              simplified.computeBoundingBox();
              simplified.computeBoundingSphere();
              im.geometry = simplified;
              im.computeBoundingBox();
              im.computeBoundingSphere();
              options.createdGeos?.push(simplified);
            }
          }
        }
        if (welded !== geo) welded.dispose();
      } catch {
        if (welded && welded !== geo) welded.dispose();
      }
    }
  }
}

const _avgTexColorCache = new Map<string, number | null>();

function sampleAverageTextureColorHex(tex: THREE.Texture, maxPixels: number): number | null {
  if (!tex || !tex.image) return null;
  const cached = _avgTexColorCache.get(tex.uuid);
  if (cached !== undefined) return cached;
  try {
    const img = tex.image as { width?: number; height?: number };
    const w = img.width ?? 0;
    const h = img.height ?? 0;
    if (w <= 0 || h <= 0 || w * h > maxPixels || typeof document === 'undefined') {
      _avgTexColorCache.set(tex.uuid, null);
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 4;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      _avgTexColorCache.set(tex.uuid, null);
      return null;
    }
    ctx.drawImage(img as CanvasImageSource, 0, 0, 4, 4);
    const data = ctx.getImageData(0, 0, 4, 4).data;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
    }
    const n = data.length / 4;
    const c = new THREE.Color().setRGB(r / (255 * n), g / (255 * n), b / (255 * n), THREE.SRGBColorSpace);
    const hex = c.getHex();
    _avgTexColorCache.set(tex.uuid, hex);
    return hex;
  } catch {
    _avgTexColorCache.set(tex.uuid, null);
    return null;
  }
}

export function normalizeGlbMaterialsAndBatch(
  root: THREE.Group,
  options: {
    batchStatic?: boolean;
    chunkSize?: number;
    maxTexturePixels?: number;
    mergeUntexturedGlass?: boolean;
  } = {},
): { mergedCount: number; originalCount: number; createdGeos: THREE.BufferGeometry[]; createdMats: THREE.Material[] } {
  const matPool = new Map<string, THREE.Material>();
  const createdMats: THREE.Material[] = [];

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;

    const processMat = (rawMat: THREE.Material): THREE.Material => {
      let curMat = rawMat;
      const phys = rawMat as THREE.MeshPhysicalMaterial;
      if (phys.isMeshPhysicalMaterial && phys.transmission > 0) {
        const fastGlass = new THREE.MeshStandardMaterial({
          name: phys.name,
          color: phys.color ? phys.color.clone() : new THREE.Color(0xdceef8),
          roughness: 0.12,
          metalness: 0.06,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
          side: phys.side,
          map: phys.map ?? null,
        });
        createdMats.push(fastGlass);
        curMat = fastGlass;
      } else if (phys.isMeshPhysicalMaterial) {
        const isGlass = !phys.map && phys.transparent && phys.opacity < 0.88 && phys.metalness < 0.25;
        const isMetal = phys.metalness > 0.55;
        const stdMat = new THREE.MeshStandardMaterial({
          name: phys.name,
          color: phys.color ? phys.color.clone() : new THREE.Color(0xffffff),
          roughness: isGlass ? 0.12 : isMetal ? Math.max(phys.roughness, 0.38) : phys.clearcoat > 0 ? Math.min(phys.roughness, 0.42) : phys.roughness,
          metalness: isGlass ? 0.06 : isMetal ? Math.min(phys.metalness, 0.55) : phys.metalness,
          transparent: phys.transparent,
          opacity: isGlass ? 0.34 : phys.opacity,
          alphaTest: phys.alphaTest,
          depthWrite: isGlass ? false : phys.depthWrite,
          side: phys.side,
          map: phys.map ?? null,
          normalMap: phys.normalMap ?? null,
          bumpMap: phys.map ? (phys.bumpMap ?? null) : null,
          roughnessMap: phys.roughnessMap ?? null,
          metalnessMap: phys.metalnessMap ?? null,
          aoMap: phys.aoMap ?? null,
          emissive: phys.emissive ? phys.emissive.clone() : new THREE.Color(0x000000),
          emissiveMap: phys.emissiveMap ?? null,
          emissiveIntensity: phys.emissiveIntensity,
          vertexColors: phys.vertexColors,
          flatShading: phys.flatShading,
        });
        createdMats.push(stdMat);
        curMat = stdMat;
      } else if ((curMat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const src = curMat as THREE.MeshStandardMaterial;
        const needsClamp = src.metalness > 0.58 || (!src.map && src.bumpMap);
        if (needsClamp) {
          const cleanStd = src.clone();
          if (!src.map) cleanStd.bumpMap = null;
          if (cleanStd.metalness > 0.58) {
            cleanStd.metalness = 0.55;
            cleanStd.roughness = Math.max(cleanStd.roughness, 0.38);
          }
          createdMats.push(cleanStd);
          curMat = cleanStd;
        }
      }
      if (options.maxTexturePixels && options.maxTexturePixels > 0) {
        const std = curMat as THREE.MeshStandardMaterial;
        if (
          std.isMeshStandardMaterial &&
          std.map &&
          !std.transparent &&
          std.alphaTest <= 0 &&
          !std.emissiveMap &&
          (!std.emissive || std.emissive.r + std.emissive.g + std.emissive.b < 0.05)
        ) {
          const avgHex = sampleAverageTextureColorHex(std.map, options.maxTexturePixels);
          if (avgHex !== null) {
            const bakedMat = std.clone();
            bakedMat.color.multiply(new THREE.Color(avgHex));
            bakedMat.map = null;
            bakedMat.normalMap = null;
            bakedMat.bumpMap = null;
            bakedMat.roughnessMap = null;
            bakedMat.metalnessMap = null;
            bakedMat.aoMap = null;
            bakedMat.needsUpdate = true;
            createdMats.push(bakedMat);
            curMat = bakedMat;
          }
        }
      }
      const sig = materialSignature(curMat);
      if (!sig) return curMat;
      const existing = matPool.get(sig);
      if (existing) return existing;
      matPool.set(sig, curMat);
      return curMat;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(processMat);
    } else {
      mesh.material = processMat(mesh.material);
    }
  });

  if (options.batchStatic !== false) {
    const res = mergeStaticMeshesWithVertexColors(
      root,
      createdMats,
      options.chunkSize ?? 0,
      options.mergeUntexturedGlass ?? false,
    );
    return { ...res, createdMats };
  }
  return { mergedCount: 0, originalCount: 0, createdGeos: [], createdMats };
}

export function mergeStaticMeshesByMaterial(root: THREE.Object3D): {
  mergedCount: number;
  originalCount: number;
  createdGeos: THREE.BufferGeometry[];
} {
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();

  interface Bucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    entries: { mesh: THREE.Mesh; relMatrix: THREE.Matrix4 }[];
  }

  const buckets = new Map<string, Bucket>();
  const toVisit: THREE.Mesh[] = [];

  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    if ((m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
    if (Array.isArray(m.material) || !m.material || !m.geometry) return;
    if (m.material.visible === false || !m.visible) return;
    if (shouldSkipSubtree(m)) return;
    toVisit.push(m);
  });

  for (const mesh of toVisit) {
    const mat = mesh.material as THREE.Material;
    const sig = getAttributeSignature(mesh.geometry);
    const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${sig}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        entries: [],
      };
      buckets.set(key, bucket);
    }
    const relMatrix = new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld);
    bucket.entries.push({ mesh, relMatrix });
  }

  const createdGeos: THREE.BufferGeometry[] = [];
  let mergedCount = 0;
  let originalCount = 0;

  for (const bucket of buckets.values()) {
    if (bucket.entries.length < 2) continue;

    // Determine common attribute intersection and whether any geometry lacks an index
    const firstAttrs = Object.keys(bucket.entries[0].mesh.geometry.attributes);
    const commonAttrs = firstAttrs.filter((k) =>
      bucket.entries.every((e) => Boolean(e.mesh.geometry.attributes[k])),
    );
    if (!commonAttrs.includes('position')) continue;

    const hasMixedIndex =
      (bucket.entries.some((e) => e.mesh.geometry.index !== null) &&
        bucket.entries.some((e) => e.mesh.geometry.index === null)) ||
      (bucket.entries.some((e) => e.mesh.geometry.index?.array instanceof Uint32Array) &&
        bucket.entries.some((e) => e.mesh.geometry.index?.array instanceof Uint16Array));

    const prepared: THREE.BufferGeometry[] = [];
    for (const entry of bucket.entries) {
      const cloned = cloneNormalizedGeometry(entry.mesh.geometry, commonAttrs, hasMixedIndex);
      cloned.applyMatrix4(entry.relMatrix);
      prepared.push(cloned);
    }

    const merged = mergeGeometries(prepared, false);
    for (const g of prepared) g.dispose();
    if (!merged) continue;

    merged.computeBoundingSphere();
    const batchMesh = new THREE.Mesh(merged, bucket.material);
    batchMesh.castShadow = bucket.castShadow;
    batchMesh.receiveShadow = bucket.receiveShadow;
    batchMesh.name = `MergedStaticBatch_${mergedCount}`;
    root.add(batchMesh);
    createdGeos.push(merged);
    mergedCount++;

    for (const entry of bucket.entries) {
      entry.mesh.parent?.remove(entry.mesh);
      originalCount++;
    }
  }

  return { mergedCount, originalCount, createdGeos };
}

const _tmpSphere = new THREE.Sphere();

/**
 * Keeps directional shadow casting active for major architectural structures, trees,
 * vehicles, and characters, while skipping redundant shadow-map passes for small clutter in Potato mode.
 */
export function applyShadowCasterBudget(root: THREE.Object3D, potatoMode: boolean): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    if (mesh.userData.origCastShadow === undefined) {
      mesh.userData.origCastShadow = mesh.castShadow;
    }

    if (!potatoMode) {
      mesh.castShadow = Boolean(mesh.userData.origCastShadow);
      return;
    }

    if (!mesh.userData.origCastShadow) {
      mesh.castShadow = false;
      return;
    }

    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) {
      mesh.castShadow = true;
      return;
    }

    if (!mesh.geometry.boundingSphere) {
      mesh.geometry.computeBoundingSphere();
    }
    const bs = mesh.geometry.boundingSphere;
    if (bs) {
      _tmpSphere.copy(bs);
      const s = mesh.scale;
      const maxScale = Math.max(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z));
      mesh.castShadow = _tmpSphere.radius * maxScale >= 3.2;
    }
  });
}

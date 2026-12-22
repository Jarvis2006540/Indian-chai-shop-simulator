import * as THREE from 'three';
import { sampleCityGroundElevation } from '../core/cityMapLayout';
import type {
  AdmittedPatientRecord,
  CombatantNpcState,
  HospitalStaffNpc,
  PoliceOfficerSnapshot,
} from '../core/policeAndMedical';
import type { QualityProfile } from '../core/qualitySettings';
import {
  animateArticulatedHuman,
  createArticulatedHuman,
  createHospitalMedicalRig,
  createIndianPoliceOfficerRig,
  type ArticulatedHumanInstance,
} from './articulatedHumanRig';

interface OfficerVisual {
  id: string;
  root: THREE.Group;
  rig: ArticulatedHumanInstance;
  alertRing: THREE.Mesh;
  badgeSprite: THREE.Sprite;
  proxyMesh: THREE.Mesh;
  lastBadgeSig: string;
}

interface PatientVisual {
  bedId: string;
  root: THREE.Group;
  rig: ArticulatedHumanInstance;
  chartSprite: THREE.Sprite;
  lastSig: string;
}

interface StaffVisual {
  id: string;
  root: THREE.Group;
  rig: ArticulatedHumanInstance;
}

interface RowdyVisual {
  id: string;
  root: THREE.Group;
  rig: ArticulatedHumanInstance;
  hpSprite: THREE.Sprite;
  proxyMesh: THREE.Mesh;
  lastSig: string;
}

export class PoliceAndHospitalVisuals {
  public readonly group = new THREE.Group();
  public readonly interactProxies: THREE.Mesh[] = [];

  private readonly officers = new Map<string, OfficerVisual>();
  private readonly patients = new Map<string, PatientVisual>();
  private readonly staff = new Map<string, StaffVisual>();
  private readonly rowdies = new Map<string, RowdyVisual>();
  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];
  private readonly disposableTexs: THREE.Texture[] = [];

  private readonly shadowGeo: THREE.CircleGeometry;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly proxyGeo: THREE.CylinderGeometry;
  private readonly proxyMat: THREE.MeshBasicMaterial;

  constructor(parent: THREE.Group, contactShadowAlpha: THREE.Texture) {
    this.group.name = 'PoliceAndHospitalNpcsLayer';
    parent.add(this.group);

    this.shadowGeo = new THREE.CircleGeometry(0.38, 14);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowAlpha,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.proxyGeo = new THREE.CylinderGeometry(0.34, 0.34, 1.76, 8);
    this.proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    this.disposableGeos.push(this.shadowGeo, this.proxyGeo);
    this.disposableMats.push(this.shadowMat, this.proxyMat);
  }

  private createLabelSprite(w: number, h: number): {
    sprite: THREE.Sprite;
    canvas: HTMLCanvasElement;
    tex: THREE.CanvasTexture;
  } {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposableTexs.push(tex);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    this.disposableMats.push(mat);
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(w, h, 1);
    return { sprite, canvas, tex };
  }

  private drawBadge(
    canvas: HTMLCanvasElement,
    tex: THREE.CanvasTexture,
    line1: string,
    line2: string,
    alert: boolean,
  ): void {
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = alert ? 'rgba(130, 18, 18, 0.92)' : 'rgba(20, 32, 62, 0.88)';
    ctx.fillRect(6, 6, 244, 52);
    ctx.strokeStyle = alert ? '#ff5555' : '#e3b145';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 244, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(line1.slice(0, 22), 128, 28);
    ctx.fillStyle = alert ? '#ffd166' : '#a8d5ff';
    ctx.font = '600 14px sans-serif';
    ctx.fillText(line2.slice(0, 26), 128, 48);
    tex.needsUpdate = true;
  }

  public sync(
    officers: readonly PoliceOfficerSnapshot[],
    hospitalStaff: readonly HospitalStaffNpc[],
    admittedPatients: readonly AdmittedPatientRecord[],
    tSec: number,
    playerX: number,
    playerZ: number,
    qualityProfile: QualityProfile,
    rowdyCombatants: readonly CombatantNpcState[] = [],
  ): void {
    this.interactProxies.length = 0;

    // 1. Sync Indian Police Officers
    const activeOfficerIds = new Set<string>();
    for (let i = 0; i < officers.length; i++) {
      const o = officers[i];
      activeOfficerIds.add(o.id);
      let vis = this.officers.get(o.id);
      if (!vis) {
        const root = new THREE.Group();
        const rig = createIndianPoliceOfficerRig(i + 1);
        root.add(rig.root);

        const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.018;
        root.add(shadow);

        const ringGeo = new THREE.RingGeometry(0.42, 0.55, 20);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xff3b3b,
          transparent: true,
          opacity: 0.75,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        this.disposableGeos.push(ringGeo);
        this.disposableMats.push(ringMat);
        const alertRing = new THREE.Mesh(ringGeo, ringMat);
        alertRing.rotation.x = -Math.PI / 2;
        alertRing.position.y = 0.025;
        alertRing.visible = false;
        root.add(alertRing);

        const lbl = this.createLabelSprite(1.35, 0.34);
        lbl.sprite.position.set(0, 2.15, 0);
        lbl.sprite.userData = { canvas: lbl.canvas, tex: lbl.tex };
        root.add(lbl.sprite);

        const proxyMesh = new THREE.Mesh(this.proxyGeo, this.proxyMat);
        proxyMesh.position.y = 0.9;
        proxyMesh.userData.interactKey = `police:${o.id}`;
        proxyMesh.userData.officerId = o.id;
        root.add(proxyMesh);

        this.group.add(root);
        vis = {
          id: o.id,
          root,
          rig,
          alertRing,
          badgeSprite: lbl.sprite,
          proxyMesh,
          lastBadgeSig: '',
        };
        this.officers.set(o.id, vis);
      }

      const dist = Math.hypot(o.x - playerX, o.z - playerZ);
      const visible = dist <= qualityProfile.viewDistance + 12;
      vis.root.visible = visible;
      if (!visible) continue;

      const gy = sampleCityGroundElevation(o.x, o.z);
      vis.root.position.set(o.x, gy, o.z);
      vis.root.rotation.y = o.yaw;
      vis.rig.castShadow(qualityProfile.shadowsEnabled && qualityProfile.tier !== 'potato' && dist < 35);

      animateArticulatedHuman(vis.rig, {
        isMoving: o.speed > 0.08,
        walkCycle: o.walkCycle,
        tSec,
        animAction: o.anim,
        seed: i * 17,
      });

      vis.alertRing.visible = o.alertActive;
      vis.badgeSprite.visible = dist < 24;
      const sig = `${o.alertActive}|${o.state}`;
      if (sig !== vis.lastBadgeSig) {
        vis.lastBadgeSig = sig;
        const { canvas, tex } = vis.badgeSprite.userData as {
          canvas: HTMLCanvasElement;
          tex: THREE.CanvasTexture;
        };
        this.drawBadge(
          canvas,
          tex,
          o.alertActive ? 'POLICE ALERT!' : o.name,
          o.alertActive ? 'Halt! Pay Fine / Jail' : o.rank,
          o.alertActive,
        );
      }
      if (dist < 12) {
        this.interactProxies.push(vis.proxyMesh);
      }
    }

    // 2. Sync Hospital Doctors & Nurses
    for (let i = 0; i < hospitalStaff.length; i++) {
      const hs = hospitalStaff[i];
      let vis = this.staff.get(hs.id);
      if (!vis) {
        const root = new THREE.Group();
        const rig = createHospitalMedicalRig(hs.role, i + 5);
        root.add(rig.root);
        const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.018;
        root.add(shadow);
        this.group.add(root);
        vis = { id: hs.id, root, rig };
        this.staff.set(hs.id, vis);
      }
      const dist = Math.hypot(hs.x - playerX, hs.z - playerZ);
      vis.root.visible = dist < 45;
      if (!vis.root.visible) continue;
      vis.root.position.set(hs.x, sampleCityGroundElevation(hs.x, hs.z), hs.z);
      vis.root.rotation.y = hs.yaw;
      animateArticulatedHuman(vis.rig, {
        isMoving: false,
        walkCycle: 0,
        tSec,
        talking: hs.role === 'nurse',
        seed: i * 11,
      });
    }

    // 3. Sync Admitted Patients Lying on Hospital Beds
    const activeBeds = new Set<string>();
    for (let i = 0; i < admittedPatients.length; i++) {
      const p = admittedPatients[i];
      activeBeds.add(p.bedId);
      let vis = this.patients.get(p.bedId);
      if (!vis) {
        const root = new THREE.Group();
        const rig = createArticulatedHuman({
          targetHeight: 1.66,
          shirtColor: p.shirtColor,
          pantsColor: 0xdce8ee,
          skinColor: p.skinTone,
          seed: i + 19,
        });
        root.add(rig.root);

        const lbl = this.createLabelSprite(1.45, 0.36);
        lbl.sprite.position.set(0, 1.35, 0);
        lbl.sprite.userData = { canvas: lbl.canvas, tex: lbl.tex };
        root.add(lbl.sprite);

        this.group.add(root);
        vis = { bedId: p.bedId, root, rig, chartSprite: lbl.sprite, lastSig: '' };
        this.patients.set(p.bedId, vis);
      }

      const dist = Math.hypot(p.worldX - playerX, p.worldZ - playerZ);
      vis.root.visible = dist < 45;
      if (!vis.root.visible) continue;

      // Position lying comfortably on the hospital mattress (y = 0.08 floor + 0.56 mattress)
      vis.root.position.set(p.worldX, 0.64, p.worldZ);
      vis.root.rotation.y = p.bedYaw;
      animateArticulatedHuman(vis.rig, {
        isMoving: false,
        walkCycle: 0,
        tSec,
        animAction: 'admitted_bed',
        seed: i * 23,
      });

      const sig = `${p.patientName}|${p.diagnosis}`;
      if (sig !== vis.lastSig) {
        vis.lastSig = sig;
        const { canvas, tex } = vis.chartSprite.userData as {
          canvas: HTMLCanvasElement;
          tex: THREE.CanvasTexture;
        };
        this.drawBadge(canvas, tex, p.patientName, p.diagnosis, false);
      }
      vis.chartSprite.visible = dist < 14;
    }

    for (const [bedId, vis] of this.patients.entries()) {
      if (!activeBeds.has(bedId)) {
        this.group.remove(vis.root);
        this.patients.delete(bedId);
      }
    }

    // 4. Sync Standalone Rowdy / Troublemaker Combatants
    const activeRowdies = new Set<string>();
    for (const c of rowdyCombatants) {
      if (!c.isRowdy || c.state === 'loaded_in_ambulance') continue;
      activeRowdies.add(c.id);
      let vis = this.rowdies.get(c.id);
      if (!vis) {
        const root = new THREE.Group();
        const rig = createArticulatedHuman({
          targetHeight: 1.72,
          shirtColor: c.shirtColor,
          pantsColor: 0x222630,
          skinColor: c.skinTone,
          accessory: 'none',
          seed: c.seed,
        });
        root.add(rig.root);

        const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.018;
        root.add(shadow);

        const lbl = this.createLabelSprite(1.3, 0.34);
        lbl.sprite.position.set(0, 2.15, 0);
        lbl.sprite.userData = { canvas: lbl.canvas, tex: lbl.tex };
        root.add(lbl.sprite);

        const proxyMesh = new THREE.Mesh(this.proxyGeo, this.proxyMat);
        proxyMesh.position.y = 0.9;
        proxyMesh.userData.interactKey = `rowdy:${c.id}`;
        proxyMesh.userData.combatantId = c.id;
        root.add(proxyMesh);

        this.group.add(root);
        vis = { id: c.id, root, rig, hpSprite: lbl.sprite, proxyMesh, lastSig: '' };
        this.rowdies.set(c.id, vis);
      }

      const dist = Math.hypot(c.x - playerX, c.z - playerZ);
      vis.root.visible = dist < qualityProfile.viewDistance + 8;
      if (!vis.root.visible) continue;

      vis.root.position.set(c.x, sampleCityGroundElevation(c.x, c.z), c.z);
      vis.root.rotation.y = c.yaw;
      animateArticulatedHuman(vis.rig, {
        isMoving: c.speed > 0.08,
        walkCycle: c.walkCycle,
        tSec,
        animAction: c.anim,
        seed: c.seed,
      });

      const sig = `${Math.round(c.hp)}|${c.state}`;
      if (sig !== vis.lastSig) {
        vis.lastSig = sig;
        const { canvas, tex } = vis.hpSprite.userData as {
          canvas: HTMLCanvasElement;
          tex: THREE.CanvasTexture;
        };
        this.drawBadge(
          canvas,
          tex,
          `ROWDY: ${c.name}`,
          c.state === 'injured' ? 'Knocked Out' : `HP ${Math.max(0, Math.round(c.hp))}/${c.maxHp} · [K] Dial 100`,
          c.state !== 'injured',
        );
      }
      vis.hpSprite.visible = dist < 24;
      vis.proxyMesh.visible = c.state !== 'injured';
      if (dist < 14 && vis.proxyMesh.visible) {
        this.interactProxies.push(vis.proxyMesh);
      }
    }

    for (const [id, vis] of this.rowdies.entries()) {
      if (!activeRowdies.has(id)) {
        this.group.remove(vis.root);
        this.rowdies.delete(id);
      }
    }
  }

  public dispose(): void {
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTexs) t.dispose();
  }
}

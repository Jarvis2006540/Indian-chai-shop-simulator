import type { BuildingGlbKey } from './buildingGlbSpecs';
import type { LandmarkKindLike } from './campusInteriorsSpec';

export type WorkerActionKind =
  | 'desk_pc'
  | 'counter'
  | 'lecture'
  | 'inspect_car'
  | 'fuel'
  | 'security'
  | 'ticket';

export interface IndoorRoleNpcSpec {
  roleLabel: string;
  badgeColor: string;
  shirtColor: number;
  skinColor: number;
  accessory: 'none' | 'bag' | 'cap' | 'apron';
  floorIndex: number;
  floorY: number;
  x1: number;
  z1: number;
  x2?: number;
  z2?: number;
  speed?: number;
  talking?: boolean;
  workAction?: WorkerActionKind;
  seed: number;
}

const ROLE_COLORS = {
  student: '#0d9488',   // Teal
  faculty: '#4f46e5',   // Indigo
  tech: '#0284c7',      // Sky Blue
  bank: '#059669',      // Emerald
  showroom: '#2563eb',  // Royal Blue
  customer: '#d97706',  // Amber
  security: '#1e3a8a',  // Navy
  service: '#ea580c',   // Orange
  cinema: '#9333ea',    // Purple
  medical: '#dc2626',   // Crimson
} as const;

export function getIndoorRoleNpcsForLandmark(
  kind: LandmarkKindLike,
  glbKey?: Exclude<BuildingGlbKey, 'police_station' | 'indianoil_pump'>,
): readonly IndoorRoleNpcSpec[] {
  if (kind === 'college' && glbKey === 'govt_college') {
    return [
      { roleLabel: 'RECEPTIONIST', badgeColor: ROLE_COLORS.faculty, shirtColor: 0x0f766e, skinColor: 0xc88d65, accessory: 'none', floorIndex: 0, floorY: 0.45, x1: -4.6, z1: 3.6, workAction: 'desk_pc', talking: true, seed: 101 },
      { roleLabel: 'CAMPUS SECURITY', badgeColor: ROLE_COLORS.security, shirtColor: 0x1e3a5f, skinColor: 0xa56c4a, accessory: 'cap', floorIndex: 0, floorY: 0.45, x1: 2.3, z1: 5.5, workAction: 'security', seed: 102 },
      { roleLabel: 'B.COM STUDENT', badgeColor: ROLE_COLORS.student, shirtColor: 0x2563eb, skinColor: 0xb97d56, accessory: 'bag', floorIndex: 0, floorY: 0.45, x1: -7.5, z1: 2.5, x2: -1.4, z2: 2.5, speed: 1.05, seed: 103 },
      { roleLabel: 'BCA STUDENT', badgeColor: ROLE_COLORS.student, shirtColor: 0x059669, skinColor: 0xd49b72, accessory: 'bag', floorIndex: 0, floorY: 0.45, x1: 1.4, z1: 2.5, x2: 8.2, z2: 2.5, speed: 1.12, seed: 104 },
      { roleLabel: 'PROFESSOR', badgeColor: ROLE_COLORS.faculty, shirtColor: 0xf1f5f9, skinColor: 0xa86f4c, accessory: 'none', floorIndex: 1, floorY: 4.15, x1: -7.0, z1: 2.5, x2: 5.2, z2: 2.5, speed: 0.92, workAction: 'lecture', seed: 105 },
      { roleLabel: 'LAB ASSISTANT', badgeColor: ROLE_COLORS.faculty, shirtColor: 0x3b82f6, skinColor: 0xc68a63, accessory: 'apron', floorIndex: 1, floorY: 4.15, x1: -7.6, z1: 3.2, workAction: 'desk_pc', talking: true, seed: 106 },
      { roleLabel: 'CS LAB CODER', badgeColor: ROLE_COLORS.student, shirtColor: 0x0284c7, skinColor: 0xbe825b, accessory: 'none', floorIndex: 1, floorY: 4.15, x1: 5.0, z1: 2.2, workAction: 'desk_pc', seed: 111 },
      { roleLabel: 'MCA STUDENT', badgeColor: ROLE_COLORS.student, shirtColor: 0x7c3aed, skinColor: 0xbf835c, accessory: 'bag', floorIndex: 1, floorY: 4.15, x1: 5.2, z1: 2.4, x2: -4.2, z2: 2.4, speed: 1.18, seed: 107 },
      { roleLabel: 'HOD FACULTY', badgeColor: ROLE_COLORS.faculty, shirtColor: 0x334155, skinColor: 0xb07550, accessory: 'none', floorIndex: 2, floorY: 7.85, x1: 4.8, z1: 2.8, workAction: 'lecture', talking: true, seed: 108 },
      { roleLabel: 'MBA STUDENT', badgeColor: ROLE_COLORS.student, shirtColor: 0x0284c7, skinColor: 0xd9a178, accessory: 'bag', floorIndex: 2, floorY: 7.85, x1: -5.2, z1: 2.5, x2: 4.8, z2: 2.5, speed: 1.1, seed: 109 },
      { roleLabel: 'PRINCIPAL / DEAN', badgeColor: ROLE_COLORS.faculty, shirtColor: 0x1e293b, skinColor: 0x9b6544, accessory: 'none', floorIndex: 3, floorY: 11.55, x1: -5.2, z1: 2.5, x2: 5.4, z2: 2.5, speed: 0.85, workAction: 'desk_pc', seed: 110 },
    ];
  }

  if (kind === 'college' && glbKey === 'private_uni') {
    return [
      { roleLabel: 'ADMISSIONS STAFF', badgeColor: ROLE_COLORS.faculty, shirtColor: 0x0e7490, skinColor: 0xc98f68, accessory: 'none', floorIndex: 0, floorY: 0.48, x1: -3.2, z1: 3.0, workAction: 'desk_pc', talking: true, seed: 121 },
      { roleLabel: 'CAMPUS SECURITY', badgeColor: ROLE_COLORS.security, shirtColor: 0x1e3a8a, skinColor: 0xa26948, accessory: 'cap', floorIndex: 0, floorY: 0.48, x1: 2.4, z1: 6.2, workAction: 'security', seed: 122 },
      { roleLabel: 'BBA STUDENT', badgeColor: ROLE_COLORS.student, shirtColor: 0xd97706, skinColor: 0xc2865f, accessory: 'bag', floorIndex: 0, floorY: 0.48, x1: -5.2, z1: 2.2, x2: 2.2, z2: 2.2, speed: 1.1, seed: 123 },
      { roleLabel: 'BCA STUDENT', badgeColor: ROLE_COLORS.student, shirtColor: 0x2563eb, skinColor: 0xb07550, accessory: 'bag', floorIndex: 0, floorY: 0.48, x1: 5.5, z1: 2.4, x2: -1.8, z2: 2.4, speed: 1.14, seed: 124 },
      { roleLabel: 'SENIOR LECTURER', badgeColor: ROLE_COLORS.faculty, shirtColor: 0xe2e8f0, skinColor: 0xc68b64, accessory: 'none', floorIndex: 1, floorY: 4.28, x1: -8.5, z1: 2.2, x2: 7.2, z2: 2.2, speed: 0.94, workAction: 'lecture', seed: 125 },
      { roleLabel: 'AI LAB STUDENT', badgeColor: ROLE_COLORS.student, shirtColor: 0x0284c7, skinColor: 0xb97d56, accessory: 'none', floorIndex: 1, floorY: 4.28, x1: -6.4, z1: 2.2, workAction: 'desk_pc', seed: 130 },
      { roleLabel: 'LIBRARIAN', badgeColor: ROLE_COLORS.faculty, shirtColor: 0x9f1239, skinColor: 0xd49c74, accessory: 'none', floorIndex: 1, floorY: 4.28, x1: -7.5, z1: 2.4, workAction: 'desk_pc', talking: true, seed: 126 },
      { roleLabel: 'M.COM STUDENT', badgeColor: ROLE_COLORS.student, shirtColor: 0x16a34a, skinColor: 0xb57953, accessory: 'bag', floorIndex: 2, floorY: 8.08, x1: -8.0, z1: 2.2, x2: 7.5, z2: 2.2, speed: 1.12, seed: 127 },
      { roleLabel: 'LAB INSTRUCTOR', badgeColor: ROLE_COLORS.faculty, shirtColor: 0x0284c7, skinColor: 0xc58962, accessory: 'apron', floorIndex: 2, floorY: 8.08, x1: 6.2, z1: 2.4, workAction: 'desk_pc', talking: true, seed: 128 },
      { roleLabel: 'RESEARCH FELLOW', badgeColor: ROLE_COLORS.student, shirtColor: 0x6d28d9, skinColor: 0xd0966e, accessory: 'bag', floorIndex: 3, floorY: 11.88, x1: -7.0, z1: 2.2, x2: 7.0, z2: 2.2, speed: 0.98, workAction: 'desk_pc', seed: 129 },
    ];
  }

  if (kind === 'it_office' && glbKey === 'techpark') {
    return [
      { roleLabel: 'FRONT DESK HR', badgeColor: ROLE_COLORS.tech, shirtColor: 0x0284c7, skinColor: 0xd19870, accessory: 'none', floorIndex: 0, floorY: 0.24, x1: -3.2, z1: 3.8, workAction: 'desk_pc', talking: true, seed: 201 },
      { roleLabel: 'IT SECURITY', badgeColor: ROLE_COLORS.security, shirtColor: 0x172554, skinColor: 0xa26948, accessory: 'cap', floorIndex: 0, floorY: 0.24, x1: 2.3, z1: 8.0, workAction: 'security', seed: 202 },
      { roleLabel: 'SOFTWARE ENGINEER', badgeColor: ROLE_COLORS.tech, shirtColor: 0x2563eb, skinColor: 0xc58962, accessory: 'bag', floorIndex: 0, floorY: 0.24, x1: -8.5, z1: 3.8, x2: 8.5, z2: 3.8, speed: 1.16, seed: 203 },
      { roleLabel: 'CLIENT VISITOR', badgeColor: ROLE_COLORS.customer, shirtColor: 0x475569, skinColor: 0xd9a178, accessory: 'none', floorIndex: 0, floorY: 0.24, x1: 6.2, z1: 6.2, x2: -5.5, z2: 6.2, speed: 0.96, seed: 204 },
      { roleLabel: 'FULL-STACK DEV', badgeColor: ROLE_COLORS.tech, shirtColor: 0x0f766e, skinColor: 0xb67a54, accessory: 'bag', floorIndex: 1, floorY: 3.84, x1: -8.5, z1: 3.5, x2: 6.5, z2: 3.5, speed: 1.12, workAction: 'desk_pc', seed: 205 },
      { roleLabel: 'QA ANALYST', badgeColor: ROLE_COLORS.tech, shirtColor: 0x7c3aed, skinColor: 0xce946c, accessory: 'none', floorIndex: 1, floorY: 3.84, x1: 6.8, z1: -1.5, x2: -5.8, z2: -1.5, speed: 1.04, workAction: 'desk_pc', seed: 206 },
      { roleLabel: 'DEVOPS ENGINEER', badgeColor: ROLE_COLORS.tech, shirtColor: 0x1d4ed8, skinColor: 0xc58962, accessory: 'none', floorIndex: 1, floorY: 3.84, x1: -7.5, z1: 3.5, workAction: 'desk_pc', seed: 211 },
      { roleLabel: 'CLOUD ARCHITECT', badgeColor: ROLE_COLORS.tech, shirtColor: 0x0369a1, skinColor: 0xbe825b, accessory: 'none', floorIndex: 2, floorY: 7.44, x1: -8.0, z1: 4.0, x2: 8.0, z2: 4.0, speed: 1.08, workAction: 'desk_pc', seed: 207 },
      { roleLabel: 'UI/UX DESIGNER', badgeColor: ROLE_COLORS.tech, shirtColor: 0xdb2777, skinColor: 0xd7a078, accessory: 'none', floorIndex: 2, floorY: 7.44, x1: -5.8, z1: 4.0, workAction: 'desk_pc', talking: true, seed: 208 },
      { roleLabel: 'TECH LEAD', badgeColor: ROLE_COLORS.tech, shirtColor: 0x1e293b, skinColor: 0xb27752, accessory: 'none', floorIndex: 3, floorY: 11.04, x1: -6.5, z1: 5.5, x2: 6.5, z2: 5.5, speed: 1.0, workAction: 'lecture', seed: 209 },
      { roleLabel: 'PROJECT DIRECTOR', badgeColor: ROLE_COLORS.faculty, shirtColor: 0x334155, skinColor: 0xc58962, accessory: 'none', floorIndex: 4, floorY: 14.64, x1: -5.5, z1: 4.6, x2: 6.0, z2: 4.6, speed: 0.9, workAction: 'desk_pc', seed: 210 },
    ];
  }

  if (kind === 'bank' && glbKey === 'kvb_bank') {
    return [
      { roleLabel: 'ATM SECURITY', badgeColor: ROLE_COLORS.security, shirtColor: 0x1e3a8a, skinColor: 0xa46b49, accessory: 'cap', floorIndex: 0, floorY: 0.42, x1: -5.6, z1: 4.1, workAction: 'security', seed: 301 },
      { roleLabel: 'BANK CASHIER', badgeColor: ROLE_COLORS.bank, shirtColor: 0x047857, skinColor: 0xce946c, accessory: 'none', floorIndex: 0, floorY: 0.42, x1: -1.6, z1: -1.2, workAction: 'counter', talking: true, seed: 302 },
      { roleLabel: 'TELLER CLERK', badgeColor: ROLE_COLORS.bank, shirtColor: 0x0f766e, skinColor: 0xc58962, accessory: 'none', floorIndex: 0, floorY: 0.42, x1: 0.6, z1: -1.2, workAction: 'desk_pc', seed: 308 },
      { roleLabel: 'BRANCH MANAGER', badgeColor: ROLE_COLORS.bank, shirtColor: 0x1e293b, skinColor: 0xb57953, accessory: 'none', floorIndex: 0, floorY: 0.42, x1: 6.8, z1: 3.4, workAction: 'desk_pc', talking: true, seed: 303 },
      { roleLabel: 'BANK CUSTOMER', badgeColor: ROLE_COLORS.customer, shirtColor: 0xd97706, skinColor: 0xc2865f, accessory: 'bag', floorIndex: 0, floorY: 0.42, x1: -3.2, z1: 3.5, x2: 3.1, z2: 3.5, speed: 0.95, seed: 304 },
      { roleLabel: 'ACCOUNT HOLDER', badgeColor: ROLE_COLORS.customer, shirtColor: 0x2563eb, skinColor: 0xd49b72, accessory: 'none', floorIndex: 0, floorY: 0.42, x1: 2.8, z1: 0.0, x2: -2.0, z2: 0.0, speed: 0.9, seed: 305 },
      { roleLabel: 'OPERATIONS EXEC', badgeColor: ROLE_COLORS.bank, shirtColor: 0x0f766e, skinColor: 0xb97d56, accessory: 'none', floorIndex: 1, floorY: 4.22, x1: -3.2, z1: -1.5, x2: 2.8, z2: -1.5, speed: 0.96, workAction: 'desk_pc', seed: 306 },
      { roleLabel: 'LOAN OFFICER', badgeColor: ROLE_COLORS.bank, shirtColor: 0x334155, skinColor: 0xca9068, accessory: 'none', floorIndex: 1, floorY: 4.22, x1: 6.2, z1: 3.8, workAction: 'desk_pc', talking: true, seed: 307 },
    ];
  }

  if (kind === 'showroom' && glbKey === 'maruti_showroom') {
    return [
      { roleLabel: 'SHOWROOM HOST', badgeColor: ROLE_COLORS.showroom, shirtColor: 0x1d4ed8, skinColor: 0xd29971, accessory: 'none', floorIndex: 0, floorY: 0.38, x1: 2.2, z1: 0.4, workAction: 'desk_pc', talking: true, seed: 401 },
      { roleLabel: 'SALES EXECUTIVE', badgeColor: ROLE_COLORS.showroom, shirtColor: 0x1e40af, skinColor: 0xc1855e, accessory: 'none', floorIndex: 0, floorY: 0.38, x1: -4.2, z1: 3.2, x2: 4.2, z2: 3.2, speed: 1.0, workAction: 'inspect_car', seed: 402 },
      { roleLabel: 'EXCHANGE APPRAISER', badgeColor: ROLE_COLORS.showroom, shirtColor: 0x0369a1, skinColor: 0xb97d56, accessory: 'none', floorIndex: 0, floorY: 0.38, x1: -3.2, z1: 6.5, x2: 3.2, z2: 6.5, speed: 0.95, workAction: 'inspect_car', seed: 408 },
      { roleLabel: 'CAR BUYER', badgeColor: ROLE_COLORS.customer, shirtColor: 0xd97706, skinColor: 0xc88d65, accessory: 'bag', floorIndex: 0, floorY: 0.38, x1: -4.2, z1: 5.5, x2: -4.2, z2: 2.4, speed: 0.85, seed: 403 },
      { roleLabel: 'SERVICE ADVISOR', badgeColor: ROLE_COLORS.service, shirtColor: 0xea580c, skinColor: 0xb17651, accessory: 'none', floorIndex: 0, floorY: 0.38, x1: -4.5, z1: -3.2, workAction: 'counter', talking: true, seed: 404 },
      { roleLabel: 'BAY MECHANIC', badgeColor: ROLE_COLORS.service, shirtColor: 0x334155, skinColor: 0x9f6746, accessory: 'cap', floorIndex: 0, floorY: 0.38, x1: 2.6, z1: -6.5, x2: 4.8, z2: -6.5, speed: 0.9, workAction: 'inspect_car', seed: 405 },
      { roleLabel: 'SHOWROOM GM', badgeColor: ROLE_COLORS.showroom, shirtColor: 0x1e293b, skinColor: 0xb67a54, accessory: 'none', floorIndex: 1, floorY: 4.38, x1: -5.5, z1: -6.2, workAction: 'desk_pc', talking: true, seed: 406 },
      { roleLabel: 'FINANCE MANAGER', badgeColor: ROLE_COLORS.showroom, shirtColor: 0x0f766e, skinColor: 0xcc926a, accessory: 'none', floorIndex: 1, floorY: 4.38, x1: -8.0, z1: -2.2, x2: 4.2, z2: -2.2, speed: 0.96, workAction: 'desk_pc', seed: 407 },
    ];
  }

  // Shopping Malls & remaining procedural landmarks
  return [
    { roleLabel: 'STORE MANAGER', badgeColor: ROLE_COLORS.customer, shirtColor: 0x9a3412, skinColor: 0xc2865f, accessory: 'none', floorIndex: 0, floorY: 0.08, x1: -1.8, z1: 2.2, workAction: 'counter', talking: true, seed: 501 },
    { roleLabel: 'MALL SECURITY', badgeColor: ROLE_COLORS.security, shirtColor: 0x1e3a8a, skinColor: 0xa46b49, accessory: 'cap', floorIndex: 0, floorY: 0.08, x1: 2.2, z1: 4.6, workAction: 'security', seed: 502 },
    { roleLabel: 'MALL SHOPPER', badgeColor: ROLE_COLORS.customer, shirtColor: 0xdb2777, skinColor: 0xd19870, accessory: 'bag', floorIndex: 0, floorY: 0.08, x1: -2.4, z1: 4.2, x2: 2.4, z2: 4.2, speed: 0.95, seed: 503 },
    { roleLabel: 'MALL SHOPPER', badgeColor: ROLE_COLORS.customer, shirtColor: 0x059669, skinColor: 0xc88d65, accessory: 'bag', floorIndex: 0, floorY: 0.08, x1: 1.8, z1: 1.5, x2: -1.8, z2: 1.5, speed: 0.88, seed: 504 },
  ];
}

export function getIndoorRoleNpcsForCivicBuilding(
  building: 'police_station' | 'indianoil_pump',
): readonly IndoorRoleNpcSpec[] {
  if (building === 'police_station') {
    return [
      { roleLabel: 'DESK CONSTABLE', badgeColor: ROLE_COLORS.security, shirtColor: 0xb89668, skinColor: 0xb57953, accessory: 'cap', floorIndex: 0, floorY: 0.36, x1: -5.4, z1: 2.5, workAction: 'counter', talking: true, seed: 601 },
      { roleLabel: 'STATION WRITER', badgeColor: ROLE_COLORS.security, shirtColor: 0xb89668, skinColor: 0xc58962, accessory: 'none', floorIndex: 0, floorY: 0.36, x1: -1.2, z1: 3.0, x2: 1.0, z2: 3.0, speed: 0.95, workAction: 'desk_pc', seed: 602 },
      { roleLabel: 'DUTY INSPECTOR', badgeColor: ROLE_COLORS.security, shirtColor: 0xa68356, skinColor: 0xca9068, accessory: 'cap', floorIndex: 0, floorY: 0.36, x1: 4.2, z1: 1.8, workAction: 'desk_pc', seed: 604 },
      { roleLabel: 'CYBER INSPECTOR', badgeColor: ROLE_COLORS.security, shirtColor: 0xa68356, skinColor: 0xca9068, accessory: 'cap', floorIndex: 1, floorY: 3.96, x1: -2.0, z1: 3.0, x2: 2.0, z2: 3.0, speed: 0.92, workAction: 'desk_pc', seed: 603 },
    ];
  }
  return [
    { roleLabel: 'FUEL ATTENDANT', badgeColor: ROLE_COLORS.service, shirtColor: 0xea580c, skinColor: 0xb07550, accessory: 'cap', floorIndex: 0, floorY: 0.04, x1: -6.0, z1: 4.8, workAction: 'fuel', talking: true, seed: 701 },
    { roleLabel: 'FUEL ATTENDANT', badgeColor: ROLE_COLORS.service, shirtColor: 0x0b2a5b, skinColor: 0xc68b64, accessory: 'cap', floorIndex: 0, floorY: 0.04, x1: 6.0, z1: 4.8, workAction: 'fuel', seed: 702 },
    { roleLabel: 'MART CASHIER', badgeColor: ROLE_COLORS.bank, shirtColor: 0x0284c7, skinColor: 0xd19870, accessory: 'none', floorIndex: 0, floorY: 0.28, x1: -0.4, z1: -6.8, workAction: 'counter', talking: true, seed: 703 },
    { roleLabel: 'BAY MECHANIC', badgeColor: ROLE_COLORS.service, shirtColor: 0x334155, skinColor: 0xa26948, accessory: 'cap', floorIndex: 0, floorY: 0.28, x1: 7.8, z1: -3.8, workAction: 'inspect_car', seed: 704 },
  ];
}

export function getIndoorRoleNpcsForTheatre(): readonly IndoorRoleNpcSpec[] {
  return [
    { roleLabel: 'TICKET CLERK', badgeColor: ROLE_COLORS.cinema, shirtColor: 0x7e22ce, skinColor: 0xc88d65, accessory: 'none', floorIndex: 0, floorY: 0.45, x1: 5.1, z1: 8.0, workAction: 'desk_pc', talking: true, seed: 801 },
    { roleLabel: 'CANTEEN SERVER', badgeColor: ROLE_COLORS.service, shirtColor: 0xea580c, skinColor: 0xb97d56, accessory: 'apron', floorIndex: 0, floorY: 0.45, x1: -2.2, z1: 7.7, workAction: 'counter', talking: true, seed: 802 },
    { roleLabel: 'FOYER USHER', badgeColor: ROLE_COLORS.cinema, shirtColor: 0x1d4ed8, skinColor: 0xc1855e, accessory: 'cap', floorIndex: 0, floorY: 0.45, x1: -6.0, z1: 8.2, x2: 1.0, z2: 8.2, speed: 0.95, workAction: 'ticket', seed: 803 },
    { roleLabel: 'THEATRE GUARD', badgeColor: ROLE_COLORS.security, shirtColor: 0x1e3a8a, skinColor: 0xa26948, accessory: 'cap', floorIndex: 0, floorY: 0.45, x1: -8.6, z1: 11.6, workAction: 'security', seed: 804 },
    { roleLabel: 'PROJECTIONIST', badgeColor: ROLE_COLORS.cinema, shirtColor: 0x334155, skinColor: 0xd19870, accessory: 'none', floorIndex: 1, floorY: 4.55, x1: -8.8, z1: 8.2, workAction: 'desk_pc', seed: 805 },
  ];
}

export function getIndoorRoleNpcsForHospital(): readonly IndoorRoleNpcSpec[] {
  return [
    { roleLabel: 'DUTY DOCTOR', badgeColor: ROLE_COLORS.medical, shirtColor: 0xf8fafc, skinColor: 0xc88d65, accessory: 'apron', floorIndex: 0, floorY: 0.14, x1: -4.2, z1: 3.4, x2: 4.2, z2: 3.4, speed: 0.9, workAction: 'counter', seed: 851 },
    { roleLabel: 'RECEPTION NURSE', badgeColor: ROLE_COLORS.medical, shirtColor: 0x0ea5e9, skinColor: 0xd19870, accessory: 'none', floorIndex: 0, floorY: 0.14, x1: 0.0, z1: 4.8, workAction: 'desk_pc', talking: true, seed: 852 },
  ];
}

export function getIndoorRoleNpcsForRto(): readonly IndoorRoleNpcSpec[] {
  return [
    { roleLabel: 'RTO INSPECTOR', badgeColor: ROLE_COLORS.security, shirtColor: 0x1e3a8a, skinColor: 0xb97d56, accessory: 'cap', floorIndex: 0, floorY: 0.14, x1: -1.8, z1: 1.6, workAction: 'ticket', talking: true, seed: 871 },
    { roleLabel: 'DATA CLERK', badgeColor: ROLE_COLORS.tech, shirtColor: 0x334155, skinColor: 0xc58962, accessory: 'none', floorIndex: 0, floorY: 0.14, x1: 2.0, z1: -1.2, workAction: 'desk_pc', seed: 872 },
  ];
}

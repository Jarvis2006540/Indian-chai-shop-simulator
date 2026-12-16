import React, { useState } from 'react';
import {
  UNITY_COMPATIBILITY_NOTES,
  UNITY_EXISTING_SCRIPT_UPDATES,
  UNITY_HIERARCHY,
  UNITY_PHASE1_SCRIPTS,
  UNITY_TEST_CHECKLIST,
} from '../unity/phase1Blueprints';
import {
  UNITY_PHASE2_HIERARCHY,
  UNITY_PHASE2_INPUT_BINDINGS,
  UNITY_PHASE2_LAYERS_TAGS,
  UNITY_PHASE2_SCRIPTS,
  UNITY_PHASE2_TEST_CHECKLIST,
} from '../unity/phase2Blueprints';
import {
  UNITY_PHASE3_ANIMATOR_HOOKS,
  UNITY_PHASE3_HIERARCHY,
  UNITY_PHASE3_RECIPE_ASSETS,
  UNITY_PHASE3_SCRIPTS,
  UNITY_PHASE3_TEST_CHECKLIST,
} from '../unity/phase3Blueprints';
import {
  UNITY_PHASE4_ANIMATOR_HOOKS,
  UNITY_PHASE4_HIERARCHY,
  UNITY_PHASE4_NAVMESH_STEPS,
  UNITY_PHASE4_SCRIPTS,
  UNITY_PHASE4_TEST_CHECKLIST,
} from '../unity/phase4Blueprints';
import {
  UNITY_PHASE5_BRAND_CATALOG,
  UNITY_PHASE5_HIERARCHY,
  UNITY_PHASE5_SCRIPTS,
  UNITY_PHASE5_TEST_CHECKLIST,
} from '../unity/phase5Blueprints';
import {
  UNITY_PHASE6_HIERARCHY,
  UNITY_PHASE6_SCRIPTS,
  UNITY_PHASE6_TEST_CHECKLIST,
  UNITY_PHASE7_ANIMATOR_HOOKS,
  UNITY_PHASE7_HIERARCHY,
  UNITY_PHASE7_SCRIPTS,
  UNITY_PHASE7_TEST_CHECKLIST,
} from '../unity/phase6And7Blueprints';

import {
  UNITY_PHASE8_HIERARCHY,
  UNITY_PHASE8_SCRIPTS,
  UNITY_PHASE8_TEST_CHECKLIST,
  UNITY_PHASE9_HIERARCHY,
  UNITY_PHASE9_SCRIPTS,
  UNITY_PHASE9_TEST_CHECKLIST,
  UNITY_PHASE10_HIERARCHY,
  UNITY_PHASE10_SCRIPTS,
  UNITY_PHASE10_TEST_CHECKLIST,
  UNITY_PHASE11_HIERARCHY,
  UNITY_PHASE11_SCRIPTS,
  UNITY_PHASE11_TEST_CHECKLIST,
} from '../unity/phase8To11Blueprints';

interface UnityBlueprintDrawerProps {
  onClose: () => void;
}

type BlueprintPhase =
  | 'phase1'
  | 'phase2'
  | 'phase3'
  | 'phase4'
  | 'phase5'
  | 'phase6'
  | 'phase7'
  | 'phase8'
  | 'phase9'
  | 'phase10'
  | 'phase11';
type BlueprintTab = 'scripts' | 'setup' | 'testing';

const PHASE_SCRIPTS: Record<BlueprintPhase, typeof UNITY_PHASE1_SCRIPTS> = {
  phase1: UNITY_PHASE1_SCRIPTS,
  phase2: UNITY_PHASE2_SCRIPTS,
  phase3: UNITY_PHASE3_SCRIPTS,
  phase4: UNITY_PHASE4_SCRIPTS,
  phase5: UNITY_PHASE5_SCRIPTS,
  phase6: UNITY_PHASE6_SCRIPTS,
  phase7: UNITY_PHASE7_SCRIPTS,
  phase8: UNITY_PHASE8_SCRIPTS,
  phase9: UNITY_PHASE9_SCRIPTS,
  phase10: UNITY_PHASE10_SCRIPTS,
  phase11: UNITY_PHASE11_SCRIPTS,
};

export const UnityBlueprintDrawer: React.FC<UnityBlueprintDrawerProps> = ({ onClose }) => {
  const [phase, setPhase] = useState<BlueprintPhase>('phase8');
  const [activeTab, setActiveTab] = useState<BlueprintTab>('scripts');
  const [selectedId, setSelectedId] = useState<string>(UNITY_PHASE8_SCRIPTS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const scripts = PHASE_SCRIPTS[phase];
  const activeScript = scripts.find((s) => s.id === selectedId) ?? scripts[0];

  const handleSelectPhase = (next: BlueprintPhase) => {
    setPhase(next);
    setSelectedId(PHASE_SCRIPTS[next][0].id);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeScript.code);
      setCopiedId(activeScript.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard may be restricted in headless mode
    }
  };

  const phaseSubtitle =
    phase === 'phase11'
      ? 'Phase 11: Compact Coimbatore City (Kovai Nagar) · 6 Additive District Chunks, Pooled Traffic, LOD/Occlusion & Weather'
      : phase === 'phase10'
        ? 'Phase 10: KovaiBite Express Online Delivery · Shared Stock/Economy, Packaging, Compact Waypoints & Scooter NavMeshAgent'
        : phase === 'phase9'
          ? 'Phase 9: Reviews & Reputation · 8 Real Gameplay Factors, Loyalty Tiers, Negative Recovery, Traffic Multiplier & Achievements'
          : phase === 'phase8'
            ? 'Phase 8: Equipment, Construction & Customization · 0.5m Grid Preview, Collision Check, Upgrades, Durability & 5 Shop Tiers'
            : phase === 'phase7'
              ? 'Phase 7: Employee Hiring & 3D Staff AI · 7 Roles, NavMesh Job Execution, Conflict Locks, Shifts, Fatigue & Animator'
              : phase === 'phase6'
                ? 'Phase 6: Business Economy & Financial Dashboard · Authoritative Cash/Bank, Loans, Utilities, Pricing & 9-KPI UI'
                : phase === 'phase5'
                  ? 'Phase 5: Inventory, Grocery & Suppliers · Fictional Brands, Shelves/Fridge, FIFO Expiry, Bulk Discounts & Delivery Vehicle'
                  : phase === 'phase4'
                    ? 'Phase 4: Customer AI & Order Management · Unity NavMesh Baking, Agent Avoidance, Queue, Seating & Rush Pacing'
                    : phase === 'phase3'
                      ? 'Phase 3: Realistic Chai Preparation · 13 Data-Driven ScriptableObject Recipes, Stove, Vessel, Filter & Quality'
                      : phase === 'phase2'
                        ? 'Phase 2: First-Person Physical Interaction · Raycast, Pickup, Storage & PC/Android Input'
                        : 'Phase 1: Core Architecture · GameManager, Time, EventBus & ScriptableObjects';

  const setupTabLabel =
    phase === 'phase11'
      ? 'Chunks, LOD & Pooling'
      : phase === 'phase10'
        ? 'Waypoints & Scooter'
        : phase === 'phase9'
          ? '8-Factor UI & Wiring'
          : phase === 'phase8'
            ? 'Prefabs & Grid Setup'
            : phase === 'phase7'
              ? 'Prefabs, NavMesh & Animator'
              : phase === 'phase6'
                ? 'Dashboard UI & Hierarchy'
                : phase === 'phase5'
                  ? 'Brands, Prefabs & UI'
                  : phase === 'phase4'
                    ? 'NavMesh & Setup'
                    : phase === 'phase3'
                      ? 'SOs, Prefabs & Animator'
                      : phase === 'phase2'
                        ? 'Layers, Colliders & Input'
                        : 'Scene & Inspector';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Unity C# Implementation Blueprint"
    >
      <div
        className="w-full max-w-6xl h-[88vh] flex flex-col rounded-xl border border-[#d4963a]/45 shadow-2xl shadow-black/85 overflow-hidden"
        style={{ backgroundColor: '#16100c' }}
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#d4963a]/25">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#f8ecd9]">
                Chai Empire — Unity C# Architecture
              </h2>
              <p className="text-xs text-[#bfa788]">{phaseSubtitle}</p>
            </div>

            {/* Phase Selector */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#221811] border border-white/10">
              {(
                [
                  ['phase1', 'P1: Core'],
                  ['phase2', 'P2: Interact'],
                  ['phase3', 'P3: Cooking'],
                  ['phase4', 'P4: Customers'],
                  ['phase5', 'P5: Supply'],
                  ['phase6', 'P6: Economy'],
                  ['phase7', 'P7: Staff AI'],
                  ['phase8', 'P8: Build'],
                  ['phase9', 'P9: Reviews'],
                  ['phase10', 'P10: Delivery'],
                  ['phase11', 'P11: Kovai Nagar'],
                ] as const
              ).map(([p, label]) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleSelectPhase(p)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    phase === p ? 'bg-[#1e3d37] text-[#e1f5f0]' : 'text-[#bda78b] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Segmented Tab Bar */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#221811] border border-white/10">
              {(
                [
                  ['scripts', 'C# Scripts'],
                  ['setup', setupTabLabel],
                  ['testing', 'Test Plan'],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === tab
                      ? 'bg-[#d49235] text-[#170f09]'
                      : 'text-[#d8c3a5] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Unity C# Blueprint"
              className="px-3.5 py-2 rounded-lg bg-[#2a1e15] hover:bg-[#39291d] border border-[#d4963a]/30 text-xs font-medium text-[#f5e6cf] cursor-pointer whitespace-nowrap"
            >
              Back to Shop
            </button>
          </div>
        </div>

        {/* Content Area: Scripts */}
        {activeTab === 'scripts' && (
          <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
            <aside className="w-full md:w-72 shrink-0 border-b md:border-b-0 md:border-r border-white/10 overflow-y-auto chai-scroll p-3 space-y-1.5">
              {scripts.map((script) => {
                const isSelected = script.id === activeScript.id;
                return (
                  <button
                    key={script.id}
                    type="button"
                    onClick={() => setSelectedId(script.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#2c2017] border border-[#d4963a]/55 text-[#f8ecd9]'
                        : 'border border-transparent text-[#cbb497] hover:bg-[#211710]'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{script.fileName}</div>
                    <div className="text-[11px] text-[#9b866d] mt-0.5 truncate">
                      {script.folder} · {script.status}
                    </div>
                  </button>
                );
              })}
            </aside>

            <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
              <div
                className="px-5 py-3.5 border-b border-white/10 space-y-2 shrink-0"
                style={{ backgroundColor: '#1c140f' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <code className="text-xs font-mono-num text-[#f5cb78] break-all">
                    {activeScript.filePath}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-3 py-1.5 rounded-md bg-[#1e3d37] hover:bg-[#28524a] border border-[#5ba395]/40 text-xs font-semibold text-[#e1f5f0] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedId === activeScript.id ? 'Copied C#' : 'Copy C# Source'}
                  </button>
                </div>
                <p className="text-xs text-[#d6be9e]">{activeScript.summary}</p>
                <div className="text-[11px] text-[#a79075]">
                  <strong className="text-[#e6d1b3]">Target GameObject:</strong> {activeScript.gameObjectTarget}
                </div>
                <div className="text-[11px] text-[#a79075]">
                  <strong className="text-[#e6d1b3]">Inspector:</strong> {activeScript.inspectorAssignments.join(' · ')}
                </div>
              </div>

              <div className="flex-1 overflow-auto chai-scroll p-5" style={{ backgroundColor: '#110c09' }}>
                <pre className="text-xs leading-relaxed font-mono-num text-[#eee1ce] whitespace-pre">
                  {activeScript.code}
                </pre>
              </div>
            </div>
          </div>
        )}

        {/* Content Area: Setup (Phase 1) */}
        {activeTab === 'setup' && phase === 'phase1' && (
          <div className="flex-1 overflow-y-auto chai-scroll p-6 space-y-6">
            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                01. Existing Project Preservation Plan
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {UNITY_EXISTING_SCRIPT_UPDATES.map((item) => (
                  <div
                    key={item.script}
                    className="p-4 rounded-lg border border-white/10 space-y-1.5"
                    style={{ backgroundColor: '#201610' }}
                  >
                    <div className="text-sm font-semibold text-[#f8ecd9]">{item.script}</div>
                    <div className="text-xs font-medium text-[#84d6c1]">{item.action}</div>
                    <p className="text-xs text-[#c7b093] leading-relaxed">{item.details}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                02. Additive Scene Hierarchy & Component Assignments
              </h3>
              <div className="divide-y divide-white/10 rounded-lg border border-white/10 overflow-hidden">
                {UNITY_HIERARCHY.map((node) => (
                  <div
                    key={node.name}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    style={{
                      backgroundColor: node.indent === 0 ? '#231811' : '#1b130e',
                      paddingLeft: node.indent === 0 ? '1rem' : '2.25rem',
                    }}
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-semibold text-[#f8ecd9]">
                        {node.indent > 0 ? '└ ' : ''}
                        {node.name}
                      </div>
                      <div className="text-[11px] text-[#b49c7f] mt-0.5">{node.notes}</div>
                    </div>
                    <div className="text-xs font-mono-num text-[#f5cb78] shrink-0">
                      {node.components.join(' + ')}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-2.5">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                03. Unity 2022.3 LTS / Unity 6 & PC + Android Compatibility
              </h3>
              <ul className="space-y-2 text-xs text-[#d6be9e] list-disc pl-5">
                {UNITY_COMPATIBILITY_NOTES.map((note) => (
                  <li key={note} className="leading-relaxed">
                    {note}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {/* Content Area: Setup (Phase 2) */}
        {activeTab === 'setup' && phase === 'phase2' && (
          <div className="flex-1 overflow-y-auto chai-scroll p-6 space-y-6">
            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                01. Layers, Tags & Collider Configuration
              </h3>
              <div className="divide-y divide-white/10 rounded-lg border border-white/10 overflow-hidden">
                {UNITY_PHASE2_LAYERS_TAGS.map((spec) => (
                  <div
                    key={spec.name}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    style={{ backgroundColor: '#201610' }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-[#f8ecd9]">
                        <span className="text-[#84d6c1] font-mono-num mr-2">{spec.kind}</span>
                        {spec.name}
                      </div>
                      <div className="text-xs text-[#c7b093] mt-0.5 leading-relaxed">{spec.usage}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                02. PC & Android Input Bindings (Preserving Existing Controller)
              </h3>
              <div className="overflow-x-auto rounded-lg border border-white/10">
                <table className="w-full text-left text-xs border-collapse">
                  <thead style={{ backgroundColor: '#261a12' }}>
                    <tr className="border-b border-white/10 text-[#f5cb78]">
                      <th className="px-4 py-2.5 font-semibold">Action</th>
                      <th className="px-4 py-2.5 font-semibold">Windows PC</th>
                      <th className="px-4 py-2.5 font-semibold">Android Touch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10" style={{ backgroundColor: '#1c140f' }}>
                    {UNITY_PHASE2_INPUT_BINDINGS.map((row) => (
                      <tr key={row.action}>
                        <td className="px-4 py-2.5 font-semibold text-[#f8ecd9]">{row.action}</td>
                        <td className="px-4 py-2.5 text-[#d6be9e] font-mono-num">{row.pcBinding}</td>
                        <td className="px-4 py-2.5 text-[#a7d7cb]">{row.androidBinding}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                03. Component & Scene Hierarchy Setup
              </h3>
              <div className="divide-y divide-white/10 rounded-lg border border-white/10 overflow-hidden">
                {UNITY_PHASE2_HIERARCHY.map((node) => (
                  <div
                    key={node.name}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    style={{
                      backgroundColor: node.indent === 0 ? '#231811' : '#1b130e',
                      paddingLeft: `${1 + node.indent * 1.15}rem`,
                    }}
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-semibold text-[#f8ecd9]">
                        {node.indent > 0 ? '└ ' : ''}
                        {node.name}
                      </div>
                      <div className="text-[11px] text-[#b49c7f] mt-0.5">{node.notes}</div>
                    </div>
                    <div className="text-xs font-mono-num text-[#f5cb78] shrink-0">
                      {node.components.join(' + ')}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Content Area: Setup (Phase 3 — ScriptableObjects, Prefabs & Animator) */}
        {activeTab === 'setup' && phase === 'phase3' && (
          <div className="flex-1 overflow-y-auto chai-scroll p-6 space-y-6">
            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                01. ScriptableObject Creation — All 13 Data-Driven DrinkRecipeSO Assets
              </h3>
              <p className="text-xs text-[#d6be9e]">
                Create each asset in <code className="font-mono-num text-[#f5cb78]">Assets/_ChaiEmpire/ScriptableObjects/Recipes/</code> via Right-Click → Create → Chai Empire → Drink Recipe, then drag all 13 assets into <code className="font-mono-num text-[#84d6c1]">ChaiRecipeDatabase.asset</code>.
              </p>
              <div className="overflow-x-auto rounded-lg border border-white/10">
                <table className="w-full text-left text-xs border-collapse">
                  <thead style={{ backgroundColor: '#261a12' }}>
                    <tr className="border-b border-white/10 text-[#f5cb78]">
                      <th className="px-3.5 py-2.5 font-semibold">Recipe & Asset</th>
                      <th className="px-3.5 py-2.5 font-semibold">Ingredients</th>
                      <th className="px-3.5 py-2.5 font-semibold">Temp & Boil</th>
                      <th className="px-3.5 py-2.5 font-semibold">Filter</th>
                      <th className="px-3.5 py-2.5 font-semibold">Unlock / Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10" style={{ backgroundColor: '#1c140f' }}>
                    {UNITY_PHASE3_RECIPE_ASSETS.map((r) => (
                      <tr key={r.assetName}>
                        <td className="px-3.5 py-2">
                          <div className="font-semibold text-[#f8ecd9]">{r.displayName}</div>
                          <div className="text-[10px] font-mono-num text-[#a79075]">{r.assetName}</div>
                        </td>
                        <td className="px-3.5 py-2 text-[#d6be9e]">{r.ingredientsSummary}</td>
                        <td className="px-3.5 py-2 font-mono-num text-[#e6d1b3] whitespace-nowrap">{r.tempAndBoil}</td>
                        <td className="px-3.5 py-2 text-[#9fd7ca] whitespace-nowrap">{r.filterRequired}</td>
                        <td className="px-3.5 py-2 font-mono-num text-[#f5cb78] whitespace-nowrap">
                          {r.unlockSpec} · {r.price}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                02. Prefab, Collider & Scene Hierarchy Integration (Existing Scene Preserved)
              </h3>
              <div className="divide-y divide-white/10 rounded-lg border border-white/10 overflow-hidden">
                {UNITY_PHASE3_HIERARCHY.map((node) => (
                  <div
                    key={node.name}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    style={{
                      backgroundColor: node.indent === 0 ? '#231811' : '#1b130e',
                      paddingLeft: `${1 + node.indent * 1.15}rem`,
                    }}
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-semibold text-[#f8ecd9]">
                        {node.indent > 0 ? '└ ' : ''}
                        {node.name}
                      </div>
                      <div className="text-[11px] text-[#b49c7f] mt-0.5">{node.notes}</div>
                    </div>
                    <div className="text-xs font-mono-num text-[#f5cb78] shrink-0">
                      {node.components.join(' + ')}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                03. Optional Animator Parameter Integration
              </h3>
              <div className="overflow-x-auto rounded-lg border border-white/10">
                <table className="w-full text-left text-xs border-collapse">
                  <thead style={{ backgroundColor: '#261a12' }}>
                    <tr className="border-b border-white/10 text-[#f5cb78]">
                      <th className="px-4 py-2.5 font-semibold">Animator Target</th>
                      <th className="px-4 py-2.5 font-semibold">Parameter</th>
                      <th className="px-4 py-2.5 font-semibold">Type</th>
                      <th className="px-4 py-2.5 font-semibold">Trigger Condition</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10" style={{ backgroundColor: '#1c140f' }}>
                    {UNITY_PHASE3_ANIMATOR_HOOKS.map((h) => (
                      <tr key={`${h.target}-${h.parameter}`}>
                        <td className="px-4 py-2 text-[#f8ecd9] font-semibold">{h.target}</td>
                        <td className="px-4 py-2 font-mono-num text-[#84d6c1]">{h.parameter}</td>
                        <td className="px-4 py-2 font-mono-num text-[#f5cb78]">{h.type}</td>
                        <td className="px-4 py-2 text-[#d6be9e]">{h.firedWhen}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* Content Area: Setup (Phase 4 — Unity NavMesh Baking, Package Compatibility & Prefabs) */}
        {activeTab === 'setup' && phase === 'phase4' && (
          <div className="flex-1 overflow-y-auto chai-scroll p-6 space-y-6">
            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                01. Unity NavMesh Baking & Version/Package Compatibility
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {UNITY_PHASE4_NAVMESH_STEPS.map((item) => (
                  <div
                    key={item.step}
                    className="p-4 rounded-lg border border-white/10 space-y-2"
                    style={{ backgroundColor: '#201610' }}
                  >
                    <div className="text-sm font-semibold text-[#f8ecd9]">{item.step}</div>
                    <code className="block text-[11px] font-mono-num text-[#84d6c1] break-words">
                      {item.packagePath}
                    </code>
                    <p className="text-xs text-[#d6be9e] leading-relaxed">{item.details}</p>
                    <p className="text-[11px] text-[#a79075] border-t border-white/10 pt-2 leading-relaxed">
                      {item.compatibilityNote}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                02. Additive Scene Hierarchy & Customer Prefab Setup
              </h3>
              <div className="divide-y divide-white/10 rounded-lg border border-white/10 overflow-hidden">
                {UNITY_PHASE4_HIERARCHY.map((node) => (
                  <div
                    key={node.name}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    style={{
                      backgroundColor: node.indent === 0 ? '#231811' : '#1b130e',
                      paddingLeft: `${1 + node.indent * 1.15}rem`,
                    }}
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-semibold text-[#f8ecd9]">
                        {node.indent > 0 ? '└ ' : ''}
                        {node.name}
                      </div>
                      <div className="text-[11px] text-[#b49c7f] mt-0.5">{node.notes}</div>
                    </div>
                    <div className="text-xs font-mono-num text-[#f5cb78] shrink-0">
                      {node.components.join(' + ')}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                03. Customer Animator Parameter Integration
              </h3>
              <div className="overflow-x-auto rounded-lg border border-white/10">
                <table className="w-full text-left text-xs border-collapse">
                  <thead style={{ backgroundColor: '#261a12' }}>
                    <tr className="border-b border-white/10 text-[#f5cb78]">
                      <th className="px-4 py-2.5 font-semibold">Parameter</th>
                      <th className="px-4 py-2.5 font-semibold">Type</th>
                      <th className="px-4 py-2.5 font-semibold">Runtime Behavior</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10" style={{ backgroundColor: '#1c140f' }}>
                    {UNITY_PHASE4_ANIMATOR_HOOKS.map((h) => (
                      <tr key={h.parameter}>
                        <td className="px-4 py-2 font-mono-num text-[#84d6c1] font-semibold">{h.parameter}</td>
                        <td className="px-4 py-2 font-mono-num text-[#f5cb78]">{h.type}</td>
                        <td className="px-4 py-2 text-[#d6be9e]">{h.usage}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* Content Area: Setup (Phase 5 — Fictional Brand Catalog, Prefabs & UI Canvas) */}
        {activeTab === 'setup' && phase === 'phase5' && (
          <div className="flex-1 overflow-y-auto chai-scroll p-6 space-y-6">
            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                01. Original Fictional Brand & Packaging Catalog (Zero Licensed Trademarks)
              </h3>
              <div className="overflow-x-auto rounded-lg border border-white/10">
                <table className="w-full text-left text-xs border-collapse">
                  <thead style={{ backgroundColor: '#261a12' }}>
                    <tr className="border-b border-white/10 text-[#f5cb78]">
                      <th className="px-3.5 py-2.5 font-semibold">Ingredient</th>
                      <th className="px-3.5 py-2.5 font-semibold">Fictional Brand & Packaging</th>
                      <th className="px-3.5 py-2.5 font-semibold">Storage Zone</th>
                      <th className="px-3.5 py-2.5 font-semibold">Shelf Life</th>
                      <th className="px-3.5 py-2.5 font-semibold">Wholesale Supplier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10" style={{ backgroundColor: '#1c140f' }}>
                    {UNITY_PHASE5_BRAND_CATALOG.map((row) => (
                      <tr key={row.ingredient}>
                        <td className="px-3.5 py-2 font-semibold text-[#f8ecd9]">{row.ingredient}</td>
                        <td className="px-3.5 py-2 text-[#d6be9e]">
                          <div className="text-[#f5cb78] font-medium">{row.fictionalBrand}</div>
                          <div className="text-[11px] text-[#b49c7f]">{row.packaging}</div>
                        </td>
                        <td className="px-3.5 py-2 font-mono-num text-[#84d6c1] whitespace-nowrap">{row.storageZone}</td>
                        <td className="px-3.5 py-2 text-[#e6d1b3] whitespace-nowrap">{row.shelfLife}</td>
                        <td className="px-3.5 py-2 text-[#cbb394]">{row.supplier}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                02. Additive Scene Hierarchy, Prefab & UI Canvas Configuration
              </h3>
              <div className="divide-y divide-white/10 rounded-lg border border-white/10 overflow-hidden">
                {UNITY_PHASE5_HIERARCHY.map((node) => (
                  <div
                    key={node.name}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    style={{
                      backgroundColor: node.indent === 0 ? '#231811' : '#1b130e',
                      paddingLeft: `${1 + node.indent * 1.15}rem`,
                    }}
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-semibold text-[#f8ecd9]">
                        {node.indent > 0 ? '└ ' : ''}
                        {node.name}
                      </div>
                      <div className="text-[11px] text-[#b49c7f] mt-0.5">{node.notes}</div>
                    </div>
                    <div className="text-xs font-mono-num text-[#f5cb78] shrink-0">
                      {node.components.join(' + ')}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Content Area: Setup (Phase 6 — Financial Dashboard UI & Authoritative Economy Hierarchy) */}
        {activeTab === 'setup' && phase === 'phase6' && (
          <div className="flex-1 overflow-y-auto chai-scroll p-6 space-y-6">
            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                01. Authoritative BusinessEconomyManager & 9-KPI Canvas Hierarchy
              </h3>
              <p className="text-xs text-[#d6be9e]">
                Route every customer payment, grocery purchase, loan disbursement, utility bill, and employee wage through <code className="font-mono-num text-[#84d6c1]">BusinessEconomyManager</code> so money is never duplicated or deducted twice.
              </p>
              <div className="divide-y divide-white/10 rounded-lg border border-white/10 overflow-hidden">
                {UNITY_PHASE6_HIERARCHY.map((node) => (
                  <div
                    key={node.name}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    style={{
                      backgroundColor: node.indent === 0 ? '#231811' : '#1b130e',
                      paddingLeft: `${1 + node.indent * 1.15}rem`,
                    }}
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-semibold text-[#f8ecd9]">
                        {node.indent > 0 ? '└ ' : ''}
                        {node.name}
                      </div>
                      <div className="text-[11px] text-[#b49c7f] mt-0.5">{node.notes}</div>
                    </div>
                    <div className="text-xs font-mono-num text-[#f5cb78] shrink-0">
                      {node.components.join(' + ')}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Content Area: Setup (Phase 7 — Employee Prefabs, NavMesh Anchors & Animator) */}
        {activeTab === 'setup' && phase === 'phase7' && (
          <div className="flex-1 overflow-y-auto chai-scroll p-6 space-y-6">
            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                01. Employee Prefabs, NavMesh Work Anchors & Dirty Object Setup
              </h3>
              <div className="divide-y divide-white/10 rounded-lg border border-white/10 overflow-hidden">
                {UNITY_PHASE7_HIERARCHY.map((node) => (
                  <div
                    key={node.name}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    style={{
                      backgroundColor: node.indent === 0 ? '#231811' : '#1b130e',
                      paddingLeft: `${1 + node.indent * 1.15}rem`,
                    }}
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-semibold text-[#f8ecd9]">
                        {node.indent > 0 ? '└ ' : ''}
                        {node.name}
                      </div>
                      <div className="text-[11px] text-[#b49c7f] mt-0.5">{node.notes}</div>
                    </div>
                    <div className="text-xs font-mono-num text-[#f5cb78] shrink-0">
                      {node.components.join(' + ')}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5cb78]">
                02. Employee Animator Controller Parameters
              </h3>
              <div className="overflow-x-auto rounded-lg border border-white/10">
                <table className="w-full text-left text-xs border-collapse">
                  <thead style={{ backgroundColor: '#261a12' }}>
                    <tr className="border-b border-white/10 text-[#f5cb78]">
                      <th className="px-4 py-2.5 font-semibold">Parameter</th>
                      <th className="px-4 py-2.5 font-semibold">Type</th>
                      <th className="px-4 py-2.5 font-semibold">Runtime Behavior</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10" style={{ backgroundColor: '#1c140f' }}>
                    {UNITY_PHASE7_ANIMATOR_HOOKS.map((h) => (
                      <tr key={h.parameter}>
                        <td className="px-4 py-2 font-mono-num text-[#84d6c1] font-semibold">{h.parameter}</td>
                        <td className="px-4 py-2 font-mono-num text-[#f5cb78]">{h.type}</td>
                        <td className="px-4 py-2 text-[#d6be9e]">{h.usage}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* Content Area: Setup (Phases 8–11) */}
        {activeTab === 'setup' &&
          (phase === 'phase8' || phase === 'phase9' || phase === 'phase10' || phase === 'phase11') && (
            <div className="flex-1 overflow-y-auto chai-scroll p-6 space-y-6">
              <section className="space-y-3">
                <h3 className="font-display text-base font-bold text-[#f5cb78]">
                  {phase === 'phase8'
                    ? '01. Preserved Shop Hierarchy, 0.5m Placement Layers & Signboard Setup'
                    : phase === 'phase9'
                      ? '01. Reputation Manager Event Wiring & 8-Factor Dashboard Canvas'
                      : phase === 'phase10'
                        ? '01. KovaiBite Express Compact Drop-Off Waypoints & Scooter NavMesh Setup'
                        : '01. Kovai Nagar Additive Scene Chunks, LODGroup, Occlusion Culling & Object Pools'}
                </h3>
                <div className="divide-y divide-white/10 rounded-lg border border-white/10 overflow-hidden">
                  {(phase === 'phase8'
                    ? UNITY_PHASE8_HIERARCHY
                    : phase === 'phase9'
                      ? UNITY_PHASE9_HIERARCHY
                      : phase === 'phase10'
                        ? UNITY_PHASE10_HIERARCHY
                        : UNITY_PHASE11_HIERARCHY
                  ).map((node) => (
                    <div
                      key={node.name}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      style={{
                        backgroundColor: node.indent === 0 ? '#231811' : '#1b130e',
                        paddingLeft: `${1 + node.indent * 1.15}rem`,
                      }}
                    >
                      <div>
                        <div className="text-xs sm:text-sm font-semibold text-[#f8ecd9]">
                          {node.indent > 0 ? '└ ' : ''}
                          {node.name}
                        </div>
                        <div className="text-[11px] text-[#b49c7f] mt-0.5">{node.notes}</div>
                      </div>
                      <div className="text-xs font-mono-num text-[#f5cb78] shrink-0">
                        {node.components.join(' + ')}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

        {/* Content Area: Testing */}
        {activeTab === 'testing' && (
          <div className="flex-1 overflow-y-auto chai-scroll p-6 space-y-4">
            <p className="text-xs text-[#d6be9e]">
              {phase === 'phase11'
                ? 'Run every Phase 11 Kovai Nagar City test case to validate additive scene streaming, zero GC traffic pooling, LOD/Occlusion culling, monsoon demand boosts, and emissive streetlights.'
                : phase === 'phase10'
                  ? 'Run every Phase 10 KovaiBite Express test case to confirm shared stock/packaging deduction, NavMesh scooter dispatch and return, commission ledger accounting, and delivery ratings.'
                  : phase === 'phase9'
                    ? 'Run every Phase 9 Reviews & Reputation test case to confirm deterministic 8-factor order grading, regular loyalty tiers, negative feedback recovery, and traffic multiplier scaling.'
                    : phase === 'phase8'
                      ? 'Run every Phase 8 Construction test case to validate 0.5m grid placement preview, collision blocking, upgrades, durability repair, 5-stage expansion, and signboard persistence.'
                      : phase === 'phase7'
                        ? 'Run every Phase 7 Employee AI test case in the Unity Editor to verify physical brewing, exclusive job reservation locks, NavMesh cup delivery, dirty mess sweeping, fatigue recovery, and end-of-day payroll.'
                        : phase === 'phase6'
                          ? 'Run every Phase 6 Business Economy test case in the Unity Editor to verify single-source-of-truth accounting, atomic bank transfers, dynamic recipe pricing, loan EMIs, utilities, and JSON save/load.'
                          : phase === 'phase5'
                            ? 'Run every Phase 5 Inventory, Grocery & Supplier test case inside the Unity Editor to confirm cash deductions, wholesale delivery vehicles, FIFO batch spoilage, shelf visuals, and JSON save/load.'
                            : phase === 'phase4'
                              ? 'Run every Phase 4 NavMesh and Customer AI test case in the Unity Editor to validate baked walkable connectivity, agent avoidance, queue shifting, order tips, and patience expiration.'
                              : phase === 'phase3'
                                ? 'Run every Phase 3 cooking test case inside the Unity Editor to confirm real stock consumption, boiling physics, overflow/burn hazards, filtration quality, and customer delivery.'
                                : phase === 'phase2'
                                  ? 'Verify every Phase 2 interaction check inside the Unity Editor on PC and Android preview before starting Phase 3 physical chai brewing.'
                                  : 'Complete these four checks inside the Unity Editor before moving on to Phase 2.'}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(phase === 'phase11'
                ? UNITY_PHASE11_TEST_CHECKLIST
                : phase === 'phase10'
                  ? UNITY_PHASE10_TEST_CHECKLIST
                  : phase === 'phase9'
                    ? UNITY_PHASE9_TEST_CHECKLIST
                    : phase === 'phase8'
                      ? UNITY_PHASE8_TEST_CHECKLIST
                      : phase === 'phase7'
                        ? UNITY_PHASE7_TEST_CHECKLIST
                        : phase === 'phase6'
                          ? UNITY_PHASE6_TEST_CHECKLIST
                          : phase === 'phase5'
                            ? UNITY_PHASE5_TEST_CHECKLIST
                            : phase === 'phase4'
                              ? UNITY_PHASE4_TEST_CHECKLIST
                              : phase === 'phase3'
                                ? UNITY_PHASE3_TEST_CHECKLIST
                                : phase === 'phase2'
                                  ? UNITY_PHASE2_TEST_CHECKLIST
                                  : UNITY_TEST_CHECKLIST
              ).map((item) => (
                <div
                  key={item.title}
                  className="p-4 rounded-lg border border-white/10 space-y-2.5"
                  style={{ backgroundColor: '#201610' }}
                >
                  <h3 className="text-sm font-semibold text-[#f8ecd9]">{item.title}</h3>
                  <ol className="text-xs text-[#cbb394] space-y-1.5 list-decimal pl-4">
                    {item.steps.map((s) => (
                      <li key={s} className="leading-relaxed">
                        {s}
                      </li>
                    ))}
                  </ol>
                  <div className="pt-2 border-t border-white/10 text-xs text-[#84d6c1]">
                    Expected: {item.expectedResult}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

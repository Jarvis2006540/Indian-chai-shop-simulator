# Kovai Nagar Revert, Anti-Glare Lighting & Structured Buildings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate indoor/outdoor lighting glare, revert the city map back to `bee06a4`'s 290×240m structured Kovai Nagar world (animated canal water, dual arch bridges, multi-story buildings, enterable civic venues, and 6 interactive neighbor shops) while preserving Chai Empire's 17 `.glb` props and keeping Potato/Auto mode strictly within `drawCalls <= 180` and `triangles <= 160,000`.

**Architecture:** Calibrate `computeAtmosphericSkyParams` + strip `RoomEnvironment` light-box reflections + restore solid wall `castShadow = true` prior to static batching in Chai Empire so low-angle sun never pierces walls to bleach indoor plaster/tiles. Restore `bee06a4`'s core world data & engine builders (`openWorldCityBuilder.ts`, `cityBuildingsBuilder.ts`, `waterSystem.ts`, full `otherShopsBuilder.ts`), upgrade architectural roofs/eaves/awnings/window frames/curbs cleanly, apply `meshBatcher.ts` vertex-color batching + Potato proximity streaming across all city/shop shells, and realign vehicles & pedestrians + unit tests to the 9-avenue grid.

**Tech Stack:** TypeScript, Three.js, Vite, `node:test` via `tsx`, Chromium Playwright E2E benchmark.

**Spec:** [2026-12-18-kovai-nagar-glare-fix-design.md](file:///d:/download/chai-empire%20(1)/docs/superpowers/specs/2026-12-18-kovai-nagar-glare-fix-design.md)

## Global Constraints
- `drawCalls <= 180` and `triangles <= 160,000` in every captured view on Auto/Potato (`QUALITY_PROFILES.potato.shadowsEnabled === true`).
- Zero `RoomEnvironment()` white-box reflection glare; matte indoor finishes (`plasterMat.roughness >= 0.92`, `floor/apron >= 0.72`).
- Keep all 17 `.glb` props inside Chai Empire + `tea_boiler.glb`, `autorikshaw.glb`, `scooter_vespa.glb`, `cycle_bike.glb`, plus Quality Preset & After-Hours Roam UI and `[X]` Horn.
- Zero external `city_map.glb` or `coimbatore-full-map.glb` loaded into scene runtime (`CityMapLayer` synchronous Frame-0 readiness).
- Every shell/wall/building grounded on a foundation extending below `y = 0` with walkable doorways/bridges/stairs unblocked.

## Review Focus
- Solid enclosing walls on Chai Empire (`front/back/left/right/east/lounge`) retain `castShadow = true` **before** static batching so merged wall batches pass `applyShadowCasterBudget` (`radius >= 3.2`) and occlude low-angle sun from indoor tiles.
- Restored `cityMapLayout.ts`, `otherShops.ts`, `vehicles.ts`, and `ambientPedestrians.ts` break existing `UKKADAM_LAKE_BOUNDS` assertions unless tests in `cityMapLayout.test.ts`, `ambientPedestrians.test.ts`, and `openWorldAndVehicles.test.ts` are updated in lockstep.
- Neighbor shops in `otherShopsBuilder.ts` + civic venues in `cityBuildingsBuilder.ts` could push Potato `drawCalls > 180` unless static shells batch via `mergeStaticMeshesWithVertexColors(..., 0, isLowPower)` and hide distant interiors (`> 24m` in Potato).
- Dusk/night architectural window emissives remain `0` during daytime so daytime facades show clean dark glass rather than washed-out glowing panes.
- `openWorldCityBuilder.ts` / `otherShopsBuilder.ts` / `cityBuildingsBuilder.ts` do not overlap Chai Empire plot (`-9.4..9.4, -8.2..6.65`) or road lanes (`CITY_ROADS`).

---

### Task 1: Anti-Glare Lighting, Sky Calibration & Solid Wall Occlusion

**Files:**
- Modify: `src/core/realismSim.ts` (`computeAtmosphericSkyParams`)
- Modify: `src/core/realismSim.test.ts`
- Modify: `src/engine/ChaiShopEngine.ts` (remove `RoomEnvironment()`, tune `sunLight`, `hemiLight`, `pendantLights`, shadow bias, night window sync)
- Modify: `src/engine/shopBuilder.ts` (matte `plasterMat`, `interiorFloor`, `tileApronMat`, `marbleMat`, `fridgeInteriorMat`; keep outer walls `castShadow = true` pre-merge)
- Modify: `src/engine/flagshipExpansionBuilder.ts` (keep solid enclosing walls `castShadow = true` in Potato pre-merge so sun never leaks through walls onto shop interior)

**Interfaces:**
- Produces: `computeAtmosphericSkyParams` anti-glare daylight caps (`daySunIntensity <= 1.25`, `exposure <= 0.80`, `mieDirectionalG <= 0.82`); `this.scene.environment = null` in `ChaiShopEngine`.

- [ ] **Step 1: Add anti-glare light & exposure bounds assertion in `src/core/realismSim.test.ts`**
  Assert noon `sunIntensity <= 1.26`, `exposure <= 0.82`, and `mieDirectionalG <= 0.82`, while dawn remains crisp (`sunIntensity >= 0.55`) and midnight remains readable (`starIntensity > 0.8`, `exposure >= 0.58`).
- [ ] **Step 2: Run targeted test to observe failure against old un-capped glare curve**
  Run: `npx tsx --test src/core/realismSim.test.ts`
  Expected: FAIL (`noon.sunIntensity` ~1.52 > 1.26).
- [ ] **Step 3: Calibrate `computeAtmosphericSkyParams` in `src/core/realismSim.ts` & remove glare sources in `ChaiShopEngine.ts`, `shopBuilder.ts`, and `flagshipExpansionBuilder.ts`**
  Update `daySunIntensity` (`0.58..1.24`), `dayHemiInt` (`0.38..0.52`), `dayExposure` (`0.72..0.80`), `mieCoefficient` (`0.0025..0.008`), `mieDirectionalG` (`0.68..0.80`), `turbidity` (`2.4..5.5`). Remove `PMREMGenerator` / `RoomEnvironment()` reflection map in `ChaiShopEngine.ts`, clamp `potatoFillBoost` (`0.03`), soften `pendantLights` (`0.22..0.46`), matte `tileApronMat`/`marbleMat`/`interiorFloor`/`plasterMat`/`fridgeInteriorMat` in `shopBuilder.ts`, and restore `castShadow = true` on enclosing structural walls (`back/left/right/front/east/lounge` walls + slabs) before static batching.
- [ ] **Step 4: Run `npx tsx --test src/core/realismSim.test.ts`**
  Expected: PASS cleanly.

---

### Task 2: Revert Core Kovai Nagar Open-World Grid, Canal, Shops, Vehicles & Pedestrians + Unit Tests

**Files:**
- Modify: `src/core/cityMapLayout.ts`, `src/core/otherShops.ts`, `src/core/vehicles.ts`, `src/core/ambientPedestrians.ts`, `src/core/playerController.ts`, `src/core/realismSim.ts` (`getSurfaceMaterialAt` aligned cleanly)
- Modify: `src/core/cityMapLayout.test.ts`, `src/core/ambientPedestrians.test.ts`, `src/core/openWorldAndVehicles.test.ts`

**Interfaces:**
- Produces: `bee06a4` exports `CITY_WORLD_BOUNDS` (`-145..145, -115..125`), `CANAL_BOUNDS` (`42..82`), `BRIDGE_BOUNDS` (`z: 6.2..13.8`), `SOUTH_BRIDGE_BOUNDS` (`z: 50.2..57.8`), 9-avenue `CITY_ROADS`, 15 `CITY_INTERSECTIONS`, `CITY_BUILDING_BLOCKS`, `ENTERABLE_CIVIC_VENUES`, `DISTRICT_KIOSK_SPOTS`, 6 `OTHER_SHOP_DEFINITIONS`, connected multi-avenue `DrivableVehicleSystem` & `AmbientPedestrianSystem`.

- [ ] **Step 1: Restore `bee06a4` core map, shop, vehicle & pedestrian simulation modules cleanly while keeping `playerController.ts` clean collision helpers and `vehicles.ts` horn/headlight state**
  Restore `src/core/cityMapLayout.ts`, `otherShops.ts`, `vehicles.ts`, `ambientPedestrians.ts`, and `playerController.ts` off-road height hook from `bee06a4` (`git show bee06a4:...`), plus check any extra horn/signal fields added cleanly in `87fd00b`.
- [ ] **Step 2: Restore/sync `src/core/cityMapLayout.test.ts`, `src/core/ambientPedestrians.test.ts`, and `src/core/openWorldAndVehicles.test.ts` to test Kovai Nagar bridges (`62, 10`), canal water blocking, 6 neighbor shops clear of Chai Empire, vehicle braking at `x = 31`, and articulated pedestrians**
- [ ] **Step 3: Run full core suite (`npx tsc --noEmit` + `npx tsx --test src/core/*.test.ts`)**
  Expected: 0 TS errors and all 63+ tests PASS.

---

### Task 3: Restore & Upgrade Glare-Free Canal Water (`waterSystem.ts`) & Kovai Nagar Streetscape (`openWorldCityBuilder.ts`, `cityMapBuilder.ts`)

**Files:**
- Recreate & upgrade: `src/engine/waterSystem.ts`
- Recreate & upgrade: `src/engine/openWorldCityBuilder.ts`
- Modify: `src/engine/cityMapBuilder.ts` (lightweight Frame-0 adapter)

**Interfaces:**
- Produces: `CanalWaterSystem(parent, isPotato)` with `.colliders`, `.update(tSec, rainFactor, sunDir, isPotato)`; `OpenWorldCityVisuals(parent, textures, isPotato)` with `.colliders`, `.streetLampPositions`, `.updateLights(tSec)`; `CityMapLayer` synchronous Frame-0 spatial wrapper delegating `.streetLampPositions`.

- [ ] **Step 1: Restore `waterSystem.ts` from `bee06a4` with anti-glare water shader (`spec <= 0.35`, smooth sky tint) and Potato `MeshStandardMaterial` matte water (`roughness: 0.42`), stepped stone boat ghat, bollards, reeds, and moored boat**
- [ ] **Step 2: Restore `openWorldCityBuilder.ts` from `bee06a4` and upgrade with structured curbs/parapets/street lamps + `mergeStaticMeshesWithVertexColors` batching + Potato detail gating (`<= 14` draw calls visible)**
  Keep all roads, dual arched canal bridges, instanced neem & coconut trees, clock tower, college arch, pushcarts, and signal lights grounded cleanly. Also expose `.streetLampPositions` and ensure `worldExpansionBuilder.ts` bus stop sits clear of `CITY_ROADS` (`(-23.5, 0.04, 14.3)`).
- [ ] **Step 3: Update `cityMapBuilder.ts` into the lightweight Frame-0 synchronous adapter without external `coimbatore-full-map.glb` loading**

---

### Task 4: Restore & Structurally Upgrade City Buildings, Civic Venues & 6 Walk-In Neighbor Shops (`cityBuildingsBuilder.ts`, `otherShopsBuilder.ts`)

**Files:**
- Recreate & upgrade: `src/engine/cityBuildingsBuilder.ts`
- Modify: `src/engine/otherShopsBuilder.ts`

**Interfaces:**
- Produces: `CityBuildingsVisuals(parent, textures, isLowPower)` with instanced multi-story buildings (upgraded overhanging cornices/eaves, shopfront awnings, window frames/sills, balconies, rooftop water tanks & AC/solar boxes), dusk/night-gated window glow `updateTimeOfDay(nightFactor)`, enterable batched civic venues & district kiosks, `.colliders`, `.doorProxies`, `.update(tSec, playerX, playerZ, isPotato, dt, nightFactor)`; `OtherShopsVisuals(parent, textures, assets, isLowPower)` with all 6 walk-in glazed shops + batched shells + Potato proximity interiors (`22m` clutter, `38m` shops).

- [ ] **Step 1: Restore & upgrade `cityBuildingsBuilder.ts` from `bee06a4`**
  Add structural roof eaves/cornice strips, protruding shopfront awnings, daytime non-glaring dark glass windows (`nightWindowMat.emissiveIntensity` driven by `nightFactor` only at dusk/night), `mergeStaticMeshesWithVertexColors(..., 0, isLowPower)` on each `ENTERABLE_CIVIC_VENUE` & kiosk shell, and Potato proximity hiding past `24m`.
- [ ] **Step 2: Restore & upgrade `otherShopsBuilder.ts` from `bee06a4`**
  Restore all 6 full walk-in neighbor shops (solid plinths, roof/floor shadow casters, framed glazed shopfronts, hinged clickable glass+wood doors, signage + canopies, stocked interior counters/shelves, GLB accents `tea_boiler`/`milk_bottle`/`tea_packet` on flagship-adjacent shops, outdoor tables/stools, articulated NPC owners & shoppers), and merge each shop's static structure via `mergeStaticMeshesWithVertexColors(..., 0, isLowPower)` while keeping `doorPivot` unmerged + Potato view range crisp within budget.

---

### Task 5: Wire Kovai Nagar World, Restored Vehicles & Pedestrians in Engine (`ChaiShopEngine.ts`, `vehicleBuilder.ts`, `ambientPedestrianBuilder.ts`, `worldExpansionBuilder.ts`)

**Files:**
- Modify: `src/engine/ChaiShopEngine.ts`, `src/engine/vehicleBuilder.ts`, `src/engine/worldExpansionBuilder.ts`, `src/engine/assetLoader.ts`

- [ ] **Step 1: Re-align `vehicleBuilder.ts` (`autorikshaw.glb`, `scooter_vespa.glb`, `cycle_bike.glb`, `mini_truck`, `city_bus`, `car`) and `worldExpansionBuilder.ts` (bus stop placement & delivery vehicle coordinates) to the `bee06a4` 9-avenue grid while keeping Potato spawn caps (`maxParked = 1..2`, `maxTraffic = 2..3`)**
- [ ] **Step 2: Wire `OpenWorldCityVisuals`, `CanalWaterSystem`, `CityBuildingsVisuals`, and `OtherShopsVisuals` cleanly into `ChaiShopEngine.ts`**
  Merge all `.colliders`, hook `update(tSec, px, pz, ...)`, feed `openWorldCity.streetLampPositions` to `cityMapLayer.streetLampPositions` and `nightFactor` into `cityBuildings.update(...)`, remove `coimbatore_full_map` preload from `assetLoader.ts`, keep `applyShadowCasterBudget`, and ensure zero console warnings or dead references.
- [ ] **Step 3: Run `npx tsc --noEmit`, `npx tsx --test src/core/*.test.ts`, and `npm run build`**
  Expected: 0 TS errors, 100% unit test pass, clean production bundle.

---

### Task 6: Live Headless Verification, Draw-Call / Anti-Glare Audit & Final Commit

**Files:**
- Verify via: Playwright headless verification script (updating assertions for Kovai Nagar canal bridge `(62, 10)`, Grand Ave buildings & walk-in shops, indoor glare check, Potato `<= 180` drawCalls & `<= 160,000` triangles)

- [ ] **Step 1: Update Playwright verification script (`scratch/verify_openworld.cjs`) to inspect Chai Empire interior (anti-glare check + 17 GLBs), Grand Avenue multi-story buildings & walk-in neighbor shops, and Kovai Nagar Canal Bridge (`z ~ 10`)**
- [ ] **Step 2: Run `npm run build` + `vite preview` + Playwright benchmark across Potato/Auto & Balanced/Restored views**
  Expected: `errors: []`, every captured state satisfies `drawCalls <= 180` and `triangles <= 160,000` with `shadowsEnabled: true` (`shadowCasters > 0`). If `drawCalls > 180` in any Kovai Nagar street/shop angle, batch remaining unmerged architectural meshes or tune Potato proximity culling and re-verify until `<= 180`.
- [ ] **Step 3: Visually inspect every fresh screenshot via `read_file`**
  Confirm zero white wall/floor glare, clear outdoor/indoor shadow contrast, crisp structured buildings/roofs/windows/doors/canal/bridges/shops/vehicles/pedestrians, and intact 17 GLBs inside Chai Empire.
- [ ] **Step 4: Kill preview daemon, run final clean `npx tsc --noEmit`, `npx tsx --test src/core/*.test.ts`, and `npm run build`, and commit cleanly on `feat/openworld-chai-empire`**

# Chai Empire 3D Open-World City & Flagship Shop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove `public/models/environment/city_map.glb` and rebuild Kovai Nagar as a custom instanced 3D open-world city centered on a large, multi-wing two-story Chai Empire flagship building with working doors, glazed windows, full real-life interiors, realistic animated canal water, multi-type road traffic, full-joint rigged AI pedestrians, fixed texel-snapped shadows & 24h lighting, and a potato-PC quality pipeline.

**Architecture:** Replace the 61.9 MB `city_map.glb` and multi-hundred-thousand-triangle decorative GLBs (`stone_atelier.glb`, `pluta_table.glb`) with a deterministic parametric city grid (`cityMapLayout.ts`), batched `InstancedMesh` street architecture (`openWorldCityBuilder.ts`, `cityBuildingsBuilder.ts`), custom GLSL/fallback canal water (`waterSystem.ts`), expanded multi-wing two-story `shopBuilder.ts` keeping `(0, 0, 0)` core service stations intact, unified full-joint character rigs (`assetLoader.ts` + `ambientPedestrianBuilder.ts`) without per-frame `updateMatrixWorld(true)` spam, and a `GraphicsQualityPreset` system (`qualitySettings.ts`) capping draw calls, triangle counts, shadow maps, and pooled lights on weak PCs.

**Tech Stack:** TypeScript, React 19, Three.js r187 (`WebGLRenderer`, `InstancedMesh`, `Sky`, `GLTFLoader` + `MeshoptDecoder`), Vite 8, `node:test` via `tsx`.

**Spec:** `docs/superpowers/specs/2026-12-17-chai-empire-open-world-design.md`

## Global Constraints
- Delete `public/models/environment/city_map.glb` and remove all `'city_map'` / `'stone_atelier'` / `'pluta_table'` runtime rendering dependencies.
- Potato preset ceiling: `<= 180` draw calls, `<= 160,000` visible triangles, `<= 1.0` DPR, `512x512` shadow map, `0` extra world dynamic point lights, max `12` ambient pedestrians using `~600`-tri articulated full-joint human rigs (`0` Mixamo GLBs downloaded/rendered on Potato), max `6` street vehicles.
- Core Chai Empire service bay (`x: -5.4..5.4, z: -4.8..3.7`) stays anchored at `(0, 0, 0)` with existing `COUNTER_QUEUE_SPOTS`, `slot_*`, and shutter coordinates preserved so all 50 existing `src/core/*.test.ts` contracts (except updated open-world map coordinates in `openWorldAndVehicles.test.ts`) remain green.
- `npx tsc --noEmit`, `npm run build`, and `npx tsx --test src/core/*.test.ts` must pass with 0 errors.

## Review Focus
- **Closed-shutter bypass & hinged doors:** Opening the East Dining or Back Alley door while the main shop shutter is still closed must be blocked (`"Open main shop shutter first"`), and closed doors must block walking through them until toggled open (`[E]`).
- **Second-floor & stair elevation transitions:** Walking or placing equipment on the West Patio staircase (`y: 0 -> 4.1`) and 2nd-floor rooftop terrace (`y = 4.1`) must smoothly elevate the player without falling through the slab or snagging at stair landings, and closing the game/saving with upstairs `floorY: 4.1` items must round-trip cleanly.
- **Potato-mode zero-GLB safety:** Switching to `'potato'` (including when auto-detected on software WebGL / weak CPU) must render all customers, employees, owners, drivers, and pedestrians using the articulated procedural rig without crashing when Mixamo GLBs are unrequested.
- **Traffic signal & crosswalk deadlock prevention:** NPC traffic waiting at red signals or behind a player-parked car must never block indefinitely or trap pedestrians in the middle of a crosswalk; honking (`KeyX`) or elapsed red phase must smoothly clear crossings.
- **Night-roam day rollover safety:** Enabling optional After-Hours Night Roam past `22:00` must advance sky/stars/moonlight smoothly through `00:00..05:30` without unintended `endDay()` triggers until the player explicitly ends the day, while default shift mode still stops at `22:00` cleanly.

---

### Task 1: Remove `city_map.glb`, Fix Existing TS Error & Add `qualitySettings.ts`
**Files:**
- Delete: `public/models/environment/city_map.glb`
- Create: `src/core/qualitySettings.ts`
- Modify: `src/engine/ambientPedestrianBuilder.ts` (fix `visual.lodLevel` -> `p.lodLevel` compile error so baseline compiles cleanly)
- Modify: `src/engine/assetLoader.ts` (remove `city_map`, skip heavy `stone_atelier`/`pluta_table` & gate character GLB preloading by quality preset)
- Test: `src/core/qualitySettings.test.ts`

**Interfaces:**
- Produces `GraphicsQualityPreset = 'auto' | 'potato' | 'balanced' | 'high'`, `ResolvedQualityTier = 'potato' | 'balanced' | 'high'`, `QualityProfile`, `resolveQualityProfile(preset, hardwareHint)`, `loadSavedQualityPreset()`, `saveQualityPreset(preset)`.

- [ ] **Step 1: Write failing test in `src/core/qualitySettings.test.ts`** asserting `'auto'` resolves software WebGL / `<= 4` cores to `'potato'` (with `useMixamoCharacterGlbs: false`, `maxPedestrians: 12`, `maxTrafficVehicles: 6`, `shadowMapSize: 512`, `maxPointLights: 0`), `'balanced'` resolves to `1024` shadows & `8` hero GLBs, and `'high'` resolves to `2048` shadows & `14` hero GLBs.
- [ ] **Step 2: Run test to verify it fails** (`npx tsx --test src/core/qualitySettings.test.ts` -> Expected: FAIL module not found).
- [ ] **Step 3: Delete `public/models/environment/city_map.glb`**, fix `p.lodLevel` in `src/engine/ambientPedestrianBuilder.ts`, implement `src/core/qualitySettings.ts`, and update `src/engine/assetLoader.ts` to remove `city_map` and support `preloadForQuality(tier)`.
- [ ] **Step 4: Run `npx tsx --test src/core/qualitySettings.test.ts` and `npx tsc --noEmit`** (until cityMapBuilder consumers are updated in Task 2, verify qualitySettings test passes).
- [ ] **Step 5: Commit** (`git commit -m "chore: remove city_map.glb, fix ambientPedestrianBuilder TS error, add quality presets"`).

---

### Task 2: Parametric City Layout, Analytic/Grid Spatial Index & Open-World Elevation
**Files:**
- Create: `src/core/cityMapLayout.ts`
- Modify: `src/core/playerController.ts` (update `OPEN_WORLD_BOUNDS`, `getOpenWorldElevationAt` for bridge arch, stairs, 2nd floor, wings)
- Modify: `src/core/otherShops.ts` (relocate `shop_kirana` to `x=-16.5`, `shop_dairy` to `x=16.5`, `shop_depot` to `x=106`, add `Kovai Books & Stationery` and `RS Puram Medicals` metadata)
- Modify: `src/core/openWorldAndVehicles.test.ts` & `src/core/playerController.test.ts`
- Delete or Replace: `src/engine/cityMapBuilder.ts` (export clean lightweight `CitySpatialIndex` wrapper delegating to `cityMapLayout.ts` or replace directly in engine)

**Interfaces:**
- Produces `CITY_WORLD_BOUNDS`, `CITY_DISTRICTS_BOUNDS`, `CITY_ROADS`, `CITY_INTERSECTIONS`, `CANAL_BOUNDS`, `BRIDGE_BOUNDS`, `FLAGSHIP_STAIR_BOUNDS`, `FLAGSHIP_UPPER_DECK`, `CityBlockSpec`, `CityVenueSpec`, `CitySpatialIndex` (with `isBlockedCircle(x, z, r)`, `sampleGroundY(x, z)`), `getDistrictAtPosition(x, z)`.

- [ ] **Step 1: Write failing tests** in `src/core/cityMapLayout.test.ts` and update `src/core/openWorldAndVehicles.test.ts` asserting:
  - Canal water `(62, 40)` is blocked (`isBlockedCircle` true), bridge deck `(62, 10)` is passable (`false`) and elevates smoothly to `~1.1m` at bridge center (`x=62`),
  - Chai Empire 2nd floor stair ramp (`x: -8.0..-6.4, z: -3.2..2.2`) interpolates ground Y cleanly from `0` to `4.1`,
  - Relocated neighbor shops (`-16.5, 0` and `16.5, 0`) have zero overlap with flagship wings (`-9.4..9.4`) and return `0` elevation.
- [ ] **Step 2: Run tests to verify they fail**.
- [ ] **Step 3: Implement `src/core/cityMapLayout.ts`**, update `src/core/playerController.ts`, `src/core/otherShops.ts`, and replace `src/engine/cityMapBuilder.ts` with instant parametric `CitySpatialIndex` (zero GLB triangle baking!).
- [ ] **Step 4: Run `npx tsx --test src/core/cityMapLayout.test.ts src/core/playerController.test.ts src/core/openWorldAndVehicles.test.ts`** -> Expected: PASS.
- [ ] **Step 5: Commit**.

---

### Task 3: Realistic Canal Water Shader & Instanced Open-World City Builder
**Files:**
- Create: `src/engine/waterSystem.ts`
- Create: `src/engine/openWorldCityBuilder.ts`
- Create: `src/engine/cityBuildingsBuilder.ts`
- Modify: `src/engine/worldExpansionBuilder.ts` (remove `stone_atelier` 753k-tri loading; keep construction ghost, signage, riders, rain, and clouds cleanly integrated)

**Interfaces:**
- Produces `CanalWaterSystem` (`update(tSec, dt, sunDir, weather, qualityTier)`, `dispose()`)
- Produces `OpenWorldCityVisuals` (`update(tSec, signalStates, sunElevation, qualityTier)`, `getTrafficLightState(intersectionId)`, `dispose()`)
- Produces `CityBuildingsVisuals` (`updateProximity(playerX, playerZ, qualityTier, nightGlowFactor)`, `getDoorInteractProxies()`, `getColliders()`, `dispose()`)

- [ ] **Step 1: Add unit-testable traffic signal phase & proximity streaming helper tests** in `src/core/cityMapLayout.test.ts` (verify deterministic signal cycling Green -> Amber -> Red and proximity building LOD activation radii).
- [ ] **Step 2: Run tests to verify new assertions fail**.
- [ ] **Step 3: Implement**:
  - `src/engine/waterSystem.ts`: Custom animated GLSL `ShaderMaterial` for Balanced/High (flowing wave normals, Fresnel, depth gradient, pier/bank foam, rain ripples) + lightweight scrolling `MeshStandardMaterial` for Potato, plus stone canal embankments, boat ghat steps, instanced reeds, moored bobbing wooden boat, and bollards.
  - `src/engine/openWorldCityBuilder.ts`: Full paved avenue & cross-street network, Kovai Canal Arch Bridge with stone parapets and piers, `InstancedMesh` batches for streetlights + night ground glow discs, neem/gulmohar/palm trees, bus shelters, teak benches, bins, traffic light gantries, utility poles + overhead cables, crosswalks, drains, road signs, roadside chai/flower stalls.
  - `src/engine/cityBuildingsBuilder.ts`: Multi-story district blocks across all 6 districts with recessed glazed windows (night emissive glow), awnings, balconies, rooftop tanks, AC units, plus full-detail proximity-streamed interiors for `Kovai Books & Stationery`, `RS Puram Medicals`, and unlocked `Chai Empire Express` district kiosks.
  - Clean up `src/engine/worldExpansionBuilder.ts` to drop `stone_atelier` and align street elements with `openWorldCityBuilder`.
- [ ] **Step 4: Run `npx tsx --test src/core/*.test.ts` and `npx tsc --noEmit`** (check zero type errors in new builders).
- [ ] **Step 5: Commit**.

---

### Task 4: Big Realistic Multi-Wing Two-Story Chai Empire Flagship Building
**Files:**
- Modify: `src/core/interaction.ts` (add hinged exterior/interior building doors: `east_entry_door`, `patio_door`, `pantry_door`, `alley_door`, `terrace_door` gated by main shutter when closed)
- Modify: `src/core/customers.ts` (expand `ShopNavMesh` to `x: -9.2..9.2`, add East Dining & West Patio `SIPPING_SPOTS`, keep core queue & obstacles intact)
- Modify: `src/core/construction.ts` (add optional `floorY?: number` on `PlacedEquipmentInstance`, expand wing-safe bounds + rooftop terrace zone)
- Modify: `src/engine/shopBuilder.ts` (replace `pluta_table` 149k-tri GLB with crisp low-poly teak/brass cafe furniture; build East Dining Wing, West Patio & Walkable Staircase, Rear Pantry & Storage Room, Upstairs Lounge & Rooftop Terrace, true multi-pane glazed windows, interactive hinged glass/teak doors, and rich interior props: pastry/samosa display case, exhaust hood, wall spice racks, washbasin, dustbin, AC unit, storage racks, water dispenser, rooftop tank & `"CHAI EMPIRE"` illuminated roof sign)
- Test: `src/core/interaction.test.ts`, `src/core/customers.test.ts`, `src/core/expansion.test.ts`

**Interfaces:**
- Produces `ShopDoorId` support in `PhysicalInteractionSystem`, expanded `ShopNavMesh`, `PlacedEquipmentInstance.floorY`, `BuiltShopScene` dynamic building door colliders (`getActiveDoorColliders()`).

- [ ] **Step 1: Write failing tests** for closed-shutter locking on exterior building doors (`east_entry_door`, `alley_door`), unlocked opening once shutter opens, expanded `ShopNavMesh` pathing to East Dining & West Patio sipping spots, and upstairs `floorY: 4.1` equipment placement & save/load round-trip.
- [ ] **Step 2: Run tests to verify they fail**.
- [ ] **Step 3: Implement updates** in `src/core/interaction.ts`, `src/core/customers.ts`, `src/core/construction.ts`, and rebuild `src/engine/shopBuilder.ts` with full 2-story architecture, real hinged doors, glazed windows, and small interior details.
- [ ] **Step 4: Run `npx tsx --test src/core/*.test.ts`** -> Expected: ALL PASS.
- [ ] **Step 5: Commit**.

---

### Task 5: Full-Detail Enterable Neighbor Venues & Unified Proximity Interiors
**Files:**
- Modify: `src/engine/otherShopsBuilder.ts` (upgrade all 5 trading shops + new venues with glazed display windows, hinged doors, full realistic shelves/counters/displays, proximity-streamed interior props, and consolidate 8 roaming residents into the unified pedestrian pool)

- [ ] **Step 1: Verify `OtherShopsSystem` test expectations** in `src/core/openWorldAndVehicles.test.ts` (`residents.length === 8` preserved in core state).
- [ ] **Step 2: Upgrade `src/engine/otherShopsBuilder.ts`** with true glazed window frames, hinged doors, detailed small shop props (scale, jars, pastry glass case, idli steamer, shelving), proximity interior activation (`< proximityRadius`), and Potato-safe lightweight owner/resident rendering via the unified rig helper.
- [ ] **Step 3: Run `npx tsc --noEmit` and `npx tsx --test src/core/*.test.ts`** -> Expected: PASS.
- [ ] **Step 4: Commit**.

---

### Task 6: Intelligent AI Pedestrians & Zero-Spam Full-Body Human Rig
**Files:**
- Create: `src/engine/articulatedHumanRig.ts` (~600-tri multi-joint procedural human rig supporting pelvis, torso, upper/lower legs, knees, feet, upper/lower arms, elbows, head, Indian outfits/aprons/bags/cups, and seated driver pose)
- Modify: `src/engine/assetLoader.ts` (precompute bone local rest-to-bone axes once on load and implement `animateRealCharacterFast` with **0 `updateMatrixWorld(true)` calls** + full knee flexion, ankle pitch, hip bob/sway, spine twist, elbow swing, and head look)
- Modify: `src/core/ambientPedestrians.ts` (city-wide sidewalk/bridge/crosswalk/plaza waypoint graph, wired `CitySpatialIndex`, traffic-signal & approaching-vehicle crosswalk yielding, separation steering, time-of-day density, quality-cap awareness)
- Modify: `src/engine/ambientPedestrianBuilder.ts` & `src/engine/customerBuilder.ts` & `src/engine/employeeBuilder.ts` (use `articulatedHumanRig` on Potato preset and mid-distance LOD, Mixamo fast rig for hero NPCs on Balanced/High, real groundY placement)
- Test: `src/core/ambientPedestrians.test.ts`

- [ ] **Step 1: Write failing tests in `src/core/ambientPedestrians.test.ts`** verifying city-wide spawning across districts/bridge, crosswalk pausing when an oncoming vehicle is within `12m` or signal is Red, separation preventing overlap, and `triggerFleeAt` reaction.
- [ ] **Step 2: Run test to verify it fails**.
- [ ] **Step 3: Implement** `src/engine/articulatedHumanRig.ts`, fast bone animation in `src/engine/assetLoader.ts`, AI graph/yielding in `src/core/ambientPedestrians.ts`, and wire into `ambientPedestrianBuilder.ts`, `customerBuilder.ts`, and `employeeBuilder.ts`.
- [ ] **Step 4: Run `npx tsx --test src/core/ambientPedestrians.test.ts src/core/*.test.ts`** -> Expected: PASS.
- [ ] **Step 5: Commit**.

---

### Task 7: Multi-Type Vehicles, Intersection Traffic AI, Wheels & Headlights
**Files:**
- Modify: `src/core/vehicles.ts` (add `'mini_truck'` and `'city_bus'` to `VEHICLE_SPECS`, build connected city road loop waypoints & turn nodes, obey intersection traffic signals, brake smoothly behind vehicles & crossing pedestrians, support honk `triggerHorn` event)
- Modify: `src/engine/vehicleBuilder.ts` (add low-poly detailed `mini_truck` and `city_bus` meshes with spinning wheels, headlights + night light beams, brake tail-lights, and Potato-safe driver rig)
- Test: `src/core/openWorldAndVehicles.test.ts`

- [ ] **Step 1: Write failing tests** in `src/core/openWorldAndVehicles.test.ts` verifying `mini_truck` & `city_bus` are drivable, traffic vehicles turn onto cross streets, brake behind stopped vehicles/red signals, and yield to pedestrians in crosswalks.
- [ ] **Step 2: Run test to verify it fails**.
- [ ] **Step 3: Implement** road-graph AI & new vehicle types in `src/core/vehicles.ts` and `src/engine/vehicleBuilder.ts`.
- [ ] **Step 4: Run `npx tsx --test src/core/openWorldAndVehicles.test.ts`** -> Expected: PASS.
- [ ] **Step 5: Commit**.

---

### Task 8: Fixed Texel-Snapped Shadows, 24-Hour Atmosphere & After-Hours Night Roam
**Files:**
- Modify: `src/core/GameTimeManager.ts` & `src/core/Services.ts` (add optional `afterHoursMode` allowing continuous `22:00 -> 05:30` city exploration when player chooses Night Roam, while default shop shifts still end at `22:00`)
- Modify: `src/core/realismSim.ts` (extend `computeAtmosphericSkyParams` across full 24h cycle with moonlight elevation, starfield visibility `starIntensity`, and crisp indoor/outdoor exposure curve)
- Modify: `src/core/realismSim.test.ts` & `src/core/core.test.ts`

- [ ] **Step 1: Write failing tests** in `src/core/realismSim.test.ts` and `src/core/core.test.ts` asserting smooth 24h sky parameters (`23:30` & `02:00` produce cool moonlight & high `starIntensity` without pitch-black zero exposure, `12:30` produces bright sun) and `GameTimeManager` `afterHoursMode` rollover past `24:00` without breaking normal `22:00` closing test.
- [ ] **Step 2: Run tests to verify they fail**.
- [ ] **Step 3: Implement** 24h sky/moon parameters in `src/core/realismSim.ts` and `afterHoursMode` in `src/core/GameTimeManager.ts` + `src/core/Services.ts`.
- [ ] **Step 4: Run `npx tsx --test src/core/realismSim.test.ts src/core/core.test.ts`** -> Expected: PASS.
- [ ] **Step 5: Commit**.

---

### Task 9: Engine Integration, Pooled Lighting, Quality Selector UI & End-to-End Verification
**Files:**
- Modify: `src/engine/ChaiShopEngine.ts` (wire `QualityProfile` live switching, texel-snapped directional sun/moon shadow frustum, starfield dome, `CanalWaterSystem`, `OpenWorldCityVisuals`, `CityBuildingsVisuals`, `KeyX` horn trigger, upstairs construction raycasting `y = 0` or `4.1`, pooled dynamic street/vehicle lights, dynamic hinged door colliders, live district detection)
- Modify: `src/App.tsx`, `src/components/GameHud.tsx`, `src/components/GameModals.tsx` (add Graphics Quality selector `Auto / Potato / Balanced / High`, Horn indicator while driving, "Explore Night City" / "Sleep & Settle Day" option, live FPS/triangle telemetry optional debug or clean HUD)

- [ ] **Step 1: Wire `ChaiShopEngine.ts` + React UI** cleanly (`QualityProfile`, texel-snapped shadows, starfield, pooled lights, multi-floor placement raycasting, dynamic door colliders, KeyX horn, after-hours explore toggle).
- [ ] **Step 2: Run full typecheck, build, and all unit tests**:
  - `npx tsc --noEmit` -> Expected: exit 0
  - `npx tsx --test src/core/*.test.ts` -> Expected: 0 failures
  - `npm run build` -> Expected: exit 0
- [ ] **Step 3: Live browser playtest verification (`threejs-scene-setup` / Playwright)**:
  - Launch Vite dev server (`npm run dev`), inspect live rendered frames in Chromium across:
    1. Title / Main Street & Flagship Chai Empire exterior (glazed windows, hinged doors, streetlights, traffic, pedestrians),
    2. Inside Chai Empire ground floor + East Dining + 2nd-floor rooftop terrace (verifying shadows & indoor lighting),
    3. Driving across Kovai Canal Arch Bridge & animated water,
    4. Potato Preset (`__chaiEngineState()` verifying draw calls `<= 180`, triangles `<= 160k`, zero console/page errors, and WebGL context loss/restore recovery).
- [ ] **Step 4: Commit final verified branch**.

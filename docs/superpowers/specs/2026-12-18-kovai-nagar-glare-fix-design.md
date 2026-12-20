# Design Spec: Lighting Glare Removal, Kovai Nagar City Map Revert & Full Building/Shop Structuring (Approach A)

**Date:** 2026-12-18  
**Branch:** `feat/openworld-chai-empire`  
**Selected Approach:** Approach A — Revert surrounding city environment to structured Kovai Nagar (`bee06a4`), remove all indoor/outdoor lighting glare, retain Chai Empire's 17 prebuilt `.glb` interior props and `meshBatcher.ts` Potato optimization system, and upgrade structural architecture across shops, buildings, streets, and waterfront.

---

## 1. Intent & Why

After replacing the parametric city in `bee06a4` with `coimbatore-full-map.glb` (`87fd00b`), two visual regressions appeared:
1. **Harsh Lighting Glare & Washed-Out Interior:** Indoor walls, Athangudi floor tiles, fridge panels, and counter tops inside Chai Empire blow out bright white/pale because:
   - `ChaiShopEngine.ts` uses `PMREMGenerator.fromScene(new RoomEnvironment())`, projecting bright white studio light-box rectangles across tile, wood, plaster, and metal surfaces.
   - `flagshipExpansionBuilder.ts` stripped `castShadow` from all Potato-mode walls except `mainUpperSlab` and `loungeRoof`, allowing low morning/afternoon directional sunlight to pass straight through solid exterior walls onto the indoor floor, back plaster wall, fridge, and pantry shelves.
   - Low material roughness on floor/apron/marble (`0.35–0.45`) and high dawn/noon directional + `potatoFillBoost` (`+0.08`) + sky Mie scatter (`mieDirectionalG: 0.90`, `turbidity: 8.8`) add specular washout outdoors and indoors.
2. **Loss of Full Open-World Scale & Detailed Architecture:** `coimbatore-full-map.glb` shrank the city to `104×102m` with sparse low-poly filler blocks instead of `bee06a4`'s `290×240m` multi-avenue Kovai Nagar open world with animated canal water, dual arched bridges, clock tower, college arch, enterable civic venues, multi-story balconies/rooftops, and 6 glazed interactive neighbor shops.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Eliminate Glare:** Remove `RoomEnvironment` white-box studio reflections, restore solid outer wall shadow blocking so interiors feel authentically shaded yet readable, matte indoor finishes (plaster/floor/apron/marble), and soften sky/sun intensity curves across the 24h cycle.
- **Revert & Upgrade Structured Kovai Nagar World (`290×240m`):** Restore the parametric multi-district city (`CITY_ROADS`, `CANAL_BOUNDS`, `BRIDGE_BOUNDS`, `SOUTH_BRIDGE_BOUNDS`, `CITY_INTERSECTIONS`), `CanalWaterSystem`, `OpenWorldCityVisuals`, `CityBuildingsVisuals`, and 6 interactive `OtherShopsVisuals`, updated cleanly with `87fd00b`'s improved horn button (`[X]`), Quality Preset UI (`Auto/Potato/Balanced/High`), and After-Hours Roam toggle.
- **Deepen Architectural Structure:** Upgrade buildings and shops with continuous roof slabs & eaves/overhangs, mullions/frames around doors and glazed windows, crisp storefronts/awnings, enterable interiors, sidewalks/curbs, and waterfront detail—while merging static geometry per building/group so draw calls stay lean.
- **Preserve Chai Empire Prebuilt Shop Props:** Keep the 17 `.glb` interior props (`wooden_shelf.glb`, `metal_rack.glb`, `tea_jar.glb`, `sugar_jar.glb`, `milk_bottle.glb`, etc.) and `tea_boiler.glb` / `autorikshaw.glb` inside/at Chai Empire with zero overlap.
- **Potato / Weak-PC Performance Budget:** Maintain strict Potato/Auto budgets (`drawCalls <= 180`, `triangles <= 160,000` in every shop/street camera angle, `shadowsEnabled: true`, `errors: []`).

### Non-Goals
- Re-introducing `city_map.glb` or `coimbatore-full-map.glb` into the active world scene.
- Rewriting core gameplay loops (brewing, economy, inventory, employees, construction, KovaiBite delivery).

### Anti-Goals
- No floating walls/buildings (every shop and city building sits on a grounded foundation plinth intersecting terrain below `y = 0`).
- No dark black unlit interiors when wall shadows are restored—ambient sky fill + controlled warm pendant bulbs/emissive fixtures must keep indoor rooms clearly legible without white blowout.
- No draw-call explosion from restored multi-story buildings or 6 neighbor shops (must use `InstancedMesh` + `mergeStaticMeshesWithVertexColors` + proximity interior streaming).

---

## 3. Architecture & Technical Design

### A. Glare Elimination & Balanced Lighting Pipeline
1. **[ChaiShopEngine.ts](file:///d:/download/chai-empire%20(1)/src/engine/ChaiShopEngine.ts):**
   - Remove `PMREMGenerator` + `RoomEnvironment()` (`this.scene.environment = null`), eliminating the white studio light-box specular reflections on all scene surfaces.
   - Adjust `applyLightingForTime`:
     - Remove `potatoFillBoost` spike (keep tiny `0.03` subtle bounce only if needed at night; let `hemiIntensity` carry smooth natural fill).
     - Lower `skyUniforms.turbidity` / `mieCoefficient` / `mieDirectionalG` ranges to remove hazy solar glare cones.
     - Tighten pendant `PointLight` range/intensity (`0.22..0.46`) on Balanced/High and keep warm emissive bulb shading gentle (`0.38..0.65`) so ceiling lights warm countertops cleanly without scorching nearby plaster walls.
     - Use clean shadow bias (`bias = -0.0006`, `normalBias = 0.03`) to prevent light leaking through joints between walls and roof slabs.
2. **[realismSim.ts](file:///d:/download/chai-empire%20(1)/src/core/realismSim.ts):**
   - Calibrate `computeAtmosphericSkyParams`:
     - `daySunIntensity`: `0.58..1.24` (down from `0.68..1.52`), reducing harsh low-elevation dawn hotspot and harsh noon saturation.
     - `dayHemiIntensity`: `0.38..0.52` (balanced shadow contrast, never washed flat).
     - `exposure`: `0.72..0.80` during daytime, `0.62` at night.
     - `mieDirectionalG`: `0.68..0.80`, `turbidity`: `2.4..5.5`, `mieCoefficient`: `0.0025..0.008` so sky sun disk is soft rather than blinding.
3. **[shopBuilder.ts](file:///d:/download/chai-empire%20(1)/src/engine/shopBuilder.ts) & [flagshipExpansionBuilder.ts](file:///d:/download/chai-empire%20(1)/src/engine/flagshipExpansionBuilder.ts):**
   - Matte down glare-prone surfaces:
     - `interiorFloor` / `floorMat`: ensure `roughness >= 0.80`, `metalness: 0`.
     - `plasterMat`: `color: 0xcab394`, `roughness: 0.94`, `metalness: 0.0`.
     - `tileApronMat`: `roughness: 0.72` (up from `0.35`!), `metalness: 0.02`.
     - `marbleMat`: `roughness: 0.68` (up from `0.45`).
     - `fridgeInteriorMat`: reduce `emissiveIntensity` (`0.07 -> 0.02`).
   - **Restore Enclosing Wall Shadows on Potato:**
     - In `shopBuilder.ts` and `flagshipExpansionBuilder.ts`, ensure primary structural enclosing walls (`frontWallL`, `frontWallR`, `backWall*`, `leftWall*`, `rightWall*`, `eastWall*`, `lounge` walls) and roof slabs (`mainUpperSlab`, `loungeRoof`) retain `castShadow = true` **before** static batching (removing the `m !== mainUpperSlab && m !== loungeRoof` exclusion). Once merged into `BatchedVertexColorMesh` / `MergedStaticBatch_*`, their combined bounding sphere radii exceed `3.2m`, so `applyShadowCasterBudget` keeps real solid wall shadows on Potato without exceeding shadow pass budgets—blocking low-angle sunbeams from washing out the indoor tiles, pantry shelves, and plaster back walls.
     - Keep roof overhang / veranda soffit sealing gaps at `y = 3.9..4.1`.
   - **Dusk/Night-Only Architectural Window Glow:**
     - In `cityBuildingsBuilder.ts` and `otherShopsBuilder.ts`, keep multi-story glass windows cool/reflective dark architectural glass during daytime (`emissiveIntensity = 0`) and gently warm interior shop/apartment windows only across dusk and night (`0.08..0.28` scaled by `nightFactor`) so daytime facades stay clean and crisp.
4. **[waterSystem.ts](file:///d:/download/chai-empire%20(1)/src/engine/waterSystem.ts):**
   - Replace blinding white sun sparkle in water fragment shader (`pow(..., 64.0) * 1.4`) with soft damped warm sky reflection (`<= 0.35` peak), keeping subtle flowing ripples and bank foam readable without blinding glare.

---

### B. Restoring & Structuring the Kovai Nagar City Map
Restore core simulation & world builders from `bee06a4` and upgrade architecture + batching:

1. **Core World Simulation (`src/core/`):**
   - **[cityMapLayout.ts](file:///d:/download/chai-empire%20(1)/src/core/cityMapLayout.ts):** Restore full `290×240m` bounds (`x: -145..145`, `z: -115..125`), `CANAL_BOUNDS` (`x: 42..82`), `BRIDGE_BOUNDS` & `SOUTH_BRIDGE_BOUNDS`, 9-avenue `CITY_ROADS`, 15 `CITY_INTERSECTIONS` with deterministic signals, `CITY_BUILDING_BLOCKS`, `ENTERABLE_CIVIC_VENUES`, `DISTRICT_KIOSK_SPOTS`, plus continuous district surface classification (`getSurfaceMaterialAt`) and canal-bridge elevation queries (`CitySpatialIndex`).
   - **[otherShops.ts](file:///d:/download/chai-empire%20(1)/src/core/otherShops.ts):** Restore all 6 structured neighbor shops cleanly outside Chai Empire's plot along Grand Avenue, West Market, and East Boulevard with full walk-in door openings and interior counter layouts.
   - **[vehicles.ts](file:///d:/download/chai-empire%20(1)/src/core/vehicles.ts) & [ambientPedestrians.ts](file:///d:/download/chai-empire%20(1)/src/core/ambientPedestrians.ts):** Restore 9-avenue intersection turning, bridge-crossing vehicle routes (including `mini_truck`, `city_bus`, `autorikshaw`, `scooter`, `car`), signal compliance, lakeside/avenue pedestrian patrol waypoints, `[X]` horn flee response, and crosswalk signal waiting.
   - **[playerController.ts](file:///d:/download/chai-empire%20(1)/src/core/playerController.ts):** Ensure elevation checks cleanly handle both Chai Empire stairs/rooftop (`y = 4.1m`), boat ghat steps, and both arched canal bridges (`BRIDGE_BOUNDS`, `SOUTH_BRIDGE_BOUNDS`), with zero `coimbatore-full-map` terrain hacks needed.

2. **Engine World & Building Builders (`src/engine/`):**
   - **[cityMapBuilder.ts](file:///d:/download/chai-empire%20(1)/src/engine/cityMapBuilder.ts):** Lightweight synchronous spatial wrapper firing immediate load readiness (no external 4MB city GLB) while wiring `colliders` and `streetLampPositions` cleanly from `OpenWorldCityVisuals`, `CanalWaterSystem`, `CityBuildingsVisuals`, and `OtherShopsVisuals` on Frame 0 so `ChaiShopEngine`'s collision, elevation, and pooled night streetlamps work immediately without async delays.
   - **[openWorldCityBuilder.ts](file:///d:/download/chai-empire%20(1)/src/engine/openWorldCityBuilder.ts):** Restore and structure:
     - Grounded West/East terrain + park & college lawns flanking the canal.
     - 9 asphalt avenues split cleanly around canal bridges, raised stone curbs & paved sidewalks along road flanks, zebra crosswalks, lane dashes, and live intersection signal poles.
     - 2 arched masonry bridges with parapets, stone piers reaching canal bed, and lamp posts.
     - Instanced Coconut Palms & Neem/Gulmohar trees (`2–3` batched InstancedMeshes total), roadside pushcarts, benches, RS Puram Heritage Clock Tower, Peelamedu College Arch Gate.
     - **Potato optimization:** Batched geometry per material (`mergeStaticMeshesWithVertexColors` on static street furniture/landmarks), strict instancing for trees/road markings/lamps, and far-detail group culling past Potato view range (`75m`).
   - **[waterSystem.ts](file:///d:/download/chai-empire%20(1)/src/engine/waterSystem.ts):** Restore `CanalWaterSystem` with sloped concrete embankments, stone curbs, stepped Boat Ghat, bollards, `1`-draw-call instanced reeds, bobbing wooden rowboat + oar, and glare-free animated ripple shader (`MeshStandardMaterial` fallback on Potato).
   - **[cityBuildingsBuilder.ts](file:///d:/download/chai-empire%20(1)/src/engine/cityBuildingsBuilder.ts):** Restore and structurally enrich:
     - **Architectural Detail Upgrade:** Add overhanging eave/cornice trims, recessed ground-floor commercial shopfronts with canopies/awnings, protruding window sills & shutters, multi-floor balconies with railings, rooftop Sintex water tanks & AC/solar units, and grounded plinths (`-0.25..+0.02m`).
     - **Enterable Walk-In Civic Venues & Kiosks:** Restore walk-in street-level venues (clinic, bookstore, tailor, electronics, etc.) with real framed doorways, hinged clickable doors, interior counters, stocked shelves, goods, and articulated shopkeepers, streamed by proximity.
     - **Potato Draw-Call Discipline:** Keep multi-story city blocks instanced by architectural feature (`body`, `plinth`, `cornice`, `awning`, `windows`, `balcony`, `tank`) so dozens of structured multi-story buildings render in `< 15` draw calls, and batch each enterable civic venue shell via `mergeStaticMeshesWithVertexColors` + proximity-hide interiors beyond `26m` on Potato.
   - **[otherShopsBuilder.ts](file:///d:/download/chai-empire%20(1)/src/engine/otherShopsBuilder.ts):** Restore all 6 full walk-in neighbor shops from `bee06a4` AND upgrade + optimize them:
     - Full solid foundation plinths, glazed picture windows with mullions, projecting shop awnings/signboards, hinged glazed entry doors (`noMerge` pivot), interior counters, rear wall display shelves, shop-specific props + selective GLBs (`milk_bottle`, `tea_boiler`, `tea_packet` on nearby shops), outdoor sidewalk seating tables/stools, and articulated human shopkeepers/customers.
     - Run `mergeStaticMeshesWithVertexColors(..., 0, isPotato)` on each shop's static structure (excluding hinged door pivots and dynamic Mixamo actors) so each structured walk-in shop renders in `~4–6` draw calls instead of `25+`, and keep Potato proximity range (`~38m` structure, `~22m` detailed interior/props) so visible city shops stay richly detailed while off-angle/distant interiors don't bloat draws.
   - **[vehicleBuilder.ts](file:///d:/download/chai-empire%20(1)/src/engine/vehicleBuilder.ts), [ambientPedestrianBuilder.ts](file:///d:/download/chai-empire%20(1)/src/engine/ambientPedestrianBuilder.ts), [articulatedHumanRig.ts](file:///d:/download/chai-empire%20(1)/src/engine/articulatedHumanRig.ts):**
     - Sync vehicle routes, traffic signals, head/brake lights, horn, and `autorikshaw.glb` / `scooter_vespa.glb` / `cycle_bike.glb` / drivable `mini_truck` / `city_bus` / `car` to the restored 9-avenue grid, keeping `meshBatcher` Potato limits (`maxParked = 1..2`, `maxTraffic = 2..3`).
     - Sync articulated pedestrians & Mixamo LOD upgrade smoothly onto Kovai Nagar sidewalks, piers, and crosswalks.

---

## 4. Potato Performance Budget Strategy

To keep **all views** inside **`drawCalls <= 180`** and **`triangles <= 160,000`** with **`shadowsEnabled: true`** even with full restored city buildings & shops:
1. Retain Chai Empire's `meshBatcher.ts` pipeline (`mergeStaticMeshesWithVertexColors` with `mergeUntexturedGlass`, multi-material packet unpacking, `bakeSmallInstancedMeshes`, and `simplifyGroupForPotato` for the 17 shop GLBs + `autorikshaw`).
2. Keep `CityBuildingsVisuals` block bodies, plinths, cornices, awnings, windows, balconies, and rooftop tanks **instanced globally** (1 draw call per architectural layer across the entire city!).
3. Batch static geometry of `OpenWorldCityVisuals` (curbs, streetlamp poles, bridges, landmarks, benches) and each shop in `OtherShopsVisuals` / `ENTERABLE_CIVIC_VENUES` into vertex-color batches (`~3–6` draws per visible shop/venue) with Potato frustum/distance streaming (`38–55m` for nearby structured blocks/shops, interior clutter `< 22m`).
4. Target allocation inside visible Potato view looking down Grand Avenue:
   - Chai Empire shop (`shopBuilder` + `flagshipExpansionBuilder` + 17 GLBs + expansion): `~110–120` draw calls, `~95k–115k` tris.
   - `OpenWorldCityVisuals` + `CanalWaterSystem`: `~16–22` draw calls, `~14k` tris.
   - `CityBuildingsVisuals` (instanced city blocks + nearby venue/kiosk): `~12–16` draw calls, `~12k` tris.
   - `OtherShopsVisuals` (nearest 2–3 visible walk-in neighbor shops batched): `~12–16` draw calls, `~6k` tris.
   - Vehicles + Pedestrians: `~18–24` draw calls, `~9k` tris.
   - **Expected Total (Potato peak):** **`~155–175` draw calls** (`<= 180`!), **`~135k–150k` triangles** (`<= 160,000`!).

---

## 5. Verification Plan

1. **Automated Unit & Build Checks:**
   - Update & expand unit tests in `src/core/cityMapLayout.test.ts`, `src/core/ambientPedestrians.test.ts`, `src/core/openWorldAndVehicles.test.ts`, and `src/core/realismSim.test.ts` for restored Kovai Nagar layout, anti-glare lighting curves, solid wall bounds, bridges, vehicles, and Potato quality budgets.
   - Run `npx tsc --noEmit`, `npx tsx --test src/core/*.test.ts`, and `npm run build` with 0 errors and 100% pass.
2. **Headless Playwright Visual & Telemetry Verification:**
   - Run Playwright script across indoor shop view (checking 0 white glare blowout & intact 17 GLB props), outdoor Grand Avenue (checking structured multi-story buildings & glazed walk-in neighbor shops), canal & arch bridge view (checking glare-free animated water & boat ghat), upstairs rooftop terrace view, Potato quality preset switch/restore, and verify `errors: []`, `drawCalls <= 180`, `triangles <= 160,000`, `shadowsEnabled: true`, and visually inspect all rendered screenshots via `read_file`.

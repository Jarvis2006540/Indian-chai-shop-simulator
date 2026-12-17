# Chai Empire 3D Open-World City & Flagship Shop Redesign

**Date:** 2026-12-17
**Approach:** Approach A — Custom Instanced Open-World City + Seamless Walk-In Flagship & Key Venues + Potato-First Quality Pipeline

---

## 1. Intent & Why

Transform **Chai Empire** from a compact single-room stall embedded inside a heavy 61.9 MB third-party city mesh (`public/models/environment/city_map.glb`) into a fully custom-modeled, fast-running **3D open-world Coimbatore-inspired city (Kovai Nagar)** centered around a **large, lifelike multi-room Chai Empire flagship building**.

The player should be able to:
1. Run the Chai Empire shop like real life inside a big, realistic multi-zone building featuring real working hinged doors, glazed see-through windows, upper lounge/terrace seating, and complete real-life interiors—while looking straight out through the windows and doorways onto the living street.
2. Explore a richly detailed, human-scale city map modeled down to small environmental props, realistic animated canal/river water, multi-type drivable and AI traffic vehicles, and naturally rigged AI pedestrians.
3. Experience crisp, stable shadows and balanced 24-hour outdoor/indoor lighting without shimmering or pitch-dark interiors.
4. Play smoothly with zero stutter even on **potato / weak PCs** (integrated GPUs, low-core CPUs).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Remove `city_map.glb` completely** (`public/models/environment/city_map.glb`) and replace its runtime loader/triangle baker with a deterministic, lightweight custom city generator.
- **Big Realistic Chai Empire Flagship Building:** Multi-zone ground floor (core brewing & service bay, east indoor dining hall, west covered veranda/patio, rear pantry & storage room, wash/utility nook) plus a walkable staircase to a second-floor lounge & open rooftop terrace. Real hinged doors, multi-pane glazed windows, and full real-life props.
- **Full-Map Exteriors, Key Enterable Venues & Small Details:** 6 distinct Kovai Nagar districts connected by continuous paved roads, intersections, crosswalks, the Kovai Canal & bridge, and detailed city blocks with street furniture, signage, planters, drains, power lines, parked bikes/autos, and 7–8 enterable key buildings whose interior props stream in by proximity.
- **Realistic Animated Water:** Custom shader water (with Potato-mode simplified fallback) featuring flow ripples, shoreline foam, bridge pier wakes, depth color, canal stone embankments, steps, reeds, and a moored boat.
- **Intelligent AI Pedestrians & Full-Body Rig:** Fix existing TS error (`ambientPedestrianBuilder.ts`), eliminate per-frame skeleton `updateMatrixWorld(true)` spam, add full lower-body/knee/ankle/hip/spine/arm/head animation, sidewalk/crosswalk/traffic-light/horn-flee intelligence, and low-poly articulated crowd LOD for potato PCs.
- **Multi-Type Road Traffic & Vehicles:** Upgrade traffic onto a connected intersection/turn graph with traffic signals, pedestrian yielding, spinning wheels, working headlights/taillights, and a new drivable/traffic **City Mini-Truck / Cargo Van** alongside Auto-Rickshaw, Vespa Scooter, and Bicycle.
- **Fixed Shadows & 24-Hour Lighting:** Texel-snapped directional shadow frustum (zero shadow swimming), proper indoor/outdoor exposure, 24h Dawn → Noon → Golden Hour → Dusk → Moonlit Night cycle, and pooled/emissive streetlamp and interior lighting.
- **Potato-PC Performance Budget:** Retire multi-hundred-thousand-triangle decorative GLBs (`stone_atelier.glb` 753k tris, `pluta_table.glb` 149k tris) from active rendering, batch static geometry via `InstancedMesh` and shared materials, and ship an explicit **Quality Preset (`Auto` / `Potato` / `Balanced` / `High`)**.

### Non-Goals
- Making all 40+ decorative background apartment/office towers across the entire map have unique walk-in multi-room interiors simultaneously (distant blocks are detailed exteriors with lit/glazed windows; 7–8 key commercial/civic buildings + Chai Empire flagship are fully walk-in).
- Replacing or rewriting the existing core tycoon simulation rules (recipes, cooking math, customer patience/orders, employee tasks, supply chain, finances, KovaiBite delivery, districts) or breaking any existing `src/core/*.test.ts` contracts.
- Server-side multiplayer or external network asset streaming.

### Anti-Goals (Failure Modes to Avoid)
- **Lag or vertex bloat:** Never load multi-megabyte un-decimated background scenes or clone dozens of 100k-tri `SkinnedMesh` characters simultaneously.
- **Broken shop automation:** Moving the Chai Empire counter/doorway/slots away from existing `ShopNavMesh` and `EmployeeAISystem` coordinates in a way that strands customers, employees, or breaks existing core unit tests.
- **Shadow swimming / blackout indoors:** Never let directional shadows crawl on movement or let roof slabs turn the indoor shop pitch-black at midday.

---

## 3. Resolved Architectural Decisions & Constraints

### 1. Spatial Collisions & Coordinate Contracts (Resolved)
- **Chai Empire Flagship Anchor:** Core service bay remains centered at `(0, 0, 0)` (`x: -5.4..5.4, z: -4.8..3.7`) so core station slots, counter collider (`x: -2.45..2.35, z: -2.42..-1.05`), rolling shutter (`x: -2.0..2.0, z: 3.5..3.96`), `COUNTER_QUEUE_SPOTS`, and `EMPLOYEE_ROLES` stay unchanged.
- **Expanded Flagship Wings:**
  - **East Indoor Dining Wing:** `x: 5.4..9.4, z: -4.8..3.7` (open archway `z: -3.2..-0.4` + glazed front wall + East double glass door).
  - **West Shaded Patio & Stair Wing:** `x: -9.4..-5.4, z: -4.8..3.7` (side hinged glazed door at `x: -5.45, z: -0.6..0.5` + stair landing).
  - **Rear Pantry & Storage Wing:** `x: -9.4..9.4, z: -8.2..-4.8` (rear hinged pantry door + back alley door).
  - **Upstairs Lounge & Rooftop Terrace:** `y: 4.1m`, spanning `x: -9.0..9.0, z: -8.0..3.8`, reached via walkable patio staircase (`x: -8.4..-6.2, z: -4.2..2.8`).
- **Relocated Neighboring Shops & Vehicles (No Overlap):**
  - `shop_kirana` shifts outward to `centerX: -16.5, centerZ: -0.4`; `shop_dairy` shifts outward to `centerX: 16.5, centerZ: -0.4`; `shop_depot` sits at `centerX: 106.0, centerZ: 19.6` in Downtown East Plaza.
  - Parked flagship vehicles shift cleanly outside the veranda wings (`x: -10.8` scooter, `x: 10.8` cycle, `x: -11.5, z: 7.45` auto); `OPEN_WORLD_BOUNDS` becomes `x: -145..145, z: -115..125`.
  - **Kovai Canal & Arched Bridge:** Canal spans `x: 42..82`; the arched bridge spans `x: 40..84, z: 6.2..13.8` rising smoothly to `y = 1.1m` at center (`x = 62`). `openWorldAndVehicles.test.ts` coordinate checks will be updated to match these relocated coordinates.

### 2. Multi-Wing & 2nd-Floor Gameplay Scope (Resolved)
- All ground wings and the 2nd-floor terrace are physically open and explorable by the player from Day 1 once the morning shutter opens.
- `ShopNavMesh` expands horizontally across the ground floor (`minX: -9.2, maxX: 9.2`) with new `SIPPING_SPOTS` inside the East Dining Hall and West Patio so customers and employees (`Server`, `Cleaner`) actively walk into and service the new wings, while keeping core counter/queue paths unchanged.
- `PlacedEquipmentInstance` gains an optional `floorY?: number` (default `0`, `4.1` on rooftop terrace) so `ConstructionSystem` supports placing equipment in the wings and on the upstairs terrace without breaking existing save files or `SHOP_TIERS` progression rules.

### 3. Potato-PC Runtime Budgets & Character Rig Strategy (Resolved)
- **Potato Preset (`<= 180` draw calls, `<= 160,000` visible tris, `<= 1.0` DPR, `512x512` shadow map, `0` extra point lights, max `12` pedestrians, max `6` traffic vehicles):**
  - **All** characters (customers, staff, shop owners, drivers, ambient pedestrians) render with a lightweight **~600-triangle full-joint articulated human rig** (pelvis, torso, upper/lower legs, knees, feet, upper/lower arms, elbows, neck, head, outfits, aprons, held props) — **0 Mixamo GLBs downloaded or rendered**, keeping total visible character triangles under ~15k.
- **Balanced & High Presets:** Active shop customers, employees, shop owners, and nearest ambient pedestrians (`8` Balanced / `14` High) use the Mixamo GLBs animated with cached local bone transforms (`0` `updateMatrixWorld` calls per frame), while distant pedestrians seamlessly use the ~600-tri articulated rig.
- `OtherShopsSystem`'s 8 roaming residents are visually pooled inside the unified pedestrian renderer while preserving `getResidents()` data for tests.

### 4. District Exploration, 24-Hour Loop, Doors & Fleet (Resolved)
- **Open Exploration:** All 6 districts exist across the single `290m × 240m` city and are freely walkable/drivable from Day 1. Unlocking a district in `CityMapModal` unlocks its business market/kiosk branch (`CityWorldSystem` tests remain untouched) and spawns a **Chai Empire Express Kiosk** in that district.
- **24-Hour Cycle & Night Roam:** Normal shop shift still ends at `22:00` (`GameTimeManager` tests unchanged), PLUS an optional **"Explore Night City" / After-Hours Roam** mode (via shutter/clock) allows continuous gameplay past `22:00` through `05:30` under moonlight, stars, glowing windows, and streetlights until the player chooses **End Day / Sleep**.
- **Doors & New Venues:** Exterior East Dining and Back Alley doors stay locked until the main shutter opens (preserving `playerController.test.ts`). AI staff/customers auto-swing hinged doors open when passing through. `Kovai Books & Stationery` and `RS Puram Medicals` are detailed walk-in city buildings with clerks, glazed fronts, and interior props.
- **Fleet:** Both **Kovai Mini-Truck (`mini_truck`)** and **Kovai City Bus (`city_bus`)** are drivable in `DrivableVehicleSystem` and also appear in street traffic. Supply/delivery vehicles remain deterministic on road lanes so timed deliveries never stall.

---

## 4. Architecture & System Design

### 4.1 Asset Cleanup & Poly-Budget Hygiene
- **Delete:** `public/models/environment/city_map.glb`.
- **Update `src/engine/assetLoader.ts`:**
  - Remove `'city_map'` from `EnvironmentModelKey` and `MODEL_PATHS`, and remove `stone_atelier` from `preloadAll()` (keep only lightweight essential models preloaded: `tea_boiler`, `rupees`, `sugar_bowl`, `wafers`, `autorikshaw`, `scooter_vespa`, `cycle_bike`; lazy-load `fridge`/`lpg_cylinder` and character GLBs based on quality preset rather than loading 50+ MB of characters upfront on Potato PCs!).
  - Replace `pluta_table` (149k tris) and `stone_atelier` (753k tris) usages in `shopBuilder.ts` and `worldExpansionBuilder.ts` with custom low-poly PBR teak/iron/marble/stone architecture and furniture (`~120–450 tris` per table/chair set with crisp procedural/image textures).

### 4.2 Custom Open-World City Map (`src/core/cityMapLayout.ts` & `src/engine/openWorldCityBuilder.ts`)
Replace `src/engine/cityMapBuilder.ts` with an instant, zero-load-time procedural city engine spanning `x: -145..145, z: -115..125` (~290m × 240m walkable & drivable Kovai Nagar) divided into 6 themed districts plus the Kovai Canal:

1. **Road & Intersection Graph:**
   - **Kovai Grand Avenue (East–West Spine):** `z: 6.6..13.4` (`x: -140..140`), featuring asphalt texture, dashed lane lines, catenary curbs, storm-drain grates, and speed breakers near school/market zones.
   - **Cross-Streets & Avenues (North–South):**
     - West Market Rd (`x: -44`), Clock Tower Circle / Roundabout (`x: -44, z: 10`),
     - Chai Shop Main Junction (`x: -18` / `x: 22` crosswalks),
     - Canal West Promenade (`x: 34`),
     - **Kovai Canal Arch Bridge** (`x: 40..84, z: 6.2..13.8`, arched span peaking smoothly at `y = 1.1m` with sidewalks, stone balustrades, bridge lamps, and piers),
     - Downtown IT & Commercial Avenue (`x: 98`),
     - East Industrial Link (`x: 128`).
   - **Secondary Parallel Streets:** North Back Market Lane (`z: -36`), South College & Tiffin Boulevard (`z: 52`), linking all avenues into drivable city blocks so vehicles turn corners and loop naturally around blocks.
2. **Instant Analytic + Grid Spatial Index (`CitySpatialIndex`):**
   - Replaces heavy GLB triangle ray/loop baking with `< 2ms` deterministic spatial grid (`2m` cells) + analytic ground height function `getOpenWorldElevationAt(x, z)`:
     - Handles Chai Empire 1st floor (`y = 0`), veranda (`y = -0.015`), interior stairs (`y: 0 -> 4.1`), 2nd floor terrace (`y = 4.1`), bridge arch curve (`y = 0..1.1..0`), sidewalks (`y = 0.04`), roads (`y = -0.02`), and canal embankments.
     - Marks canal water zone (`x: 42..82`, excluding bridge deck) as blocked/water for walking and driving.
3. **Instanced Small-Scale City Details (`InstancedMesh` batches):**
   - Batch repeated props into single-draw-call `InstancedMesh` layers with distance visibility checks:
     - **Streetlights** (tapered pole + curved arm + lantern head + additive ground glow disc at night)
     - **Roadside Trees & Planters** (coconut palms with curved trunks, gulmohar/neem shade trees with multi-cluster canopies, brick tree guards)
     - **Street Furniture** (teak benches, municipal dustbins, concrete bollards, speed-limit/district signboards, traffic light gantries with live Red/Amber/Green emissive lenses, bus stop shelters with route maps, utility poles with catenary wires & junction boxes)
     - **Micro Props** (fire hydrants, manhole covers, roadside stone mileposts, flower stalls, bicycle racks, parked scooters/bicycles)
   - **District Landmarks:** Clock Tower at West Circle, College Arch Gate in South-West, Canal Boat Ghat with stone steps down to the water, IT Plaza glass atrium in East Downtown, and Industrial Cooling/Foundry yard.

### 4.3 Realistic Canal & Water System (`src/engine/waterSystem.ts`)
- **Canal Channel (`x: 42..82, z: -115..125`):** Sloped concrete/stone canal embankments, stepped bathing/boat ghat near `(39, 26)`, stone retaining walls, bridge piers with waterline wet bands.
- **Water Surface:**
  - *Balanced / High Preset:* Custom GLSL `ShaderMaterial` combining dual-scrolling procedural wave normals, depth-based teal-to-emerald absorption, Fresnel sky tint, sun specular sparkle, animated shoreline/pier foam bands, and rain ripple rings when `weather.rainIntensity > 0.2`.
  - *Potato Preset:* Lightweight scrolling UV-offset `MeshStandardMaterial` (no expensive fragment derivatives or multi-octave noise) so water still flows and sparkles at near-zero GPU cost.
- **Waterside Small Modeling:** Instanced shoreline reeds/cattails, moored painted wooden rowboat bobbing gently on waves, stone bollards with mooring rope, and subtle ambient water sound when near the canal.

### 4.4 Big Realistic Chai Empire Flagship Building (`src/engine/shopBuilder.ts`)
Expand the Chai Empire building (`x: -9.4..9.4, z: -8.2..7.0`, 2 stories tall, ~8.2m to rooftop parapet) while keeping all existing interactive stations and NavMesh waypoints valid:

1. **Architecture, Doors & Glazed Windows:**
   - **Walls:** Exterior Coimbatore lime-plaster with terracotta dado base, teakwood wainscoting indoors, tiled kitchen backsplash, and upper-story colonnade parapet.
   - **Doors:**
     - Center wide **Corrugated Steel Rolling Shutter** (`x: -2.0..2.0, z: 3.7`, existing day-start mechanic preserved).
     - **East Dining Glass-and-Teak Double Entry Door** (`x: 6.4..7.8, z: 3.7`) — interactive hinged door (`[E]` to open/close, updates door collider in real time!).
     - **West Side Patio Hinged Door** (`x: -5.45, z: -0.6..0.5`) — interactive hinged door leading out to the shaded garden patio & stairs.
     - **Rear Pantry Hinged Service Door** (`x: -1.4..-0.3, z: -4.85`) and **Back Alley Exit Door** (`x: -1.4..-0.3, z: -8.2`).
     - **Upstairs Lounge Hinged Door** (`y = 4.1m`, opening from stair landing onto the rooftop terrace).
   - **Windows:**
     - Large **multi-pane glazed storefront windows** along front dining bay (`x: 5.5..8.8`), west veranda (`x: -4.8..-2.4` and `x: 2.4..4.8`), east side wall (`x: 9.4`), upstairs lounge, and rear prep wall—built with recessed wall openings (true holes, not stickers!), teak frames, mullions, granite sills, brass latches, and translucent reflective glass panes (`opacity: 0.28`, `depthWrite: false`) so players can see traffic/pedestrians right through them.
2. **Complete Real-Life Interiors (Ground & Upper Floors):**
   - **Core Brewing & Counter Bay (Preserved + Upgraded):** Existing Samovar, Gas Stove + LPG Cylinder + hose, Marble Counter, Dairy Fridge, Cold Drink Fridge, Spice Cabinet, Khata Cash Desk, Menu Chalkboard, Analog Clock, Snack Strip, Rinse Basin — plus **new small realistic details**: illuminated glass snack display counter (samosas, masala vada, puffs, bun maska), stainless exhaust chimney hood above the stove with grease filter, wall-mounted spice rack with labeled glass jars, paper cup dispenser sleeve, stainless dustbin, wall-mounted brass Ganesha/Vilakku shelf, and framed shop license/hygiene certificate.
   - **East Dining Hall (`x: 5.4..9.4`):** 4 low-poly teak tables with cushioned chairs, table condiment caddies (sugar pot, tissue box, brass tumbler set), wall-mounted split AC unit, 2 brass ceiling fans, framed Coimbatore heritage posters, warm wall sconce lamps, and decorative potted indoor plants.
   - **West Covered Patio (`x: -9.4..-5.4`):** Outdoor stone paving, wooden slat pergola roof, 2 outdoor cafe booths, handwash sink corner with mirror & towel rod, newspaper stand, terracotta planters, and staircase start.
   - **Rear Pantry & Storage Room (`z: -8.2..-4.8`):** Steel racking shelves loaded with bulk Assam tea gunny sacks, milk crates, sugar bags, cooking oil tins, extra clay kulhad boxes, 20L Siruvani water dispenser with tap, mop bucket & broom stand, staff coat/apron hooks, and electrical breaker box.
   - **Upstairs Lounge & Open Rooftop Terrace (`y: 4.1m`):** Walkable flight of stairs (`14` treads + brass handrail) leading to a covered upper tea lounge (sofa booth, low coffee table, bookcase, glazed panoramic windows) opening onto an open-air rooftop terrace (string festoon bulbs, 3 terrace dining sets, railing overlooking Kovai Grand Avenue & Canal, rooftop overhead Sintex-style water tank & AC outdoor condenser units, and grand illuminated `"CHAI EMPIRE"` roof signboard).
3. **Construction Bounds & NavMesh Sync:**
   - Update `SHOP_TIERS` bounds cleanly (or add wing-safe validation while preserving `roadside_stall`–`chai_empire` test assertions) and keep `DEFAULT_SHOP_NAV_OBSTACLES` aligned with the core bay walls/openings so customer/employee pathfinding continues working seamlessly.

### 4.5 Enterable City Buildings & Proximity Streaming (`src/engine/cityBuildingsBuilder.ts` + `src/engine/otherShopsBuilder.ts`)
- **7 Enterable Key City Venues** placed along Kovai Grand Avenue, Cross Streets, and Downtown Plaza:
  1. `shop_kirana` (Kovai Mandi Spice & Kirana) — upgraded with glazed display windows, hinged entry door, grain sacks, hanging banana/snack strips, weighing scale.
  2. `shop_dairy` (Nilgiri Dairy & Bakery Corner) — bakery display glass case, milk crates, commercial chiller, ceiling fan, glazed front.
  3. `shop_rival` (Bazaar Corner Samovar) — full competitor tea stall with samovar, bench, menu board, awning.
  4. `shop_tiffin` (RS Puram Tiffin & Snacks) — steaming idli/vada counter, steel dining tables, wall menu, water cooler.
  5. `shop_depot` (City Center Wholesale Depot in Downtown East) — warehouse shelving, pallet stacks, loading bay shutter, desk.
  6. **Kovai Books & Stationery** (College District corner) — bookshelves, study counter, lamp, glazed corner windows.
  7. **RS Puram Medicals / Corner Mart** (West Circle) — glass medicine counter, backlit signage, shelving racks, customer chairs.
- **Proximity Streaming:** Each enterable building's exterior shell + glazed windows + door are batched/always visible, while its detailed small interior prop group activates automatically when `distanceToPlayer < proximityThreshold` (`24m` Potato, `38m` Balanced, `55m` High).
- **Surrounding City Blocks:** Multi-story shops, apartments, college campus building, and downtown glass office towers built with shared instanced architectural kits (plinths, plastered walls, recessed glazed windows that glow warmly at dusk/night, doors, awnings, balconies, rooftop water tanks/parapets).

### 4.6 Intelligent AI Pedestrians & Full-Body Human Rig (`src/core/ambientPedestrians.ts`, `src/engine/ambientPedestrianBuilder.ts`, `src/engine/assetLoader.ts`)
1. **Fix Existing Compile Bug:** Replace `visual.lodLevel` with `p.lodLevel` in `ambientPedestrianBuilder.ts` lines 425–430 and apply real ground elevation `p.y` (`getOpenWorldElevationAt(p.x, p.z)`) to `visual.root.position.y`.
2. **Zero-Overhead Full-Body Rig Animation (`animateRealCharacter`):**
   - Pre-cache each bone's rest-space local forward/up axes at `instantiateCharacter()` creation time so `animateRealCharacter()` **never** calls `inst.root.updateMatrixWorld(true)` during the render loop!
   - Animate **full body joints**:
     - `hips`: vertical walk bob + subtle pelvic sway/roll
     - `spine`: counter-twist during stride + relaxed idle breathing
     - `leftUpLeg` / `rightUpLeg`: forward/back thigh swing
     - `leftLeg` / `rightLeg`: natural **knee flexion** (`0` to `~0.85 rad`) during swing-through and soft landing bend
     - `leftFoot` / `rightFoot`: **ankle pitch** (heel strike & toe push-off)
     - `leftArm` / `rightArm` & `leftForeArm` / `rightForeArm`: natural elbow bend, swinging opposite legs, or holding shopping bag / checking phone during idle
     - `head`: subtle look left/right before crossing street, glancing at shops or oncoming vehicles
3. **Articulated Low-Poly Human Rig (for Potato Preset & Mid-Distance LOD):**
   - Upgrade the procedural fallback rig in `ambientPedestrianBuilder.ts` into a clean **multi-jointed human rig** (`pelvis`, `torso`, `upper/lower legs with knee pivots`, `feet`, `upper/lower arms with elbow pivots`, `neck`, `head`) sharing geometries across all pedestrians (~450 tris total, 0 `updateMatrixWorld` calls).
   - Quality preset controls hero Mixamo GLB vs. articulated low-poly rig cutoff (`0` ambient GLBs on Potato or max `4` closest; `8` on Balanced; `14` on High).
4. **Intelligent Pathfinding & Street Awareness:**
   - Replace the 53-waypoint stub with a city-wide `CityPedestrianGraph` covering sidewalks on all avenues, canal bridge footpaths, plazas, bus stops, and building entrances.
   - **Crosswalk & Traffic Yielding:** At crosswalk nodes, pedestrians pause at the curb, query the intersection signal state and oncoming traffic vehicles within `12m`, wait safely until clear/green, look both ways, and cross.
   - **Crowd Separation & Obstacle Avoidance:** Lightweight pairwise separation + building/water collision guard (`setSpatialIndex` actually wired!).
   - **Vehicle Horn / Proximity Reaction:** Pressing horn (`KeyX` while driving) or driving close (`< 4.5m` at speed) triggers `triggerFleeAt()`, making nearby pedestrians look toward the vehicle and briskly step sideways onto the nearest curb.

### 4.7 Smart Multi-Type Vehicles & Road Traffic (`src/core/vehicles.ts`, `src/engine/vehicleBuilder.ts`)
- **Road Graph & Intersection AI:**
  - Upgrade NPC traffic vehicles from 5 straight-line oscillating entities to a connected city lane network with right-hand/left-hand Indian left-side driving lanes (`+X` on South lane `z = 11.4`, `-X` on North lane `z = 8.4`, looping across North/South avenues and West Circle!).
  - Traffic vehicles obey **intersection traffic lights**, brake smoothly when approaching another vehicle or crossing pedestrian ahead, and turn corners smoothly around city blocks.
- **Vehicle Fleet Variety & Modeling:**
  - Keep existing drivable `autorikshaw`, `scooter_vespa`, and `cycle_bike` GLBs, plus add a custom low-poly **Kovai Mini-Truck / Goods Carrier** (`cargo_van`) and **City Bus** (NPC traffic or drivable!).
  - Add working **emissive headlights + night beam cones**, **brake tail-lights** (bright red when braking/stopped), wheel rotation animations on custom/composite wheels, and horn action (`KeyX` while driving) with audio + pedestrian reaction.

### 4.8 Fixed Shadows, 24-Hour Cycle & Lighting (`src/engine/ChaiShopEngine.ts`, `src/core/realismSim.ts`)
1. **Shadow Swimming & Clipping Fix:**
   - Snap `sunLight` position and `sunLight.target` in shadow-map texel increments (`texelSize = (frustumSpan * 2) / shadowMapSize`) instead of coarse `2m` steps.
   - Keep `sunElevationDeg >= 12°` for daytime shadow casting (smoothly crossfade directional sun intensity to `0` at horizon, then transition to cool moonlight key directional light at night!) without clamping `z` azimuth artificially.
   - Calibrate `shadow.bias = -0.0005` and `shadow.normalBias = 0.025`, and toggle `castShadow` only on structural exteriors/props within active shadow radius.
2. **24-Hour Sky, Sun, Moon & Stars:**
   - Extend `computeAtmosphericSkyParams` across the full 24-hour clock (Dawn `5:30–7:30`, Crisp Day `8:00–16:00`, Golden Hour `16:30–18:30`, Dusk `18:30–19:30`, Moonlit Night `19:30–5:30`), adding a subtle twinkling starfield dome (`Points` mesh fading in at dusk) and moonlit bluish ambient fill so night gameplay stays atmospheric yet clearly readable.
3. **Balanced Indoor & Night Street Lighting:**
   - Inside Chai Empire: calibrated warm pendant point lights (2 in core hall on Balanced/High, emissive ceiling light panels + warm ambient bounce in dining/upper rooms) + interior `hemisphere` warmth so walls/counters look natural, never washed out white or pitch-dark.
   - Streetlights & Vehicles at Night: emissive lamp heads + translucent warm additive light-pool discs on the pavement below + up to `2` (Balanced) or `4` (High) pooled `PointLight`s dynamically reassigned to the closest active streetlamps/headlights near the player (`0` dynamic street point lights on Potato preset).

### 4.9 Quality Settings & Potato-PC Controls (`src/core/qualitySettings.ts`, `src/components/GameHud.tsx`, `src/components/GameModals.tsx`)
- Persist a `GraphicsQualityPreset` (`'auto' | 'potato' | 'balanced' | 'high'`) in `localStorage` and expose a quick selector inside the Pause Menu & top HUD utility strip.
- `'auto'` inspects WebGL renderer string (software GL / Intel UHD / Apple/mobile GPU / low `hardwareConcurrency`) and smoothly picks `potato` on weak hardware (`detectSoftwareWebGL()` or `<= 4` logical cores) or `balanced` otherwise.
- Live switching updates `renderer.setPixelRatio`, shadow map toggle/size, fog/far clip distance, pedestrian/vehicle caps, water shader detail, and proximity interior streaming radius with **no page reload required**.

---

## 5. Call Decisions Settled by Author

The following design choices are settled cleanly within the existing architecture:
- **Left-hand Indian traffic convention:** Preserves the existing `src/core/vehicles.ts` left-hand lane convention (`+X` East on North lane `z ~ 8.45`, `-X` West on South lane `z ~ 11.45`, and corresponding left-hand lanes on North–South avenues).
- **Vehicle Horn Keybind:** Bound to `KeyX` while driving (avoiding conflicts with existing `E/F/R/G/B/T/C/V/O/N/U/H/Z/Q/P` bindings), plus a HUD button on touch/mobile.
- **Quality Preset Default:** `'auto'` defaults to `'potato'` on software WebGL or low-core (`<= 4` threads) devices and `'balanced'` on standard hardware, with instant manual toggle to `'potato' | 'balanced' | 'high'` in Pause/HUD.
- **Chai Empire Expansion Layout:** Core service room stays anchored at `x: -5.4..5.4, z: -4.8..3.7` to preserve core simulation coordinates and tests, while East Dining (`+X`), West Patio & Stairs (`-X`), Rear Pantry (`-Z`), and Upstairs Rooftop Terrace (`+Y`) expand outward seamlessly.
- **Traffic & Delivery Separation:** `SupplyChainSystem` delivery autos and `OnlineDeliverySystem` KovaiBite riders continue on deterministic road-lane paths so timed deliveries never stall on red lights, while `DrivableVehicleSystem` NPC traffic pauses/yields cleanly around player-parked vehicles and pedestrians.

---

## 6. High-Level File Map (What Changes)

| Area | Files Removed / Modified / Created |
|------|------------------------------------|
| Legacy Map Removal | **Delete** `public/models/environment/city_map.glb`; replace `src/engine/cityMapBuilder.ts` |
| Quality & Settings | **Create** `src/core/qualitySettings.ts`; wire into `ChaiShopEngine.ts`, `GameModals.tsx`, `App.tsx` |
| Open-World City & Water | **Create** `src/core/cityMapLayout.ts`, `src/engine/openWorldCityBuilder.ts`, `src/engine/waterSystem.ts`, `src/engine/cityBuildingsBuilder.ts` |
| Chai Empire Flagship | **Extend** `src/engine/shopBuilder.ts` (multi-wing + 2nd floor + stairs + doors + glazed windows + full props), `src/core/interaction.ts` (building doors), `src/core/playerController.ts` (stair/2nd floor/bridge elevation + dynamic building doors) |
| Neighbor / City Venues | **Extend** `src/core/otherShops.ts`, `src/engine/otherShopsBuilder.ts` (7 enterable venues + proximity streaming) |
| Pedestrians & Rigging | **Fix/Extend** `src/engine/assetLoader.ts` (fast local bone animation, lazy loading), `src/core/ambientPedestrians.ts` (city graph, crosswalk/traffic AI), `src/engine/ambientPedestrianBuilder.ts` (fix TS bug, articulated low-poly rig, groundY) |
| Vehicles & Traffic AI | **Extend** `src/core/vehicles.ts` (city intersection graph, signals, yielding, cargo van), `src/engine/vehicleBuilder.ts` (headlights/taillights, wheels, cargo van) |
| Lighting, Shadows & Sky | **Extend** `src/engine/ChaiShopEngine.ts`, `src/core/realismSim.ts`, `src/engine/worldExpansionBuilder.ts` (texel-snapped shadows, 24h cycle, stars/moon, pooled street lights) |
| Tests & Verification | **Update/Add** unit tests in `src/core/*.test.ts` + live Playwright/browser verification across Quality Presets |

# Chai Empire Open World - Enhancement Plan

## Current State Analysis (Excellent Foundation)

The project already has:
- ✅ Massive 62MB `city_map.glb` open world with baked spatial collision index
- ✅ First-person player with 360° mouse/touch look, wall-sliding collision
- ✅ Drivable vehicles (auto, scooter, cycle) with real GLBs + seated driver rigs
- ✅ 11 rigged Indian character GLBs with procedural bone animation
- ✅ Detailed Chai Shop interior (stove, fridge, counter, shutter, fan, lamps, veranda)
- ✅ 6 districts, weather, day/night, atmospheric sky, Kovai Canal Bridge
- ✅ Full simulation: cooking, customers, employees, supply chain, delivery, reputation

---

## Enhancement Priorities

### 1. Ambient City Pedestrians (High Impact)
**Gap**: Only shop customers exist. City streets feel empty.
**Solution**: Add `AmbientPedestrianSystem` with:
- Pooled rigged characters walking on sidewalks/crosswalks
- Navigation mesh or waypoint paths along city_map roads
- Varied behaviors: walking, waiting, phone-checking, shopping bags
- LOD: full rig near player, billboard sprites at distance
- Day/night density variation

### 2. NPC Traffic System (High Impact)
**Gap**: Only player-driven vehicles. Roads feel dead.
**Solution**: Add `TrafficAISystem` with:
- Waypoint-based routes on major roads (bridge, avenues)
- Vehicle pooling: auto, scooter, cycle, maybe truck/bus
- Traffic light / intersection logic (simple state machine)
- Pedestrian crossing awareness
- Parked vehicles on streets

### 3. Enterable Building Interiors (High Impact)
**Gap**: `city_map.glb` buildings are exterior shells only.
**Solution**: 
- **Procedural Interior Generator** for common shop types (tea kadai, bakery, textile, pharmacy, etc.)
- **Portal System**: Door triggers → load interior scene (async, streaming)
- **Interior Templates**: 5-6 modular layouts with props from asset library
- **NPC Staff/Customers** inside interiors
- **Seamless transition** (no loading screen) using portal rendering

### 4. Enhanced Environment Details (Medium Impact)
**Gap**: City feels sterile beyond major structures.
**Add**:
- Street lamps with night emissive + light sources
- Bus stops with benches, timetable boards, shelter
- Trash cans, newspaper stands, chai tapri carts
- Road markings, crosswalks, speed breakers
- Water enhancements: animated shader, reflections, ripple particles
- Overhead wires, transformers, poles (authentic Indian streetscape)
- Foliage: trees, hedges, potted plants on verandas

### 5. Water System Enhancement (Medium Impact)
**Current**: Basic water material in city_map, spatial index marks water cells.
**Enhance**:
- Custom water shader with: Fresnel, foam, caustics, flow map
- River/riverbank interaction: wet sand, reeds, fishing spots
- Bridge reflection probes for real-time reflections
- Rain interaction: ripple instanced mesh

### 6. Pedestrian & Vehicle Interaction Polish (Medium Impact)
- Player vehicle honk → pedestrians react (jump back, look)
- Pedestrian crossing behavior at intersections
- Vehicle yield to pedestrian logic
- Ambient chatter audio (spatial, varied)

---

## Implementation Order

| Phase | Feature | Files to Create/Modify | Est. Effort |
|-------|---------|------------------------|-------------|
| 1 | Ambient Pedestrian System | `src/core/ambientPedestrians.ts`, `src/engine/ambientPedestrianBuilder.ts` | 2-3 days |
| 2 | NPC Traffic System | `src/core/trafficAI.ts`, extend `vehicleBuilder.ts` | 2-3 days |
| 3 | Building Interior Portal System | `src/core/buildingInteriors.ts`, `src/engine/interiorBuilder.ts` | 3-4 days |
| 4 | Environment Detail Layer | `src/engine/environmentDetails.ts` | 2 days |
| 5 | Water Shader Enhancement | `src/engine/waterSystem.ts`, shader code | 1-2 days |
| 6 | Integration & Polish | Update `ChaiShopEngine`, `App`, HUD | 1-2 days |

---

## Technical Approach

### Ambient Pedestrians
```typescript
// Core system manages spawning, despawning, path following
class AmbientPedestrianSystem {
  // Waypoint graph baked from city_map road/sidewalk geometry
  // Pooled rigs from RealAssetLibrary (reuse character GLBs)
  // State: walking | waiting | idle | crossing | fleeing
  // LOD: full skeleton < 30m, billboard > 50m
}
```

### Traffic AI
```typescript
// Waypoint routes along major roads
class TrafficAISystem {
  // Vehicle pool: auto, scooter, cycle, (future: truck, bus)
  // Simple intersection controller (timer-based)
  // Collision avoidance vs player + other NPCs
  // Parked vehicle spots on street sides
}
```

### Building Interiors
```typescript
// Portal-based seamless entry
class BuildingInteriorSystem {
  // Door portals in city_map (marked by naming convention or JSON)
  // On trigger: async load interior GLB or generate procedural
  // Render interior to offscreen texture or second camera
  // Swap player camera to interior view
  // NPCs inside have own micro-simulation
}
```

### Water Shader
```glsl
// Custom Three.js ShaderMaterial
// Uniforms: time, sun direction, view, flow map, foam texture
// Features: Fresnel, specular, foam at edges, caustics on ground, depth-based color
```

---

## Asset Requirements (Check Existing)

| Asset Type | Status | Notes |
|------------|--------|-------|
| Rigged pedestrians | ✅ 11 models in `/public/models/characters/` | Reuse existing |
| Vehicles | ✅ 3 drivable + Harley in assets | Add truck/bus if needed |
| Props for interiors | ✅ Many in `/public/models/props/` | Fridge, tables, shelves, etc. |
| Street furniture | ❌ Need: lamps, benches, bins, signs | Create procedural or source GLBs |
| Water textures | ✅ Normal maps in `/public/models/textures/` | Use existing |
| Building interior models | ❌ Need templates | Generate procedurally from existing props |

---

## Success Metrics

- [ ] City streets feel alive with 50-100 ambient pedestrians
- [ ] Traffic flows naturally on bridge & main roads
- [ ] Player can enter 5+ building types with unique interiors
- [ ] Water looks realistic with animation, reflections, foam
- [ ] Night lighting: street lamps, building windows, vehicle lights
- [ ] 60 FPS maintained on mid-range GPU (RTX 3060 / M1 Pro)
- [ ] Zero memory leaks over 30+ minute sessions

---

## Next Steps

1. **Approve this plan** → I'll start with Phase 1 (Ambient Pedestrians)
2. **Adjust priorities** → Tell me what matters most
3. **Run current build** → Visit `http://localhost:3000/` to experience baseline
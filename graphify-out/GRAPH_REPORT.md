# Graph Report - MMORPGG  (2026-12-27)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 210 nodes · 422 edges · 10 communities
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 15 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `badeb753`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9

## God Nodes (most connected - your core abstractions)
1. `start()` - 19 edges
2. `three` - 15 edges
3. `compilerOptions` - 15 edges
4. `GameSession` - 14 edges
5. `loadRegion()` - 14 edges
6. `NavigationMap` - 12 edges
7. `Hud` - 10 edges
8. `grain()` - 10 edges
9. `PositionXZ` - 9 edges
10. `vegetation()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `convertPlan()` --calls--> `loadRegion()`  [EXTRACTED]
  tools/blueprint.ts → src/world/region.ts
- `start()` --calls--> `WorldRenderer`  [EXTRACTED]
  src/main.ts → src/rendering/world-renderer.ts
- `start()` --calls--> `GameSession`  [EXTRACTED]
  src/main.ts → src/simulation/game-session.ts
- `GameSession` --references--> `NavigationMap`  [EXTRACTED]
  src/simulation/game-session.ts → src/simulation/navigation.ts
- `loadRegion()` --calls--> `NavigationMap`  [EXTRACTED]
  src/world/region.ts → src/simulation/navigation.ts

## Import Cycles
- None detected.

## Communities (10 total, 0 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.10
Nodes (22): three, ContactMap, files, populate(), add(), Occlusion, roofRepeats(), tileRoof() (+14 more)

### Community 1 - "Community 1"
Cohesion: 0.12
Nodes (12): Keyboard, start(), frame(), refreshFocus(), setActive(), updatePosition(), CAMERA_AZIMUTH, coordinateFormat (+4 more)

### Community 2 - "Community 2"
Cohesion: 0.10
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 3 - "Community 3"
Cohesion: 0.19
Nodes (9): movementKeys, toWorldDirection(), DirectionXZ, STEP_SECONDS, field, noDirection, field, idle (+1 more)

### Community 4 - "Community 4"
Cohesion: 0.18
Nodes (11): Block, Cell, constrain(), distance(), insideInterval(), NavigationMap, ObstacleFootprint, partition() (+3 more)

### Community 5 - "Community 5"
Cohesion: 0.20
Nodes (10): hasText(), loadRegion(), requireValue(), plan(), convertPlan(), palette, convert(), download() (+2 more)

### Community 6 - "Community 6"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess, noUnusedLocals (+8 more)

### Community 7 - "Community 7"
Cohesion: 0.17
Nodes (4): WorldRenderer, GameSession, PositionXZ, Region

### Community 8 - "Community 8"
Cohesion: 0.17
Nodes (9): corrections, hips, idle, legs, mapping, pelvis, rest, rig() (+1 more)

### Community 9 - "Community 9"
Cohesion: 0.22
Nodes (5): createAvatar(), load(), createProceduralAvatar(), loadAnimatedAvatar(), Triple

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 0` to `Community 2`, `Community 8`, `Community 9`?**
  _High betweenness centrality (0.273) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `start()` (e.g. with `changeZoom()` and `frame()`) actually correct?**
  _`start()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.09929078014184398 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 1` to `Community 5`, `Community 7`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.12 - nodes in this community are weakly interconnected._
- **Why does `loadRegion()` connect `Community 5` to `Community 0`, `Community 1`, `Community 3`, `Community 4`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.09782608695652174 - nodes in this community are weakly interconnected._
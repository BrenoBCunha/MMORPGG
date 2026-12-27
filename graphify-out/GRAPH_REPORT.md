# Graph Report - MMORPGG  (2026-12-27)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 191 nodes · 378 edges · 9 communities
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 13 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `93a45adf`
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

## God Nodes (most connected - your core abstractions)
1. `start()` - 19 edges
2. `compilerOptions` - 15 edges
3. `GameSession` - 14 edges
4. `loadRegion()` - 13 edges
5. `NavigationMap` - 12 edges
6. `three` - 11 edges
7. `Hud` - 10 edges
8. `PositionXZ` - 9 edges
9. `WorldRenderer` - 8 edges
10. `RegionObject` - 8 edges

## Surprising Connections (you probably didn't know these)
- `convertPlan()` --calls--> `loadRegion()`  [EXTRACTED]
  tools/blueprint.ts → src/world/region.ts
- `start()` --calls--> `WorldRenderer`  [EXTRACTED]
  src/main.ts → src/rendering/world-renderer.ts
- `start()` --calls--> `GameSession`  [EXTRACTED]
  src/main.ts → src/simulation/game-session.ts
- `loadRegion()` --calls--> `NavigationMap`  [EXTRACTED]
  src/world/region.ts → src/simulation/navigation.ts
- `grain()` --calls--> `randomSequence()`  [EXTRACTED]
  src/rendering/terrain.ts → src/world/forest.ts

## Import Cycles
- None detected.

## Communities (9 total, 0 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.12
Nodes (14): GameSession, Block, Cell, constrain(), distance(), insideInterval(), NavigationMap, ObstacleFootprint (+6 more)

### Community 1 - "Community 1"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 2 - "Community 2"
Cohesion: 0.17
Nodes (10): three, files, populate(), Occlusion, grain(), terrainMesh(), WorldRenderer, PlayerSnapshot (+2 more)

### Community 3 - "Community 3"
Cohesion: 0.13
Nodes (12): Keyboard, start(), frame(), refreshFocus(), setActive(), updatePosition(), CAMERA_AZIMUTH, coordinateFormat (+4 more)

### Community 4 - "Community 4"
Cohesion: 0.17
Nodes (9): movementKeys, toWorldDirection(), DirectionXZ, STEP_SECONDS, field, noDirection, field, idle (+1 more)

### Community 5 - "Community 5"
Cohesion: 0.13
Nodes (12): canopy(), pines, Plant, vegetation(), Forest, forestTrees(), randomSequence(), hasText() (+4 more)

### Community 6 - "Community 6"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess, noUnusedLocals (+8 more)

### Community 7 - "Community 7"
Cohesion: 0.27
Nodes (7): plan(), convertPlan(), palette, convert(), download(), labels, drawPilot()

### Community 8 - "Community 8"
Cohesion: 0.22
Nodes (5): createAvatar(), load(), createProceduralAvatar(), loadAnimatedAvatar(), Triple

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 2` to `Community 1`, `Community 5`, `Community 8`?**
  _High betweenness centrality (0.227) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `start()` (e.g. with `changeZoom()` and `frame()`) actually correct?**
  _`start()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.1164021164021164 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 3` to `Community 0`, `Community 2`, `Community 5`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.08923076923076922 - nodes in this community are weakly interconnected._
- **Why does `NavigationMap` connect `Community 0` to `Community 4`, `Community 5`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.12666666666666668 - nodes in this community are weakly interconnected._
# Graph Report - MMORPGG  (2026-12-27)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 159 nodes · 300 edges · 8 communities
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e36e946a`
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

## God Nodes (most connected - your core abstractions)
1. `start()` - 19 edges
2. `compilerOptions` - 15 edges
3. `GameSession` - 14 edges
4. `NavigationMap` - 12 edges
5. `loadRegion()` - 12 edges
6. `Hud` - 10 edges
7. `PositionXZ` - 9 edges
8. `WorldRenderer` - 8 edges
9. `three` - 8 edges
10. `Keyboard` - 6 edges

## Surprising Connections (you probably didn't know these)
- `convertPlan()` --calls--> `loadRegion()`  [EXTRACTED]
  tools/blueprint.ts → src/world/region.ts
- `start()` --calls--> `WorldRenderer`  [EXTRACTED]
  src/main.ts → src/rendering/world-renderer.ts
- `start()` --calls--> `GameSession`  [EXTRACTED]
  src/main.ts → src/simulation/game-session.ts
- `start()` --calls--> `Keyboard`  [EXTRACTED]
  src/main.ts → src/input/keyboard.ts
- `start()` --calls--> `loadRegion()`  [EXTRACTED]
  src/main.ts → src/world/region.ts

## Import Cycles
- None detected.

## Communities (8 total, 0 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.13
Nodes (11): Keyboard, movementKeys, toWorldDirection(), CAMERA_AZIMUTH, DirectionXZ, STEP_SECONDS, field, noDirection (+3 more)

### Community 1 - "Community 1"
Cohesion: 0.13
Nodes (13): GameSession, Block, insideInterval(), NavigationMap, ObstacleFootprint, PositionXZ, RouteNode, hasText() (+5 more)

### Community 2 - "Community 2"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 3 - "Community 3"
Cohesion: 0.17
Nodes (9): three, createAvatar(), load(), createProceduralAvatar(), loadAnimatedAvatar(), Triple, files, populate() (+1 more)

### Community 4 - "Community 4"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess, noUnusedLocals (+8 more)

### Community 5 - "Community 5"
Cohesion: 0.22
Nodes (7): start(), frame(), refreshFocus(), setActive(), updatePosition(), Hud, nearbyExit()

### Community 6 - "Community 6"
Cohesion: 0.18
Nodes (6): WorldRenderer, PlayerSnapshot, coordinateFormat, element(), formatCoordinate(), RegionData

### Community 7 - "Community 7"
Cohesion: 0.30
Nodes (7): plan(), convertPlan(), palette, convert(), download(), labels, drawPilot()

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 3` to `Community 2`, `Community 6`?**
  _High betweenness centrality (0.250) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `start()` (e.g. with `changeZoom()` and `frame()`) actually correct?**
  _`start()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 5` to `Community 0`, `Community 1`, `Community 6`?**
  _High betweenness centrality (0.106) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.13105413105413105 - nodes in this community are weakly interconnected._
- **Why does `GameSession` connect `Community 1` to `Community 0`, `Community 5`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.08923076923076922 - nodes in this community are weakly interconnected._
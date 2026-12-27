# Graph Report - game  (2026-12-26)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 158 nodes · 299 edges · 9 communities
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `df4428d5`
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
- `GameSession` --references--> `NavigationMap`  [EXTRACTED]
  src/simulation/game-session.ts → src/simulation/navigation.ts
- `start()` --calls--> `Keyboard`  [EXTRACTED]
  src/main.ts → src/input/keyboard.ts

## Import Cycles
- None detected.

## Communities (9 total, 0 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.12
Nodes (12): three, createAvatar(), load(), createProceduralAvatar(), loadAnimatedAvatar(), Triple, files, populate() (+4 more)

### Community 1 - "Community 1"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 2 - "Community 2"
Cohesion: 0.13
Nodes (11): start(), frame(), refreshFocus(), setActive(), updatePosition(), CAMERA_AZIMUTH, coordinateFormat, element() (+3 more)

### Community 3 - "Community 3"
Cohesion: 0.19
Nodes (10): Block, insideInterval(), NavigationMap, ObstacleFootprint, RouteNode, hasText(), loadRegion(), RegionExit (+2 more)

### Community 4 - "Community 4"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess, noUnusedLocals (+8 more)

### Community 5 - "Community 5"
Cohesion: 0.25
Nodes (6): STEP_SECONDS, field, noDirection, field, idle, wall

### Community 6 - "Community 6"
Cohesion: 0.30
Nodes (7): plan(), convertPlan(), palette, convert(), download(), labels, drawPilot()

### Community 7 - "Community 7"
Cohesion: 0.27
Nodes (3): GameSession, PositionXZ, Region

### Community 8 - "Community 8"
Cohesion: 0.33
Nodes (4): Keyboard, movementKeys, toWorldDirection(), DirectionXZ

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 0` to `Community 1`?**
  _High betweenness centrality (0.244) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `start()` (e.g. with `changeZoom()` and `frame()`) actually correct?**
  _`start()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.1225071225071225 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 2` to `Community 0`, `Community 3`, `Community 7`, `Community 8`?**
  _High betweenness centrality (0.106) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.09333333333333334 - nodes in this community are weakly interconnected._
- **Why does `GameSession` connect `Community 7` to `Community 2`, `Community 3`, `Community 5`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.13043478260869565 - nodes in this community are weakly interconnected._
# Graph Report - MMORPGG  (2026-12-26)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 162 nodes · 303 edges · 8 communities
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6627e316`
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
- `loadRegion()` --calls--> `NavigationMap`  [EXTRACTED]
  src/world/region.ts → src/simulation/navigation.ts

## Import Cycles
- None detected.

## Communities (8 total, 0 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.09
Nodes (17): dependencies, three@0.187.0, three, createAvatar(), load(), createProceduralAvatar(), loadAnimatedAvatar(), Triple (+9 more)

### Community 1 - "Community 1"
Cohesion: 0.13
Nodes (13): Keyboard, movementKeys, toWorldDirection(), CAMERA_AZIMUTH, DirectionXZ, STEP_SECONDS, coordinateFormat, element() (+5 more)

### Community 2 - "Community 2"
Cohesion: 0.10
Nodes (21): devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines, node, name (+13 more)

### Community 3 - "Community 3"
Cohesion: 0.19
Nodes (5): GameSession, insideInterval(), NavigationMap, PositionXZ, Region

### Community 4 - "Community 4"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess, noUnusedLocals (+8 more)

### Community 5 - "Community 5"
Cohesion: 0.24
Nodes (10): hasText(), loadRegion(), requireValue(), plan(), convertPlan(), palette, convert(), download() (+2 more)

### Community 6 - "Community 6"
Cohesion: 0.22
Nodes (7): start(), frame(), refreshFocus(), setActive(), updatePosition(), Hud, nearbyExit()

### Community 7 - "Community 7"
Cohesion: 0.24
Nodes (3): WorldRenderer, PlayerSnapshot, formatCoordinate()

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 0` to `Community 2`, `Community 7`?**
  _High betweenness centrality (0.248) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `start()` (e.g. with `changeZoom()` and `frame()`) actually correct?**
  _`start()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 6` to `Community 1`, `Community 3`, `Community 5`, `Community 7`?**
  _High betweenness centrality (0.103) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.12701612903225806 - nodes in this community are weakly interconnected._
- **Why does `GameSession` connect `Community 3` to `Community 1`, `Community 6`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.09782608695652174 - nodes in this community are weakly interconnected._
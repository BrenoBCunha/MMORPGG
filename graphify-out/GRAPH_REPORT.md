# Graph Report - MMORPGG  (2026-12-29)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 704 nodes · 1293 edges · 41 communities (34 shown, 7 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 48 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8e5ca1b7`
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
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
- Community 30
- Community 31
- Community 32
- Community 33
- Community 34
- Community 35
- Community 36
- Community 37
- Community 38
- Community 39
- Community 40

## God Nodes (most connected - your core abstractions)
1. `createPinavia()` - 35 edges
2. `start()` - 27 edges
3. `three` - 19 edges
4. `loadRegion()` - 17 edges
5. `randomSequence()` - 16 edges
6. `compilerOptions` - 16 edges
7. `GameSession` - 15 edges
8. `NavigationMap` - 14 edges
9. `vegetation()` - 12 edges
10. `WorldRenderer` - 10 edges

## Surprising Connections (you probably didn't know these)
- `convertPlan()` --calls--> `loadRegion()`  [EXTRACTED]
  tools/blueprint.ts → src/world/region.ts
- `start()` --calls--> `WorldRenderer`  [EXTRACTED]
  src/main.ts → src/rendering/world-renderer.ts
- `start()` --calls--> `GameSession`  [EXTRACTED]
  src/main.ts → src/simulation/game-session.ts
- `start()` --calls--> `Keyboard`  [EXTRACTED]
  src/main.ts → src/input/keyboard.ts
- `villageNavigation()` --calls--> `NavigationMap`  [EXTRACTED]
  src/data/regions/village.js → src/simulation/navigation.ts

## Import Cycles
- None detected.

## Communities (41 total, 7 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (38): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, GameSession, STEP_SECONDS, Block, Cell (+30 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (46): inPlot(), layout, trailDistance(), villageData(), villageNavigation(), villageStart, start(), frame() (+38 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 3 - "Community 3"
Cohesion: 0.09
Nodes (28): buckets, categories, change(), choose(), clearing, configureMap(), draw(), fract() (+20 more)

### Community 4 - "Community 4"
Cohesion: 0.12
Nodes (12): contact(), points(), smooth(), acc(), append(), attribute(), bake(), linear() (+4 more)

### Community 6 - "Community 6"
Cohesion: 0.10
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 7 - "Community 7"
Cohesion: 0.11
Nodes (19): cache, change(), decoded, draw(), fail(), frames, guides, homes (+11 more)

### Community 8 - "Community 8"
Cohesion: 0.14
Nodes (15): footprints, hybrid, placements, Species, species, stations, Asset, Batch (+7 more)

### Community 9 - "Community 9"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 10 - "Community 10"
Cohesion: 0.14
Nodes (8): ContactMap, pineCrown(), canopy(), pines, Plant, sectorsOf(), undergrowth(), vegetation()

### Community 11 - "Community 11"
Cohesion: 0.12
Nodes (3): uri(), uri(), write()

### Community 12 - "Community 12"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 13 - "Community 13"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 14 - "Community 14"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 15 - "Community 15"
Cohesion: 0.18
Nodes (5): compact(), metadata(), place(), setup(), read()

### Community 16 - "Community 16"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 17 - "Community 17"
Cohesion: 0.26
Nodes (8): element(), attachMap(), drawMap(), paint(), toggleMap(), Forest, forestTrees(), randomSequence()

### Community 18 - "Community 18"
Cohesion: 0.31
Nodes (6): landscape(), Pine, grain(), terrainMesh(), RegionData, RegionObject

### Community 19 - "Community 19"
Cohesion: 0.19
Nodes (4): png(), variants(), write_colors(), capture()

### Community 20 - "Community 20"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 22 - "Community 22"
Cohesion: 0.32
Nodes (7): three, files, populate(), add(), Occlusion, roofRepeats(), tileRoof()

### Community 23 - "Community 23"
Cohesion: 0.20
Nodes (3): details(), info(), load()

### Community 25 - "Community 25"
Cohesion: 0.22
Nodes (5): createAvatar(), load(), createProceduralAvatar(), loadAnimatedAvatar(), Triple

### Community 26 - "Community 26"
Cohesion: 0.29
Nodes (9): groundLayer(), addBridgeAndFences(), beam(), collect(), fence(), post(), addTerrain(), maskCanvas() (+1 more)

### Community 27 - "Community 27"
Cohesion: 0.20
Nodes (9): corrections, hips, idle, legs, mapping, pelvis, rest, rig() (+1 more)

### Community 28 - "Community 28"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 29 - "Community 29"
Cohesion: 0.20
Nodes (6): assert, bench, {chromium}, fs, old, paired

### Community 30 - "Community 30"
Cohesion: 0.25
Nodes (6): assert, {chromium}, config(), fs, measure(), {pathToFileURL}

### Community 31 - "Community 31"
Cohesion: 0.22
Nodes (5): arch, assert, bench, {chromium}, fs

### Community 32 - "Community 32"
Cohesion: 0.25
Nodes (3): assert, {chromium}, fs

### Community 35 - "Community 35"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 36 - "Community 36"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 37 - "Community 37"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 39 - "Community 39"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Keyboard` connect `Community 0` to `Community 1`, `Community 7`?**
  _High betweenness centrality (0.131) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `createPinavia()` (e.g. with `start()` and `draw()`) actually correct?**
  _`createPinavia()` has 6 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.058941058941058944 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 1` to `Community 0`, `Community 8`, `Community 17`, `Community 33`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **Are the 12 inferred relationships involving `start()` (e.g. with `changeZoom()` and `frame()`) actually correct?**
  _`start()` has 12 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.06057692307692308 - nodes in this community are weakly interconnected._
- **Why does `three` connect `Community 22` to `Community 0`, `Community 1`, `Community 6`, `Community 8`, `Community 10`, `Community 17`, `Community 18`, `Community 25`, `Community 27`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
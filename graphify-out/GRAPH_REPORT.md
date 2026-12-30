# Graph Report - MMORPGG  (2026-12-30)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 759 nodes · 1448 edges · 39 communities (32 shown, 7 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 57 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `89b08a5c`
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
- Community 24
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

## God Nodes (most connected - your core abstractions)
1. `createPinavia()` - 37 edges
2. `start()` - 29 edges
3. `three` - 24 edges
4. `loadRegion()` - 17 edges
5. `randomSequence()` - 16 edges
6. `compilerOptions` - 16 edges
7. `GameSession` - 15 edges
8. `NavigationMap` - 14 edges
9. `WorldRenderer` - 12 edges
10. `vegetation()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `paint()` --calls--> `randomSequence()`  [EXTRACTED]
  src/ui/minimap.js → src/world/forest.ts
- `convertPlan()` --calls--> `loadRegion()`  [EXTRACTED]
  tools/blueprint.ts → src/world/region.ts
- `createPinavia()` --indirect_call--> `start()`  [INFERRED]
  src/rendering/pinavia.js → src/main.ts
- `configureMap()` --indirect_call--> `start()`  [INFERRED]
  src/rendering/pinavia.js → src/main.ts
- `init()` --indirect_call--> `start()`  [INFERRED]
  src/rendering/pinavia.js → src/main.ts

## Import Cycles
- None detected.

## Communities (39 total, 7 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (41): three, footprints, hybrid, placements, stations, ContactMap, files, populate() (+33 more)

### Community 1 - "Community 1"
Cohesion: 0.08
Nodes (36): channel(), fade(), hills(), mix(), sculpt(), villageRelief(), centers, level() (+28 more)

### Community 2 - "Community 2"
Cohesion: 0.07
Nodes (24): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, GameSession, STEP_SECONDS, Block, Cell (+16 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 4 - "Community 4"
Cohesion: 0.10
Nodes (33): createPinavia(), alphaCaster(), applyPalette(), branches(), card(), caster(), change(), configureMap() (+25 more)

### Community 5 - "Community 5"
Cohesion: 0.09
Nodes (28): buckets, categories, change(), choose(), clearing, configureMap(), draw(), fract() (+20 more)

### Community 7 - "Community 7"
Cohesion: 0.11
Nodes (15): start(), frame(), refreshFocus(), setActive(), updatePosition(), PlayerSnapshot, coordinateFormat, element() (+7 more)

### Community 8 - "Community 8"
Cohesion: 0.12
Nodes (12): contact(), points(), smooth(), acc(), append(), attribute(), bake(), linear() (+4 more)

### Community 9 - "Community 9"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 10 - "Community 10"
Cohesion: 0.12
Nodes (11): createAvatar(), select(), update(), createProceduralAvatar(), groundTransition(), loadAnimatedAvatar(), Race, races (+3 more)

### Community 11 - "Community 11"
Cohesion: 0.11
Nodes (19): cache, change(), decoded, draw(), fail(), frames, guides, homes (+11 more)

### Community 12 - "Community 12"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 13 - "Community 13"
Cohesion: 0.12
Nodes (3): uri(), uri(), write()

### Community 14 - "Community 14"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 15 - "Community 15"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 16 - "Community 16"
Cohesion: 0.17
Nodes (5): compact(), metadata(), place(), setup(), read()

### Community 17 - "Community 17"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 18 - "Community 18"
Cohesion: 0.17
Nodes (11): Species, species, Asset, Batch, Catalog, createHybrid(), samplingChanged(), update() (+3 more)

### Community 19 - "Community 19"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 20 - "Community 20"
Cohesion: 0.19
Nodes (4): png(), variants(), write_colors(), capture()

### Community 21 - "Community 21"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 24 - "Community 24"
Cohesion: 0.31
Nodes (7): pairs(), position(), retargetMixamo(), append(), copy(), samples(), rotation()

### Community 25 - "Community 25"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 26 - "Community 26"
Cohesion: 0.20
Nodes (6): assert, bench, {chromium}, fs, old, paired

### Community 28 - "Community 28"
Cohesion: 0.22
Nodes (3): assert, {chromium}, fs

### Community 29 - "Community 29"
Cohesion: 0.25
Nodes (6): assert, {chromium}, config(), fs, measure(), {pathToFileURL}

### Community 30 - "Community 30"
Cohesion: 0.22
Nodes (5): arch, assert, bench, {chromium}, fs

### Community 32 - "Community 32"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 33 - "Community 33"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 34 - "Community 34"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 35 - "Community 35"
Cohesion: 0.60
Nodes (5): addBridgeAndFences(), beam(), collect(), fence(), post()

### Community 37 - "Community 37"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Keyboard` connect `Community 2` to `Community 1`, `Community 7`, `Community 11`?**
  _High betweenness centrality (0.131) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `createPinavia()` (e.g. with `start()` and `draw()`) actually correct?**
  _`createPinavia()` has 6 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05938375350140056 - nodes in this community are weakly interconnected._
- **Why does `three` connect `Community 0` to `Community 1`, `Community 9`, `Community 10`, `Community 18`, `Community 24`, `Community 28`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Are the 14 inferred relationships involving `start()` (e.g. with `changeZoom()` and `frame()`) actually correct?**
  _`start()` has 14 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.08246753246753247 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 7` to `Community 0`, `Community 1`, `Community 2`, `Community 4`, `Community 10`, `Community 18`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._
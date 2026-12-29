# Graph Report - MMORPGG  (2026-12-29)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 719 nodes · 1331 edges · 38 communities (32 shown, 6 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 51 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8c2ae51c`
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

## God Nodes (most connected - your core abstractions)
1. `createPinavia()` - 36 edges
2. `start()` - 27 edges
3. `three` - 20 edges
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
- `paint()` --calls--> `randomSequence()`  [EXTRACTED]
  src/ui/minimap.js → src/world/forest.ts
- `createPinavia()` --indirect_call--> `start()`  [INFERRED]
  src/rendering/pinavia.js → src/main.ts
- `init()` --indirect_call--> `start()`  [INFERRED]
  src/rendering/pinavia.js → src/main.ts
- `start()` --calls--> `WorldRenderer`  [EXTRACTED]
  src/main.ts → src/rendering/world-renderer.ts

## Import Cycles
- None detected.

## Communities (38 total, 6 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (36): three, createAvatar(), load(), createProceduralAvatar(), loadAnimatedAvatar(), Triple, ContactMap, files (+28 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (46): elevation(), fade(), pads, villageRelief(), inPlot(), layout, trailDistance(), villageData() (+38 more)

### Community 2 - "Community 2"
Cohesion: 0.08
Nodes (24): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, GameSession, STEP_SECONDS, Block, Cell (+16 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 4 - "Community 4"
Cohesion: 0.09
Nodes (28): buckets, categories, change(), choose(), clearing, configureMap(), draw(), fract() (+20 more)

### Community 5 - "Community 5"
Cohesion: 0.11
Nodes (15): start(), frame(), refreshFocus(), setActive(), updatePosition(), PlayerSnapshot, coordinateFormat, element() (+7 more)

### Community 6 - "Community 6"
Cohesion: 0.12
Nodes (12): contact(), points(), smooth(), acc(), append(), attribute(), bake(), linear() (+4 more)

### Community 8 - "Community 8"
Cohesion: 0.10
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 9 - "Community 9"
Cohesion: 0.14
Nodes (16): footprints, hybrid, placements, Species, species, stations, Asset, Batch (+8 more)

### Community 10 - "Community 10"
Cohesion: 0.11
Nodes (19): cache, change(), decoded, draw(), fail(), frames, guides, homes (+11 more)

### Community 11 - "Community 11"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 12 - "Community 12"
Cohesion: 0.12
Nodes (3): uri(), uri(), write()

### Community 13 - "Community 13"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 14 - "Community 14"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 15 - "Community 15"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 16 - "Community 16"
Cohesion: 0.18
Nodes (5): compact(), metadata(), place(), setup(), read()

### Community 17 - "Community 17"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 18 - "Community 18"
Cohesion: 0.19
Nodes (4): png(), variants(), write_colors(), capture()

### Community 19 - "Community 19"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 21 - "Community 21"
Cohesion: 0.20
Nodes (3): details(), info(), load()

### Community 22 - "Community 22"
Cohesion: 0.30
Nodes (7): plan(), convertPlan(), palette, convert(), download(), labels, drawPilot()

### Community 24 - "Community 24"
Cohesion: 0.20
Nodes (9): corrections, hips, idle, legs, mapping, pelvis, rest, rig() (+1 more)

### Community 25 - "Community 25"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 26 - "Community 26"
Cohesion: 0.20
Nodes (6): assert, bench, {chromium}, fs, old, paired

### Community 27 - "Community 27"
Cohesion: 0.25
Nodes (6): assert, {chromium}, config(), fs, measure(), {pathToFileURL}

### Community 28 - "Community 28"
Cohesion: 0.22
Nodes (5): arch, assert, bench, {chromium}, fs

### Community 29 - "Community 29"
Cohesion: 0.25
Nodes (3): assert, {chromium}, fs

### Community 31 - "Community 31"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 32 - "Community 32"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 33 - "Community 33"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 34 - "Community 34"
Cohesion: 0.60
Nodes (5): addBridgeAndFences(), beam(), collect(), fence(), post()

### Community 36 - "Community 36"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Keyboard` connect `Community 2` to `Community 1`, `Community 5`, `Community 10`?**
  _High betweenness centrality (0.131) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `createPinavia()` (e.g. with `start()` and `draw()`) actually correct?**
  _`createPinavia()` has 6 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05648148148148148 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 5` to `Community 0`, `Community 1`, `Community 2`, `Community 9`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **Are the 12 inferred relationships involving `start()` (e.g. with `changeZoom()` and `frame()`) actually correct?**
  _`start()` has 12 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.06189640035118525 - nodes in this community are weakly interconnected._
- **Why does `three` connect `Community 0` to `Community 1`, `Community 8`, `Community 9`, `Community 24`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
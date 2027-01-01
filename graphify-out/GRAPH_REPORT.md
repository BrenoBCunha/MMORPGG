# Graph Report - MMORPGG  (2027-01-01)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1105 nodes · 2797 edges · 45 communities (38 shown, 7 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 67 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2c950912`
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
- Community 24
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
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
- Community 41
- Community 42
- Community 43
- Community 44

## God Nodes (most connected - your core abstractions)
1. `compileRegion()` - 48 edges
2. `createPinavia()` - 41 edges
3. `three` - 29 edges
4. `wallsOf()` - 28 edges
5. `start()` - 27 edges
6. `materialAt()` - 24 edges
7. `createRegion()` - 23 edges
8. `Stroke` - 22 edges
9. `Editor` - 22 edges
10. `parseRegion()` - 21 edges

## Surprising Connections (you probably didn't know these)
- `example()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-placement.test.ts → src/forge/region.ts
- `terrain()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-contours.test.ts → src/forge/region.ts
- `corner()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-junctions.test.ts → src/forge/region.ts
- `divide()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-materials.test.ts → src/forge/region.ts
- `demo()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-diagonal.test.ts → src/forge/region.ts

## Import Cycles
- 2-file cycle: `src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/ramp.ts`
- 3-file cycle: `src/forge/contours.ts -> src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/contours.ts`

## Communities (45 total, 7 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (110): centers, materials, candidates(), cellKey(), Cut, Face, traceContours(), WallMap (+102 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (76): paintCodes, validScales(), alphabet, capacity, checkHeader(), checkSize(), compact(), Custom (+68 more)

### Community 2 - "Community 2"
Cohesion: 0.07
Nodes (52): ramps, inPlot(), layout, trailDistance(), villageData(), villageNavigation(), villageStart, ForgeAssets (+44 more)

### Community 3 - "Community 3"
Cohesion: 0.07
Nodes (32): Asset, assets, catalog, CatalogItem, buttons(), CatalogPanel, el(), input() (+24 more)

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (37): channel(), fade(), hills(), mix(), sculpt(), villageRelief(), level(), resolveRamps() (+29 more)

### Community 5 - "Community 5"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 6 - "Community 6"
Cohesion: 0.10
Nodes (17): key, start(), frame(), refreshFocus(), setActive(), updatePosition(), CAMERA_AZIMUTH, coordinateFormat (+9 more)

### Community 7 - "Community 7"
Cohesion: 0.12
Nodes (14): three, Race, files, populate(), add(), landscape(), Occlusion, roofRepeats() (+6 more)

### Community 8 - "Community 8"
Cohesion: 0.09
Nodes (28): buckets, categories, change(), choose(), clearing, configureMap(), draw(), fract() (+20 more)

### Community 9 - "Community 9"
Cohesion: 0.12
Nodes (14): GameSession, Block, Cell, constrain(), distance(), insideInterval(), NavigationMap, ObstacleFootprint (+6 more)

### Community 11 - "Community 11"
Cohesion: 0.12
Nodes (12): contact(), points(), smooth(), acc(), append(), attribute(), bake(), linear() (+4 more)

### Community 12 - "Community 12"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 13 - "Community 13"
Cohesion: 0.15
Nodes (16): Pine, Forest, forestTrees(), hasText(), loadRegion(), RegionData, RegionExit, requireValue() (+8 more)

### Community 14 - "Community 14"
Cohesion: 0.14
Nodes (16): footprints, hybrid, placements, Species, species, stations, Asset, Batch (+8 more)

### Community 15 - "Community 15"
Cohesion: 0.13
Nodes (8): ContactMap, pineCrown(), canopy(), pines, Plant, sectorsOf(), undergrowth(), vegetation()

### Community 16 - "Community 16"
Cohesion: 0.16
Nodes (10): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, STEP_SECONDS, field, noDirection, field (+2 more)

### Community 17 - "Community 17"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 18 - "Community 18"
Cohesion: 0.12
Nodes (19): cache, change(), decoded, draw(), fail(), frames, guides, homes (+11 more)

### Community 19 - "Community 19"
Cohesion: 0.12
Nodes (3): uri(), uri(), write()

### Community 20 - "Community 20"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 21 - "Community 21"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 22 - "Community 22"
Cohesion: 0.17
Nodes (5): compact(), metadata(), place(), setup(), read()

### Community 23 - "Community 23"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 24 - "Community 24"
Cohesion: 0.21
Nodes (9): createAvatar(), select(), update(), createProceduralAvatar(), groundTransition(), loadAnimatedAvatar(), races, release() (+1 more)

### Community 25 - "Community 25"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 26 - "Community 26"
Cohesion: 0.26
Nodes (7): pairs(), position(), retargetMixamo(), append(), copy(), samples(), rotation()

### Community 27 - "Community 27"
Cohesion: 0.19
Nodes (4): png(), variants(), write_colors(), capture()

### Community 28 - "Community 28"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 31 - "Community 31"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 32 - "Community 32"
Cohesion: 0.20
Nodes (6): assert, bench, {chromium}, fs, old, paired

### Community 34 - "Community 34"
Cohesion: 0.25
Nodes (6): assert, {chromium}, config(), fs, measure(), {pathToFileURL}

### Community 35 - "Community 35"
Cohesion: 0.22
Nodes (5): arch, assert, bench, {chromium}, fs

### Community 37 - "Community 37"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 38 - "Community 38"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 39 - "Community 39"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 40 - "Community 40"
Cohesion: 0.60
Nodes (5): addBridgeAndFences(), beam(), collect(), fence(), post()

### Community 42 - "Community 42"
Cohesion: 0.33
Nodes (3): assert, {chromium}, fs

### Community 43 - "Community 43"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 7` to `Community 0`, `Community 2`, `Community 4`, `Community 12`, `Community 14`, `Community 15`, `Community 24`, `Community 26`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `createPinavia()` (e.g. with `draw()` and `init()`) actually correct?**
  _`createPinavia()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05228758169934641 - nodes in this community are weakly interconnected._
- **Why does `createPinavia()` connect `Community 2` to `Community 0`, `Community 4`, `Community 7`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.05747126436781609 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 6` to `Community 2`, `Community 7`, `Community 9`, `Community 13`, `Community 14`, `Community 16`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.06522522522522523 - nodes in this community are weakly interconnected._
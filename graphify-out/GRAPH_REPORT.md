# Graph Report - MMORPGG  (2026-12-30)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 944 nodes · 2109 edges · 48 communities (40 shown, 8 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 65 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `170324e6`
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
- Community 41
- Community 42
- Community 43
- Community 44
- Community 45
- Community 46
- Community 47

## God Nodes (most connected - your core abstractions)
1. `createPinavia()` - 37 edges
2. `compileRegion()` - 32 edges
3. `start()` - 29 edges
4. `three` - 27 edges
5. `setup()` - 20 edges
6. `loadRegion()` - 19 edges
7. `randomSequence()` - 18 edges
8. `GameSession` - 16 edges
9. `Stroke` - 16 edges
10. `materialAt()` - 16 edges

## Surprising Connections (you probably didn't know these)
- `divide()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-materials.test.ts → src/forge/region.ts
- `readVale()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-meter.test.ts → src/forge/region.ts
- `convertPlan()` --calls--> `loadRegion()`  [EXTRACTED]
  tools/blueprint.ts → src/world/region.ts
- `line()` --calls--> `Stroke`  [EXTRACTED]
  tests/forge-meter.test.ts → src/forge/edit.ts
- `paint()` --calls--> `randomSequence()`  [EXTRACTED]
  src/ui/minimap.js → src/world/forest.ts

## Import Cycles
- None detected.

## Communities (48 total, 8 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (81): resolveRamps(), Asset, assets, materials, paintCodes, tiles, TileScale, validScales() (+73 more)

### Community 1 - "Community 1"
Cohesion: 0.05
Nodes (54): inPlot(), layout, trailDistance(), villageData(), villageNavigation(), villageStart, key, start() (+46 more)

### Community 2 - "Community 2"
Cohesion: 0.05
Nodes (40): footprints, hybrid, placements, Species, species, stations, Keyboard, movementKeys (+32 more)

### Community 3 - "Community 3"
Cohesion: 0.09
Nodes (31): channel(), fade(), hills(), mix(), sculpt(), villageRelief(), centers, level() (+23 more)

### Community 4 - "Community 4"
Cohesion: 0.12
Nodes (38): BrushShape, cell(), snapRamp(), Tool, paths, bindView(), blendKeys, busy() (+30 more)

### Community 5 - "Community 5"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 7 - "Community 7"
Cohesion: 0.12
Nodes (12): contact(), points(), smooth(), acc(), append(), attribute(), bake(), linear() (+4 more)

### Community 8 - "Community 8"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 9 - "Community 9"
Cohesion: 0.14
Nodes (9): ContactMap, pineCrown(), canopy(), pines, Plant, sectorsOf(), undergrowth(), vegetation() (+1 more)

### Community 10 - "Community 10"
Cohesion: 0.10
Nodes (20): buckets, categories, clearing, fract(), frames, mats, [Mesh,Plane,Box,Basic,Shader,Texture,Scene,Vec,Target,Depth,Loader,Navigation,Instances,Group], panel (+12 more)

### Community 11 - "Community 11"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 12 - "Community 12"
Cohesion: 0.12
Nodes (3): uri(), uri(), write()

### Community 13 - "Community 13"
Cohesion: 0.19
Nodes (8): vale(), races, forestTrees(), hasText(), loadRegion(), RegionExit, requireValue(), Spawn

### Community 14 - "Community 14"
Cohesion: 0.12
Nodes (17): cache, change(), decoded, draw(), frames, guides, homes, [Mesh, Plane, Box, Basic, Shader, Texture, Scene, Vec, Target, Depth, Loader, Navigation] (+9 more)

### Community 15 - "Community 15"
Cohesion: 0.21
Nodes (3): rampBox(), unit(), View

### Community 16 - "Community 16"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 17 - "Community 17"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 18 - "Community 18"
Cohesion: 0.17
Nodes (5): compact(), metadata(), place(), setup(), read()

### Community 19 - "Community 19"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 20 - "Community 20"
Cohesion: 0.26
Nodes (8): landscape(), Pine, grain(), terrainMesh(), PlayerSnapshot, Forest, RegionData, RegionObject

### Community 21 - "Community 21"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 22 - "Community 22"
Cohesion: 0.23
Nodes (8): createAvatar(), select(), update(), createProceduralAvatar(), groundTransition(), loadAnimatedAvatar(), release(), Triple

### Community 23 - "Community 23"
Cohesion: 0.26
Nodes (7): pairs(), position(), retargetMixamo(), append(), copy(), samples(), rotation()

### Community 24 - "Community 24"
Cohesion: 0.19
Nodes (4): png(), variants(), write_colors(), capture()

### Community 25 - "Community 25"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 27 - "Community 27"
Cohesion: 0.32
Nodes (7): three, files, populate(), add(), Occlusion, roofRepeats(), tileRoof()

### Community 28 - "Community 28"
Cohesion: 0.30
Nodes (7): plan(), convertPlan(), palette, convert(), download(), labels, drawPilot()

### Community 30 - "Community 30"
Cohesion: 0.24
Nodes (7): coordinateFormat, element(), formatCoordinate(), attachMap(), drawMap(), paint(), toggleMap()

### Community 31 - "Community 31"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 32 - "Community 32"
Cohesion: 0.20
Nodes (6): assert, bench, {chromium}, fs, old, paired

### Community 35 - "Community 35"
Cohesion: 0.25
Nodes (6): assert, {chromium}, config(), fs, measure(), {pathToFileURL}

### Community 36 - "Community 36"
Cohesion: 0.22
Nodes (5): arch, assert, bench, {chromium}, fs

### Community 38 - "Community 38"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 39 - "Community 39"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 40 - "Community 40"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 41 - "Community 41"
Cohesion: 0.60
Nodes (5): addBridgeAndFences(), beam(), collect(), fence(), post()

### Community 43 - "Community 43"
Cohesion: 0.33
Nodes (3): assert, {chromium}, fs

### Community 44 - "Community 44"
Cohesion: 0.33
Nodes (6): change(), choose(), configureMap(), draw(), selectTree(), update()

### Community 45 - "Community 45"
Cohesion: 0.40
Nodes (4): fail(), init(), init(), register()

### Community 46 - "Community 46"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Keyboard` connect `Community 2` to `Community 1`, `Community 45`?**
  _High betweenness centrality (0.124) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `createPinavia()` (e.g. with `draw()` and `init()`) actually correct?**
  _`createPinavia()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05622188905547226 - nodes in this community are weakly interconnected._
- **Why does `three` connect `Community 27` to `Community 0`, `Community 1`, `Community 2`, `Community 3`, `Community 8`, `Community 9`, `Community 13`, `Community 20`, `Community 22`, `Community 23`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Are the 13 inferred relationships involving `start()` (e.g. with `changeZoom()` and `frame()`) actually correct?**
  _`start()` has 13 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.051615051615051616 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 1` to `Community 2`, `Community 13`, `Community 30`, `Community 34`?**
  _High betweenness centrality (0.065) - this node is a cross-community bridge._
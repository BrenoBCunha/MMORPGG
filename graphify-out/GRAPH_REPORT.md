# Graph Report - MMORPGG  (2027-01-01)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1253 nodes · 3350 edges · 46 communities (43 shown, 3 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 82 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7e02bbd4`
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

## God Nodes (most connected - your core abstractions)
1. `compileRegion()` - 53 edges
2. `createPinavia()` - 42 edges
3. `CatalogPanel` - 33 edges
4. `parseRegion()` - 29 edges
5. `three` - 29 edges
6. `wallsOf()` - 28 edges
7. `Editor` - 27 edges
8. `createRegion()` - 27 edges
9. `materialAt()` - 27 edges
10. `start()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `demo()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-ui-r1.test.ts → src/forge/region.ts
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

## Communities (46 total, 3 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (112): assets, materials, candidates(), cellKey(), Cut, Face, traceContours(), WallMap (+104 more)

### Community 1 - "Community 1"
Cohesion: 0.05
Nodes (63): BrushPanel, preset(), number(), el(), input(), option(), allowsDetail(), Asset (+55 more)

### Community 2 - "Community 2"
Cohesion: 0.06
Nodes (52): ramps, inPlot(), layout, trailDistance(), villageData(), villageNavigation(), villageStart, ForgeAssets (+44 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (69): TileScale, validScales(), checkHeader(), checkSize(), Custom, groups, processImage(), textureCanvas() (+61 more)

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (38): channel(), fade(), hills(), mix(), sculpt(), villageRelief(), centers, level() (+30 more)

### Community 5 - "Community 5"
Cohesion: 0.09
Nodes (18): maskSize(), paintPixels(), Transitions, Area, colors, Floor, unit(), View (+10 more)

### Community 6 - "Community 6"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 7 - "Community 7"
Cohesion: 0.08
Nodes (8): compact(), metadata(), place(), uri(), classify(), scan(), uri(), write()

### Community 8 - "Community 8"
Cohesion: 0.09
Nodes (17): key, start(), frame(), refreshFocus(), setActive(), updatePosition(), CAMERA_AZIMUTH, coordinateFormat (+9 more)

### Community 9 - "Community 9"
Cohesion: 0.16
Nodes (15): three, files, populate(), add(), landscape(), Pine, Occlusion, roofRepeats() (+7 more)

### Community 10 - "Community 10"
Cohesion: 0.09
Nodes (28): buckets, categories, change(), choose(), clearing, configureMap(), draw(), fract() (+20 more)

### Community 12 - "Community 12"
Cohesion: 0.13
Nodes (12): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, GameSession, STEP_SECONDS, PositionXZ, Region (+4 more)

### Community 13 - "Community 13"
Cohesion: 0.09
Nodes (4): glb(), boards(), run(), sheet()

### Community 14 - "Community 14"
Cohesion: 0.15
Nodes (13): contact(), points(), smooth(), sample(), decode(), depth(), dims(), display_size() (+5 more)

### Community 15 - "Community 15"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 16 - "Community 16"
Cohesion: 0.11
Nodes (11): createAvatar(), select(), update(), createProceduralAvatar(), groundTransition(), loadAnimatedAvatar(), Race, races (+3 more)

### Community 17 - "Community 17"
Cohesion: 0.18
Nodes (18): bake(), base(), clean(), collapse(), detail_maps(), evaluate(), export(), focus_atlas() (+10 more)

### Community 18 - "Community 18"
Cohesion: 0.14
Nodes (16): footprints, hybrid, placements, Species, species, stations, Asset, Batch (+8 more)

### Community 19 - "Community 19"
Cohesion: 0.13
Nodes (8): ContactMap, pineCrown(), canopy(), pines, Plant, sectorsOf(), undergrowth(), vegetation()

### Community 20 - "Community 20"
Cohesion: 0.17
Nodes (14): forestTrees(), hasText(), loadRegion(), RegionExit, requireValue(), Spawn, plan(), field (+6 more)

### Community 21 - "Community 21"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 22 - "Community 22"
Cohesion: 0.12
Nodes (19): cache, change(), decoded, draw(), fail(), frames, guides, homes (+11 more)

### Community 23 - "Community 23"
Cohesion: 0.16
Nodes (12): Block, blocksSegment(), Cell, constrain(), distance(), insideInterval(), NavigationMap, ObstacleFootprint (+4 more)

### Community 24 - "Community 24"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 25 - "Community 25"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 26 - "Community 26"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 27 - "Community 27"
Cohesion: 0.22
Nodes (9): read(), houses(), align(), load(), panel(), place(), plants(), scaled() (+1 more)

### Community 28 - "Community 28"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 29 - "Community 29"
Cohesion: 0.20
Nodes (8): acc(), append(), attribute(), bake(), linear(), pixels(), stream(), view()

### Community 30 - "Community 30"
Cohesion: 0.26
Nodes (7): pairs(), position(), retargetMixamo(), append(), copy(), samples(), rotation()

### Community 31 - "Community 31"
Cohesion: 0.19
Nodes (4): png(), variants(), write_colors(), capture()

### Community 32 - "Community 32"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 33 - "Community 33"
Cohesion: 0.20
Nodes (3): details(), info(), load()

### Community 34 - "Community 34"
Cohesion: 0.33
Nodes (6): configure(), frame(), load(), normalize(), process(), render()

### Community 35 - "Community 35"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 36 - "Community 36"
Cohesion: 0.20
Nodes (6): assert, bench, {chromium}, fs, old, paired

### Community 37 - "Community 37"
Cohesion: 0.25
Nodes (6): assert, {chromium}, config(), fs, measure(), {pathToFileURL}

### Community 38 - "Community 38"
Cohesion: 0.22
Nodes (5): arch, assert, bench, {chromium}, fs

### Community 40 - "Community 40"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 41 - "Community 41"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 42 - "Community 42"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 43 - "Community 43"
Cohesion: 0.33
Nodes (3): assert, {chromium}, fs

### Community 44 - "Community 44"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 9` to `Community 0`, `Community 2`, `Community 4`, `Community 5`, `Community 15`, `Community 16`, `Community 18`, `Community 19`, `Community 30`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `createPinavia()` (e.g. with `draw()` and `init()`) actually correct?**
  _`createPinavia()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05226196308998857 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 8` to `Community 2`, `Community 12`, `Community 16`, `Community 18`, `Community 20`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.05263157894736842 - nodes in this community are weakly interconnected._
- **Why does `CatalogPanel` connect `Community 1` to `Community 0`, `Community 3`, `Community 5`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.061708860759493674 - nodes in this community are weakly interconnected._
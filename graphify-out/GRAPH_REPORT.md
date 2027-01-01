# Graph Report - MMORPGG  (2027-01-01)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1026 nodes · 2481 edges · 61 communities (53 shown, 8 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 72 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `55436753`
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
- Community 40
- Community 41
- Community 42
- Community 43
- Community 44
- Community 45
- Community 46
- Community 47
- Community 48
- Community 49
- Community 50
- Community 51
- Community 52
- Community 53
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 59
- Community 60

## God Nodes (most connected - your core abstractions)
1. `compileRegion()` - 42 edges
2. `createPinavia()` - 37 edges
3. `start()` - 29 edges
4. `three` - 27 edges
5. `wallsOf()` - 23 edges
6. `materialAt()` - 23 edges
7. `setup()` - 21 edges
8. `Stroke` - 20 edges
9. `createRegion()` - 20 edges
10. `Editor` - 19 edges

## Surprising Connections (you probably didn't know these)
- `line()` --calls--> `Stroke`  [EXTRACTED]
  tests/forge-meter.test.ts → src/forge/edit.ts
- `platform()` --calls--> `anchorRamp()`  [EXTRACTED]
  tests/forge-parallel.test.ts → src/forge/ramp.ts
- `terrain()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-contours.test.ts → src/forge/region.ts
- `corner()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-junctions.test.ts → src/forge/region.ts
- `divide()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-materials.test.ts → src/forge/region.ts

## Import Cycles
- 2-file cycle: `src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/ramp.ts`
- 3-file cycle: `src/forge/contours.ts -> src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/contours.ts`

## Communities (61 total, 8 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.07
Nodes (64): validScales(), textureCanvas(), validCustom(), verifyTextures(), BrushShape, cell(), snapRamp(), Tool (+56 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 2 - "Community 2"
Cohesion: 0.10
Nodes (15): CompiledRegion, maskSize(), paintPixels(), Transitions, unit(), View, groundLayer(), addBridgeAndFences() (+7 more)

### Community 3 - "Community 3"
Cohesion: 0.16
Nodes (21): brushMeters, Editor, withRamp(), createRegion(), parseRegion(), serializeRegion(), sizes, palettes (+13 more)

### Community 4 - "Community 4"
Cohesion: 0.16
Nodes (30): clearFine(), Layer, paintBox(), Ramp, sweep(), trace(), writeCode(), contains() (+22 more)

### Community 5 - "Community 5"
Cohesion: 0.14
Nodes (22): Asset, cliffs, materials, paintCodes, tiles, alphabet, capacity, checkHeader() (+14 more)

### Community 6 - "Community 6"
Cohesion: 0.15
Nodes (26): createPinavia(), alphaCaster(), applyPalette(), branches(), card(), caster(), change(), configureMap() (+18 more)

### Community 8 - "Community 8"
Cohesion: 0.12
Nodes (12): contact(), points(), smooth(), acc(), append(), attribute(), bake(), linear() (+4 more)

### Community 9 - "Community 9"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 10 - "Community 10"
Cohesion: 0.14
Nodes (16): footprints, hybrid, placements, Species, species, stations, Asset, Batch (+8 more)

### Community 11 - "Community 11"
Cohesion: 0.14
Nodes (8): ContactMap, pineCrown(), canopy(), pines, Plant, sectorsOf(), undergrowth(), vegetation()

### Community 12 - "Community 12"
Cohesion: 0.17
Nodes (10): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, STEP_SECONDS, field, noDirection, field (+2 more)

### Community 13 - "Community 13"
Cohesion: 0.10
Nodes (20): buckets, categories, clearing, fract(), frames, mats, [Mesh,Plane,Box,Basic,Shader,Texture,Scene,Vec,Target,Depth,Loader,Navigation,Instances,Group], panel (+12 more)

### Community 14 - "Community 14"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 15 - "Community 15"
Cohesion: 0.12
Nodes (3): uri(), uri(), write()

### Community 16 - "Community 16"
Cohesion: 0.18
Nodes (13): candidates(), cellKey(), Cut, Face, traceContours(), WallMap, Junction, maxSlope (+5 more)

### Community 17 - "Community 17"
Cohesion: 0.17
Nodes (11): Block, Cell, constrain(), distance(), insideInterval(), NavigationMap, ObstacleFootprint, partition() (+3 more)

### Community 18 - "Community 18"
Cohesion: 0.20
Nodes (13): forestTrees(), hasText(), loadRegion(), RegionExit, requireValue(), Spawn, plan(), convertPlan() (+5 more)

### Community 19 - "Community 19"
Cohesion: 0.12
Nodes (17): cache, change(), decoded, draw(), frames, guides, homes, [Mesh, Plane, Box, Basic, Shader, Texture, Scene, Vec, Target, Depth, Loader, Navigation] (+9 more)

### Community 20 - "Community 20"
Cohesion: 0.16
Nodes (6): Race, CAMERA_AZIMUTH, WorldRenderer, PlayerSnapshot, coordinateFormat, formatCoordinate()

### Community 21 - "Community 21"
Cohesion: 0.22
Nodes (9): three, files, populate(), add(), Occlusion, tileRoof(), grain(), terrainMesh() (+1 more)

### Community 22 - "Community 22"
Cohesion: 0.27
Nodes (13): channel(), fade(), hills(), mix(), sculpt(), villageRelief(), bridgePicking(), createLab() (+5 more)

### Community 23 - "Community 23"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 24 - "Community 24"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 25 - "Community 25"
Cohesion: 0.17
Nodes (5): compact(), metadata(), place(), setup(), read()

### Community 26 - "Community 26"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 27 - "Community 27"
Cohesion: 0.15
Nodes (12): assets, TileScale, compact(), RampAnchor, run, Placement, levels, Wall (+4 more)

### Community 28 - "Community 28"
Cohesion: 0.22
Nodes (14): centers, level(), ramps, resolveRamps(), terraceField(), highWall(), rampAt(), rampMask() (+6 more)

### Community 29 - "Community 29"
Cohesion: 0.19
Nodes (7): start(), frame(), refreshFocus(), setActive(), updatePosition(), Hud, nearbyExit()

### Community 30 - "Community 30"
Cohesion: 0.24
Nodes (12): Stroke, rampPoint(), ForgeSource, edgeKey(), lip(), flat(), index(), inset() (+4 more)

### Community 31 - "Community 31"
Cohesion: 0.21
Nodes (9): createAvatar(), select(), update(), createProceduralAvatar(), groundTransition(), loadAnimatedAvatar(), races, release() (+1 more)

### Community 32 - "Community 32"
Cohesion: 0.21
Nodes (10): landscape(), Pine, element(), attachMap(), drawMap(), paint(), toggleMap(), Forest (+2 more)

### Community 33 - "Community 33"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 34 - "Community 34"
Cohesion: 0.30
Nodes (7): inPlot(), layout, trailDistance(), villageData(), villageNavigation(), villageStart, terrainTextures()

### Community 35 - "Community 35"
Cohesion: 0.26
Nodes (7): pairs(), position(), retargetMixamo(), append(), copy(), samples(), rotation()

### Community 36 - "Community 36"
Cohesion: 0.19
Nodes (4): png(), variants(), write_colors(), capture()

### Community 37 - "Community 37"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 40 - "Community 40"
Cohesion: 0.25
Nodes (7): check(), compileRegion(), index(), inside(), level(), place(), overlaps()

### Community 41 - "Community 41"
Cohesion: 0.27
Nodes (3): GameSession, PositionXZ, Region

### Community 42 - "Community 42"
Cohesion: 0.22
Nodes (4): heightfield(), barriers(), maxSlope(), rebuild()

### Community 43 - "Community 43"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 44 - "Community 44"
Cohesion: 0.20
Nodes (6): assert, bench, {chromium}, fs, old, paired

### Community 46 - "Community 46"
Cohesion: 0.25
Nodes (6): assert, {chromium}, config(), fs, measure(), {pathToFileURL}

### Community 47 - "Community 47"
Cohesion: 0.22
Nodes (5): arch, assert, bench, {chromium}, fs

### Community 49 - "Community 49"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 50 - "Community 50"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 51 - "Community 51"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 53 - "Community 53"
Cohesion: 0.33
Nodes (3): assert, {chromium}, fs

### Community 54 - "Community 54"
Cohesion: 0.33
Nodes (6): change(), choose(), configureMap(), draw(), selectTree(), update()

### Community 56 - "Community 56"
Cohesion: 0.40
Nodes (4): fail(), init(), init(), register()

### Community 57 - "Community 57"
Cohesion: 0.50
Nodes (4): corridors(), available(), nearby(), plant()

### Community 58 - "Community 58"
Cohesion: 0.50
Nodes (3): cliffArray(), createTerraceLab(), setCustom()

### Community 59 - "Community 59"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Keyboard` connect `Community 12` to `Community 20`, `Community 29`, `Community 56`?**
  _High betweenness centrality (0.127) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `createPinavia()` (e.g. with `draw()` and `init()`) actually correct?**
  _`createPinavia()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.07122153209109731 - nodes in this community are weakly interconnected._
- **Why does `three` connect `Community 21` to `Community 2`, `Community 3`, `Community 5`, `Community 9`, `Community 10`, `Community 11`, `Community 20`, `Community 22`, `Community 27`, `Community 31`, `Community 34`, `Community 35`, `Community 55`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **Are the 13 inferred relationships involving `start()` (e.g. with `changeZoom()` and `frame()`) actually correct?**
  _`start()` has 13 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.06219512195121951 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 29` to `Community 6`, `Community 10`, `Community 12`, `Community 18`, `Community 20`, `Community 27`, `Community 32`, `Community 34`, `Community 41`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
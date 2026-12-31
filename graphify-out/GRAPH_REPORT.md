# Graph Report - MMORPGG  (2026-12-31)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1017 nodes · 2413 edges · 56 communities (49 shown, 7 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 72 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `23eba5bc`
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

## God Nodes (most connected - your core abstractions)
1. `compileRegion()` - 39 edges
2. `createPinavia()` - 37 edges
3. `start()` - 29 edges
4. `three` - 27 edges
5. `setup()` - 21 edges
6. `Stroke` - 19 edges
7. `loadRegion()` - 19 edges
8. `materialAt()` - 19 edges
9. `Editor` - 18 edges
10. `wallsOf()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `platform()` --calls--> `anchorRamp()`  [EXTRACTED]
  tests/forge-parallel.test.ts → src/forge/ramp.ts
- `checkMesh()` --calls--> `compileRegion()`  [EXTRACTED]
  tests/forge-contours.test.ts → src/forge/region.ts
- `convertPlan()` --calls--> `loadRegion()`  [EXTRACTED]
  tools/blueprint.ts → src/world/region.ts
- `terrain()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-contours.test.ts → src/forge/region.ts
- `divide()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-materials.test.ts → src/forge/region.ts

## Import Cycles
- 2-file cycle: `src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/ramp.ts`
- 3-file cycle: `src/forge/contours.ts -> src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/contours.ts`

## Communities (56 total, 7 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.07
Nodes (64): validScales(), textureCanvas(), validCustom(), verifyTextures(), BrushShape, cell(), snapRamp(), Tool (+56 more)

### Community 1 - "Community 1"
Cohesion: 0.08
Nodes (31): channel(), fade(), hills(), mix(), sculpt(), villageRelief(), centers, level() (+23 more)

### Community 2 - "Community 2"
Cohesion: 0.09
Nodes (19): CompiledRegion, maskSize(), paintPixels(), Transitions, Area, colors, Floor, unit() (+11 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 4 - "Community 4"
Cohesion: 0.13
Nodes (23): assets, TileScale, compact(), brushMeters, createRegion(), parseRegion(), Placement, serializeRegion() (+15 more)

### Community 5 - "Community 5"
Cohesion: 0.12
Nodes (31): trailDistance(), createPinavia(), alphaCaster(), applyPalette(), branches(), card(), caster(), change() (+23 more)

### Community 6 - "Community 6"
Cohesion: 0.14
Nodes (21): Asset, cliffs, materials, paintCodes, tiles, alphabet, capacity, checkHeader() (+13 more)

### Community 7 - "Community 7"
Cohesion: 0.17
Nodes (24): maxSlope, onLane(), RampAnchor, rampBounds(), rampPoint(), Taper, codeAt(), Edge (+16 more)

### Community 9 - "Community 9"
Cohesion: 0.12
Nodes (12): contact(), points(), smooth(), acc(), append(), attribute(), bake(), linear() (+4 more)

### Community 10 - "Community 10"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 11 - "Community 11"
Cohesion: 0.14
Nodes (16): footprints, hybrid, placements, Species, species, stations, Asset, Batch (+8 more)

### Community 12 - "Community 12"
Cohesion: 0.16
Nodes (10): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, STEP_SECONDS, field, noDirection, field (+2 more)

### Community 13 - "Community 13"
Cohesion: 0.10
Nodes (20): buckets, categories, clearing, fract(), frames, mats, [Mesh,Plane,Box,Basic,Shader,Texture,Scene,Vec,Target,Depth,Loader,Navigation,Instances,Group], panel (+12 more)

### Community 14 - "Community 14"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 15 - "Community 15"
Cohesion: 0.16
Nodes (13): Editor, check(), compileRegion(), index(), inside(), level(), place(), ForgeSource (+5 more)

### Community 16 - "Community 16"
Cohesion: 0.12
Nodes (3): uri(), uri(), write()

### Community 17 - "Community 17"
Cohesion: 0.20
Nodes (15): clearFine(), Layer, paintBox(), Ramp, Stroke, sweep(), trace(), writeCode() (+7 more)

### Community 18 - "Community 18"
Cohesion: 0.20
Nodes (11): landscape(), Pine, pineCrown(), Forest, forestTrees(), randomSequence(), hasText(), loadRegion() (+3 more)

### Community 19 - "Community 19"
Cohesion: 0.12
Nodes (17): cache, change(), decoded, draw(), frames, guides, homes, [Mesh, Plane, Box, Basic, Shader, Texture, Scene, Vec, Target, Depth, Loader, Navigation] (+9 more)

### Community 20 - "Community 20"
Cohesion: 0.15
Nodes (7): ContactMap, canopy(), pines, Plant, sectorsOf(), undergrowth(), vegetation()

### Community 21 - "Community 21"
Cohesion: 0.16
Nodes (8): key, start(), frame(), refreshFocus(), setActive(), updatePosition(), Hud, nearbyExit()

### Community 22 - "Community 22"
Cohesion: 0.18
Nodes (11): Block, Cell, constrain(), distance(), insideInterval(), NavigationMap, ObstacleFootprint, partition() (+3 more)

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
Cohesion: 0.23
Nodes (9): ramps, inPlot(), layout, villageData(), villageNavigation(), villageStart, data, field (+1 more)

### Community 28 - "Community 28"
Cohesion: 0.21
Nodes (8): three, races, files, populate(), add(), Occlusion, roofRepeats(), tileRoof()

### Community 29 - "Community 29"
Cohesion: 0.18
Nodes (9): CAMERA_AZIMUTH, PlayerSnapshot, coordinateFormat, element(), formatCoordinate(), attachMap(), drawMap(), paint() (+1 more)

### Community 30 - "Community 30"
Cohesion: 0.22
Nodes (6): Race, grain(), terrainMesh(), WorldRenderer, RegionData, RegionObject

### Community 31 - "Community 31"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 32 - "Community 32"
Cohesion: 0.23
Nodes (8): createAvatar(), select(), update(), createProceduralAvatar(), groundTransition(), loadAnimatedAvatar(), release(), Triple

### Community 33 - "Community 33"
Cohesion: 0.26
Nodes (7): pairs(), position(), retargetMixamo(), append(), copy(), samples(), rotation()

### Community 34 - "Community 34"
Cohesion: 0.24
Nodes (8): candidates(), cellKey(), Cut, Face, traceContours(), WallMap, rampBox(), rampProfile()

### Community 35 - "Community 35"
Cohesion: 0.19
Nodes (4): png(), variants(), write_colors(), capture()

### Community 36 - "Community 36"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 38 - "Community 38"
Cohesion: 0.30
Nodes (7): plan(), convertPlan(), palette, convert(), download(), labels, drawPilot()

### Community 40 - "Community 40"
Cohesion: 0.27
Nodes (3): GameSession, PositionXZ, Region

### Community 41 - "Community 41"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 42 - "Community 42"
Cohesion: 0.20
Nodes (6): assert, bench, {chromium}, fs, old, paired

### Community 44 - "Community 44"
Cohesion: 0.25
Nodes (6): assert, {chromium}, config(), fs, measure(), {pathToFileURL}

### Community 45 - "Community 45"
Cohesion: 0.22
Nodes (5): arch, assert, bench, {chromium}, fs

### Community 47 - "Community 47"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 48 - "Community 48"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 49 - "Community 49"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 51 - "Community 51"
Cohesion: 0.33
Nodes (3): assert, {chromium}, fs

### Community 52 - "Community 52"
Cohesion: 0.33
Nodes (6): change(), choose(), configureMap(), draw(), selectTree(), update()

### Community 53 - "Community 53"
Cohesion: 0.40
Nodes (4): fail(), init(), init(), register()

### Community 54 - "Community 54"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Keyboard` connect `Community 12` to `Community 21`, `Community 29`, `Community 53`?**
  _High betweenness centrality (0.105) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `createPinavia()` (e.g. with `draw()` and `init()`) actually correct?**
  _`createPinavia()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.07289002557544758 - nodes in this community are weakly interconnected._
- **Why does `three` connect `Community 28` to `Community 1`, `Community 2`, `Community 4`, `Community 6`, `Community 10`, `Community 11`, `Community 18`, `Community 20`, `Community 27`, `Community 30`, `Community 32`, `Community 33`?**
  _High betweenness centrality (0.093) - this node is a cross-community bridge._
- **Are the 13 inferred relationships involving `start()` (e.g. with `changeZoom()` and `frame()`) actually correct?**
  _`start()` has 13 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.08484848484848485 - nodes in this community are weakly interconnected._
- **Why does `start()` connect `Community 21` to `Community 5`, `Community 11`, `Community 12`, `Community 18`, `Community 27`, `Community 29`, `Community 30`, `Community 40`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
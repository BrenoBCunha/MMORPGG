# Graph Report - MMORPGG  (2027-01-01)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1273 nodes · 3409 edges · 54 communities (50 shown, 4 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 82 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5f419b4c`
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
- Community 48
- Community 49
- Community 50
- Community 51
- Community 52
- Community 53

## God Nodes (most connected - your core abstractions)
1. `compileRegion()` - 54 edges
2. `createPinavia()` - 42 edges
3. `CatalogPanel` - 33 edges
4. `parseRegion()` - 30 edges
5. `three` - 29 edges
6. `createRegion()` - 28 edges
7. `wallsOf()` - 28 edges
8. `Editor` - 27 edges
9. `materialAt()` - 27 edges
10. `start()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `demo()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-ui-r1.test.ts → src/forge/region.ts
- `platform()` --calls--> `anchorRamp()`  [EXTRACTED]
  tests/forge-parallel.test.ts → src/forge/ramp.ts
- `slope()` --calls--> `snapDiagonal()`  [EXTRACTED]
  tests/forge-diagonal.test.ts → src/forge/terrain.ts
- `terrain()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-contours.test.ts → src/forge/region.ts
- `corner()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-junctions.test.ts → src/forge/region.ts

## Import Cycles
- 2-file cycle: `src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/ramp.ts`
- 3-file cycle: `src/forge/contours.ts -> src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/contours.ts`

## Communities (54 total, 4 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (65): ramps, inPlot(), layout, trailDistance(), villageData(), villageNavigation(), villageStart, maskSize() (+57 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (69): validScales(), textureCanvas(), verifyTextures(), BrushShape, cell(), paintBox(), snapRamp(), Tool (+61 more)

### Community 2 - "Community 2"
Cohesion: 0.10
Nodes (36): assets, catalog, brushMeters, Editor, Stroke, withRamp(), createRegion(), parseRegion() (+28 more)

### Community 3 - "Community 3"
Cohesion: 0.07
Nodes (37): channel(), fade(), hills(), mix(), sculpt(), villageRelief(), level(), resolveRamps() (+29 more)

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (9): compact(), metadata(), place(), uri(), classify(), scan(), uri(), write() (+1 more)

### Community 5 - "Community 5"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 6 - "Community 6"
Cohesion: 0.12
Nodes (9): TileScale, RampAnchor, CompiledRegion, Transitions, Area, colors, Floor, unit() (+1 more)

### Community 7 - "Community 7"
Cohesion: 0.15
Nodes (31): clearFine(), Layer, Ramp, sweep(), trace(), writeCode(), contains(), owner() (+23 more)

### Community 7 - "Community 7"
Cohesion: 0.09
Nodes (3): inspect(), setup(), sample()

### Community 8 - "Community 8"
Cohesion: 0.13
Nodes (6): Transitions, unit(), View, cliffArray(), createTerraceLab(), setCustom()

### Community 9 - "Community 9"
Cohesion: 0.10
Nodes (17): key, start(), frame(), refreshFocus(), setActive(), updatePosition(), CAMERA_AZIMUTH, coordinateFormat (+9 more)

### Community 10 - "Community 10"
Cohesion: 0.12
Nodes (14): three, Race, files, populate(), add(), landscape(), Occlusion, roofRepeats() (+6 more)

### Community 11 - "Community 11"
Cohesion: 0.12
Nodes (18): contact(), points(), smooth(), decode(), depth(), dims(), display_size(), encode() (+10 more)

### Community 12 - "Community 12"
Cohesion: 0.08
Nodes (11): build_polyhaven_pbr(), inspect_exported_glb(), load_source(), normalize_mesh(), rebuild_gltf_pbr_textures(), render_iso(), resize_image_fresh(), details() (+3 more)

### Community 13 - "Community 13"
Cohesion: 0.15
Nodes (20): centers, candidates(), cellKey(), Cut, Face, traceContours(), WallMap, Junction (+12 more)

### Community 14 - "Community 14"
Cohesion: 0.09
Nodes (28): buckets, categories, change(), choose(), clearing, configureMap(), draw(), fract() (+20 more)

### Community 15 - "Community 15"
Cohesion: 0.12
Nodes (14): GameSession, Block, Cell, constrain(), distance(), insideInterval(), NavigationMap, ObstacleFootprint (+6 more)

### Community 16 - "Community 16"
Cohesion: 0.23
Nodes (6): buttons(), CatalogPanel, el(), input(), select(), Placement

### Community 17 - "Community 17"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 18 - "Community 18"
Cohesion: 0.15
Nodes (16): Pine, Forest, forestTrees(), hasText(), loadRegion(), RegionData, RegionExit, requireValue() (+8 more)

### Community 19 - "Community 19"
Cohesion: 0.20
Nodes (15): allowsDetail(), footprint(), obstruction(), overlaps(), pad(), placementError(), PlacementIndex, PlacementRules (+7 more)

### Community 20 - "Community 20"
Cohesion: 0.14
Nodes (16): footprints, hybrid, placements, Species, species, stations, Asset, Batch (+8 more)

### Community 21 - "Community 21"
Cohesion: 0.13
Nodes (8): ContactMap, pineCrown(), canopy(), pines, Plant, sectorsOf(), undergrowth(), vegetation()

### Community 22 - "Community 22"
Cohesion: 0.16
Nodes (10): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, STEP_SECONDS, field, noDirection, field (+2 more)

### Community 23 - "Community 23"
Cohesion: 0.19
Nodes (18): published, placeObject(), commitTransform(), degreesToYaw(), NON_TEXT_INPUT_TYPES, percentToScale(), SCALE_MAX, SCALE_MIN (+10 more)

### Community 24 - "Community 24"
Cohesion: 0.21
Nodes (17): bake(), base(), clean(), collapse(), detail_maps(), evaluate(), export(), focus_atlas() (+9 more)

### Community 25 - "Community 25"
Cohesion: 0.17
Nodes (17): junctions(), check(), compileRegion(), index(), level(), diagonalProfile(), diagonalLip(), edgeKey() (+9 more)

### Community 26 - "Community 26"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 27 - "Community 27"
Cohesion: 0.12
Nodes (19): cache, change(), decoded, draw(), fail(), frames, guides, homes (+11 more)

### Community 28 - "Community 28"
Cohesion: 0.22
Nodes (9): BrushPanel, preset(), number(), el(), input(), option(), ForgeSource, Brush (+1 more)

### Community 29 - "Community 29"
Cohesion: 0.22
Nodes (12): materials, alphabet, capacity, checkHeader(), checkSize(), compact(), Custom, groups (+4 more)

### Community 30 - "Community 30"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 31 - "Community 31"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 32 - "Community 32"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 33 - "Community 33"
Cohesion: 0.22
Nodes (9): read(), houses(), align(), load(), panel(), place(), plants(), scaled() (+1 more)

### Community 34 - "Community 34"
Cohesion: 0.21
Nodes (9): createAvatar(), select(), update(), createProceduralAvatar(), groundTransition(), loadAnimatedAvatar(), races, release() (+1 more)

### Community 35 - "Community 35"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 36 - "Community 36"
Cohesion: 0.20
Nodes (11): candidates(), cellKey(), Cut, Face, traceContours(), WallMap, Junction, RampAnchor (+3 more)

### Community 37 - "Community 37"
Cohesion: 0.14
Nodes (12): Asset, CatalogItem, forgeLiveProps, paintCodes, plantSpecs, Presentation, props, Section (+4 more)

### Community 38 - "Community 38"
Cohesion: 0.26
Nodes (7): pairs(), position(), retargetMixamo(), append(), copy(), samples(), rotation()

### Community 39 - "Community 39"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 41 - "Community 41"
Cohesion: 0.24
Nodes (4): png(), variants(), write_colors(), capture()

### Community 42 - "Community 42"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 43 - "Community 43"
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
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 10` to `Community 0`, `Community 2`, `Community 3`, `Community 6`, `Community 17`, `Community 20`, `Community 21`, `Community 34`, `Community 38`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `createPinavia()` (e.g. with `draw()` and `init()`) actually correct?**
  _`createPinavia()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.051096491228070175 - nodes in this community are weakly interconnected._
- **Why does `compileRegion()` connect `Community 25` to `Community 1`, `Community 2`, `Community 3`, `Community 7`, `Community 9`, `Community 13`, `Community 18`, `Community 19`, `Community 23`, `Community 29`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.06421052631578947 - nodes in this community are weakly interconnected._
- **Why does `randomSequence()` connect `Community 9` to `Community 0`, `Community 10`, `Community 13`, `Community 18`, `Community 19`, `Community 21`, `Community 25`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.103954802259887 - nodes in this community are weakly interconnected._
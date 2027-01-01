# Graph Report - MMORPGG  (2027-01-01)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1210 nodes · 3233 edges · 54 communities (50 shown, 4 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 76 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f7ccf4c1`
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
9. `start()` - 27 edges
10. `materialAt()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `demo()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-ui-r1.test.ts → src/forge/region.ts
- `demo()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-diagonal.test.ts → src/forge/region.ts
- `checkMesh()` --calls--> `compileRegion()`  [EXTRACTED]
  tests/forge-contours.test.ts → src/forge/region.ts
- `make()` --calls--> `textureId()`  [EXTRACTED]
  tests/forge-custom.test.ts → src/forge/custom.ts
- `terrain()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-contours.test.ts → src/forge/region.ts

## Import Cycles
- 2-file cycle: `src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/ramp.ts`
- 3-file cycle: `src/forge/contours.ts -> src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/contours.ts`

## Communities (54 total, 4 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.07
Nodes (65): validScales(), textureCanvas(), validCustom(), verifyTextures(), BrushShape, cell(), snapRamp(), Tool (+57 more)

### Community 1 - "Community 1"
Cohesion: 0.07
Nodes (46): inPlot(), trailDistance(), applyRetroFilter(), ForgeAssets, isStandaloneGlb(), load(), LOL_TINT, packageName() (+38 more)

### Community 2 - "Community 2"
Cohesion: 0.09
Nodes (26): three, ContactMap, files, populate(), add(), landscape(), Pine, Occlusion (+18 more)

### Community 3 - "Community 3"
Cohesion: 0.07
Nodes (39): channel(), fade(), hills(), mix(), sculpt(), villageRelief(), centers, level() (+31 more)

### Community 4 - "Community 4"
Cohesion: 0.12
Nodes (32): assets, brushMeters, Editor, Stroke, withRamp(), anchorRamp(), createRegion(), parseRegion() (+24 more)

### Community 5 - "Community 5"
Cohesion: 0.13
Nodes (45): clearFine(), Layer, paintBox(), Ramp, sweep(), trace(), writeCode(), contains() (+37 more)

### Community 6 - "Community 6"
Cohesion: 0.09
Nodes (19): CompiledRegion, maskSize(), paintPixels(), Transitions, Area, colors, Floor, unit() (+11 more)

### Community 7 - "Community 7"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 8 - "Community 8"
Cohesion: 0.08
Nodes (7): compact(), metadata(), uri(), classify(), scan(), uri(), write()

### Community 9 - "Community 9"
Cohesion: 0.09
Nodes (28): buckets, categories, change(), choose(), clearing, configureMap(), draw(), fract() (+20 more)

### Community 10 - "Community 10"
Cohesion: 0.13
Nodes (12): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, GameSession, STEP_SECONDS, Region, field (+4 more)

### Community 11 - "Community 11"
Cohesion: 0.23
Nodes (6): buttons(), CatalogPanel, el(), input(), select(), Placement

### Community 12 - "Community 12"
Cohesion: 0.12
Nodes (12): contact(), points(), smooth(), acc(), append(), attribute(), bake(), linear() (+4 more)

### Community 13 - "Community 13"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 14 - "Community 14"
Cohesion: 0.18
Nodes (15): allowsDetail(), published, footprint(), obstruction(), overlaps(), pad(), placementError(), PlacementIndex (+7 more)

### Community 15 - "Community 15"
Cohesion: 0.18
Nodes (20): catalog, placeObject(), commitTransform(), degreesToYaw(), isEditableField(), NON_TEXT_INPUT_TYPES, percentToScale(), SCALE_MAX (+12 more)

### Community 16 - "Community 16"
Cohesion: 0.13
Nodes (18): rampBox(), rampProfile(), check(), compileRegion(), index(), level(), diagonalProfile(), diagonalLip() (+10 more)

### Community 17 - "Community 17"
Cohesion: 0.14
Nodes (13): layout, villageData(), villageNavigation(), villageStart, CAMERA_AZIMUTH, element(), attachMap(), drawMap() (+5 more)

### Community 18 - "Community 18"
Cohesion: 0.14
Nodes (16): footprints, hybrid, placements, Species, species, stations, Asset, Batch (+8 more)

### Community 20 - "Community 20"
Cohesion: 0.13
Nodes (10): start(), frame(), refreshFocus(), setActive(), updatePosition(), PlayerSnapshot, coordinateFormat, formatCoordinate() (+2 more)

### Community 21 - "Community 21"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 22 - "Community 22"
Cohesion: 0.12
Nodes (19): cache, change(), decoded, draw(), fail(), frames, guides, homes (+11 more)

### Community 23 - "Community 23"
Cohesion: 0.11
Nodes (3): read(), block(), change()

### Community 24 - "Community 24"
Cohesion: 0.18
Nodes (12): Block, blocksSegment(), Cell, constrain(), distance(), insideInterval(), NavigationMap, ObstacleFootprint (+4 more)

### Community 25 - "Community 25"
Cohesion: 0.20
Nodes (9): BrushPanel, preset(), number(), el(), input(), option(), vegetationCatalog, Brush (+1 more)

### Community 26 - "Community 26"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 27 - "Community 27"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 28 - "Community 28"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 29 - "Community 29"
Cohesion: 0.12
Nodes (13): Asset, CatalogItem, forgeLiveProps, plantSpecs, Presentation, props, Section, subgroupsOf() (+5 more)

### Community 30 - "Community 30"
Cohesion: 0.14
Nodes (3): inspect_exported_glb(), info(), glb()

### Community 31 - "Community 31"
Cohesion: 0.22
Nodes (10): hasText(), loadRegion(), requireValue(), plan(), convertPlan(), palette, convert(), download() (+2 more)

### Community 32 - "Community 32"
Cohesion: 0.16
Nodes (7): build_polyhaven_pbr(), normalize_mesh(), rebuild_gltf_pbr_textures(), render_iso(), resize_image_fresh(), place(), setup()

### Community 33 - "Community 33"
Cohesion: 0.25
Nodes (11): materials, paintCodes, alphabet, checkHeader(), checkSize(), Custom, groups, processImage() (+3 more)

### Community 34 - "Community 34"
Cohesion: 0.21
Nodes (9): createAvatar(), select(), update(), createProceduralAvatar(), groundTransition(), loadAnimatedAvatar(), races, release() (+1 more)

### Community 35 - "Community 35"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 36 - "Community 36"
Cohesion: 0.16
Nodes (3): load_source(), details(), load()

### Community 37 - "Community 37"
Cohesion: 0.26
Nodes (7): pairs(), position(), retargetMixamo(), append(), copy(), samples(), rotation()

### Community 38 - "Community 38"
Cohesion: 0.17
Nodes (3): Race, WorldRenderer, PositionXZ

### Community 39 - "Community 39"
Cohesion: 0.19
Nodes (4): png(), variants(), write_colors(), capture()

### Community 40 - "Community 40"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 41 - "Community 41"
Cohesion: 0.29
Nodes (9): candidates(), cellKey(), Cut, Face, traceContours(), WallMap, Junction, RampAnchor (+1 more)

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

### Community 46 - "Community 46"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 48 - "Community 48"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 49 - "Community 49"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 50 - "Community 50"
Cohesion: 0.33
Nodes (3): assert, {chromium}, fs

### Community 52 - "Community 52"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 2` to `Community 1`, `Community 3`, `Community 4`, `Community 6`, `Community 13`, `Community 18`, `Community 34`, `Community 37`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `createPinavia()` (e.g. with `draw()` and `init()`) actually correct?**
  _`createPinavia()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.07002012072434607 - nodes in this community are weakly interconnected._
- **Why does `createPinavia()` connect `Community 1` to `Community 2`, `Community 3`, `Community 6`, `Community 17`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.0733099209833187 - nodes in this community are weakly interconnected._
- **Why does `CatalogPanel` connect `Community 11` to `Community 0`, `Community 6`, `Community 15`, `Community 25`, `Community 29`, `Community 47`, `Community 51`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.08959899749373433 - nodes in this community are weakly interconnected._
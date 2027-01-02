# Graph Report - MMORPGG  (2027-01-02)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1455 nodes · 3987 edges · 71 communities (61 shown, 10 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 85 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `dd493b16`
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
- Community 61
- Community 63
- Community 64
- Community 65
- Community 66
- Community 67

## God Nodes (most connected - your core abstractions)
1. `compileRegion()` - 59 edges
2. `createPinavia()` - 44 edges
3. `ForgeAssetConverterApp` - 41 edges
4. `CatalogPanel` - 36 edges
5. `three` - 32 edges
6. `createRegion()` - 30 edges
7. `parseRegion()` - 30 edges
8. `footprint()` - 30 edges
9. `Editor` - 29 edges
10. `wallsOf()` - 28 edges

## Surprising Connections (you probably didn't know these)
- `demo()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-ui-r1.test.ts → src/forge/region.ts
- `slope()` --calls--> `wallsOf()`  [EXTRACTED]
  tests/forge-diagonal.test.ts → src/forge/terrain.ts
- `terrain()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-contours.test.ts → src/forge/region.ts
- `corner()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-junctions.test.ts → src/forge/region.ts
- `divide()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-materials.test.ts → src/forge/region.ts

## Import Cycles
- 2-file cycle: `src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/ramp.ts`
- 3-file cycle: `src/forge/contours.ts -> src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/contours.ts`

## Communities (71 total, 10 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (66): BrushPanel, preset(), number(), el(), input(), option(), allowsDetail(), Asset (+58 more)

### Community 1 - "Community 1"
Cohesion: 0.11
Nodes (48): publish(), allowed, dimensions(), index(), inspect(), inspectGlb(), u(), visit() (+40 more)

### Community 2 - "Community 2"
Cohesion: 0.11
Nodes (36): assets, catalog, brushMeters, Editor, Stroke, withRamp(), createRegion(), parseRegion() (+28 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 4 - "Community 4"
Cohesion: 0.10
Nodes (16): key, start(), frame(), refreshFocus(), setActive(), updatePosition(), CAMERA_AZIMUTH, coordinateFormat (+8 more)

### Community 5 - "Community 5"
Cohesion: 0.11
Nodes (24): candidates(), cellKey(), Cut, Face, traceContours(), WallMap, alphabet, Junction (+16 more)

### Community 6 - "Community 6"
Cohesion: 0.09
Nodes (27): BrushShape, cell(), paintBox(), snapRamp(), Tool, paths, includeCatalog(), blendKeys (+19 more)

### Community 7 - "Community 7"
Cohesion: 0.13
Nodes (18): channel(), fade(), hills(), mix(), sculpt(), villageRelief(), layout, bridgePicking() (+10 more)

### Community 8 - "Community 8"
Cohesion: 0.13
Nodes (6): Transitions, unit(), View, cliffArray(), createTerraceLab(), setCustom()

### Community 10 - "Community 10"
Cohesion: 0.09
Nodes (28): buckets, categories, change(), choose(), clearing, configureMap(), draw(), fract() (+20 more)

### Community 11 - "Community 11"
Cohesion: 0.11
Nodes (13): normalize_mesh(), contact(), points(), smooth(), acc(), append(), attribute(), bake() (+5 more)

### Community 12 - "Community 12"
Cohesion: 0.13
Nodes (16): three, approximate(), rockBoxes(), rockPose(), balls(), Surface, alphaCaster(), caster() (+8 more)

### Community 13 - "Community 13"
Cohesion: 0.18
Nodes (15): files, populate(), landscape(), Pine, Occlusion, grain(), terrainMesh(), PlayerSnapshot (+7 more)

### Community 14 - "Community 14"
Cohesion: 0.10
Nodes (7): parse_args(), compact(), metadata(), uri(), uri(), write(), read()

### Community 15 - "Community 15"
Cohesion: 0.21
Nodes (22): contains(), junctions(), owner(), rampBounds(), codeAt(), diagonalLip(), edgeKey(), fillJoins() (+14 more)

### Community 16 - "Community 16"
Cohesion: 0.11
Nodes (6): load_source(), sample(), details(), info(), load(), glb()

### Community 17 - "Community 17"
Cohesion: 0.13
Nodes (13): _worker(), _allocate_glb_target(), build_parser(), collect_inputs(), discover_inputs(), _emit(), main(), make_library_identity() (+5 more)

### Community 18 - "Community 18"
Cohesion: 0.16
Nodes (13): backup(), browser(), files(), git(), mirror(), permitted(), prepare(), safe() (+5 more)

### Community 19 - "Community 19"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 20 - "Community 20"
Cohesion: 0.16
Nodes (21): materials, validScales(), Custom, textureCanvas(), validCustom(), verifyTextures(), importTexture(), Config (+13 more)

### Community 21 - "Community 21"
Cohesion: 0.16
Nodes (9): applyRetroFilter(), ForgeAssets, isStandaloneGlb(), load(), LOL_TINT, packageName(), PH_TINT, sectorKey() (+1 more)

### Community 22 - "Community 22"
Cohesion: 0.13
Nodes (11): build_pipeline_namespace(), clean_display_name(), ConverterConfig, default_output_root(), detect_restriction(), infer_defaults_from_inputs(), main(), open_folder_in_os() (+3 more)

### Community 24 - "Community 24"
Cohesion: 0.14
Nodes (16): footprints, hybrid, placements, Species, species, stations, Asset, Batch (+8 more)

### Community 25 - "Community 25"
Cohesion: 0.13
Nodes (8): ContactMap, pineCrown(), canopy(), pines, Plant, sectorsOf(), undergrowth(), vegetation()

### Community 26 - "Community 26"
Cohesion: 0.16
Nodes (10): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, STEP_SECONDS, field, noDirection, field (+2 more)

### Community 27 - "Community 27"
Cohesion: 0.24
Nodes (23): bindView(), busy(), button(), buttons(), change(), dialog(), el(), error() (+15 more)

### Community 28 - "Community 28"
Cohesion: 0.17
Nodes (23): contactImage(), liveGeometry(), rockContact(), createPinavia(), applyPalette(), change(), configureMap(), contactSettings() (+15 more)

### Community 29 - "Community 29"
Cohesion: 0.15
Nodes (12): createAvatar(), select(), update(), createProceduralAvatar(), groundTransition(), loadAnimatedAvatar(), races, release() (+4 more)

### Community 30 - "Community 30"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 31 - "Community 31"
Cohesion: 0.12
Nodes (19): cache, change(), decoded, draw(), fail(), frames, guides, homes (+11 more)

### Community 32 - "Community 32"
Cohesion: 0.16
Nodes (14): ramps, inPlot(), trailDistance(), villageData(), villageNavigation(), villageStart, corridors(), available() (+6 more)

### Community 33 - "Community 33"
Cohesion: 0.14
Nodes (13): footprint(), check(), compileRegion(), index(), inside(), level(), place(), diagonalProfile() (+5 more)

### Community 34 - "Community 34"
Cohesion: 0.13
Nodes (5): Race, WorldRenderer, GameSession, PositionXZ, Region

### Community 35 - "Community 35"
Cohesion: 0.18
Nodes (12): Block, blocksSegment(), Cell, constrain(), distance(), insideInterval(), NavigationMap, ObstacleFootprint (+4 more)

### Community 36 - "Community 36"
Cohesion: 0.20
Nodes (17): centers, level(), resolveRamps(), terraceField(), highWall(), rampAt(), rampMask(), unstable() (+9 more)

### Community 37 - "Community 37"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 38 - "Community 38"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 39 - "Community 39"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 40 - "Community 40"
Cohesion: 0.22
Nodes (11): clear_scene(), count_tris(), extract_zip_if_needed(), import_source_file(), is_exportable_mesh(), prepare_materials_for_objects(), process_job(), resize_image_deterministic() (+3 more)

### Community 41 - "Community 41"
Cohesion: 0.15
Nodes (8): build_polyhaven_pbr(), inspect_exported_glb(), rebuild_gltf_pbr_textures(), render_iso(), resize_image_fresh(), rock_proxy(), place(), setup()

### Community 42 - "Community 42"
Cohesion: 0.22
Nodes (10): hasText(), loadRegion(), requireValue(), plan(), convertPlan(), palette, convert(), download() (+2 more)

### Community 44 - "Community 44"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 45 - "Community 45"
Cohesion: 0.16
Nodes (4): png(), variants(), write_colors(), capture()

### Community 46 - "Community 46"
Cohesion: 0.30
Nodes (12): clearFine(), Layer, Ramp, sweep(), trace(), writeCode(), localPoint(), onLane() (+4 more)

### Community 47 - "Community 47"
Cohesion: 0.23
Nodes (9): paintCodes, checkHeader(), checkSize(), compact(), groups, processImage(), textureId(), Surface (+1 more)

### Community 48 - "Community 48"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 49 - "Community 49"
Cohesion: 0.29
Nodes (7): pairs(), position(), retargetMixamo(), append(), copy(), samples(), rotation()

### Community 50 - "Community 50"
Cohesion: 0.24
Nodes (9): cliffs, tiles, capacity, defaultTransitions, views, blendFunctions, blendSurface, maxFeather (+1 more)

### Community 51 - "Community 51"
Cohesion: 0.29
Nodes (9): addBridgeAndFences(), beam(), collect(), fence(), post(), groundLayer(), addTerrain(), maskCanvas() (+1 more)

### Community 52 - "Community 52"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 53 - "Community 53"
Cohesion: 0.20
Nodes (6): assert, bench, {chromium}, fs, old, paired

### Community 54 - "Community 54"
Cohesion: 0.36
Nodes (6): chunks(), extract(), structured(), pair(), read(), uncompress()

### Community 55 - "Community 55"
Cohesion: 0.36
Nodes (6): _check_json_tree(), GlbValidationError, _image_dimensions(), inspect_glb_r31(), visit(), _require()

### Community 56 - "Community 56"
Cohesion: 0.25
Nodes (6): assert, {chromium}, config(), fs, measure(), {pathToFileURL}

### Community 57 - "Community 57"
Cohesion: 0.22
Nodes (5): arch, assert, bench, {chromium}, fs

### Community 59 - "Community 59"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 60 - "Community 60"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 61 - "Community 61"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 63 - "Community 63"
Cohesion: 0.33
Nodes (3): assert, {chromium}, fs

### Community 64 - "Community 64"
Cohesion: 0.73
Nodes (5): Check-Program(), Check-PythonPackage(), Find-Program(), Invoke-SetupStep(), Report-Component()

### Community 65 - "Community 65"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 12` to `Community 1`, `Community 2`, `Community 5`, `Community 7`, `Community 13`, `Community 19`, `Community 21`, `Community 24`, `Community 25`, `Community 29`, `Community 49`, `Community 50`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `createPinavia()` (e.g. with `draw()` and `init()`) actually correct?**
  _`createPinavia()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05042016806722689 - nodes in this community are weakly interconnected._
- **Why does `compileRegion()` connect `Community 33` to `Community 0`, `Community 1`, `Community 2`, `Community 5`, `Community 6`, `Community 13`, `Community 15`, `Community 20`, `Community 27`, `Community 36`, `Community 42`, `Community 46`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.10576414595452142 - nodes in this community are weakly interconnected._
- **Why does `View` connect `Community 8` to `Community 0`, `Community 1`, `Community 5`, `Community 6`, `Community 15`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.11468926553672316 - nodes in this community are weakly interconnected._
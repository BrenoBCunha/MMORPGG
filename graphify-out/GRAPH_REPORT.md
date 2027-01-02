# Graph Report - MMORPGG  (2027-01-02)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1548 nodes · 4357 edges · 72 communities (65 shown, 7 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 85 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5417c4c1`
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
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 59
- Community 60
- Community 61
- Community 62
- Community 63
- Community 64
- Community 65
- Community 66
- Community 67
- Community 68

## God Nodes (most connected - your core abstractions)
1. `compileRegion()` - 60 edges
2. `ForgeAssetConverterApp` - 48 edges
3. `createPinavia()` - 44 edges
4. `CatalogPanel` - 36 edges
5. `manageModels()` - 36 edges
6. `createRegion()` - 32 edges
7. `three` - 32 edges
8. `requireModel()` - 31 edges
9. `footprint()` - 30 edges
10. `parseRegion()` - 30 edges

## Surprising Connections (you probably didn't know these)
- `demo()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-vegetation.test.ts → src/forge/region.ts
- `demo()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-ui-r1.test.ts → src/forge/region.ts
- `demo()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-diagonal.test.ts → src/forge/region.ts
- `readVale()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-meter.test.ts → src/forge/region.ts
- `line()` --calls--> `Stroke`  [EXTRACTED]
  tests/forge-meter.test.ts → src/forge/edit.ts

## Import Cycles
- 2-file cycle: `src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/ramp.ts`
- 3-file cycle: `src/forge/contours.ts -> src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/contours.ts`

## Communities (72 total, 7 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.07
Nodes (98): BatchImportOptions, BatchItem, BatchSummary, formatMiB(), LibraryTargetMode, MAX_STORAGE_BYTES, MAX_STORAGE_MODELS, prepareBatchImport() (+90 more)

### Community 1 - "Community 1"
Cohesion: 0.05
Nodes (20): analyze_inputs(), build_pipeline_namespace(), clean_display_name(), compute_window_layout(), ConverterConfig, default_output_root(), detect_package_for_path(), detect_restriction() (+12 more)

### Community 2 - "Community 2"
Cohesion: 0.13
Nodes (28): catalog, Editor, Stroke, anchorRamp(), createRegion(), parseRegion(), serializeRegion(), sizes (+20 more)

### Community 3 - "Community 3"
Cohesion: 0.08
Nodes (23): _worker(), _allocate_glb_target(), build_id_migration_map(), build_parser(), _check_json_tree(), classify_license_policy(), collect_inputs(), discover_inputs() (+15 more)

### Community 4 - "Community 4"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 5 - "Community 5"
Cohesion: 0.06
Nodes (3): uri(), uri(), write()

### Community 6 - "Community 6"
Cohesion: 0.09
Nodes (17): key, start(), frame(), refreshFocus(), setActive(), updatePosition(), CAMERA_AZIMUTH, coordinateFormat (+9 more)

### Community 7 - "Community 7"
Cohesion: 0.13
Nodes (22): approximate(), rockPose(), balls(), Surface, applyRetroFilter(), load(), LOL_TINT, PH_TINT (+14 more)

### Community 8 - "Community 8"
Cohesion: 0.09
Nodes (14): build_polyhaven_pbr(), load_source(), normalize_mesh(), rebuild_gltf_pbr_textures(), render_iso(), resize_image_fresh(), rock_proxy(), contact() (+6 more)

### Community 9 - "Community 9"
Cohesion: 0.12
Nodes (24): assets, TileScale, candidates(), cellKey(), Cut, Face, traceContours(), WallMap (+16 more)

### Community 10 - "Community 10"
Cohesion: 0.21
Nodes (5): buttons(), CatalogPanel, el(), input(), Placement

### Community 11 - "Community 11"
Cohesion: 0.16
Nodes (15): three, files, populate(), add(), landscape(), Pine, Occlusion, roofRepeats() (+7 more)

### Community 12 - "Community 12"
Cohesion: 0.15
Nodes (19): allowsDetail(), footprint(), obstruction(), overlaps(), pad(), placementError(), PlacementIndex, PlacementRules (+11 more)

### Community 13 - "Community 13"
Cohesion: 0.09
Nodes (28): buckets, categories, change(), choose(), clearing, configureMap(), draw(), fract() (+20 more)

### Community 14 - "Community 14"
Cohesion: 0.11
Nodes (8): inspect_exported_glb(), sample(), compact(), metadata(), place(), glb(), setup(), read()

### Community 15 - "Community 15"
Cohesion: 0.14
Nodes (25): BatchFocus, Axis, rockFields, select(), published, defaults(), placeObject(), commitTransform() (+17 more)

### Community 16 - "Community 16"
Cohesion: 0.20
Nodes (23): contains(), junctions(), owner(), rampBounds(), codeAt(), diagonalLip(), edgeKey(), fillJoins() (+15 more)

### Community 17 - "Community 17"
Cohesion: 0.15
Nodes (25): centers, level(), resolveRamps(), terraceField(), highWall(), rampAt(), rampMask(), unstable() (+17 more)

### Community 18 - "Community 18"
Cohesion: 0.16
Nodes (3): CompiledRegion, unit(), View

### Community 19 - "Community 19"
Cohesion: 0.16
Nodes (13): backup(), browser(), files(), git(), mirror(), permitted(), prepare(), safe() (+5 more)

### Community 20 - "Community 20"
Cohesion: 0.13
Nodes (12): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, GameSession, STEP_SECONDS, PositionXZ, Region (+4 more)

### Community 21 - "Community 21"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 22 - "Community 22"
Cohesion: 0.10
Nodes (22): BrushShape, cell(), snapRamp(), Tool, withRamp(), paths, blendKeys, candidate() (+14 more)

### Community 23 - "Community 23"
Cohesion: 0.12
Nodes (18): alphabet, compact(), brushMeters, clearFine(), Layer, paintBox(), Ramp, sweep() (+10 more)

### Community 24 - "Community 24"
Cohesion: 0.11
Nodes (11): createAvatar(), select(), update(), createProceduralAvatar(), groundTransition(), loadAnimatedAvatar(), Race, races (+3 more)

### Community 25 - "Community 25"
Cohesion: 0.15
Nodes (24): createPinavia(), applyPalette(), change(), configureMap(), contactSettings(), corridors(), available(), nearby() (+16 more)

### Community 26 - "Community 26"
Cohesion: 0.22
Nodes (24): bindView(), busy(), button(), buttons(), change(), dialog(), el(), error() (+16 more)

### Community 27 - "Community 27"
Cohesion: 0.14
Nodes (16): footprints, hybrid, placements, Species, species, stations, Asset, Batch (+8 more)

### Community 28 - "Community 28"
Cohesion: 0.13
Nodes (8): ContactMap, pineCrown(), canopy(), pines, Plant, sectorsOf(), undergrowth(), vegetation()

### Community 29 - "Community 29"
Cohesion: 0.17
Nodes (14): forestTrees(), hasText(), loadRegion(), RegionExit, requireValue(), Spawn, plan(), field (+6 more)

### Community 30 - "Community 30"
Cohesion: 0.14
Nodes (21): validScales(), textureCanvas(), validCustom(), Config, database(), defaults(), includeCatalog(), labels (+13 more)

### Community 31 - "Community 31"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 32 - "Community 32"
Cohesion: 0.12
Nodes (19): cache, change(), decoded, draw(), fail(), frames, guides, homes (+11 more)

### Community 34 - "Community 34"
Cohesion: 0.16
Nodes (12): Block, blocksSegment(), Cell, constrain(), distance(), insideInterval(), NavigationMap, ObstacleFootprint (+4 more)

### Community 35 - "Community 35"
Cohesion: 0.25
Nodes (13): channel(), fade(), hills(), mix(), sculpt(), villageRelief(), bridgePicking(), createLab() (+5 more)

### Community 36 - "Community 36"
Cohesion: 0.22
Nodes (9): BrushPanel, preset(), number(), el(), input(), option(), ForgeSource, Brush (+1 more)

### Community 37 - "Community 37"
Cohesion: 0.22
Nodes (4): ForgeAssets, isStandaloneGlb(), packageName(), sectorKey()

### Community 38 - "Community 38"
Cohesion: 0.20
Nodes (12): clear_scene(), count_tris(), extract_zip_if_needed(), import_source_file(), is_exportable_mesh(), parse_args(), prepare_materials_for_objects(), process_job() (+4 more)

### Community 39 - "Community 39"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 40 - "Community 40"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 41 - "Community 41"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 42 - "Community 42"
Cohesion: 0.21
Nodes (11): ramps, inPlot(), layout, trailDistance(), villageData(), villageNavigation(), villageStart, naturalDetails() (+3 more)

### Community 43 - "Community 43"
Cohesion: 0.15
Nodes (13): cliffs, materials, tiles, capacity, defaultTransitions, cliffArray(), createTerraceLab(), setCustom() (+5 more)

### Community 44 - "Community 44"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 45 - "Community 45"
Cohesion: 0.20
Nodes (8): acc(), append(), attribute(), bake(), linear(), pixels(), stream(), view()

### Community 46 - "Community 46"
Cohesion: 0.16
Nodes (4): png(), variants(), write_colors(), capture()

### Community 47 - "Community 47"
Cohesion: 0.15
Nodes (13): Asset, CatalogBucket, catalogBuckets(), CatalogItem, forgeLiveProps, plantSpecs, Presentation, props (+5 more)

### Community 48 - "Community 48"
Cohesion: 0.27
Nodes (10): paintCodes, checkHeader(), checkSize(), Custom, groups, processImage(), textureId(), verifyTextures() (+2 more)

### Community 49 - "Community 49"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 50 - "Community 50"
Cohesion: 0.29
Nodes (7): pairs(), position(), retargetMixamo(), append(), copy(), samples(), rotation()

### Community 51 - "Community 51"
Cohesion: 0.29
Nodes (9): addBridgeAndFences(), beam(), collect(), fence(), post(), groundLayer(), addTerrain(), maskCanvas() (+1 more)

### Community 52 - "Community 52"
Cohesion: 0.22
Nodes (4): heightfield(), barriers(), maxSlope(), rebuild()

### Community 53 - "Community 53"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 54 - "Community 54"
Cohesion: 0.20
Nodes (6): assert, bench, {chromium}, fs, old, paired

### Community 55 - "Community 55"
Cohesion: 0.36
Nodes (6): chunks(), extract(), structured(), pair(), read(), uncompress()

### Community 56 - "Community 56"
Cohesion: 0.28
Nodes (6): check(), compileRegion(), index(), level(), diagonalProfile(), validTransitions()

### Community 57 - "Community 57"
Cohesion: 0.25
Nodes (6): assert, {chromium}, config(), fs, measure(), {pathToFileURL}

### Community 58 - "Community 58"
Cohesion: 0.22
Nodes (5): arch, assert, bench, {chromium}, fs

### Community 60 - "Community 60"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 62 - "Community 62"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 63 - "Community 63"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 64 - "Community 64"
Cohesion: 0.33
Nodes (3): assert, {chromium}, fs

### Community 65 - "Community 65"
Cohesion: 0.73
Nodes (5): Check-Program(), Check-PythonPackage(), Find-Program(), Invoke-SetupStep(), Report-Component()

### Community 66 - "Community 66"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

### Community 68 - "Community 68"
Cohesion: 0.83
Nodes (3): customParts(), decode(), measure()

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 11` to `Community 2`, `Community 7`, `Community 9`, `Community 21`, `Community 24`, `Community 27`, `Community 28`, `Community 35`, `Community 43`, `Community 50`, `Community 68`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `createPinavia()` (e.g. with `draw()` and `init()`) actually correct?**
  _`createPinavia()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.06896551724137931 - nodes in this community are weakly interconnected._
- **Why does `compileRegion()` connect `Community 56` to `Community 0`, `Community 2`, `Community 6`, `Community 9`, `Community 12`, `Community 15`, `Community 16`, `Community 17`, `Community 22`, `Community 23`, `Community 26`, `Community 29`, `Community 30`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.050980392156862744 - nodes in this community are weakly interconnected._
- **Why does `GameSession` connect `Community 20` to `Community 2`, `Community 6`, `Community 27`, `Community 29`, `Community 34`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.1334841628959276 - nodes in this community are weakly interconnected._
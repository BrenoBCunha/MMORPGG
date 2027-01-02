# Graph Report - MMORPGG  (2027-01-02)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1479 nodes · 4056 edges · 65 communities (56 shown, 9 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 85 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1130fd88`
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

## God Nodes (most connected - your core abstractions)
1. `compileRegion()` - 59 edges
2. `ForgeAssetConverterApp` - 45 edges
3. `createPinavia()` - 44 edges
4. `CatalogPanel` - 36 edges
5. `three` - 32 edges
6. `createRegion()` - 31 edges
7. `parseRegion()` - 30 edges
8. `footprint()` - 30 edges
9. `Editor` - 29 edges
10. `setup()` - 28 edges

## Surprising Connections (you probably didn't know these)
- `demo()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-ui-r1.test.ts → src/forge/region.ts
- `demo()` --calls--> `parseRegion()`  [EXTRACTED]
  tests/forge-rock.test.ts → src/forge/region.ts
- `checkMesh()` --calls--> `compileRegion()`  [EXTRACTED]
  tests/forge-contours.test.ts → src/forge/region.ts
- `make()` --calls--> `textureId()`  [EXTRACTED]
  tests/forge-custom.test.ts → src/forge/custom.ts
- `slope()` --calls--> `wallsOf()`  [EXTRACTED]
  tests/forge-diagonal.test.ts → src/forge/terrain.ts

## Import Cycles
- 2-file cycle: `src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/ramp.ts`
- 3-file cycle: `src/forge/contours.ts -> src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/contours.ts`

## Communities (65 total, 9 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (57): customParts(), decode(), measure(), applyRetroFilter(), ForgeAssets, isStandaloneGlb(), load(), LOL_TINT (+49 more)

### Community 1 - "Community 1"
Cohesion: 0.07
Nodes (66): validScales(), textureCanvas(), verifyTextures(), BrushShape, cell(), snapRamp(), Tool, paths (+58 more)

### Community 2 - "Community 2"
Cohesion: 0.07
Nodes (41): channel(), fade(), hills(), mix(), sculpt(), villageRelief(), centers, level() (+33 more)

### Community 3 - "Community 3"
Cohesion: 0.12
Nodes (46): allowed, dimensions(), index(), inspect(), inspectGlb(), u(), visit(), limit (+38 more)

### Community 4 - "Community 4"
Cohesion: 0.12
Nodes (33): brushMeters, Editor, Stroke, withRamp(), anchorRamp(), createRegion(), parseRegion(), serializeRegion() (+25 more)

### Community 5 - "Community 5"
Cohesion: 0.08
Nodes (22): _allocate_glb_target(), build_id_migration_map(), build_parser(), _check_json_tree(), classify_license_policy(), collect_inputs(), discover_inputs(), _emit() (+14 more)

### Community 6 - "Community 6"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 7 - "Community 7"
Cohesion: 0.12
Nodes (22): allowsDetail(), PlacementGroup, footprint(), obstruction(), overlaps(), pad(), Placement, placementError() (+14 more)

### Community 8 - "Community 8"
Cohesion: 0.11
Nodes (16): ContactMap, landscape(), Pine, pineCrown(), canopy(), pines, Plant, sectorsOf() (+8 more)

### Community 9 - "Community 9"
Cohesion: 0.10
Nodes (17): key, start(), frame(), refreshFocus(), setActive(), updatePosition(), CAMERA_AZIMUTH, PlayerSnapshot (+9 more)

### Community 10 - "Community 10"
Cohesion: 0.11
Nodes (13): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, GameSession, STEP_SECONDS, PositionXZ, Region (+5 more)

### Community 11 - "Community 11"
Cohesion: 0.10
Nodes (25): assets, maxSlope, rampPoint(), rampProfile(), run, check(), compileRegion(), index() (+17 more)

### Community 12 - "Community 12"
Cohesion: 0.14
Nodes (12): three, Race, files, populate(), add(), Occlusion, roofRepeats(), tileRoof() (+4 more)

### Community 13 - "Community 13"
Cohesion: 0.21
Nodes (4): buttons(), CatalogPanel, el(), input()

### Community 15 - "Community 15"
Cohesion: 0.09
Nodes (28): buckets, categories, change(), choose(), clearing, configureMap(), draw(), fract() (+20 more)

### Community 16 - "Community 16"
Cohesion: 0.14
Nodes (15): backup(), browser(), files(), git(), mirror(), permitted(), prepare(), safe() (+7 more)

### Community 17 - "Community 17"
Cohesion: 0.11
Nodes (15): clear_scene(), count_tris(), extract_zip_if_needed(), import_source_file(), is_exportable_mesh(), prepare_materials_for_objects(), process_job(), resize_image_deterministic() (+7 more)

### Community 18 - "Community 18"
Cohesion: 0.08
Nodes (21): Asset, CatalogItem, cliffs, forgeLiveProps, plantSpecs, Presentation, props, publish() (+13 more)

### Community 19 - "Community 19"
Cohesion: 0.15
Nodes (25): catalog, Axis, rockFields, select(), placeObject(), commitTransform(), degreesToYaw(), isEditableField() (+17 more)

### Community 20 - "Community 20"
Cohesion: 0.15
Nodes (4): CompiledRegion, Transitions, unit(), View

### Community 21 - "Community 21"
Cohesion: 0.10
Nodes (7): parse_args(), compact(), metadata(), uri(), uri(), write(), read()

### Community 22 - "Community 22"
Cohesion: 0.15
Nodes (20): materials, paintCodes, tiles, alphabet, capacity, checkHeader(), checkSize(), Custom (+12 more)

### Community 23 - "Community 23"
Cohesion: 0.22
Nodes (23): contains(), junctions(), owner(), rampBounds(), codeAt(), edgeKey(), fillJoins(), fineCode() (+15 more)

### Community 24 - "Community 24"
Cohesion: 0.12
Nodes (12): contact(), points(), smooth(), acc(), append(), attribute(), bake(), linear() (+4 more)

### Community 25 - "Community 25"
Cohesion: 0.10
Nodes (3): inspect_exported_glb(), sample(), glb()

### Community 26 - "Community 26"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 28 - "Community 28"
Cohesion: 0.14
Nodes (16): footprints, hybrid, placements, Species, species, stations, Asset, Batch (+8 more)

### Community 29 - "Community 29"
Cohesion: 0.15
Nodes (10): analyze_inputs(), build_pipeline_namespace(), ConverterConfig, detect_restriction(), evaluate_license_state(), infer_defaults_from_inputs(), main(), run_environment_check() (+2 more)

### Community 30 - "Community 30"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 31 - "Community 31"
Cohesion: 0.12
Nodes (19): cache, change(), decoded, draw(), fail(), frames, guides, homes (+11 more)

### Community 32 - "Community 32"
Cohesion: 0.22
Nodes (15): clearFine(), Layer, paintBox(), Ramp, sweep(), trace(), writeCode(), localPoint() (+7 more)

### Community 33 - "Community 33"
Cohesion: 0.18
Nodes (12): Block, blocksSegment(), Cell, constrain(), distance(), insideInterval(), NavigationMap, ObstacleFootprint (+4 more)

### Community 34 - "Community 34"
Cohesion: 0.12
Nodes (4): png(), variants(), write_colors(), capture()

### Community 35 - "Community 35"
Cohesion: 0.20
Nodes (9): BrushPanel, preset(), number(), el(), input(), option(), vegetationCatalog, Brush (+1 more)

### Community 36 - "Community 36"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 37 - "Community 37"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 38 - "Community 38"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 39 - "Community 39"
Cohesion: 0.14
Nodes (8): build_polyhaven_pbr(), normalize_mesh(), rebuild_gltf_pbr_textures(), render_iso(), resize_image_fresh(), rock_proxy(), place(), setup()

### Community 40 - "Community 40"
Cohesion: 0.22
Nodes (10): hasText(), loadRegion(), requireValue(), plan(), convertPlan(), palette, convert(), download() (+2 more)

### Community 41 - "Community 41"
Cohesion: 0.17
Nodes (4): _worker(), format_bytes(), detect_blender_version(), find_blender()

### Community 42 - "Community 42"
Cohesion: 0.21
Nodes (9): createAvatar(), select(), update(), createProceduralAvatar(), groundTransition(), loadAnimatedAvatar(), races, release() (+1 more)

### Community 43 - "Community 43"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 44 - "Community 44"
Cohesion: 0.24
Nodes (11): candidates(), cellKey(), Cut, Face, traceContours(), WallMap, Junction, RampAnchor (+3 more)

### Community 45 - "Community 45"
Cohesion: 0.26
Nodes (7): pairs(), position(), retargetMixamo(), append(), copy(), samples(), rotation()

### Community 46 - "Community 46"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 47 - "Community 47"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 48 - "Community 48"
Cohesion: 0.20
Nodes (6): assert, bench, {chromium}, fs, old, paired

### Community 49 - "Community 49"
Cohesion: 0.36
Nodes (6): chunks(), extract(), structured(), pair(), read(), uncompress()

### Community 50 - "Community 50"
Cohesion: 0.25
Nodes (6): assert, {chromium}, config(), fs, measure(), {pathToFileURL}

### Community 51 - "Community 51"
Cohesion: 0.22
Nodes (5): arch, assert, bench, {chromium}, fs

### Community 53 - "Community 53"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 54 - "Community 54"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 55 - "Community 55"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 58 - "Community 58"
Cohesion: 0.33
Nodes (3): assert, {chromium}, fs

### Community 59 - "Community 59"
Cohesion: 0.73
Nodes (5): Check-Program(), Check-PythonPackage(), Find-Program(), Invoke-SetupStep(), Report-Component()

### Community 60 - "Community 60"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 12` to `Community 0`, `Community 2`, `Community 4`, `Community 7`, `Community 8`, `Community 11`, `Community 18`, `Community 22`, `Community 26`, `Community 28`, `Community 42`, `Community 45`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `createPinavia()` (e.g. with `draw()` and `init()`) actually correct?**
  _`createPinavia()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.059921710328214396 - nodes in this community are weakly interconnected._
- **Why does `View` connect `Community 20` to `Community 1`, `Community 3`, `Community 7`, `Community 11`, `Community 13`, `Community 18`, `Community 19`, `Community 23`, `Community 35`, `Community 56`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.06924882629107981 - nodes in this community are weakly interconnected._
- **Why does `createPinavia()` connect `Community 0` to `Community 2`, `Community 7`, `Community 8`, `Community 22`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.06502816180235535 - nodes in this community are weakly interconnected._
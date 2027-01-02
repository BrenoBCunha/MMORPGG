# Graph Report - MMORPGG  (2027-01-02)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1340 nodes · 3706 edges · 58 communities (54 shown, 4 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 80 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d2bb7f3b`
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

## God Nodes (most connected - your core abstractions)
1. `compileRegion()` - 59 edges
2. `createPinavia()` - 44 edges
3. `CatalogPanel` - 36 edges
4. `three` - 32 edges
5. `footprint()` - 30 edges
6. `createRegion()` - 30 edges
7. `parseRegion()` - 30 edges
8. `Editor` - 29 edges
9. `wallsOf()` - 28 edges
10. `setup()` - 28 edges

## Surprising Connections (you probably didn't know these)
- `slope()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-diagonal.test.ts → src/forge/region.ts
- `make()` --calls--> `textureId()`  [EXTRACTED]
  tests/forge-custom.test.ts → src/forge/custom.ts
- `platform()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-parallel.test.ts → src/forge/region.ts
- `terrain()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-contours.test.ts → src/forge/region.ts
- `corner()` --calls--> `createRegion()`  [EXTRACTED]
  tests/forge-junctions.test.ts → src/forge/region.ts

## Import Cycles
- 2-file cycle: `src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/ramp.ts`
- 3-file cycle: `src/forge/contours.ts -> src/forge/ramp.ts -> src/forge/terrain.ts -> src/forge/contours.ts`

## Communities (58 total, 4 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (104): centers, level(), resolveRamps(), terraceField(), highWall(), rampAt(), rampMask(), unstable() (+96 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (80): materials, paintCodes, validScales(), capacity, checkHeader(), checkSize(), Custom, groups (+72 more)

### Community 2 - "Community 2"
Cohesion: 0.12
Nodes (47): publish(), allowed, dimensions(), index(), inspect(), inspectGlb(), u(), visit() (+39 more)

### Community 3 - "Community 3"
Cohesion: 0.08
Nodes (34): Asset, assets, catalog, CatalogItem, forgeLiveProps, plantSpecs, Presentation, props (+26 more)

### Community 4 - "Community 4"
Cohesion: 0.06
Nodes (38): ao, boxPoint, buckets, change(), choose(), clearing, copy, draw() (+30 more)

### Community 5 - "Community 5"
Cohesion: 0.10
Nodes (24): channel(), fade(), hills(), mix(), sculpt(), villageRelief(), cliffs, tiles (+16 more)

### Community 6 - "Community 6"
Cohesion: 0.07
Nodes (5): uri(), classify(), scan(), uri(), write()

### Community 7 - "Community 7"
Cohesion: 0.11
Nodes (17): start(), frame(), refreshFocus(), setActive(), updatePosition(), CAMERA_AZIMUTH, PlayerSnapshot, coordinateFormat (+9 more)

### Community 8 - "Community 8"
Cohesion: 0.12
Nodes (6): CompiledRegion, unit(), View, cliffArray(), createTerraceLab(), setCustom()

### Community 9 - "Community 9"
Cohesion: 0.21
Nodes (4): buttons(), CatalogPanel, el(), input()

### Community 10 - "Community 10"
Cohesion: 0.09
Nodes (28): buckets, categories, change(), choose(), clearing, configureMap(), draw(), fract() (+20 more)

### Community 11 - "Community 11"
Cohesion: 0.16
Nodes (24): Axis, rockFields, select(), published, placeObject(), commitTransform(), degreesToYaw(), isEditableField() (+16 more)

### Community 12 - "Community 12"
Cohesion: 0.11
Nodes (8): parse_args(), inspect_exported_glb(), sample(), compact(), metadata(), info(), glb(), read()

### Community 13 - "Community 13"
Cohesion: 0.12
Nodes (12): contact(), points(), smooth(), acc(), append(), attribute(), bake(), linear() (+4 more)

### Community 14 - "Community 14"
Cohesion: 0.15
Nodes (14): build_parser(), _check_json_tree(), discover_inputs(), find_blender(), GlbValidationError, _image_dimensions(), inspect_glb_r31(), visit() (+6 more)

### Community 16 - "Community 16"
Cohesion: 0.09
Nodes (23): dependencies, three@0.187.0, devDependencies, @types/node@24.19.5, @types/three@0.187.0, typescript@6.0.3, vite@8.4.4, engines (+15 more)

### Community 17 - "Community 17"
Cohesion: 0.14
Nodes (10): Keyboard, movementKeys, toWorldDirection(), DirectionXZ, STEP_SECONDS, field, noDirection, field (+2 more)

### Community 18 - "Community 18"
Cohesion: 0.19
Nodes (15): allowsDetail(), footprint(), obstruction(), overlaps(), pad(), placementError(), PlacementIndex, PlacementRules (+7 more)

### Community 19 - "Community 19"
Cohesion: 0.11
Nodes (8): build_polyhaven_pbr(), load_source(), normalize_mesh(), rebuild_gltf_pbr_textures(), resize_image_fresh(), rock_proxy(), details(), load()

### Community 20 - "Community 20"
Cohesion: 0.16
Nodes (16): Pine, Forest, forestTrees(), hasText(), loadRegion(), RegionData, RegionExit, requireValue() (+8 more)

### Community 21 - "Community 21"
Cohesion: 0.14
Nodes (16): footprints, hybrid, placements, Species, species, stations, Asset, Batch (+8 more)

### Community 22 - "Community 22"
Cohesion: 0.16
Nodes (11): clear_scene(), count_tris(), extract_zip_if_needed(), import_source_file(), is_exportable_mesh(), prepare_materials_for_objects(), process_job(), resize_image_deterministic() (+3 more)

### Community 23 - "Community 23"
Cohesion: 0.22
Nodes (15): applyRetroFilter(), isStandaloneGlb(), load(), LOL_TINT, packageName(), PH_TINT, alphaCaster(), caster() (+7 more)

### Community 24 - "Community 24"
Cohesion: 0.14
Nodes (8): ContactMap, pineCrown(), canopy(), pines, Plant, sectorsOf(), undergrowth(), vegetation()

### Community 25 - "Community 25"
Cohesion: 0.18
Nodes (20): landscape(), contactImage(), createPinavia(), applyPalette(), change(), configureMap(), contactSettings(), draw() (+12 more)

### Community 26 - "Community 26"
Cohesion: 0.12
Nodes (18): applyPalette(), batches, contactSettings(), debugZ, density, facades, foundation, layout (+10 more)

### Community 27 - "Community 27"
Cohesion: 0.12
Nodes (19): cache, change(), decoded, draw(), fail(), frames, guides, homes (+11 more)

### Community 28 - "Community 28"
Cohesion: 0.25
Nodes (10): three, files, populate(), add(), Occlusion, roofRepeats(), tileRoof(), grain() (+2 more)

### Community 29 - "Community 29"
Cohesion: 0.16
Nodes (12): Block, blocksSegment(), Cell, constrain(), distance(), insideInterval(), NavigationMap, ObstacleFootprint (+4 more)

### Community 30 - "Community 30"
Cohesion: 0.13
Nodes (5): Race, WorldRenderer, GameSession, PositionXZ, Region

### Community 31 - "Community 31"
Cohesion: 0.13
Nodes (11): approximate(), maxOffset, rockBoxes(), rockPose(), balls(), Surface, rockContact(), makeCard() (+3 more)

### Community 32 - "Community 32"
Cohesion: 0.13
Nodes (15): applyPalette(), contactSettings(), debugZ, facades, foundation, grade, heroCoverage, layout (+7 more)

### Community 33 - "Community 33"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, allowJs, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess (+9 more)

### Community 34 - "Community 34"
Cohesion: 0.36
Nodes (12): beam(), box(), chimney(), dwelling(), entrance(), face(), market(), module() (+4 more)

### Community 35 - "Community 35"
Cohesion: 0.21
Nodes (11): ramps, inPlot(), layout, trailDistance(), villageData(), villageNavigation(), villageStart, naturalDetails() (+3 more)

### Community 36 - "Community 36"
Cohesion: 0.18
Nodes (9): createAvatar(), select(), update(), createProceduralAvatar(), groundTransition(), loadAnimatedAvatar(), races, release() (+1 more)

### Community 37 - "Community 37"
Cohesion: 0.24
Nodes (8): BrushPanel, preset(), number(), el(), input(), option(), Brush, forestWeights()

### Community 39 - "Community 39"
Cohesion: 0.19
Nodes (13): batches, build(), put(), roof(), side(), walls(), wood(), cache (+5 more)

### Community 40 - "Community 40"
Cohesion: 0.16
Nodes (4): png(), variants(), write_colors(), capture()

### Community 41 - "Community 41"
Cohesion: 0.23
Nodes (11): addBridgeAndFences(), beam(), collect(), fence(), post(), fenceParts(), groundLayer(), addTerrain() (+3 more)

### Community 42 - "Community 42"
Cohesion: 0.26
Nodes (7): pairs(), position(), retargetMixamo(), append(), copy(), samples(), rotation()

### Community 43 - "Community 43"
Cohesion: 0.21
Nodes (9): alphaCaster(), branches(), canopy, canvas, caster(), L, loadForest(), shadowTextures (+1 more)

### Community 44 - "Community 44"
Cohesion: 0.29
Nodes (8): alternatives, card(), lowTree(), modes, prepareAlternatives(), raster(), shadowProxy(), threshold

### Community 45 - "Community 45"
Cohesion: 0.20
Nodes (6): assert, bench, {chromium}, fs, old, paired

### Community 46 - "Community 46"
Cohesion: 0.25
Nodes (6): assert, {chromium}, config(), fs, measure(), {pathToFileURL}

### Community 47 - "Community 47"
Cohesion: 0.22
Nodes (5): arch, assert, bench, {chromium}, fs

### Community 48 - "Community 48"
Cohesion: 0.43
Nodes (3): PlacementGroup, Placement, Point

### Community 50 - "Community 50"
Cohesion: 0.29
Nodes (3): assert, {chromium}, fs

### Community 51 - "Community 51"
Cohesion: 0.29
Nodes (3): assert, {chromium}, {pathToFileURL}

### Community 52 - "Community 52"
Cohesion: 0.33
Nodes (4): assert, {chromium}, fs, {pathToFileURL}

### Community 53 - "Community 53"
Cohesion: 0.33
Nodes (3): assert, {chromium}, fs

### Community 54 - "Community 54"
Cohesion: 0.40
Nodes (3): render_iso(), place(), setup()

### Community 55 - "Community 55"
Cohesion: 0.50
Nodes (3): corridors(), available(), nearby()

### Community 57 - "Community 57"
Cohesion: 0.67
Nodes (3): corridors(), available(), nearby()

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Community 28` to `Community 0`, `Community 2`, `Community 3`, `Community 5`, `Community 16`, `Community 21`, `Community 23`, `Community 24`, `Community 31`, `Community 36`, `Community 41`, `Community 42`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `createPinavia()` (e.g. with `draw()` and `init()`) actually correct?**
  _`createPinavia()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05508735868448099 - nodes in this community are weakly interconnected._
- **Why does `createPinavia()` connect `Community 25` to `Community 5`, `Community 23`, `Community 31`, `Community 35`, `Community 41`, `Community 57`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.05542283803153368 - nodes in this community are weakly interconnected._
- **Why does `View` connect `Community 8` to `Community 0`, `Community 1`, `Community 2`, `Community 9`, `Community 11`, `Community 37`, `Community 48`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.11904761904761904 - nodes in this community are weakly interconnected._
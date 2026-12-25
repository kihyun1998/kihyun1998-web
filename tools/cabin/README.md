# Cabin asset tools

The scripts that build the **Cabin**'s geometry and baked lighting, and turn a bake into the files under
`public/cabin/`. Why the assets are made this way is in `docs/adr/0012-cabin-assets-built-in-blender-baked-on-kaggle.md`;
measurements and traps are in `docs/map/home-room.md`.

## What you need

- Blender 5.3 (the commands below use `BLENDER=/Applications/Blender.app/Contents/MacOS/Blender`).
  Blender exits 0 when a script raises; `--python-exit-code 1` makes it exit 1, and it has to come before `--python`.
- Python 3 and the Kaggle CLI 2.x, signed in, for the bake only. If `kaggle` is not on `PATH`, put its path in `KAGGLE`.

Intermediate files go to `tools/cabin/out/`, which git ignores. Set `CABIN_OUT` to use another directory.

The lightmaps' tags are listed once, in `lightmap_tags.py`, which `cabin.py`, `bake_kaggle.py`, `denoise.py`,
`compress.py` and `verify.py` import. To add a lightmap, add its tag there and, in `cabin.py`, the lights it is baked
with; `cabin.py` stops before it writes `cabin.glb` when the lightmaps it baked are not the ones listed.
The page draws a new layer only once `src/lib/cabin-rules.ts` names it in `LAYERS` and asks for it in `layersFor`;
their tests in `cabin-rules.test.ts` change with them.

## 1. Preview a shape change locally

```sh
$BLENDER -b --factory-startup --python-exit-code 1 --python tools/cabin/cabin.py -- wb
```

Writes thirteen Workbench previews: `out/wb_home.png` (the page's opening view: same eye, target and 60° height),
`out/wb_left.png` and `out/wb_right.png` (the orbit's left and right limits at the opening view's height; these three
hide the seat backs the page hides from that eye, by `SEAT_BACK_NEAR`, a copy of the page's; keep the two the same),
`out/wb_front.png` (a centred front view like the maker's rider-guide image, seat backs left out), `out/wb_door.png`
(through the open left door), `out/wb_corner.png` (a close look at where the right A-pillar meets the headliner),
`out/wb_rdoor.png` (the right door from the left seat), `out/wb_side.png` (the right door card square on, the left
side, the body, the footwell and the seats left out), `out/wb_dashend.png` (the left end of the dash), `out/wb_outside.png` (the
front three-quarter view of the maker's exterior image, for the hood and fenders), `out/wb_ceiling.png` (up at the sun visors,
the overhead console and the camera pod), and the opening and ceiling views again with both sun visors flipped down,
`out/wb_home_visors_down.png` and `out/wb_ceiling_visors_down.png`. No Cycles, a few seconds. Workbench
draws no transparency, so the side glass shows as opaque dark grey there.

It also prints `MEASURE` lines read from the built meshes: the length from the windscreen base to the B-pillar, the
door's length and the sill's height at both ends, the doors' face counts, how many faces of the dash slab's end caps the
triangulation left out (0 is right), and which meshes reach into the page's eye
box (`EYE_BOX`, a copy of `EYE_BOUNDS` in `src/lib/cabin-scene.ts`; keep the two the same), listing apart the seat-back
parts, which the page hides while the eye is near them.

In every mode the script first measures the footwell and prints how far its walls lie outside the doors, how many of its
faces are turned away from the recess, where its carpet meets the doors, and how high the carpet stands at the toes. It
stops with a message when a wall that runs along a door is nearer to it than `TUB_CLEAR`, or when any face is turned away.
Why: `docs/map/home-room.md`, "The footwell under the dash".

## 2. Look at how the lightmap is shared out

```sh
$BLENDER -b --factory-startup --python-exit-code 1 --python tools/cabin/cabin.py -- uv [size]
```

`size` is the lightmap's size in pixels, 2048 by default.

Joins the Cabin and lays out its lightmap UVs as the bake does, without Cycles (about three and a half minutes on an M2), and prints `MEASURE`
lines: how much of the map is covered, how much of the Cabin's area the page's eye never sees and what share of the map
that takes, and for each part its area, the share of it that is seen, the nearest eye that sees it, its share of the
map and its texel size. What the eye can see comes from the orbit the page fits in `EYE_BOX` round `ORBIT_C` with `ORBIT_MARGIN`, the zoom
to the screen (`ZOOM_D`), the opening view's eye (`OPENING_X` and `OPENING_Z`, the page's `OPENING_EYE`), `SEAT_BACK_NEAR`, the view's `FOV` and `MIN_FOV_ACROSS`
and the sway (`SWAY`), all copies of the page's; keep them the same. `ASPECTS` is the range of window shapes the eyes
cover. Why the map is shared this way: `docs/map/home-room.md`, "The lightmap goes to what the seat sees" and "The
layout gets the room #32 left".

## 3. Bake on Kaggle

```sh
python3 tools/cabin/bake_kaggle.py            # 2048 px, 256 samples
python3 tools/cabin/bake_kaggle.py 1024 64    # a quick look
```

Pushes `cabin.py`, `lightmap_tags.py` and `shared.json` (`KERNEL_FILES` in `bake_kaggle.py`) to the private GPU kernel
`kihyun1998/cabin-bake` (`KERNEL`), waits for the run, and
downloads `cabin.glb`, a `light_<tag>.hdr` for each tag in `lightmap_tags.py`, the thirteen views as Cycles day renders (`day_home.png` and
so on) and the run log into `out/`, and removes the denoised lightmaps of the bake before. Each HDR holds the baked
light as Cycles computed it, linear, with no colour curve. `light_ambient.hdr` is the night's ambient layer alone: the
footwell light under the dash, the door bars and the dash strip, baked in white with every other light off, which the
page multiplies by the ambient colour and strength and adds to the night lightmap. `light_domeLeft.hdr` and
`light_domeRight.hdr` are one dome light each, its lens baked in white with every other light off, the other lens
included, which the page multiplies by the dome lights' colour and strength and adds to the day or the night lightmap
while the visitor has that light on; the night lightmap leaves both out. Every lightmap uses the Cabin's second UV set; the **Cabin Screen** is a separate object
named `Screen` and is not baked, and the side glass is two separate objects named `GlassLeft` and `GlassRight`, left out of the bake and exported
with a see-through material. Each seat's back, headrest and headrest posts are baked as part of the Cabin and then split
off it into `SeatBackLeft` and `SeatBackRight`, which keep the Cabin's lightmap UVs and read the same lightmaps. The sun
visors are split off the same way into `VisorLeft` and `VisorRight`; each one's origin is its hinge, with its local X axis
along the hinge, so the page flips a visor by turning it about that axis by `VISOR_FLIP`. The angle is
in `shared.json`, which both `cabin.py` and the page read; the light a flipped visor uncovers is baked at that angle, so a new one needs a bake.

Each lightmap is baked twice, with the sun visors stowed and with both down. The faces a flipped visor uncovers (its upper
side and its edges, and the recess it lies in) take their light from the second bake, and everything else from the first; the
run prints what share of the map that is. Why: `docs/map/home-room.md`, "The sun visors".

The script stops at once, with the Kaggle CLI's output, when the push does not report `successfully pushed`. It polls
every 10 s and waits up to 3 hours for the run to start while Kaggle holds it `QUEUED`, then up to 20 minutes from when
it shows `RUNNING`; while Kaggle still shows only an earlier version's finished run, it waits 20 minutes from the push.
A failed `kaggle kernels status` or `kaggle kernels output` is tried again after 15, 30, 60 and 120 s, each retry
printed with the first line of the error. The script exits non-zero with a message when a call still fails after that
(the Kaggle CLI's own output), when a wait runs out, when the run ends `ERROR` or cancelled (with the kernel's `FAIL`
lines, if any, or at once if it ended before its log showed this run), or when the bake's files are missing.

The kernel downloads Blender 5.3.0 for Linux and Blender's published SHA-256 list for 5.3.0 beside it, and stops the
run, printing `FAIL` with both hashes and removing the tarball, unless the tarball's SHA-256 is the one listed for it;
on a match it prints `BLENDER_SHA256` and the hash.

The kernel runs `cabin.py -- bake [size] [samples]` (2048 and 256 by default). The same command bakes on this machine,
on the first of OptiX, CUDA or Metal that Blender finds, and writes the thirteen Cycles day renders, the lightmaps and
`cabin.glb` into `out/`.

## 4. Denoise

```sh
$BLENDER -b --factory-startup --python-exit-code 1 --python tools/cabin/denoise.py
```

Denoises the lightmaps with OIDN through Blender's compositor, on the CPU, without Cycles, and writes
`out/light_<tag>_dn.hdr` for each. Given `-- <in.hdr> <out.hdr> ...`, it
denoises those pairs instead.

## 5. Make the surface textures

```sh
$BLENDER -b --factory-startup --python-exit-code 1 --python tools/cabin/textures.py
```

Writes `out/tex_<kind>.png`, one seamless grey tile for each kind of surface (leather, felt, stipple, carpet), and
`out/textures.json`: each kind's tile size in metres and which kind each Cabin material is drawn with (it runs in Blender for its numpy and its image reader and writer, and removes the tiles and `textures.json` of the run before, so a failed run leaves none). Leather, felt
and stipple are made from seeded noise. The carpet is made from a photo: Poly Haven's `dirty_carpet` (by Rohit Seervi,
CC0), whose 2k colour map the script downloads into `out/` and checks against its SHA-256 before using it, so the first
run needs the network. A few seconds; the tiles do not depend on the bake. Why they are made this way:
`docs/map/home-room.md`, "The materials' surface textures" and "The sharp sun, the grilles and the photo carpet".

## 6. Compress

```sh
$BLENDER -b --factory-startup --python-exit-code 1 --python tools/cabin/compress.py [-- <lightmap quality> [<texture quality>]]
```

Reads `cabin.glb`, the denoised lightmaps and the surface tiles from `out/`, and replaces the files in
`public/cabin/`, removing each file's earlier version (the file of a tag no longer listed stays, and step 7 names it):

- `cabin.<hash>.glb`: the scene with Draco mesh compression. The page needs three.js's `DRACOLoader`.
- `light-<tag>.<hash>.avif`: each lightmap's linear light divided by `scale`, with the sRGB
  curve applied three times, or twice for the day (`CURVES` in `lightmap_tags.py`), in 8 bits (the manifest's `encoding`,
  `srgb-thrice` or `srgb-twice`), as AVIF at quality 80. The page loads it as an sRGB texture
  with `flipY = false` on UV channel 1, decodes the sampled value from sRGB in the shader as many times more as are left (twice, or once for the day), and multiplies
  the lightmap intensity by `scale`. At night it adds the ambient layer, decoded by its own `encoding`, times its `scale`, the
  night's level, the ambient strength and the ambient colour the visitor picks (`AMBIENT_COLOURS` in `src/lib/cabin-rules.ts`); while a
  dome light is on, by day or by night, it adds that light's layer the same way, times the lighting's level, the dome
  strength and the dome colour (`DOME_GLOW`). Why three times: `docs/map/home-room.md`, "The lightmaps hold linear light"; why twice by day and why quality 80: "The size and frame budgets"; why AVIF: "The lightmap goes to what the seat sees".
- `tex-<kind>.<hash>.avif`: each surface tile, as AVIF at quality 80. The page loads it as an sRGB texture and draws it
  projected along the three world axes, `1 / tile` tiles to a metre (the GLB has no texture UVs), on the materials
  `surfaces` names, their base colour divided by the tile's `mean`.
- `manifest.json`: the current file names, each lightmap's `scale` and `encoding`, each surface tile's `tile` (metres)
  and `mean` (the stored file's linear mean), and `surfaces`, the tile each material is drawn with.

`<hash>` is the first 8 hex digits of the file's SHA-256, so a changed asset always has a new URL. The page reads the
names from the manifest and never hard-codes them.

## 7. Check and commit

```sh
python3 tools/cabin/verify.py [directory]
```

Checks the assets in `directory` (`public/cabin/` by default), and exits non-zero listing every failure. It checks
that every file there is the one the manifest names, that each name matches its content, that
the GLB is Draco-compressed with a `Cabin` mesh and `SeatBackLeft`, `SeatBackRight`, `VisorLeft` and `VisorRight` meshes
carrying lightmap UVs, a separate `Screen` mesh and separate `GlassLeft` and `GlassRight` objects, that the lightmaps are the ones `lightmap_tags.py` lists, all
AVIF of the same size, with the encoding `lightmap_tags.py` gives each one named in the manifest, and that each surface
tile is AVIF with a positive tile size and a mean in (0, 1], is used by some surface, and that every surface is a
material of the GLB and names a listed tile. Then commit `tools/cabin/` and `public/cabin/` together.

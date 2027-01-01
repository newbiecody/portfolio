# Block models

The four HDB blocks on the home page, modelled at true scale with their sunlight baked into textures.
Nothing here runs in the site build. The output is committed in `static/blocks/`.

| Script | Block |
|---|---|
| `block_142.py` | Block 142, Potong Pasir |
| `block_259.py` | Block 259, Ang Mo Kio |
| `duxton.py` | The Pinnacle@Duxton |
| `rochor.py` | Rochor Centre, as mapped in 2016 |

`kit.py` holds what the last three share. `block_142.py` came first and stands alone.

## Rebuild one

```bash
pip install bpy==5.3.1 pillow numpy opencv-python-headless
cd tools/block-models
mkdir -p out/259
python3 block_259.py 6 1280 out/259     # quick draft, about 2 minutes on 2 cores
python3 block_259.py 22 2560 out/259    # final, about 15 minutes
python3 pack.py out/259 259             # writes static/blocks/259
```

The arguments are light samples, texture size and output folder. `still.webp`, the picture shown while a
block loads, is a 1600x900 screenshot of the first view without text.

## Add one

Each script ends up with exactly 99 movable pieces, four of them lit, because the page says "4 of 99".
Copy the closest script, change the outline and facade, then add the block to `BLOCKS` and `BLOCK_IDS`
in `src/lib/scene/blocks.ts`.

## Sources

Outlines and storeys: Flatlas (data.gov.sg) and OpenStreetMap contributors. Facades: photos, by eye.
Heights of nearby offices and hotels are estimates.

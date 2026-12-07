# Disaster Cutaway Documentary — Demo & Shared Asset Kit Notes (v2.0)

One example among many. Don't reuse its story, cave geometry, shots, or timings in user films — **DO** reuse its Shared Asset Bank (`demo/assets/` + `demo/asset_kit.js` + `demo/disaster_engine.js`), and follow [ASSET_CRAFT_GUIDE.md](ASSET_CRAFT_GUIDE.md) whenever adding missing actors, props, or textures.

## Showcase Scenes (`demo/index.html`)

1. **`?scene=flooded`** — Flooded Cave Sump (`30m` → `45m`): demonstrates **3 differently colored kicking divers** (Yellow, Cobalt Blue, Rescue Orange) rendered from the **single shared 3-frame `diver_swim` asset**, plus a dropped recolored `oxygen_tank` pulsing with a crimson alert outline inside the floor silt cloud.
2. **`?scene=crevice`** — Dry Limestone Squeeze Rescue: demonstrates real extracted **`rescuer_stand`**, **`rescuer_kneel`** (black fill + white outline + firefighter reflective bands), inverted **`victim_trapped`** (white fill + black outline), and staged shared **`stretcher`** & **`flashlight`**.
3. **`?scene=shaft`** — Surface Expedition & White-Lined Shaft: demonstrates **4 neon-recolored walkers (`human_walk` 3f)** carrying shared **`backpack`** (recolored orange & green), **`trekking_pole`**, **`wheelbarrow`**, and **`shovel`**, paired with **2 neon-outlined crawlers (`human_crawl` 3f)** descending the shaft.
4. **`?scene=river`** — Night River Drowning & Rescue: demonstrates the **3-frame `human_drown` waving/flailing distress cycle** with surface splash rings beside `boat_red`, while a **blue-recolored rescue diver** sweeps a 2-layer cyan-white spotlight toward the giant catfish.
5. **`?scene=kit`** — **`asset_kit_board.jpg`** (`1920×1080`): full visual proof sheet displaying every shared character frame cycle, live HSL wetsuit/prop recoloring, polarity masks, neon outlines, and modular tools.

## Rebuild all 16:9, 9:16 & Asset Kit boards

```sh
sh "$HOME/lemo-my-styles/disaster-cutaway/demo/build.sh"
```

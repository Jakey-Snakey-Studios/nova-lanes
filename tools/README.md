# Void Ace: Studio Tools

Not part of the game. These are the checks and helpers used before an update goes live.

- `check_galaxy.js`: reads the system table from `src/` and checks it: gates lead both ways, nothing sits inside a planet, every station has a market, every asteroid field has ore, every system can be reached. Run `node tools/check_galaxy.js .` from the repo folder.
- `check_voice.js`: runs the game's own voice code against every spoken line in every voice file and checks that each line can be cut out and played alone without a click or a missing word. Run `node tools/check_voice.js .` (needs ffmpeg, takes under a minute).
- `check_map.js`: runs the game's own Sector Map drawing code at phone and tablet sizes and reports any label that covers another label, a system or the panel edge. Run `node tools/check_map.js .`.
- `check_glsl.mjs`: compiles every shader in the built game with the Khronos reference compiler (`glslangValidator`, from the `glslang-tools` system package), wrapped the way three.js wraps it for WebGL2, and scans shader text added to three.js's own materials for reserved words. A shader that fails to compile draws its object blank on every device, and no other check here compiles shaders. After `bash src/build.sh`, run `node tools/check_glsl.mjs .`.
- `lint.config.mjs`: settings for a code check of the built game (names used but never defined, duplicate keys). After `bash src/build.sh`, run `eslint -c tools/lint.config.mjs /tmp/nl_mod.mjs`. Known and harmless: APP_NATIVE, JSSDEV, JSSCTL, URLSearchParams, and two duplicate keys.
- `qa_tour.js`: a tour mode for test pages. `#qa-tour` flies through every system for 10 seconds each with a label naming the system, the frame rate and any script errors. `#qa-hold` starts a campaign and waits. It never saves.
- `mkstage.py`: writes `next/index.html`, a staging copy of the fresh build that is served beside the live game and cannot touch a saved pilot. Use it to look at a build on a real screen before the main page changes. Remove `next/` again when the build ships.
- `mkpreview.py`: writes the page for the private preview (watch mode, QA tour included).

Release order: build, `node --check`, `check_glsl.mjs`, `check_galaxy.js`, `check_voice.js`, `check_map.js`, stage, look at every changed thing on a real screen, run it on the iPad mini, then ship.

## Voice Lines (`voice/`)

How the D.E.N.I.S.E. first-visit lines for the eight new systems were made, so the next batch sounds the same.

1. `gen.py lines.json 1.0 <model folder>`: Kokoro v1.0 (kokoro-onnx), voice `af_heart`, speed 1.0. One raw wav per line.
2. `proc.sh raw.wav out.wav`: matches loudness and tone to the lines already in the game (about -16 dB RMS, peaks under -2 dB).
3. Join the new lines with 0.25 s of silence between them, encode as MP3 (mono, 44.1 kHz, 48 kbps), and add the block to the END of `sfx/denise.mp3` with an ffmpeg stream copy, so every older line keeps its position.
4. Find each new line's start in the joined file and add `[start, length]` and the text to `DEN` in `src/j_voice.js`.

`voice/lines_sys_2.json` holds the text of the second batch (Halcyon to Lantern), made the same way and added to the end of the sprite.

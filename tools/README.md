# Void Ace: Studio Tools

Not part of the game. These are the checks and helpers used before an update goes live.

- `check_galaxy.js`: reads the system table from `src/` and checks it: gates lead both ways, nothing sits inside a planet, every station has a market, every asteroid field has ore, every system can be reached. Run `node tools/check_galaxy.js .` from the repo folder.
- `qa_tour.js`: a tour mode for test pages. `#qa-tour` flies through every system for 10 seconds each with a label naming the system, the frame rate and any script errors. `#qa-hold` starts a campaign and waits. It never saves.
- `mkstage.py`: writes `next/index.html`, a staging copy of the fresh build that is served beside the live game and cannot touch a saved pilot. Use it to look at a build on a real screen before the main page changes. Remove `next/` again when the build ships.
- `mkpreview.py`: writes the page for the private preview (watch mode, QA tour included).

Release order: build, `node --check`, `check_galaxy.js`, stage, look at every changed thing on a real screen, then ship.

## Voice Lines (`voice/`)

How the D.E.N.I.S.E. first-visit lines for the eight new systems were made, so the next batch sounds the same.

1. `gen.py lines.json 1.0 <model folder>`: Kokoro v1.0 (kokoro-onnx), voice `af_heart`, speed 1.0. One raw wav per line.
2. `proc.sh raw.wav out.wav`: matches loudness and tone to the lines already in the game (about -16 dB RMS, peaks under -2 dB).
3. Join the new lines with 0.25 s of silence between them, encode as MP3 (mono, 44.1 kHz, 48 kbps), and add the block to the END of `sfx/denise.mp3` with an ffmpeg stream copy, so every older line keeps its position.
4. Find each new line's start in the joined file and add `[start, length]` and the text to `DEN` in `src/j_voice.js`.

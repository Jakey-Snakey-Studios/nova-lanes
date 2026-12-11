# Void Ace: Backlog

Stage: Alpha (content still growing)
Current version: 0.10.0 (on the test page; the public game is 0.9.0 until the iPad mini test passes)
Live: https://jakey-snakey-studios.github.io/void-ace/

## P1: Needed For 1.0

Jacob's rule (Dec 11): get the graphics right. The studio does not go for realism over performance, and it all needs to look right.

Jacob's rule (Dec 11): every game has to run flawlessly on the iPad mini. It is the target device and his final test. No build changes the public page until it has run on his iPad mini from the test page.

- [ ] iPad mini test of 0.10.0 from the test page: title, hangar, launch, a jump through three systems, a station dock, the Sector Map, a spoken line. Nothing in 0.10.0 has been seen or heard on a real device yet
- [x] 0.10.0 test build only (never public): planets drew blank on the laptop's graphics card because the new night-lights shader named a variable with a word GLSL reserves. Renamed it, and added `tools/check_glsl.mjs`, which compiles every shader before a build is staged.
- [ ] Real-screen look at the graphics-check fixes (all built without a graphics card to look at them): planet night lights, the air rim, label outlines, the phone camera width and ship size, the Dock button position, the larger iPad menus and HUD. The menus and HUD were looked at on the layout page (next/ui.html) at iPad mini and phone sizes; planets and flight were not seen.
- [x] 0.10.0: look-alike skies and the flat Tarsis haze from the graphics check. Jacob asked for the mess to be fixed (Dec 11), so Tarsis, Tarn, The Drift, Bastion, Scorch, Ashgate, The Rift and The Brink have new colours and their own nebula shapes. Needs a look on a real screen.
- [x] 0.10.0: planets stretched near the screen edges. Narrower camera lens (58, was 68; cockpit 68, was 74), chase camera 22% further back. Needs a look and a feel check on a real screen.
- [ ] Studio shell: the Showcase chip on the title screen is 11 px text. It is the same block in every studio game, so it changes in the shell, not in one game.
- [ ] Phones: spoken-line subtitles sit across the ship. There is no free strip between the ship and the bottom buttons at 390 px tall; needs a design choice (top of screen, or the bottom row when it is empty).
- [ ] iPad mini graphics memory, next steps if the test shows pressure (each needs a look on a screen before it ships): ship and station textures capped at 512 px on tablets, sky at half size on tablets, pirate base model textures (eleven at 1024 px) cut to 512 px
- [ ] Jacob listens to the 8 newest D.E.N.I.S.E. first-visit lines (Halcyon, Corona, The Brink, The Pale, Gloam, Harrow, Vigil, Lantern); loudness matched by measurement only, pronunciation not heard

- [ ] Real-screen check of 0.9.0 at phone landscape, phone portrait and iPad sizes: hangar, launch, menus, touch controls (Jacob looked at the 16-system tour on Dec 11 and said it looks right; the three sizes have not been checked one by one)
- [ ] Jacob listens to the 8 new D.E.N.I.S.E. first-visit lines (loudness and tone were matched by measurement only)
- [ ] Full QA checklist pass: menu crawl, touch controls, text size, tap targets, Title Case, turn card, Showcase demo mode, no outside requests, phone texture memory
- [ ] Performance, Phase 1: automatic quality steps when the frame rate drops, and simpler far-away models (LOD)
- [ ] Jacob's frame-time recording for Visual Editor Review 2
- [ ] Story: Acts 2 and 3 (Act 1 is voiced and done; the hidden system is the Act 3 hook)
- [ ] Offline play and offline save confirmed on a Home Screen install
- [ ] Jacob's device sign-off (Beta gate), then Showcase listing and version 1.0.0

## P2: Should Have

- [ ] Station Log codex entries for the 16 newer systems read through once in game
- [ ] Balance pass on the new markets and ore tables after a few trade runs

## P3: Nice To Have

- [ ] D.E.N.I.S.E. warmer-tier lines for the new systems

## Done

- [x] 0.10.0: galaxy at the planned 24 systems; voices decoded one line at a time; studio device profile; Sector Map fits 24 systems on a phone; Ashgate wrecks
- [x] 0.9.0: galaxy expansion to 16 systems, markets, ore, first-visit lines, two placement fixes
- [x] 0.9.0: live on Dec 11 after Jacob's look at the 16-system tour

# Venomous Snakes Explained: the film

Everything on screen is drawn in JavaScript (Three.js for the snakes, HTML for the tables) and read from `dist/data.js`. If the workbook changes, rebuild the site first. The narration in `audio/vo` is recorded, so a changed ranking also needs new narration.

    npm install
    node plan.mjs                       # the running order, with times
    ./ends.sh                           # first and last frame of every snake clip, for a quick look
    ./plates.sh                         # every snake clip (about 2 hours; safe to stop and restart)
    node mix-film.mjs out/film/sound.wav
    node subs.mjs out/film/film.srt
    node assemble.mjs 0/4               # also 1/4, 2/4, 3/4, side by side
    node assemble.mjs join              # out/film/venomous-snakes-explained.mp4

| File | What it does |
|---|---|
| `src/scenes.js` | The film scene by scene, tied to the narrator's sentences |
| `src/film.js`, `film.html` | Tables, rank cards, data-problem panels, the deaths check |
| `src/stage.js`, `src/shots.js` | How each snake moves, its habitat and camera |
| `src/snake.js` | The living snake: body, scales, head, eyes, tongue, breathing |
| `src/species.js`, `src/species2.js` | Shape, colours and pattern for each species |
| `src/world.js` | Ground, stones, plants, sky and the camera's focus |
| `audio/voice.json` | When each word is spoken (made by `align.mjs`) |
| `check.mjs` | One still per scene |
| `YOUTUBE.md`, `thumb.html` | Text and thumbnail for YouTube |
| `src/sample*.js`, `mix.mjs` | The first 22-second sample |

Needs Playwright with Chromium, and ffmpeg. `out/` is not committed. Blurred table backgrounds in `out/bg` are made from the frames `ends.sh` writes.

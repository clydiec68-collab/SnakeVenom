# SnakeVenom film

Everything is drawn in JavaScript (Three.js) and read from `dist/data.js`, so rebuild the site first if the workbook changes.

    npm install
    node render.mjs still 9 out/test.jpg          # one frame, at 9 seconds
    node render.mjs film out/f 30 0/4             # every 4th frame; start 0/4 to 3/4 side by side
    node mix.mjs 22.4 audio/sample-vo.mp3 0.9 out/sample.wav

| File | What it does |
|---|---|
| `src/snake.js` | The living snake: body, scales, head, eyes, tongue, breathing |
| `src/species.js` | Shape, colours and pattern for each species |
| `src/world.js` | Ground, stones, grass, sky and the camera's focus |
| `src/sample.js`, `src/sample-overlay.js` | The sample's shots, and its on-screen facts |

Needs Playwright with Chromium, and ffmpeg. `out/` is not committed.

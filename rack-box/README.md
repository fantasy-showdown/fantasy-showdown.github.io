# Rack Box Designer

Design a 3D printed tile rummy game whose four tile racks close into a magnetic box.
Live page: https://fantasy-showdown.github.io/rack-box/

Two box styles: the Slim Case (138 x 82 x 222 mm, with a bag cradle or tile tray insert) and the original Square (110 x 110 x 222 mm).

Optional slide-on band: holds the box shut for travel and stands up as a draw bin for the tile bag.

Put SVGs or text on the box, jokers and tile backs, choose filament colors, and download one 3MF per print plate (256 mm bed).
Designs save in the browser. Use Designs > Export / Import (.json) to back them up or move them.

Because it is split into modules, open it from the site or a local web server (`python3 -m http.server`), not by double-clicking `index.html`.

| File | What it does |
| --- | --- |
| `index.html` | Page layout and styles |
| `app.js` | Controls, 3D view, saving, 3MF export |
| `geo.js` | Rack, magnet, key and tile geometry (all sizes in mm) |
| `svg.js` | SVG import |
| `symbols.js` | Built-in symbols |
| `fonts.js` | Font outlines (Poppins, Alfa Slab One, Graduate, Fredoka, Anton, Pacifico; SIL Open Font License) |
| `manifold.js`, `manifold-wasm.js` | [manifold-3d](https://github.com/elalish/manifold) 3.0.1 geometry engine (Apache-2.0) |

three.js and JSZip load from cdnjs.

Magnets: 64 discs per box, 6 x 3 mm N35 by default.

- Slim Case: on every joint, the half with the raised key gets north out and the half with the slot gets south out.
- Square: raised-key faces north out, slot faces south out.

Fill every other hole first; a full set can be hard to open. Glue in every magnet; swallowed magnets are dangerous.

When you change any file, raise the `?v=` number in `index.html`, `app.js` and `geo.js` so browsers load the new version.

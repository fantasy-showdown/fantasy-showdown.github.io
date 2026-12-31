# Rack Box Designer

Design a 3D printed tile rummy game whose four tile racks close into a magnetic box.
Live page: https://fantasy-showdown.github.io/rack-box/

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

Racks and magnets: 64 discs, 6 x 3 mm by default. Raised-key faces north out, slot faces south out. Glue in every magnet; swallowed magnets are dangerous.

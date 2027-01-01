# Rack Box Designer

Design a 3D printed tile rummy game whose four tile racks close into a magnetic box.
Live page: https://fantasy-showdown.github.io/rack-box/

Two box styles: the Slim Case (138 x 82 x 222 mm) and the original Square (110 x 110 x 222 mm).

The Slim Case defaults to hidden magnets with a tile bag inside. Magnets drop into pockets after printing, and glued covers seal them in. Cover styles: hexagons, rounded bars, racing stripe, full ends (colored end panels with a slim side strip), or all inside (plain outside). "Inserts and caps" brings back the tile bucket, bag cradle, tile tray, end caps and band.

Optional slide-on band: holds the box shut for travel and stands up as a draw bin for the tile bag.

Put SVGs or text on the box, jokers and tile backs, choose filament colors, and download one 3MF per print plate (256 mm bed).
Two-tone tiles, five front layouts, 16 suit shapes (or your own SVGs) and patterned backs.
Monogram makes family, couple or personal monograms for the box ends, top, tile backs and jokers.
Word tiles turns typed words into lettered tiles (game tile, square, hexagon, circle or letters only), with per-tile colors and pictures.
Designs save in the browser. Use Designs > Export / Import (.json) to back them up or move them.

Because it is split into modules, open it from the site or a local web server (`python3 -m http.server`), not by double-clicking `index.html`.

| File | What it does |
| --- | --- |
| `index.html` | Page layout and styles |
| `app.js` | Controls, 3D view, saving, 3MF export |
| `geo.js` | Rack, magnet, key and tile geometry (all sizes in mm) |
| `svg.js` | SVG import |
| `tiles.js` | Word tiles layout |
| `mono.js` | Monogram maker |
| `symbols.js` | Built-in symbols |
| `fonts.js` | Font outlines (Poppins, Alfa Slab One, Graduate, Fredoka, Anton, Playfair Display, Cinzel, Pacifico; SIL Open Font License) |
| `manifold.js`, `manifold-wasm.js` | [manifold-3d](https://github.com/elalish/manifold) 3.0.1 geometry engine (Apache-2.0) |

three.js and JSZip load from cdnjs.

Magnets (N35, 6 x 3 mm by default):

- Hidden magnets: 32 per box, N52, up to 3 mm thick. Mark the same side of every magnet red. Facing a rack as if you were playing: in the left half (raised keys) the red side faces the joining edge, in the right half the plain side does. All four racks are the same. The Magnets view shows it in 3D. 5 x 2 mm magnets also fit (pick them in the Fit tab first), with about half the pull. Test the closed box before gluing the covers.
- End caps: 16 per box. Rack ends north out, caps south facing in.
- Slim Case without caps, 64: on every joint, the half with the raised key north out, the half with the slot south out.
- Square, 64: raised-key faces north out, slot faces south out.

Between racks, fill every other hole first; a full set can be hard to open. Glue in every magnet; swallowed magnets are dangerous.

When you change any file, raise the `?v=` number in `index.html`, `app.js`, `geo.js`, `tiles.js` and `mono.js` so browsers load the new version.

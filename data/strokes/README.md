# Stroke-order data

One JSON file per character (9,574 simplified and traditional characters), e.g. `缘.json`.
Source: hanzi-writer-data 2.0.1 (npm), derived from the Make Me a Hanzi project.
License: Arphic Public License (see ARPHICPL.TXT) — separate from the app's code.

Each file:
- `strokes`: SVG path for each stroke, **in correct stroke order** (PRC standard), on a 1024×1024 grid.
- `medians`: centre line of each stroke, used to animate and to check the user's drawing.
- `radStrokes`: indexes of the strokes that belong to the radical (when present).

Used by Hanzi Writer: `charDataLoader: (c, onLoad) => fetch('data/strokes/' + c + '.json').then(r => r.json()).then(onLoad)`

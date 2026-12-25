# AR Head Scanner

Educational visualisation, not a medical scan.

## Run
1. Install Node.js (LTS).
2. `npm install`
3. `npm run dev`, then open http://localhost:5173

The camera works only on localhost or HTTPS. Internet is needed to load the MediaPipe files.

## Models
Put files in `public/models/`.

| File | Source | Licence |
|---|---|---|
| skull.glb (used now) | NIH 3D 3DPX-020591, Skull and Eyes (Visible Human male): https://3d.nih.gov/entries/3dpx-020591 | CC BY |
| brain.glb (used from stage 2) | NIH 3D 3DPX-020960, Brain male (Human Reference Atlas): https://3d.nih.gov/entries/3dpx-020960 | CC BY 4.0 |

Check the licence on each page when you download. If only STL is offered, import it into Blender and export as GLB.
For speed, use Blender's Decimate modifier: aim for under 30k triangles each.

## Credit (show in the app or README)
- "Skull and Eyes" (3DPX-020591), NIH 3D, CC BY. [add creator named on the page] [say if you modified it]
- "Brain, male" (3DPX-020960), Human Reference Atlas via NIH 3D, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ . [say if you modified it]

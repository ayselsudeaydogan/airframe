# AIRFRAME

*Draw without touching.*

[**Open the drawing studio**](https://ayselsudeaydogan.github.io/airframe/)

AIRFRAME is a local-first drawing studio for pointer, touch and optional hand input. Six procedural brushes share a textured paper surface. A separate spatial view places strokes on an adjustable depth plane.

![Contour study in the running studio](docs/screenshots/contour-study.jpg)

<details>
<summary>Studio views</summary>

| Studio | Brush specimens |
| --- | --- |
| ![Empty studio](docs/screenshots/studio.jpg) | ![Six brush specimens](docs/screenshots/brush-effects.jpg) |
| **Tracking settings** | **Spatial view** |
| ![Tracking settings](docs/screenshots/tracking-settings.jpg) | ![Spatial view](docs/screenshots/spatial.jpg) |

These are captures of the running application. The contour study is an editable example included in the studio. The tracking screenshot shows settings with the camera off.

</details>

## Controls

Choose Graphite, Ink, Ribbon, Neon, Particles or Watercolor. Adjust size, opacity, ink and paper color in the properties column. Draw with a mouse, trackpad or touch. Use the eraser, undo, redo and confirmed clear controls as needed. Export a PNG at 1600, 2400 or 3200 pixels wide, with an optional transparent background.

Enable the camera to draw with a thumb-index pinch. Releasing the pinch lifts the pen. The index fingertip controls position and a second hand can adjust brush size. Tracking settings include sensitivity, a center calibration and an optional mirrored preview with landmarks. Loss of tracking lifts the pen immediately.

In Spatial, adjust the drawing plane depth and enable Orbit view to rotate it. Scroll to zoom. Existing paper marks appear on the plane. Spatial strokes use simplified colored ribbons, and the eraser is available in Paper mode. Older strokes beyond the 80-stroke undo window are flattened.

Keyboard shortcuts are **1–6** for brushes, **E** for eraser, **⌘/Ctrl Z** for undo, **⌘/Ctrl Shift Z** for redo, **V** for spatial view and **?** for help.

## Run locally

Use Node.js 24 or later.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Camera permission requires HTTPS or localhost. To build and preview, run `npm run build` and `npm run preview`.

## Architecture and privacy

Canvas 2D renders deterministic brush marks and PNG exports. A bounded stroke history supports undo and local session recovery. Three.js renders the adjustable spatial plane and spatial strokes. MediaPipe Tasks Vision runs in a throttled browser loop with mirrored coordinates, smoothing and pinch hysteresis. The model and WebAssembly are served with the site.

Camera frames remain in browser memory. They are never recorded, stored or uploaded. Drawing data is saved in local storage when space is available. Clearing the canvas removes the current drawing and its history. Lighting, occlusion and camera placement affect tracking. Physical webcam accuracy has not been independently verified. Spatial depth is an explicit plane setting, not measured physical depth.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Unit tests cover synthetic landmarks, smoothing, stroke history and camera errors. Browser tests cover drawing, PNG export, mobile touch, spatial controls, camera denial and model initialization with a synthetic stream. CI tests the production build under the Pages base path before deployment.

## License

MIT. MediaPipe and font licenses are listed in [third-party notices](licenses/NOTICE.md).

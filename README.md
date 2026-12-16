# Lumafilm

[Open Lumafilm](https://averywsc.github.io/lumafilm/) · A browser-based film camera and digital darkroom for shooting, comparing and developing photos with 18 simulated film stocks.

<p>
<img src="docs/camera.png" width="31%" alt="Camera viewfinder with a coastal railway at sunset">
<img src="docs/prints.png" width="31%" alt="Contact sheet showing different film treatments of the same scene">
<img src="docs/portrait.png" width="31%" alt="Portrait preview with the Linen 160 stock">
</p>

## Try it

1. Tap **Demo** to switch scenes, **Use camera** to shoot or **Import** to open a photo.
2. Tap the film name above the viewfinder. Swipe between films, open the grid or drag the **Compare** divider. Heart a stock to keep it in favourites.
3. Tap **Load film** and press the shutter. Tap the progress bar to watch the negative develop or open the light table and choose **Develop now**.
4. Use **Exposure & scan** to adjust glow and grain or try another stock. **Save as a new frame** keeps both versions.
5. Open **Grain microscope** to zoom into the photo and rotate a 3D model of its colour layers. Export the finished scan as JPEG, PNG or TIFF.

## Film library

| Collection | Stocks |
| --- | --- |
| Night | Liminal 640T, Impossible 640T, Neon 800T, Harbour 500T |
| Daylight | Sol 200, Alpine 50D, Coast 100D, Meadow 400D |
| Portrait | Linen 160, Petal 400, Umber 320 |
| Black and white | Technoir BW, Silver 100, Metro 3200 |
| Special | Ember IR, Instant 600, Bleach 250, Cross 100 |

## How it works

The same Canvas renderer drives the viewfinder, film previews and exported scans. It combines tone curves, colour mixing, highlight diffusion at three scales and seeded grain. A separate source image makes it possible to rescan a frame without stacking effects.

The browser supplies the video stream. Film response, ISO, shutter speed, flash and microscopic grain are digital simulations. The app does not capture sensor RAW. The two demo scenes were generated with AI.

Photos and scan settings stay in the browser using IndexedDB and local storage. Export anything you want to keep before clearing site data. A service worker caches the app for offline use.

## Run locally

Serve the repository from a local web server. No build step, account or API key is required.

```sh
python -m http.server 8080 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8080/). Use HTTPS when hosting on another device. To install on iPhone, open the [live app](https://averywsc.github.io/lumafilm/) in Safari and choose **Share → Add to Home Screen**.

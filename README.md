# MOTION-BEYOND-THE-MACHINE

A scroll-driven Porsche 911 GT3 (992) studio-film website. Scrolling moves through a prepared sequence of frames, with chapter markers and a time display.

**Live site:** <https://topiko714.github.io/MOTION-BEYOND-THE-MACHINE/>

## Preview locally

Serve this folder over HTTP; opening `index.html` directly may prevent the frame assets from loading.

With Python installed:

```powershell
py -m http.server 8000
```

Then visit <http://localhost:8000>.

## Publish with GitHub Pages

1. Push the site files to the repository's `main` branch.
2. In GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Choose **main** and **/(root)**, then save.

GitHub Pages serves the static site; no Node.js server is needed in production.

## Project files

- `index.html`, `styles.css`, and `app.js` — page structure, presentation, and scroll behavior.
- `frames/` — desktop WebP frame sequence.
- `frames-mobile/` — smaller-screen WebP frame sequence.
- `poster.jpg` and `favicon.svg` — initial image and site icon.

The frame sequences are the playback assets used by the site. Source and MP4 files, build tools, and development dependencies are not required to serve the published page.

## License

See [LICENSE](LICENSE).

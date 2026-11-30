# SimLab

An Android shell app plus a library of simulations that update over the air.

- **App (install once):** https://github.com/hammondchristian07-sketch/simlab/releases/latest/download/SimLab.apk
- **Sims:** served to the app straight from `web/` in this repo at the latest commit

## How it works

The Android app is a full-screen WebView that opens the GitHub Pages site built from `web/`.
Pushing to `web/` redeploys the site, so new or changed sims show up the next time the app
is opened (or the ⟳ button is tapped). A service worker keeps the last-seen copy of every
page for offline use.

The APK only needs rebuilding when the shell itself changes (`android/`). That push triggers
the **Build app** workflow, which publishes `SimLab.apk` to a GitHub Release. The launcher
shows an "update available" banner when `shell.latest` in `web/sims.json` is higher than the
installed app's version.

## Adding a simulation

1. Create `web/sims/<id>/index.html`. Link the shared chrome:
   ```html
   <link rel="stylesheet" href="../../shared/sim.css">
   <a class="back" href="../../">‹</a>
   <script src="../../shared/sim.js"></script>
   ```
   `Sim.canvas()`, `Sim.loop(dt => …)`, `Sim.panel()` and `Sim.slider(id, cb)` cover the usual setup.
2. Add an entry to `web/sims.json` (`id`, `title`, `description`, `icon`, `color`, `added`) and bump `updated`.
3. Push to `main`.

Keep each sim self-contained (no external CDNs) so it works offline and loads fast on mobile.

## Updating the shell

1. Change code in `android/`.
2. Bump `versionCode` in `android/app/build.gradle` **and** `SHELL_VERSION` in `MainActivity.java`.
3. Push, wait for the release, then set `shell.latest` in `web/sims.json` to the new number.

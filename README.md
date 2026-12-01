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

## Universe (the main simulation)

`web/sims/universe/` — two simulations running at the same time in separate threads:

- **Cosmos** (`cosmos.js`, `cosmos-worker.js`): Planck epoch → heat death. Friedmann expansion (ΛCDM, Big Crunch/Big Rip
  possible), Madau–Dickinson star formation, stellar ageing, solar evolution, Earth's carbonate-silicate climate,
  evolution of life, natural disasters, proton decay and black-hole evaporation. Big log-time steps.
- **Humanity** (`humanity.js`, `humanity-worker.js`, `nations.js`): first Homo sapiens (300,000 years ago) → last human.
  11 world regions through prehistory and history (ice ages, migrations, farming, cities, contact, industry),
  169 real nations from 2025 (Our World in Data), then a deep-future civilisation with space colonies and
  existential risk. Year-scale steps.
- The Cosmos *calls on* Humanity when Homo sapiens evolves; the two then talk over a direct `MessageChannel`:
  the Cosmos streams the Sun's brightness, Earth's climate and disasters; Humanity reports back and waits if it
  ever gets ahead of the Cosmos.
- Rules (`rules.js`, `vocab.js`): an in-app language for each simulation (`AT AGE …` for the Cosmos,
  `AT YEAR …` / `EACH REGION` / `EACH COUNTRY` for Humanity).
- The default run reproduces real history: `humanity.js` ends with a calibration table generated from the
  default run (seed 42, no rules). Regenerate it after changing the history model.

## Veyra (fictional world)

`web/sims/fiction/` — the Universe sim rebuilt around a fictional Earth-like planet in another galaxy.
`lore.json` holds the names, the planet seed and the **World notes** (a running log of every change, shown in the
app's World tab). `planet.js` generates continents, climate zones, regions and land/sea routes from the seed;
`civ.js` runs the people's history on that map (calibrated per world so its default pace is natural).
New ideas get added here over time — each one gets a World note.

Since 2026-12-01 Veyra follows the Reborn King Chronicle from the World Sim (porting guide in the vault):
`myth.js` is the gods' history — a deterministic ledger with named causes, 1-million-year main steps, a
100,000-year minor sim for the War in Heaven (both step sizes are settings and change history: finer steps,
more chances, more events), keyed dice (same seed + settings = same story), character
sheets with dated traits and fading feelings, beliefs and false reports, and ripples to the other sims.
`planet.js` runs the myth up to the forging, then steps the plates (`tectonics.js`) and the myth together;
the cosmos applies the myth's ripples (forged star, life sown, sun dimmed, volcanoes, life left to chance),
and `civ.js` carries Heaven's state into human history (souls, demons, false gods, the line of daughters, Kael).
Test harnesses: `run_myth.js`, `step_test.js`, `run_world.js`, `run_civ.js` (in the session's build folder).

## Adding a simulation

1. Create `web/sims/<id>/index.html` (self-contained; no external CDNs so it works offline).
2. Add an entry to `web/sims.json` (`id`, `title`, `description`, `icon`, `color`, `added`) and bump `updated`.
3. Push to `main`.

## Updating the shell

1. Change code in `android/`.
2. Bump `versionCode` in `android/app/build.gradle` **and** `SHELL_VERSION` in `MainActivity.java`.
3. Push, wait for the release, then set `shell.latest` in `web/sims.json` to the new number.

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

## Earth (the simulation)

**Life power and mana** (rule 2: the written canon plus the owner's ruling of 2026-12-03). The bang's raw power
drove inflation and then split into energy and matter; the part that never split is **life power**, which is
what creates living beings. Where it gathers thickly (stars, planet cores) it becomes **mana**, which enhances
and powers them. Setting `life` (0–2, 1 = canon): at 0 nothing ever lives; more starts life sooner and makes
more mana. **The nine** (rule 3): each primordial god wakes when the densest mana (`knot` = share thickened ×
`life`) passes its threshold (0.20–0.32; 3.85–5.27 Gyr on cycle 1); from cycle 2 on, those that woke come through
the blink at the first moment. **Other worlds** (rule 4): `Universe.others(c, t)` counts living worlds, peoples
and star-farers in the Milky Way from the star-formation history (300 million habitable worlds today, Bryson et
al. 2021; life after 0.84 Gyr ÷ `life`, minds after 4.54 Gyr on 1% of worlds, 1% of peoples star-faring; the two
shares are guesses). No gods there. The World's `visitor` event needs star-farers, gods and cored beasts; its
date drifts with the dice. **The shaping** (rule 5): in `world.js`, when gods are awake at the planet's
formation the `chosen` event fires; nine `shape_*` events follow, each needing its god and the thing it works with
(crust, seas, life, plate tectonics); `feud` leaves two dice-picked odd places; `finished` (33 Ma) names the seven
continents and four seas. From `chosen` on, event texts are swapped for the Iveskaal tellings in `IVE` (the
Earth's record remains the data underneath) and `w.harsh = 1.3` widens harvest swings. With no gods the planet
stays the Earth. People still runs on the real map and real human history until the later rules replace them.
**Evolution** (rule 8) runs at Earth pace; mana acts near the veins only (`NEAR` = a tenth of life): evolution
speed 1 + 0.05k, extinction severity 1 − 0.04k, and `w.strange` vein-only lineages (≈400 × k × diversity,
20 Myr lag). **Beast ages** (rule 9): `w.titans` grows logistically to what the veins can feed
(K = (vein ÷ canon − 0.35) ÷ 0.25) and eats the veins down (`TITAN.EAT`), so the titans starve themselves out; a
trace survives in the deep (`w.titansLeft`). **War in heaven** (rule 10): World events `war` (3 Myr after
`finished`), `struck` (a 9% die-off and the Struck Sea), `castdown` (the pit, the Deadland, Death chained in the
below) and `throne`. In `agents.js` lands within `PIT` km of a base-dice-chosen pit get `scar = 1` (veins dry,
holds 30% of the people, thin spots ×5) and three battlefields get 0.6. **The hunger** (rule 12): `Universe.drops(c, t)` counts drops of
the sea (rate rises as the skin thins); their feeding accumulates `c.eaten`, which the engine subtracts from the
skin at the reset. World events `hunger` (dice-dated, sooner through a thin skin), then `w.rot` grows logistically
(`ROT.TAU`) firing `rot1`, `flee` (folk spirits; `l.spirit` per land) and `uldaska`; rot biases down-spots toward
bad harvests. **Souls** (rule 13): World event `soulsmade`; in `people.js`
`p.souls` holds a histogram of soul ages (bands of 25 lives): each death advances a soul by 1 life (+ up to 1 for a
hard life) and loses `SOUL.LOST` of them to the sea, replaced by new souls. The engine carries the pool across
resets (`E.souls`); a run starting after cycle 1 begins from the settled distribution. **Lands and races** (rule 14): `data/iveskaal.json`
(built by `tools/iveskaal/make_map.py`) replaces the real map: 60 homelands on seven continents and 101 races from
the draft race list (approved for use 2026-12-04). Each land names the template region (`r`) whose Earth record it
follows; `people.js` retells every event (`IVP`). In `agents.js` first peoples branch `BRANCH` years after a
homeland is settled, beast-born wake after `WAKE` years, elder races exist from the start; `relOf` sets grudges
and friendships (war bar 1.25 / 1.4 / 1.7), `LIFE` sets lifespans, `raceLoss` ends small races in a great dying.
**Wild death** (rule 11): after `castdown`, `w.wildDeath` makes every death toll
uneven (`loss()` × e^(0.35·n), 0.4–2.2), widens rulers' lifespans, and rolls risings of the dead per land per year
(`RISE`, ×5 in the Deadland, ×12 for three years after mass death). Trace note, and `agents.js` rolls a sighting about once in 30 years, one in
twelve a flooded coast. Recovery after a die-off is 20% quicker once Growth and Life tends life. Vein strength scales too, where k = the
Earth's mana ÷ the canon amount. Mana is the most efficient source of power in the universe; its total is fixed and reusable; it gathers
first where mass is dense (stars, planet cores) and then where life is; it rises through **veins** in the rock (rule 6; placed on real plate
boundaries and hot spots). Mana in the veins hardens into crystal (`w.vein` falls to 1/e in 9 Gyr, `w.crystal`
grows), so mana's effects weaken with time. Land on veins is lush (+8% harvest). Engines burn crystal from a
finite regional store (`SEAM` × vein strength); when it is worked out they stop. **Three layers** (rule 7): World
events `below` (forms by itself over the pooled mana), `spirits`, `ammaruun` (built by the gods) and `thin`;
`w.thinDown` = vein flow ÷ canon, `w.thinUp` = gods ÷ 9. In `agents.js` each land each year may get a thin spot
(chance `THIN` × pressure; down-spots favour strong veins and swing the harvest ±15%, up-spots add 3% and pride). Every living thing has a core. Among people (rule 15) a core forms in a soul `CORE.LIVES` (500) lives old, so the cored share is
`soulShare(p, 500)`, equal across races and lands; mana is discovered where cored × people × vein ≥ `CORE.NOTICE`;
a fifth of the cored train. **Costs** (rule 16, `COST`): each region's trained have a pool (training + veins); what
is asked (1, up to 2 in famine and war) comes from the pool first, the excess burns life force (early deaths) and
the mind strains with ask²; both cut the trained share. Rulers who use mana past their pool lose years (`r.spent`)
and nerve (`r.broke`). Using it wears on mind, body and core, and its
discovery is emergent. Mana and fuel exist side by side.
History therefore differs from the real record from the start.

`web/sims/earth/` (titled **Iveskaal** in the app) — three linked simulations that started as the real universe,
Earth and human history and are being rebuilt, rule by rule, toward the world of the vault's written canon
(*Reborn King*). Rules 1–14 are in; see the rule notes below.

- **Universe** (`universe.js`): one step is 1 million years. Big Bang onward (Planck 2018 cosmology,
  Madau–Dickinson star formation, the Sun's life). When the Earth forms it starts the World.
  **The dark sea and the Watcher** (rule 1 from the written canon): the universe is a bubble in a timeless dark
  sea. When the story on the watched world ends (for now: the last people are gone) the Watcher resets the whole
  cosmos from a copy of the first moment. Each reset tears the skin 5%; it heals 4.95% × the Watcher's gaze; the
  gaze wears 0.3% per reset; the skin fails below 12% ÷ gaze. That gives 103 cycles from a whole skin; the default
  run starts on cycle 97 (six resets left) and ends with the bubble unmade. Each cycle's dice drift from the first
  cycle's by 0.3 × (1 − skin). Settings: `cycle`, `watched` (0 = runs once, to the end of the universe).
- **World** (`world.js`): one step is 100,000 years. The Earth from 4.54 billion years ago to its end: the dated
  record of geology, catastrophes, reconstructed temperature and CO₂. Life is not on the record: see Evolution.
  If a line of descent comes to a mind, the World starts People.
- **Evolution** (`evolution.js`): a minor simulation inside the World; one step is 10,000 years (ten per World
  step). One rule: it must follow the natural process of evolution. A few hundred lines of descent are alive at
  a time, each with heritable traits (grade of body, home, food, size, best temperature and breadth, diet, warm
  blood, band-living, grasping hands, brain, vein-dwelling). Each step: traits track selection and drift; a line
  ends with a chance set by its fit, its crowding and its size; a line tries to split, and the daughter (parent's
  traits plus small chance changes) is kept only if its place has room (`caps`: producers fed by rock, light,
  nutrients, air; eaters by producers; hunters by eaters). Great steps (photosynthesis, oxygen-making, the
  complex cell, bodies, nerves or wood, life on land, flight) need a readiness that builds only while the world
  makes the step worth taking; the times in `E.READY` are set from the Earth's record (rule 8, Earth pace).
  Oxygen is made by the living (`census`), so the World's oxygen and diversity now come from here. Catastrophes
  kill by trait (`strike`). A mind (brain ≥ 0.9, hands ≥ 0.6, bands ≥ 0.5, on land) fires `sapiens` and starts
  People; which of the canon's beast-born races can wake depends on whether a matching animal exists (`match`).
  The same seed gives the same tree; a new cycle reshuffles some of its ages.
- **People** (`people.js`): one step is 1 year. Humanity from 300,000 years ago: ten regions, population from
  HYDE / Maddison / UN, the dated events of prehistory and history, measured death tolls, climate.
- `core.js` holds what they share:
  - **the record**: left alone, a run replays real history at the real dates;
  - **cause and effect**: every event follows its cause after the real gap, once its
    conditions hold; a late cause makes late effects, a missing cause removes them. Events whose causes lie
    outside the model (impacts, mantle plumes) keep their real dates;
  - **the butterfly effect**: a change (a setting, a prevented event, a rule) travels down every causal chain
    that leads from it, and nowhere else. Among People the cause→effect gap also scales with the number of
    people compared with the real number (Kremer 1993).
- `agents.js`: inside People, two levels of agents. Communities (the lands of the map) try to stay fed; states
  (groups of lands) try to stay secure and grow. Wars, alliances, migrations, rebellions and collapses emerge
  from pressures (harvest → stores → famine → flight → unrest → war → ruined fields), never from a list. On the
  real record the agents only read the pressures; after a divergence they make the history.
- Character sheets (in `agents.js`): every state has a ruler with nerve 1–10, traits (ambition, caution, mercy,
  honour, stubbornness) and skills (war, rule, craft, mana). Each year the ruler weighs up to four options and
  nerve decides which is taken. Rulers age, die and are succeeded; each land has a character (hardship, pride,
  grievance) made by its own history, which shapes the rulers it produces.
- A little chance (`Dice` in `core.js`, seeded by the Dice setting): individual rulers' traits, nerve, skills and
  lifespans; yearly weather (a few percent of harvest); the fall of evenly matched wars. Nothing else is random,
  and the same seed gives the same history.
- After today there is no record: the run follows published projections only.
- `engine.js` interleaves the three (a child never passes its parent); `sim-worker.js` runs it off the main
  thread; `rules.js` + `vocab.js` are the in-app "what if" rule language.

The earlier simulations (the first Universe and the fictional world Veyra) were removed on 2026-12-02 and
exist only in the commit history.

## Adding a simulation

1. Create `web/sims/<id>/index.html` (self-contained; no external CDNs so it works offline).
2. Add an entry to `web/sims.json` (`id`, `title`, `description`, `icon`, `color`, `added`) and bump `updated`.
3. Push to `main`.

## Updating the shell

1. Change code in `android/`.
2. Bump `versionCode` in `android/app/build.gradle` **and** `SHELL_VERSION` in `MainActivity.java`.
3. Push, wait for the release, then set `shell.latest` in `web/sims.json` to the new number.

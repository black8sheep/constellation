# Constellation

A daily medical trivia game. Each constellation is anything with a classic, fixed combination of signs, symptoms or findings: a named syndrome (Down syndrome, Horner syndrome), a named triad or tetrad (Beck's triad), a mnemonic set (multiple myeloma: CRAB), a criteria set, a toxidrome or a classic ECG pattern. Each star is one of its classic features. Players see the constellation and light stars by typing its features before the timer runs out.

- `index.html` is the whole game, built from `build/` (see `build/README.txt`). Constellations live in `build/bank.txt`; the server (`worker/index.js`) writes only the nights a page may show (tonight in every time zone, plus a past night the link asks for) into the page's `<script type="text/plain" id="bank">` block. `build/` is not served to players.
- Each night serves 5 constellations climbing in size: one each of 3, 4, 5 and 6 stars, then one of 7 or 8. Never more than two with the same number of stars. A constellation dated for tonight takes its own size's slot; a rotation within each size fills the rest. Same 5 for everyone on the same date.
- The night opens on all 5 constellations lit in a ring; they flicker out, then the camera zooms into each in turn and back out to the ring after it. Timer: 30 seconds for the first star; each star lit adds 10 seconds. Score: 10 per star, plus 30 for each completed constellation. The result is the share of tonight's sky relit (points as a share of the night's maximum).
- Duel: most constellations completed wins; stars lit break a tie, then total time.
- Link challenges (`/?c=...`; older ones `/?vs=...`): the results travel inside the link. When a friend finishes one, `worker/duel.js` keeps their result for 60 days, so the sender's own link opens on the comparison. With three or more players, everyone who finished sees one shared ranking.
- Live duel rooms and the nightly ranking: `worker/index.js` (Durable Objects). Links look like `/?room=ABC234`.
- `/learn` and `/sitemap.xml` (`worker/learn.js`): one page per past constellation, for search engines. They build themselves from `build/bank.txt` and show a constellation only once its first night is over everywhere.
- `/groups` (`worker/learn.js`): how to play one round with a class or team, using a challenge link. Its picture is `icons/groups-hero.webp`.
- Pushing to `main` deploys the Cloudflare Worker `constellation`, served at medconstellation.org (and www.medconstellation.org).
- `node tools/validate.js index.html 2026-12-10 7` checks the bank and lists the next 7 nights.

## Bank format

    C: Cardiac tamponade              (the syndrome: the title and the name in the sky; 24 characters or fewer)
    FOCUS: end-organ damage           (optional qualifier shown under the title; use it instead of a long title)
    AKA: Beck's triad                 (optional eponym shown under it; never a mnemonic that spells out the stars)
    MNEMONIC: CRAB                    (whenever a standard mnemonic exists; shown when the constellation is finished and in the results)
    HINT: A one-sentence case.        (shown when a player taps Hint; 150 characters or fewer, never naming a star)
    PEARL: Teaching point shown in the results.
    DATE: 2026-12-10                  (optional; pins it to that night, hidden before it)
    SKY: Lyra                         (the real constellation the figure is drawn on, from the list in the bank header; starred ones carry a mythological figure)
    * Hypotension | 88 | low blood pressure, low bp, shock
    * Star | % of players expected to name it | aliases, comma separated
    ~ Pulsus paradoxus | pulsus | True, but not part of Beck's triad.
    ~ Near miss | aliases | note shown when typed (costs nothing)

3 to 8 stars per constellation, in canonical order (the order sets where each star sits in the figure).

Fonts: Pixelify Sans and Atkinson Hyperlegible, SIL Open Font License 1.1 (`fonts/`).

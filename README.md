# Constellation

A daily medical trivia game. Each constellation is a syndrome and each star is one of its classic features. Players see the syndrome and light stars by typing its features before the timer runs out.

- `index.html` is the whole game. Constellations live in the plain-text block `<script type="text/plain" id="bank">` near the bottom of the page head.
- Each night serves 5 constellations: one with 3 stars, three with 4 or 5, one with 6 to 8, smallest first. Constellations dated for tonight come first, then a rotation of the rest. Same 5 for everyone on the same date.
- Timer: 10 seconds for the first star; each star lit adds 8 seconds. Score: 10 per star, plus 30 for each completed constellation. The night is ranked on the Bortle dark-sky scale (9 to 1) by share of the night's maximum.
- 1v1: most constellations completed wins; stars lit break a tie, then total time.
- Link challenges (`/?vs=...`) need no server: the results travel inside the link.
- Live 1v1 rooms and the nightly score curve: `worker/index.js` (Durable Objects). Links look like `/?room=ABC234`.
- Pushing to `main` deploys the Cloudflare Worker `constellation`.
- `node tools/validate.js index.html 2026-12-10 7` checks the bank and lists the next 7 nights.

## Bank format

    C: Cardiac tamponade              (the syndrome, shown to players; must be self-contained)
    AKA: Beck's triad                 (optional eponym shown under it; never a mnemonic that spells out the stars)
    MNEMONIC: CRAB                    (optional, shown in the results and engraved on completion)
    PEARL: Teaching point shown in the results.
    DATE: 2026-12-10                  (optional; pins it to that night, hidden before it)
    * Hypotension | 88 | low blood pressure, low bp, shock
    * Star | % of players expected to name it | aliases, comma separated
    ~ Pulsus paradoxus | pulsus | True, but not part of Beck's triad.
    ~ Near miss | aliases | note shown when typed (costs nothing)

3 to 8 stars per constellation, in canonical order (the order sets where each star sits in the figure).

Fonts: Cormorant Garamond and Atkinson Hyperlegible, SIL Open Font License 1.1 (`fonts/`).

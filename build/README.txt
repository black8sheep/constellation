Constellation build sources

Repo identity (every commit):
  git config user.name blacksheep
  git config user.email black8sheep@users.noreply.github.com
Players never see "1v1". The mode is called "duel".

Edit game.js, head.html and bank.txt in this folder. Never edit index.html by hand.
The bank is not built into index.html: the server (worker/index.js) writes into the page only the nights it may
show (tonight in every time zone, plus a past night the link asks for). This folder is not served to players (.assetsignore). tools/validate.js reads bank.txt.
Rebuild index.html from the repo root:
  python3 build/assemble.py
Validate before every push:
  node tools/validate.js index.html
  (add a date and day count to list nights, e.g. node tools/validate.js index.html 2026-12-11 7)
Run git fetch before pushing and rebase if main moved.
scene2.py and moon.py generate the scenery and moon SVGs.

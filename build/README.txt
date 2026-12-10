Constellation handoff

1. Clone black8sheep/constellation and set the repo identity:
   git config user.name blacksheep
   git config user.email black8sheep@users.noreply.github.com
2. Apply the two finished commits and push:
   git am patches/*.patch
   git push origin main
   They apply on top of commit bb32daa (canonical tag).
3. build/ holds the sources for index.html: game.js, head.html and bank.txt.
   Run python3 assemble.py to rebuild index.html, and don't edit index.html directly.
   Point the output path at the new clone if it differs.
   scene2.py and moon.py generate the scenery and the moon SVGs.

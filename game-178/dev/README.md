# Testing Mossbell Cottage

Run from the repository root using Node 22+, with Playwright available as in [the shared dev setup](../../dev/README.md).

```powershell
node game-178/dev/simtest.mjs
python -m http.server 8178 --bind 127.0.0.1
```

In a second shell:

```powershell
$env:BASE='http://127.0.0.1:8178'
$env:ONLY='game-178'
node game-178/dev/browsertest.mjs
node game-178/dev/play.mjs
node dev/check-avatars.mjs
node dev/smoketest.mjs
$env:NOSTORAGE='1'
node dev/smoketest.mjs
```

The pure test checks interruptions, rewards, all activities and upgrades, pause and seeded save round trips across twelve eight-hour runs. The Chromium test plays with clicks, touches and Escape, checks control coverage and blocked storage, and opens an aged save in a second page. It also completes both mini-games on desktop and phone, checking animation and reduced motion, rejected swaps, hidden cards, replay, and saved rewards. The screenshot driver writes four JPEGs to the ignored shots directory. The 1200×630 frame is the Garden preview.

Visit /game-178/?debug=1 to expose window.__mc: g, seen, start(seed), autoplay(boolean) and ff(seconds). Add &fast=10 for accelerated play. Do not use debug time travel on a save you intend to keep.

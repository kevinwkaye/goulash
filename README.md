# Goulash
A party game. `tv.html` goes on the telly, everyone else opens `index.html` on a phone and types the code. `practice.html` is a short game against bots.

Static files, no server. Phones and telly talk through public MQTT relays, encrypted with a key made from the room code. The questions are encrypted in `pack.enc.json` and open with the password.

## Fire Stick
`android/` is a small full screen wrapper for `tv.html`. GitHub Actions builds it to `goulash.apk`. On the stick, install it with the Downloader app. Play/pause pauses the game, fast forward skips, back twice leaves. Each build gets a new signing key, so uninstall the old app before installing a new one.
The live site is served from the `gh-pages` branch, which is a copy of `main`: `git push origin main:gh-pages`.

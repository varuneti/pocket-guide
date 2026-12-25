# pocket-guide

An offline, installable guide. The content is encrypted in the browser bundle and needs a passphrase.

## Change the content and publish

1. `git clone` this repository, then `npm install` (Node 22 or newer).
2. Make a folder called `private/`. Put your own `trip.json` in it, and a `passphrase.txt` with the shared passphrase on one line. Git ignores this folder.
3. Edit `private/trip.json`.
4. Run `npm run deploy`. It tests, encrypts, checks that nothing readable is left, and pushes to `gh-pages`.

Phones pick the change up the next time the app opens with signal.

Keep each item's `id` when you edit it, and give new items a new one. Checkmarks and notes are stored on each phone under that id.

Tickets people add are kept in their own phone's database (`pocket-guide-tickets`) under the item's `id`, and never leave it.

Keep your own backup of `private/`. It is never uploaded here.

`npm run build && npm run preview` serves the result locally. Fonts are under the SIL Open Font License, see `src/fonts/`.

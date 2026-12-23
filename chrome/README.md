# Toledo Desktop, the Chrome extension

The desktop version of Toledo Mobile. Not official, not made by KU Leuven.

    npm install
    node build.mjs                     # dist/: load it at chrome://extensions with "Load unpacked"
    node build.mjs --readonly          # never writes to Toledo, for a look at a real account
    node build.mjs --store             # dist-store/: the one for the Chrome Web Store, see store/README.md
    node build.mjs --demo              # the screens on invented data, one HTML file in dist-demo/
    node --test "test/*.test.mjs"
    node test/mock/server.mjs 8443     # a pretend Toledo; start Chrome with --host-resolver-rules to reach it

## A new version

1. A higher `version` in package.json and a line in `src/news.js` (plain Dutch, students read it).
2. Commit and push to `beta`.
3. `sh publish.sh` puts the build on branch `chrome-beta`. `sh publish.sh main` is for everyone (`chrome-main`), only on request.

Installed copies look at their branch on GitHub when Chrome starts and every hour, and say so when there is a newer version (`src/ext/up.js`).
They cannot replace their own files: Chrome runs Google's check on every program file an extension writes, and refuses it.
So the files come from outside Chrome. Within five minutes after they are complete, the extension starts the new version.

- Files sit in a folder per version (`0.3.0/`) and in `lib/<name>-<hash>/`, and never change once they are there. `manifest.json`
  is the only file that is overwritten, and it is written last. So an update that stops halfway changes nothing.
- `up.js` runs apart from the rest of the service worker (`src/ext/start.js`), so a broken version can still start the next one.
- Never publish a version number twice (`publish.sh` refuses): its files would be replaced while they are in use.

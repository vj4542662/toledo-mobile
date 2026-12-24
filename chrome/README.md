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

Installed copies look at their branch on GitHub when Chrome starts and every hour (`src/ext/up.js`). There are two parts:

- **The screens** (`boot.js`, all of `src/ui` and `src/data`) arrive by themselves on Windows and Mac, once the student has switched on "Allow User Scripts" (`src/ext/screens.js`, `shim.js`). Screens that do not start within 20 seconds are dropped for the version before.
- **The core** (everything else: manifest, permissions, service worker, speech recogniser) stays in the folder. Chrome refuses program files that an extension writes, so a new core means replacing the folder. When screens need something new from it, raise `core` in package.json: older copies then leave those screens alone and explain what to do. `publish.sh` stops when the core changed and `core` did not; `SAME_CORE=1` says that the new screens run on the old core too.

- **Your own part of Sport** (sessions you are in, sportkaart, signing up) needs a core that can open usc.kuleuven.cloud (`sportIn` in `src/ext/sw.js`). The number `core` was not
  raised for it: the screens ask (`sportMe` in `src/net.js`), and with an older core they say that the newest folder is needed. The key stays in the service worker.
- Files sit in a folder per version (`0.3.0/`) and in `lib/<name>-<hash>/`, and never change once they are there. `manifest.json`
  is the only file that is overwritten, and it is written last. So an update that stops halfway changes nothing.
- `up.js` runs apart from the rest of the service worker (`src/ext/start.js`), so a broken version can still start the next one.
- Never publish a version number twice (`publish.sh` refuses): its files would be replaced while they are in use.

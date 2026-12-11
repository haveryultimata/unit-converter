# Unit Converter

A small unit converter you can install on your phone. It works as a calculator too: type in either box, use math like `(3+4)×2`, and the other box converts instantly. It runs offline once loaded.

Built with plain TypeScript, HTML and CSS. There is no framework and no runtime dependency.

## Features

- Four categories: **Weight**, **Length**, **Volume**, **Temperature**
- Type in **either** box and the other one updates
- A **swap button** between the boxes flips them: the bottom unit and value move to the top, and the top ones move to the bottom
- A built-in calculator keypad: `+ − × ÷`, brackets, decimals, backspace, clear and `=`
- Math works inside the boxes, for example `12.5×4+3` or `(3+4)×2`. Use the keypad's `+ − × ÷` and brackets; multiplication and division also accept `*` and `/` if you type from a computer keyboard
- Opens on metric units first (weight kg to lb, length cm to in, volume mL to fl oz, temperature °C to °F)
- Follows your phone's light or dark setting, including the browser's top bar. The install splash screen is a single light colour, because the manifest allows only one
- Installable (PWA) and works offline

### Supported units

| Category    | Units                                                   |
| ----------- | ------------------------------------------------------- |
| Weight      | mg, g, kg, oz, lb, st                                   |
| Length      | mm, cm, m, km, in, ft, yd, mi                           |
| Volume      | mL, L, tsp, tbsp, fl oz, cup, pt, qt, gal (US measures) |
| Temperature | °C, °F, K                                               |

## Project structure

```
unit-converter/
├── dist/              Built app. Upload this folder to your host (generated, don't edit)
├── public/            Static files copied into dist
│   ├── index.html       Page structure
│   ├── styles.css       All styling (BEM naming)
│   ├── manifest.webmanifest   Install details (name, colours, icons)
│   └── icon-192.png, icon-512.png
├── src/               TypeScript source
│   ├── converter.ts     Units, conversions, math parser, number formatting (no DOM)
│   ├── state.ts         The app's state and the swap logic (no DOM)
│   ├── app.ts           Page behaviour: tabs, inputs, keypad, swap button
│   └── sw/sw.ts         Service worker (offline support)
├── tests/
│   ├── converter.test.ts   Unit tests for converter.ts
│   └── state.test.ts       Unit tests for state.ts (the swap logic)
├── scripts/
│   ├── dev.ts         Local dev server with live reload, also serves the finished build
│   └── site.ts        Build helper (empties dist, copies public/ into it)
├── tsconfig.base.json Shared TypeScript settings
├── tsconfig.json      TypeScript settings for code that runs in Node: tests/, scripts/ and config files
│                      (src/ and src/sw/ have their own tsconfig.json: browser page and service worker)
├── vitest.config.ts   Test runner settings
└── package.json
```

The logic in `converter.ts` is kept separate from the page code in `app.ts`, so it can be tested without a browser.

## Getting started

You need **Node.js 22.18 or newer**.

```bash
npm install
npm run dev
```

Then open <http://localhost:5173>. That is all you need for day-to-day work: see [Developing locally](#developing-locally) below.

## Commands

| Command              | What it does                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------- |
| `npm run dev`        | Starts the local development server: rebuilds when you save and refreshes the browser       |
| `npm run preview`    | Builds, then serves the finished `dist/` the way a real host would, service worker included |
| `npm run build`      | Compiles `src/` to JavaScript and assembles the site in `dist/`                             |
| `npm test`           | Runs the unit tests once                                                                    |
| `npm run test:watch` | Re-runs the tests whenever you save                                                         |
| `npm run typecheck`  | Type-checks the app, service worker, tests and build script                                 |
| `npm run check`      | Typecheck, then tests, then build                                                           |

## Developing locally

`npm run dev` does four things at once:

1. Builds the site into `dist/` and keeps compiling TypeScript as you edit `src/`
2. Copies `public/` into `dist/` whenever you change `index.html`, `styles.css` and the other static files
3. Serves `dist/` at <http://localhost:5173>
4. Refreshes the open page automatically after each change

Type errors show up in the terminal, marked `[app]` for the app code or `[sw]` for the service worker, and clear again when you fix them. The page still updates while there are type errors, so check the terminal too. Press **Ctrl+C** to stop everything.

Options (note the extra `--` that passes them through npm):

```bash
npm run dev -- --port=8080     # use a different port (default 5173)
npm run dev -- --host          # also reachable from your phone on the same Wi-Fi
```

With `--host` the terminal prints a `Network:` address to open on your phone. This is handy for checking the layout on a real screen. Installing the app and offline mode won't work over a plain `http://` address on your network, because browsers only allow service workers on `localhost` or HTTPS.

**The service worker is switched off in development.** The dev server replaces it with one that removes itself, so you never see stale saved files while editing. To try the real thing (installing, offline mode, update behaviour), run:

```bash
npm run preview
```

This builds the app and serves `dist/` as it will be on your host, with the real service worker and no auto-refresh. It uses the same `--port` and `--host` options.

The dev server is a single small script, `scripts/dev.ts`. It has no dependencies beyond TypeScript, which it runs in watch mode.

## Putting it on your phone

1. Upload the **contents of `dist/`** to any static host, for example Netlify (drag the folder onto <https://app.netlify.com/drop>) or GitHub Pages. It must be served over HTTPS.
2. Open the link on your phone.
3. Install it:
   - **iPhone (Safari):** Share, then Add to Home Screen
   - **Android (Chrome):** menu, then Install app

Only `dist/` is needed on the host. Everything else in this project is for development.

## How it works

- **State:** One small `state` object holds the category, the two selected units, which box you are typing in, and the text in it. The other box always shows the converted result.
- **Conversions:** Each non-temperature unit stores `toBase`, how many base units (kg, m or L) it equals. Converting A to B is `amount × A.toBase ÷ B.toBase`. Temperature goes through Celsius using its own functions.
- **Math input:** `evaluateExpression` is a small hand-written parser. It does not use `eval`, so typed text can never run as code.
- **Offline:** The service worker saves the app's files. It asks the network first, so updates show up as soon as you are online, and uses the saved copy only when you are offline.
- **CSS:** Class names follow BEM (`block__element--modifier`), such as `keypad__key--clear`.

## Changing things

**Add a unit.** In `src/converter.ts`, add a line to the right category in `UNIT_CATEGORIES`:

```ts
oz: { name: "ounce", toBase: 0.028349523125 },   // toBase = how many kg one ounce is
```

Then add a test in `tests/converter.test.ts` and run `npm run check`.

**Add a category.** Add its id to the `CategoryId` type and an entry to `UNIT_CATEGORIES`. A category that is not a simple multiplication, like temperature, needs its own conversion functions.

**Change the default units.** Edit `defaultUnits` for the category in `src/converter.ts`.

**Change colours or sizes.** Edit `public/styles.css`. The colours are variables at the top of the file, with a separate set for dark mode.

**Change which tab is first.** The order of the keys in `UNIT_CATEGORIES` is the tab order, and the first one is the category the app opens on (also set in `state` in `src/app.ts`).

After any change, run `npm run build` and upload `dist/` again. If you add a new file to the app, also add it to `APP_FILES` in `src/sw/sw.ts` so it works offline, and change `CACHE_NAME` there so phones drop their old saved copy.

## Tests

The tests use [Vitest](https://vitest.dev) and cover `converter.ts` and `state.ts`:

- the unit data (categories, default units, valid factors)
- known real-world conversions (1 in = 2.54 cm, 0 °C = 32 °F, and so on)
- every unit pair converting there and back again
- valid and invalid math expressions
- number formatting
- swapping the two boxes (units trade places, the typed text moves with its box, swapping twice undoes it)

The page code in `app.ts` is not covered by these tests.

## Troubleshooting

- **The page looks unstyled or an old version shows.** Make sure `styles.css`, `app.js`, `converter.js` and `sw.js` sit in the same folder as `index.html`. If it still looks old on a phone, remove the home screen icon and add it again, or clear that site's data in the browser settings.
- **Nothing happens when I open `index.html` from my computer.** Browsers block ES modules on `file://` addresses. Use `npm run dev` or `npm run preview` instead.
- **"Port 5173 is already in use".** Another program (or another copy of the dev server) has it. Stop that one, or pick a different port with `npm run dev -- --port=5174`.
- **The dev page doesn't refresh.** Check the terminal for a compiler error, and make sure the page was opened from the dev server's address, not from `dist/` on a host.
- **The installed app on my phone looks outdated after I changed something.** Run `npm run build`, upload `dist/` again, then reopen the app. If it still looks old, remove the home screen icon and add it again.
- **The install option doesn't appear.** The site must be served over HTTPS (or `localhost`), and the manifest and both icon files must load.
- **Typed text such as `2 3` becomes 23.** Spaces are ignored in expressions. The keypad never types spaces.

- **Red errors in the editor, such as "Cannot find name 'process'" in `scripts/dev.ts`.** Run `npm install` first, because the Node type definitions come from the `@types/node` package. Then open the project folder itself (not a folder above it) and restart the editor's TypeScript server. `src/` and `src/sw/` have their own `tsconfig.json` (the browser page and the service worker need different settings), and the one in the project root covers the tests, scripts and config files, so the editor uses the right settings for every file.

## Notes

- Volume uses US measures (US cup, US gallon, US fluid ounce).
- The app starts fresh each time you open it. It does not remember your last category or units.

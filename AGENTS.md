# Sudoku — agent guide

React 19 + Vite + TypeScript app, CSS Modules, no UI libraries. Repo: `ze/sudoku` (GitHub Pages deploy on push to `main`).

## Commands

- `npm run dev` — vite dev server (port 5173). Run it as a supervised service named `sudoku-dev`.
- `npm run build` — tsc + vite build.
- `npm run lint` — oxlint. Must be 0 errors (rule `no-shadow` bites: destructure-renames in maps).
- `npx oxfmt src` then `npx oxfmt --check src` — formatter of record (oxfmt, not prettier). Run before finishing.
- `npm test` — vitest run (solver tests in `src/solver/**/*.test.ts`). UI behavior is still verified in a real browser via the eval `browser` tool (headless Chromium) against the dev server.

## Layout

- `src/App.tsx` — reducer (`reducer`), state shape in `src/types.ts` (`AppState`: boxes 0..80, `selected`, history/undo, `isRegular`, difficulty, solved).
- `src/generator.ts` — board generator, `DIFFICULTIES`, unique-solution check.
- `src/components/` — `Board` (computes highlight tints), `Box` (memoized cell), `PencilMarks`, `Keyboard` (icon mode row + number pad), `Header` (Menu icon button, difficulty+clock chip), `StartMenu`, `Sidebar`. Icons from `lucide-react`.
- Tints: `Board` computes `tint: "peer" | "number" | "mark"` per cell; tokens in `src/index.css` (`--cell-peer`, `--cell-related`, `--cell-marked`). Highlights are a single on/off boolean; the green mark tint fires only when the focused cell is FILLED (marks-sharing tint removed on purpose).
- `src/solver/` — strategy-based engine, wired into the UI (Hint): `grid.ts` (board model, unit/peer tables, bitmask candidates, `parse`/`repr` for the `?board=` encoding), `strategies/` (one module per SudokuWiki family group: naked, hidden, intersection, fish, wings), `runner.ts` (applies strategies in wiki difficulty order until solved or stuck), `index.ts` (public API: `parse`, `repr`, `solve`).
- Storage keys are UNVERSIONED: `sudoku-save` (boxes/marks/difficulty/seconds, written on state or seconds change) and `sudoku-highlights` (single on/off switch; saved only on real changes, identity guard in App.tsx, never written back on mount). Legacy `-v1/-v2/-v3` keys are wiped at module load — no migration, do not reintroduce versioning.
- Start menu (`StartMenu.tsx`, opens on launch, reopen via header Menu button): modal with difficulty 2x2 grid, theme pair, Highlights switch, Export (clipboard). Solver is wired into the UI: Hint button runs `solve()` one step (prefers a `place`), Erase clears selected non-confirmed cells, Autofill fills candidate sets.
- Lints: `.oxlintrc.json` enables react + react-hooks plugins (rules-of-hooks error, exhaustive-deps warn), jsx-key, no-unknown-property, and perf category warnings. Keep it green.
- Themes: light in `:root`, dark in `[data-theme="dark"]` (index.css). Board pixels were matched to the App Store app "Sudoku - no ads offline" (dark).
- UI kit: Mantine v9 (`@mantine/core`). v9 has no runtime CSS-in-JS: `import "@mantine/core/styles.css"` in main.tsx is mandatory or components render unstyled. Resting controls use `variant="default"`, active/selected `variant="filled"` (v9 default variant is filled). Theme = `MantineProvider colorScheme`; a `ThemeSync` child mirrors it into `html[data-theme]` for the board tokens.

## Design system

- Control border is `--surface-border` (dark `#34373b`, light `#d8e0ec`) — it must stay visible against both `--surface` and `--bg`; never set it equal to `--surface`.
- Radius scale: 8px buttons/chips/popover/panels' controls, 10px number-pad keys and board table. Don't introduce new radii.
- Tint tokens: `--cell-peer` / `--cell-related` (same number) / `--cell-marked` (mark) / `--cell-selected`; dark values sampled from the App Store reference app.
- Spacing is generous by demand: the user calls tight panels "cramped" — panel padding ≥ 24px, section gaps ≥ 24px, control gaps ~10px. When in doubt, add space.
- Icon buttons carry 10px subtext under the icon (`.iconCol`); mode-row buttons use `padding-inline: 4px` so labels survive compression.
- Edge uniformity: in every layout the header row, mode row and number picker share the same left/right x-edges (desktop: 300px column, header/row/picker all span it; phone-landscape: all span the picker's 78%+12px span). Verify with rect measurements, not eyes.

## Conventions

- CSS Modules per component; global tokens only in index.css.
- Short commit subjects. Push to `main` triggers the Pages deploy workflow.
- Touch: number pad taps go through `tapGuard` (60ms) in Keyboard.tsx to swallow duplicate synthesized clicks; keep that wrapper on pad/undo taps.

## Verification pitfalls (learned the hard way)

- Confirmed (given) cells ignore input — probe candidates/tints on EMPTY cells only.
- Given values render as `p[class*=boxValue]`; pencil marks as `p[class*=marking]`. Filter marks by computed opacity when reading state.
- vite on Windows can serve a stale transform after edits (watcher misses writes): if the page breaks oddly, `touch` the edited files before blaming code.
- Headless probes: `tab.press("Digit5")` for keys; `tab.evaluate` closures don't capture outer variables — pass args; `tab.run` receives a context object (`ctx.page`), and closures passed to it are serialized (no outer variables).
- CSS Module single-class overrides LOSE to Mantine's runtime-injected component classes regardless of file order: double the class (`.content.content`) or raise specificity (`.numberPad .numberContainer`).
- Mantine Modal: `withCloseButton={false}` + backdrop/Escape close; `classNames={{ content }}` for the panel, and width only via the `size` prop (content width is inline-styled, classes can't override). Children are wrapped in `div.mantine-Modal-body`: column flex/gap must target that wrapper (`.content > :global(.mantine-Modal-body)`), not the content.
- Viewports that must stay scroll-free: 390x844, 466x951, 669x951, 844x390, 951x466, 1280x800 (check `scrollHeight/Width - client*` = 0).
- Layout breakpoints: portrait narrow (`max-width: 899px` + portrait) stacks with `space-around` and `padding: 0 0 12px` (top edge deliberately half the inner gaps); landscape under 1024px is a grid (`board head / board side`, header in the right column, controls bottom-weighted via `space-between`); ≥1024px is flex side-by-side with a fixed 300px control column. Board capped by `100vh - 83px` whenever landscape/wide.
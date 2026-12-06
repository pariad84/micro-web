# Changelog

All notable changes to `micro-web` are documented in this file.

## [1.4.2] - 2026-12-06

- **`plugins/mw.ui.js`**:
  - Added scrollable `max-height: min(65vh, 420px); overflow-y: auto;` and automatic upward flip (`data-placement="top"`) to `mw.ui.dropdown` when opened near the bottom edge of the viewport.
- **`plugins/mw.form.js`**:
  - Aligned standard HTML `<input>` handling with core `mw.data`: numeric coercion & `min`/`max` validation for `type: 'range'`, `FileList` read + non-empty `set()` guard + `accept`/`multiple` support for `type: 'file'`, `step` attribute support, and clean default styling for `type: 'color'` and `'range'`.
- **Docs**:
  - Documented `mw.ui` widgets' automatic `mw.component.onDestroy` cleanup guarantee on ancestor `clear()`/`render()` and clarified keyed `render()` `{ el, update }` requirements.

## [1.4.1] - 2026-12-06

- **`plugins/mw.ui.js`**:
  - Added `Tab` / `Shift+Tab` focus trap inside the topmost open `mw.ui.modal` (wraps between first and last visible focusable controls, skips `disabled`/`hidden`/`tabindex="-1"`, and keeps focus on the dialog when no focusable children exist).
- **Tooling & CI**:
  - Added strict TypeScript declaration verification (`npm run typecheck`, `tsconfig.json`, `tests/types.test.ts`) across `mw.d.ts` and all 5 plugin `.d.ts` files, wired into GitHub Actions CI and `prepublishOnly`.

## [1.4.0] - 2026-12-06

- **Cross-Plugin Terminology Unification**:
  - **`mw.grid`**: Unified column definitions to `{ name, label }` (matching `mw.form`), removed the `key` option in favor of internal `WeakMap` row identity (works out of the box with composite DB keys or keyless rows), simplified selection API to row objects (`onSelect({ rows })`, `setSelected({ rows })`, `getState().selectedCount`), matched setter keys to option names (`setSearch({ search })`, `setFilter({ filter })`), and unified sort objects to `{ by, dir }`.
  - **`mw.store`**: Unified object sort syntax to `sort: { by, dir }` (matching `mw.grid`; string shorthand `sort: '-id'` unchanged).
  - **`mw.ui.dropdown`**: Unified item `onClick` callback to single-object argument `onClick({ item })`.

## [1.3.0] - 2026-12-06

- **Optional Table Form Plugin (`plugins/mw.form.js` — 4.6 KB gzip / 4.0 KB brotli)**:
  - **`mw.form({ target?, cols?, fields, values?, submitText?, resetText?, onSubmit?, onReset?, onChange? })`**: Declarative `<th>`/`<td>` table-layout form with exact `cols`/`colspan` row packing (responsive on narrow screens), optional initial `values` + lazy `set({ values })`, `reset()` / `clear()`, dirty tracking (`isDirty()`), built-in & custom validation (`validate()`, `setErrors()`, `clearErrors()`), `setDisabled()`, shared `--mw-ui-*` CSS-variable theming (`injectStyles: false` opt-out), `micro-web/form` subpath export, and browser auto-registration.
- **Examples**:
  - Added `examples/form.html` (Core + `mw.form` + `mw.grid` + `mw.ui` table-form registration & edit workflow with live dirty badge and Dark/Light theming).

## [1.2.1] - 2026-12-06

- **Core (`mw.js`)**:
  - Added **`mw.component.onDestroy({ target, handler })`** to attach custom cleanup hooks (timers, global DOM listeners, third-party widget teardown) to any managed DOM node; fires automatically on `clear()` / `destroy()` and returns an `off()` detach function.
  - Fixed **`render({ target, delegate: null })`** to cleanly remove existing delegated listeners, matching `onClick: null` patch semantics.
- **`plugins/mw.ui.js`**:
  - Refactored `toast`, `modal`, and `dropdown` to use `mw.component.onDestroy` for automatic cleanup on ancestor `clear()`/`destroy()`, and preserved existing `onClick` handlers on custom `dropdown({ trigger })` DOM elements.

## [1.2.0] - 2026-12-05

- **Optional Data Grid Plugin (`plugins/mw.grid.js` — 4.3 KB gzip / 3.8 KB brotli)**:
  - **`mw.grid({ target?, columns, rows?, key?, pageSize?, page?, sort?, search?, filter?, selectable?, empty?, onRowClick?, onSelect?, onSort?, onPage? })`**: Declarative zero-dependency data grid with natural sorting, text search & custom filter, keyed `<tr>` reuse via `mw.component.render`, multi-row selection with `indeterminate` select-all sync, pagination, RFC 4180 `toCsv()`, `--mw-ui-*` CSS-variable theming (`injectStyles: false` opt-out), `micro-web/grid` subpath export, and browser auto-registration.
- **Examples**:
  - Added `examples/grid.html` (Core + `mw.grid` + `mw.ui` 120-row employee directory grid with CSV export, bulk delete confirm, row detail modal, and Dark/Light theming).

## [1.1.0] - 2026-12-05

- **Optional Router Plugin (`plugins/mw.router.js` — 3.2 KB gzip / 2.9 KB brotli)**:
  - **`mw.router({ target?, routes, mode?, base?, initialPath?, notFound?, before?, interceptLinks? })`**: Zero-dependency SPA router supporting `hash`, `history` (with `base` prefix and same-origin `<a>` interception), and `memory` modes; static, `:param`, and `*` wildcard matching; query parsing & serialization (with prototype-pollution guard); sync/async `before` guards & `render` views with stale-navigation cancellation; automatic outlet cleanup via `mw.component.render`; `router:change` event emission; `micro-web/router` subpath export + browser auto-registration.
- **Optional UI Primitives Plugin (`plugins/mw.ui.js` — 4.7 KB gzip / 4.2 KB brotli)**:
  - **`mw.ui` (`configure`, `toast`, `modal`, `confirm`, `tabs`, `dropdown`)**: 5 accessible zero-dependency interactive widgets with auto-injected `--mw-ui-*` CSS-variable styles (opt-out via `injectStyles: false`), stacked modal ESC & scroll-lock management, Promise-based `confirm()`, lazy tab panels with `owner` cleanup, single-open dropdowns, `micro-web/ui` subpath export + browser auto-registration.
- **Examples**:
  - Added `examples/spa.html` (Core + `mw.store` + `mw.router` multi-page notes SPA) and `examples/ui.html` (Core + `mw.ui` showcase with live Dark/Light CSS-variable theming).

## [1.0.0] - 2026-12-05

Clean-slate redesign focused on radical simplicity, modular separation, and 100% single-object API (~4.8 KB core + ~2.4 KB store extension min+gzip):

- **100% Single-Object API**: Every method across core and extensions accepts one options object (`{ tag, ... }`, `{ target, ... }`, `{ name, handler, ... }`, `{ key }`, `{ id, patch }`, `{ plugin, options? }`).
- **Core (`mw.js` — 4.8 KB gzip / 4.3 KB brotli)**:
  - **`mw.element` (`h`, `svg`)**: Unified flat spec with conditional `class`, `classToggle`, `style`, `on*`, `delegate`, `ref`, DOM props, and built-in XSS protection.
  - **`mw.component` (`render`, `clear`, `destroy`)**: Single `render()` entry point sharing the exact same flat keys as `h()` (`{ target, text, children, classToggle, ... }`) plus unkeyed/keyed list rendering (`{ target, items, create, key?, empty? }` where `create` returns `Node` or `{ el, update }` for zero-`querySelector` row closures).
  - **`mw.event` (`on`, `off`, `emit`)**: Pub/sub bus with trailing wildcards (`store:*`, `*`), registration-order execution, and automatic DOM `owner` cleanup.
  - **`mw.data` (`get`, `set`, `reset`)**: Pure DOM ↔ data binding promoted directly to `mw.data` for forms and `[data-mw-bind]` containers (single/multi checkbox, radio, select-multiple, file, numeric `coerce`).
  - **`mw.use({ plugin, options? })`**: Lightweight extension hook for per-instance plugins.
- **Optional Store Extension (`plugins/mw.store.js` — 2.4 KB gzip / 2.1 KB brotli)**:
  - **`mw.store({ key })`**: Flat-object records (`{ id, ... }`), single-or-batch `get`/`add`/`set`/`remove`/`clear`/`on` with filtering, sorting, pagination, corrupt JSON backup, prototype-pollution protection, and in-memory fallback (`micro-web/store` subpath export + auto-registration in browser).
- **Examples**:
  - Added `examples/quote.html` (core-only quote calculator), `examples/dashboard.html` (core-only 500-row grid & live SVG dashboard), and `examples/issues.html` (core + `mw.store` persistent issue tracker).

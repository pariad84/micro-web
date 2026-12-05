# Changelog

All notable changes to `micro-web` are documented in this file.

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

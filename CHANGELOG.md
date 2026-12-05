# Changelog

All notable changes to `micro-web` are documented in this file.

## [1.0.0] - 2026-12-05

Clean-slate redesign focused on radical simplicity and modular separation (~4.9 KB core + ~2.4 KB store extension min+gzip, 100% single-object arguments):

- **100% Single-Object API**: Every method accepts a single options object (`{ tag, ... }`, `{ target, ... }`, `{ name, handler, ... }`, `{ key }`, `{ id, patch }`, `{ plugin, options? }`).
- **Core (`mw.js` — 4.9 KB gzip)**:
  - **`mw.element` (`h`, `svg`)**: Unified flat spec with built-in XSS protection.
  - **`mw.component` (`render`, `clear`, `destroy`)**: Single `render()` entry point sharing the exact same flat keys as `h()` (`{ target, text, children, classToggle, ... }`) plus unkeyed/keyed list rendering (`{ target, items, create, key?, empty? }` with `{ el, update }` row closures).
  - **`mw.event` (`on`, `off`, `emit`)**: Pub/sub bus with trailing wildcards and automatic DOM `owner` cleanup.
  - **`mw.data` (`get`, `set`, `reset`)**: Pure DOM ↔ data binding for forms and `[data-mw-bind]` containers (multi-checkbox & numeric `coerce`).
  - **`mw.use({ plugin, options? })`**: Lightweight extension hook for attaching optional modules per instance.
- **Store Extension (`mw.store.js` — 2.4 KB gzip)**:
  - **`mw.store({ key })`**: Flat-object records (`{ id, ... }`), single-or-batch `get`/`add`/`set`/`remove`/`clear`/`on` with filtering, sorting, pagination, corrupt JSON backup, prototype-pollution protection, and in-memory fallback.

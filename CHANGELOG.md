# Changelog

All notable changes to `micro-web` are documented in this file.

## [1.0.0] - 2026-12-05

Clean-slate redesign focused on radical simplicity and intuition (~6.7 KB min+gzip, 4 minimal modules, 100% single-object arguments):

- **100% Single-Object API**: Every method across all 4 modules accepts a single options object (`{ tag, ... }`, `{ target, ... }`, `{ name, handler, ... }`, `{ key }`, `{ id, patch }`, etc.) with zero positional argument order to memorize.
- **`mw.element` (`h`, `svg`)**: Unified flat spec (`tag`, `class`, `classToggle`, `style`, `text`, `children`, `on*`, `delegate`, and any HTML/SVG/`data-*`/`aria-*` attributes directly at top level with built-in XSS protection).
- **`mw.component` (`render`, `clear`, `destroy`)**: Single `render()` entry point handling element prop updates (`{ target, props }`), batched child replacement (`{ target, content }`), and unkeyed/keyed list rendering (`{ target, items, create, update?, key?, empty? }`).
- **`mw.event` (`on`, `off`, `emit`)**: Pub/sub bus with trailing wildcards (`data:*`, `*`) and automatic DOM `owner` cleanup.
- **`mw.data({ key })` + `mw.data.form`**: Flat-object records (`{ id, ... }`), single-or-batch `get`/`add`/`set`/`remove`/`clear`/`on` with filtering, sorting, and pagination, plus built-in form binding (`get`, `set`, `reset` with multi-checkbox & numeric coerce).

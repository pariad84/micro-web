# Changelog

All notable changes to `micro-web` are documented in this file.

## [1.0.0] - 2026-12-05

Clean-slate redesign focused on radical simplicity and intuition (~7.0 KB min+gzip, 5 minimal modules):

- **`mw.element` (`h`, `svg`)**: Unified flat props (`class`, `classToggle`, `style`, `on*`, `delegate`, and any HTML/SVG/`data-*`/`aria-*` attributes directly at top level with built-in XSS protection).
- **`mw.component` (`render`, `clear`, `destroy`)**: Single `render()` entry point handling element updates, batched child replacement, clearing, and unkeyed/keyed list rendering with plain functions `(item, index) => Node` or `{ create, update }`.
- **`mw.event` (`on`, `off`, `emit`)**: Positional-only API with trailing wildcards (`data:*`, `*`) and automatic DOM `owner` cleanup.
- **`mw.state(initial)` (`get`, `set`, `on`, `bind`)**: Minimal reactive state box where `set()` accepts either a value or an updater function.
- **`mw.data(key)` + `mw.data.form`**: Flat-object records (`{ id, ... }`), single-or-batch `get`/`add`/`set`/`remove`/`clear`/`on` with filtering, sorting, and pagination, plus built-in form binding (`get`, `set`, `reset` with multi-checkbox & numeric coerce).

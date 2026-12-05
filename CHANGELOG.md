# Changelog

All notable changes to `micro-web` are documented in this file.

## [0.3.1] - 2026-12-05

### Fixed
- **`mw.data.intercept` single source of truth for `key`**: Bound `ctx.key` as a getter/setter over `ctx.opt.key` so rewriting either `ctx.key` or `ctx.opt` routes adapter selection, storage writes, and emitted `data:<key>`/`error:data` events consistently without mutating the caller's input object.
- **`mw.component.replaceChildren` node preservation**: Reused existing child nodes passed back to `replaceChildren()` now keep their event listeners and lifecycle hooks instead of being destroyed by an upfront `clear()`, matching `mw.element.patch()`.
- **`<foreignObject>` HTML child namespace**: Children created or patched inside an SVG `<foreignObject>` now correctly reset to the HTML namespace instead of inheriting the SVG namespace.
- **`localStorage` full-quota detection**: `QuotaExceededError` during the initial availability probe on a non-empty `localStorage` (`length > 0`) is now treated as available so existing data remains readable and deletable, while empty-storage quota errors (e.g. legacy private mode) still fall back to in-memory storage.

## [0.3.0] - 2026-12-05

### Added
- **`mw.element` shorthand options**: Support common attributes (`id`, `name`, `type`, `placeholder`, `href`, `src`, `disabled`, `required`, etc.), properties (`checked`, `selected`, `multiple`), and `on*` event handlers (`onClick`, `onInput`, `onChange`, `onSubmit`, ...) directly on the options object. All security checks (`javascript:`/`vbscript:`/`data:text/html` blocking) apply identically, and explicit `attrs`/`props`/`event` maps take precedence.
- **Conditional `className`**: `className` now accepts strings, nested arrays with falsy entries (e.g. `['card', isDone && 'done']`), and `{ className: boolean }` maps.
- **`mw.data.count(opt)`**: Count records matching an optional `query.where` without slicing/sorting, designed for pagination. Automatically falls back to custom adapter `select()` when an adapter omits `count()`.
- **`mw.component.render(..., { empty })`**: Render an empty state (`Node`, descriptor, string, or lazy factory function) when `items` is empty, with full `onMount`/`onDestroy` lifecycle support.

## [0.2.0] - 2026-12-05

### Added
- Initial public open-source release with `mw.element` (`create`, `h`, `patch`), `mw.event`, `mw.component`, `mw.data` (`localStorage` + memory fallback, adapters, interceptors, query/sort, form binding), and `createInstance()`.
- Pure ESM (`mw.mjs`), CommonJS/Browser (`mw.js`, `mw.min.js`), and TypeScript declarations (`mw.d.ts`).
- Built-in XSS URL/`srcdoc`/inline-handler blocking and prototype pollution defense (`safeMerge`).

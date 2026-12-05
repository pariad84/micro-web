# Changelog

All notable changes to `micro-web` are documented in this file.

## [Unreleased]

### Added
- **Unified `mw.component.render()`**: Extended `mw.component.render()` to handle element patching (`component.render(el, opt)`), batched child replacement/clearing (`component.render(parent, node | nodes | text | null)`), and keyed/unkeyed component list rendering (`component.render(parent, items, comp, extra?)`) in a single entry point while preserving the 5-module API surface.

## [0.5.0] - 2026-12-05

### Added
- **`mw.data.collection(key)`**: Key-scoped CRUD & `onChange(handler, owner?)` handle (`select`, `count`, `paginate`, `insert`/`insertMany`, `update`/`updateMany`, `delete`/`deleteMany`, `clear`, `use`) accepting direct IDs, query objects, and payloads.
- **`mw.event` positional overloads**: `event.on(name, handler, ownerOrOpt?)`, `event.once(name, handler, ownerOrOpt?)`, and `event.off(name, handler?)` alongside the existing options-object form.
- **`mw.element` `svg()`, `classToggle`, `dataset` & expanded HTML attributes**: Added `mw.element.svg(tag, ...)` (and ESM `svg` export) for SVG-namespaced hyperscript elements, `classToggle` for partial class toggling without overwriting existing classes, camelCase `dataset` keys converted to `data-*` attributes (with removal on `patch` for `false`/`null`/`undefined`), plus `tabindex`, `maxlength`, `minlength`, `pattern`, `accept`, `download`, `width`, `height`, `autofocus`, and `draggable` shorthands.
- **Keyed `render()` missing-`update` warning**: Logs a single warning per render pass when keyed `render()` reuses an existing node for a component without an `update` hook.
- **`mw.state.batch(fn)` & `mw.state.computed(deps, fn, owner?)`**: Batched notifications (including nested batches) and glitch-free read-only derived state with fresh mid-batch reads and DOM `owner` auto-disposal.
- **Direct component references**: Pass a component factory function or `{ name?, create, update }` object directly to `mw.component.create()` and `mw.component.render()` without global string registration.
- **Multi-checkbox groups in `mw.data.bind`**: Multiple checkboxes sharing the same `name` automatically bind as an array of checked values (`string[]`) while single checkboxes stay boolean.
- **Tag-specific TypeScript types**: Added `HTMLElementTagNameMap` and `SVGElementTagNameMap` overloads for `h()` and `create()` in `mw.d.ts`.
- **MicroDesk Workspace flagship demo (`examples/workspace/`)**: Full 6-page zero-dependency SaaS admin showcase (Dashboard with pure-SVG charts, Products Grid, Sprint Kanban with drag & drop, Customers CRM, Live Audit Log, Settings, `Ctrl+K` Command Palette, Notifications, Dark Mode, and KO/EN i18n).

### Fixed
- **Shorthand event partial patching**: Patching a shorthand `on*` listener (e.g. `patch(el, { onClick: fn })` or `{ onClick: null }`) now updates or removes only that event type instead of clearing unrelated listeners; explicit `opt.event` retains full-replacement semantics.
- **Keyed `render()` component identity check**: Rendering a different component name/definition into the same parent no longer reuses mismatched keyed DOM nodes from the previous component.
- **Flat-row support & adapter fallback consistency**: `getField()` now supports both `{ id, data }` rows and flat REST objects, and custom adapter `count()`/`paginate()` fallbacks apply `where` consistently without passing empty `undefined` query shapes.
- **TypeScript & metadata alignment**: Allowed `null | false | undefined` on `ElementOptions` `event` / `on*` handlers, refreshed top-level JSDoc in `mw.js`, and included `mw.state` in `package.json` `description`.

## [0.4.0] - 2026-12-05

### Added
- **`mw.state(initialValue)`**: Explicit, zero-magic reactive state container (`get`, `set`, `update`, `notify`, `reset`, `subscribe(fn, owner?)`, `bind(el, fn, opt?)`) with automatic DOM owner cleanup on `destroy`/`clear`.
- **Keyed `mw.component.render()` & `{ create, update }` definitions**: Pass `key` (field name or function) and optional `update` hook to reuse existing DOM nodes with minimal `insertBefore` moves — preserving `<input>` focus, scroll position, and local DOM state across re-renders.
- **Event delegation (`delegate`) & table shorthands**: Attach delegated listeners via `delegate: { 'click button[data-del]': (e, target) => ... }` with automatic cleanup on `destroy`/`patch`, plus `colspan`, `rowspan`, and `indeterminate` shorthands.
- **Batch CRUD & single-pass pagination**: Added `mw.data.insertMany`, `mw.data.updateMany`, `mw.data.deleteMany` (single storage read/write + single event), and `mw.data.paginate` returning `{ rows, total, page, pageSize, totalPages }` in one pass, all with automatic fallback for custom adapters.
- **Numeric form coercion**: `mw.data.bind.get(form, { coerce: true })` converts `<input type="number">` and `<input type="range">` values to numbers (or `null` when empty).

### Fixed
- Ignored falsy shorthand events (`onClick: undefined/null/false`) so unmanaged elements are not stamped with `data-mw-managed` and `patch()` does not clear existing listeners unexpectedly.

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

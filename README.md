# micro-web (`mw.js` v1.4.2)

[![CI](https://github.com/pariad84/micro-web/actions/workflows/ci.yml/badge.svg)](https://github.com/pariad84/micro-web/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/pariad84/micro-web)](https://github.com/pariad84/micro-web/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Core Size](https://img.shields.io/badge/core-4.85%20KB%20gzip-brightgreen)](#)

An **ultra-simple, zero-dependency Vanilla JS UI core** (**4.9 KB min+gzip** / **4.4 KB brotli**) with **optional plugins** (`mw.store` **2.4 KB**, `mw.router` **3.2 KB**, `mw.ui` **5.2 KB**, `mw.grid` **4.3 KB**, `mw.form` **4.8 KB**) — **100% single-object arguments**, no build step, no virtual DOM, no ceremony.

**[Live Interactive Demos](https://pariad84.github.io/micro-web/)** · [한국어 문서 (README.ko.md)](./README.ko.md) · [Changelog](./CHANGELOG.md) · [Examples](#examples)

| Bundle | Role | Raw | Min | **gzip** | **brotli** |
|---|---|---:|---:|---:|---:|
| `mw.min.js` | Core (`element`, `component`, `event`, `data`, `use`) | 35.1 KB | 13.2 KB | **4.9 KB** | **4.4 KB** |
| `plugins/mw.store.min.js` | Optional plugin (`mw.store` CRUD) | 14.3 KB | 5.9 KB | **2.4 KB** | **2.1 KB** |
| `plugins/mw.router.min.js` | Optional plugin (`mw.router` SPA router) | 23.2 KB | 8.6 KB | **3.2 KB** | **2.9 KB** |
| `plugins/mw.ui.min.js` | Optional plugin (`mw.ui` 5 widgets + CSS vars) | 34.3 KB | 16.4 KB | **5.2 KB** | **4.6 KB** |
| `plugins/mw.grid.min.js` | Optional plugin (`mw.grid` data grid + CSV) | 27.7 KB | 11.2 KB | **4.3 KB** | **3.8 KB** |
| `plugins/mw.form.min.js` | Optional plugin (`mw.form` table form + validation) | 32.6 KB | 15.0 KB | **4.8 KB** | **4.2 KB** |

## Design Principles

- **100% Single-Object Arguments**: Every method accepts one options object (`{ tag, ... }`, `{ target, ... }`, `{ name, handler }`). Zero argument order to memorize.
- **`h()` ↔ `render()` Symmetry**: Creating an element (`h({ tag, text, children, class, ... })`) and updating it (`render({ target, text, children, class, ... })`) share the exact same flat keys.
- **Core + Optional Extensions**: Keep UI/DOM pure in the 4.8 KB core (`element`, `component`, `event`, `data`), and plug in `mw.store` or your own extensions via `mw.use()` only when needed.
- **Safe by Default**: `textContent` by default, automatic XSS attribute/URL blocking, and automatic event/subscription cleanup via `clear`, `destroy`, and DOM `owner`.

---

## Quick Start (CDN or Local)

Drop a single `<script>` tag via **jsDelivr CDN** (no install, no bundler, no server required):

```html
<!-- Core (4.85 KB gzip) -->
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v1.4.2/mw.min.js"></script>

<!-- Optional plugins (load only what you need — auto-registers on window.mw) -->
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v1.4.2/plugins/mw.store.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v1.4.2/plugins/mw.router.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v1.4.2/plugins/mw.ui.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v1.4.2/plugins/mw.grid.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v1.4.2/plugins/mw.form.min.js"></script>
```

Minimal core-only example:

```html
<div id="app"></div>
<script src="./mw.min.js"></script>
<script>
  const { h } = mw.element;
  const { render } = mw.component;
  const { on, emit } = mw.event;
  const { get, set, reset } = mw.data;

  let items = [{ id: 1, title: 'Learn micro-web', done: false }];
  let nextId = 2;

  const form = h({
    tag: 'form',
    onSubmit: (e) => {
      e.preventDefault();
      const { title } = get({ target: form });
      if (!title.trim()) return;
      items = [...items, { id: nextId++, title: title.trim(), done: false }];
      reset({ target: form });
      emit({ name: 'todo:change', payload: items });
    },
    children: [
      h({ tag: 'input', name: 'title', placeholder: 'New task...' }),
      h({ tag: 'button', type: 'submit', text: 'Add' })
    ]
  });

  const list = h({ tag: 'ul' });

  // Keyed list: create() returns { el, update } for direct closure updates (0 querySelector calls)
  const TodoRow = (item) => {
    const label = h({ tag: 'span' });
    const chk = h({
      tag: 'input',
      type: 'checkbox',
      onChange: (e) => {
        items = items.map((it) => it.id === item.id ? { ...it, done: e.target.checked } : it);
        emit({ name: 'todo:change', payload: items });
      }
    });
    const el = h({ tag: 'li', children: [chk, label] });
    const update = (next) => {
      render({ target: chk, checked: next.done });
      render({ target: label, text: next.title, style: { textDecoration: next.done ? 'line-through' : '' } });
    };
    update(item);
    return { el, update };
  };

  on({
    name: 'todo:change',
    owner: list,
    handler: (rows) => render({
      target: list,
      items: rows,
      key: 'id',
      create: TodoRow,
      empty: () => h({ tag: 'li', text: 'No tasks yet.' })
    })
  });

  render({ target: document.getElementById('app'), children: [form, list] });
  emit({ name: 'todo:change', payload: items });
</script>
```

### Optional Plugins: `mw.store`, `mw.router`, `mw.ui`, `mw.grid`, `mw.form`

Load any plugin under `plugins/` after `mw.min.js` in the browser (auto-registers on `mw`), or register them via `mw.use()` in ESM/CJS:

```js
import mw, { h, component, use, createInstance } from 'micro-web';
import store from 'micro-web/store';
import router from 'micro-web/router';
import ui from 'micro-web/ui';
import grid from 'micro-web/grid';
import form from 'micro-web/form';

use({ plugin: store, options: { prefix: 'app:' } });
use({ plugin: router, options: { mode: 'hash' } });
use({ plugin: ui, options: { injectStyles: true } }); // pass false for headless mode
use({ plugin: grid, options: { injectStyles: true } });
use({ plugin: form, options: { injectStyles: true } });

const todos = mw.store({ key: 'todos' });
await todos.add({ item: { title: 'Buy milk', done: false } });
const open = await todos.get({ where: { done: false }, sort: '-id', page: 1, pageSize: 20 });

const appRouter = mw.router({
  target: document.getElementById('outlet'),
  routes: [
    { path: '/', redirect: '/notes' },
    { path: '/notes', render: ({ query }) => h({ tag: 'h1', text: `Notes (${query.q || 'all'})` }) },
    { path: '/notes/:id', render: async ({ params }) => h({ tag: 'p', text: `Note #${params.id}` }) }
  ],
  notFound: ({ path }) => h({ tag: 'p', text: `404: ${path}` })
}).start();

if (await mw.ui.confirm({ title: 'Delete?', message: 'Cannot be undone.', danger: true })) {
  mw.ui.toast({ message: 'Deleted.', type: 'success' });
}

const table = mw.grid({
  target: document.getElementById('grid'),
  rows: [{ id: 1, name: 'Alice', salary: 95000 }],
  selectable: true,
  pageSize: 20,
  columns: [
    { name: 'name', label: 'Name', sortable: true },
    { name: 'salary', label: 'Salary', sortable: true, align: 'right', render: ({ value }) => `$${value.toLocaleString()}` }
  ]
});

const editor = mw.form({
  target: document.getElementById('form'),
  cols: 2,
  fields: [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'email', label: 'Email', type: 'email', required: true },
    { name: 'memo', label: 'Notes', type: 'textarea', colspan: 2 }
  ],
  submitText: 'Save',
  onSubmit: ({ values }) => console.log(values)
});
editor.set({ values: { name: 'Alice', email: 'alice@example.com' } });

// Isolated instance (for micro-frontends or tests)
const app = createInstance().use({ plugin: store }).use({ plugin: router }).use({ plugin: ui }).use({ plugin: grid }).use({ plugin: form });
```

### Writing a Custom Plugin (`mw.use`)

```js
const loggerPlugin = ({ mw, options }) => {
  mw.event.on({
    name: '*',
    handler: (payload, name) => console.log(options?.tag || '[mw]', name, payload)
  });
};

mw.use({ plugin: loggerPlugin, options: { tag: '[app]' } });
```

---

## API Cheat Sheet

### Core — `mw.js` (14 methods)

| Module | Method | Purpose |
| --- | --- | --- |
| `mw.element` | `h({ tag, ...props })` | Create HTML (or `<svg>`) element with flat props, events, and XSS guard |
| | `svg({ tag, ...props })` | Create SVG-namespaced element (`circle`, `path`, `rect`, `g`, ...) |
| `mw.component` | `render({ target, ...props })` | Update element attrs/classes/styles/text/events or replace `children` (`children: null` clears) |
| | `render({ target, items, create, key?, empty? })` | Render list; when `key` is set, `create(item, i)` **must** return `{ el, update(item, i) }` (omit `key` for static plain `Node` rows) |
| | `clear({ target })` | Remove all children and auto-clean listeners, delegates, and `owner` subscriptions |
| | `destroy({ target })` | Clean up `target` subtree and remove `target` from its parent |
| | `onDestroy({ target, handler })` | Register a custom cleanup hook invoked when `target` (or an ancestor) is cleared/destroyed; returns `off()` |
| `mw.event` | `on({ name, handler, owner? })` | Subscribe (`'store:*'`, `'*'` wildcards; auto-unsubscribes when `owner` is destroyed; returns `off()`) |
| | `off({ name, handler? })` | Unsubscribe one handler or all listeners for `name` |
| | `emit({ name, payload? })` | Notify matching listeners in registration order |
| `mw.data` | `get({ target, coerce? })` | Extract object from forms & `[data-mw-bind]` elements (`coerce: true` parses number/range) |
| | `set({ target, values })` | Populate matching form controls & `[data-mw-bind]` elements |
| | `reset({ target })` | Reset controls and bound text nodes to initial state |
| Top-level | `use({ plugin, options? })` | Attach an extension plugin to the current instance |
| | `createInstance()` | Create a fully isolated `mw` instance |

### Optional Plugin — `plugins/mw.store.js` (8 methods)

| Method | Purpose |
| --- | --- |
| `mw.store({ key })` | Open a flat-record collection (`localStorage` + automatic in-memory fallback) |
| `mw.store.configure({ prefix })` | Change storage key prefix (default `'mw:'`) |
| `store.get({ id \| where, sort, offset, limit, page, pageSize }?)` | Fetch all, single by `id`, filtered/sorted slice, or `{ rows, total, page, pageSize, totalPages }` |
| `store.add({ item } \| { items })` | Insert single record or batch (`{ id, ... }`) and emit `store:<key>` |
| `store.set({ id, patch } \| { items })` | Partial update single record or batch (strips `__proto__`/`constructor`/`prototype`) |
| `store.remove({ id } \| { ids })` | Delete single record or batch |
| `store.clear()` | Delete entire collection |
| `store.on({ handler, owner? })` | Subscribe to `store:<key>` change events (`owner` auto-cleanup) |

### Optional Plugin — `plugins/mw.router.js` (9 methods)

| Method | Purpose |
| --- | --- |
| `mw.router({ target?, routes, mode?, base?, initialPath?, notFound?, before?, interceptLinks? })` | Create a router (`'hash'` \| `'history'` \| `'memory'`; supports `:param`, `*`, query strings, `redirect`, sync/async `before` guards & `render`, and automatic outlet cleanup via `mw.component.render`) |
| `router.start()` | Attach listeners and render the initial route (chainable) |
| `router.stop()` | Detach all browser listeners and cancel in-flight async navigations |
| `router.go({ path, query?, replace? })` | Navigate to a path (optionally merging `query` or replacing history entry) |
| `router.back()` / `router.forward()` | Step backward / forward in browser or memory history |
| `router.current()` | Return current route state (`{ path, fullPath, pattern, params, query, meta, matched }`) |
| `router.href({ path, query? })` | Build a mode-aware URL for `<a href>` (`#/path` in hash mode, `<base>/path` in history mode) |
| `router.on({ handler, owner? })` | Subscribe to `router:change` (`{ to, from }`) with optional DOM `owner` auto-cleanup |

### Optional Plugin — `plugins/mw.ui.js` (6 methods)

Auto-injects minimal `--mw-ui-*` CSS-variable styles once into `<head>` (override variables to theme, or pass `injectStyles: false` for headless mode). All overlay/menu widgets (`toast`, `modal`, `dropdown`) register `mw.component.onDestroy` internally, so clearing or replacing an ancestor via `render()` / `clear()` / `mw.router` cleans up their timers and global listeners automatically without manual `handle.destroy()` calls:

| Method | Purpose |
| --- | --- |
| `mw.ui.configure({ injectStyles?, toastPosition?, toastDuration? })` | Configure style injection and default toast position/duration |
| `mw.ui.toast({ message, type?, duration?, position?, action?, onClose? })` | Show notification toast (`info` \| `success` \| `warn` \| `error`, optional action button); returns `{ el, close() }` |
| `mw.ui.modal({ title?, body?, footer?, width?, closable?, closeOnBackdrop?, closeOnEsc?, onClose? })` | Open accessible dialog (`role="dialog"`, `Tab`/`Shift+Tab` focus trap, stacked ESC handling, scroll lock, focus restore); returns `{ el, dialogEl, close() }` |
| `mw.ui.confirm({ title?, message, confirmText?, cancelText?, danger?, ... })` | Promise-based confirmation modal resolving to `boolean` |
| `mw.ui.tabs({ target?, items, active?, onChange? })` | Accessible ARIA tabs (`ArrowLeft`/`ArrowRight`/`Home`/`End`, lazy content, `owner` cleanup); returns `{ el, select({ id }), current(), destroy() }` |
| `mw.ui.dropdown({ target?, trigger, items, align?, onSelect? })` | Accessible dropdown menu (scrollable `max-height`, automatic upward flip near viewport bottom, single-open, outside click & ESC close, arrow navigation); returns `{ el, open(), close(), toggle(), isOpen(), destroy() }` |

### Optional Plugin — `plugins/mw.grid.js` (12 methods)

Shares `--mw-ui-*` CSS variables with `mw.ui` (auto-injects `<style id="mw-grid-styles">`, opt-out with `injectStyles: false`) and reuses keyed `<tr>` DOM nodes via `mw.component.render`:

| Method | Purpose |
| --- | --- |
| `mw.grid({ target?, columns, rows?, pageSize?, page?, sort?, search?, filter?, selectable?, empty?, onRowClick?, onSelect?, onSort?, onPage? })` | Create a data grid (`columns: [{ name, label, ... }]`; internal row identity via `WeakMap`); returns `{ el, ... }` |
| `mw.grid.configure({ injectStyles? })` | Configure style auto-injection |
| `grid.setRows({ rows })` / `setSearch({ search })` / `setFilter({ filter })` | Update dataset, text search, or custom filter predicate (auto-prunes removed selections) |
| `grid.setSort({ by, dir? })` / `setPage({ page })` | Control natural sorting (`{ by, dir }`, same shape as `mw.store`) and 1-based pagination |
| `grid.getSelected()` / `setSelected({ rows })` / `clearSelection()` | Manage multi-row selection with automatic header `indeterminate` sync |
| `grid.getState()` | Return `{ total, filtered, page, pageSize, totalPages, sort, search, selectedCount }` |
| `grid.toCsv({ delimiter?, selectedOnly? }?)` | Export filtered/sorted (or selected) rows as RFC 4180 CSV string |
| `grid.destroy()` | Clean up grid listeners and remove from DOM |

### Optional Plugin — `plugins/mw.form.js` (11 methods)

Declarative `<th>`/`<td>` table-layout form sharing `--mw-ui-*` CSS variables (`<style id="mw-form-styles">` auto-injected once, opt-out with `injectStyles: false`):

| Method | Purpose |
| --- | --- |
| `mw.form({ target?, cols?, fields, values?, submitText?, resetText?, onSubmit?, onReset?, onChange? })` | Create a table form (`text`, `email`, `number`, `range`, `color`, `file`, `date`, `select`, `radio`, single/multi `checkbox`, `textarea`, `display`, `custom`); returns `{ el, ... }` |
| `mw.form.configure({ injectStyles? })` | Configure style auto-injection |
| `form.get()` / `form.set({ values })` | Read current coerced values, or populate fields lazily and update the dirty baseline |
| `form.reset()` / `form.clear()` | Revert to last loaded baseline (`reset`) or empty all fields to defaults (`clear`) |
| `form.validate()` | Validate rules (`required`, `email`, `min`/`max`, `minLength`/`maxLength`, `pattern`, custom `validate`); returns `{ valid, errors, values }` |
| `form.setErrors({ errors })` / `clearErrors()` | Inject server/external field errors or clear all error messages |
| `form.isDirty()` / `setDisabled({ disabled })` / `destroy()` | Check dirty state, lock/unlock controls during save, or destroy form |

---

## Module Details

### `mw.element` Props & `render()` Patch Semantics
Pass all attributes, DOM properties, children, and listeners directly at top level (shared with `mw.component.render`):
- **Patch semantics**: `render({ target, ... })` patches only the keys you pass (existing `style` properties and attributes are preserved unless explicitly cleared with `null`; `class` replaces the `class` attribute, while `classToggle` merges individual class tokens).
- `tag` *(only for `h`/`svg`)*: Tag name (required)
- `class`: String, nested conditional array `['btn', active && 'on']`, or `{ active: true }` map
- `classToggle`: `{ hidden: isHidden }` (toggles tokens while preserving other classes)
- `style`: `{ width: '120px', 'font-size': '14px', opacity: 0.8, '--accent': 'blue' }` (passed straight to CSS with no implicit unit guessing)
- `text` / `children`: `textContent` string or single/array child nodes
- `onClick`, `onInput`, `onKeyDown`, ...: Event listeners (lowercased to standard DOM event names, e.g. `onKeyDown` → `keydown`; supports `{ handler, options }`, pass `null` on `render` to remove; for case-sensitive custom events use `delegate` or `addEventListener`)
- `delegate`: `{ 'click button.del': (e, matched) => ... }` (pass `null` on `render` to remove)
- DOM properties (`checked`, `selected`, `multiple`, `indeterminate`, `value`) and `ref: (el) => ...`
- Any other key (`id`, `name`, `type`, `data-*`, `aria-*`, `disabled`, etc.) is applied as an attribute

### `mw.data` Controls
Automatically binds `[data-mw-bind], input[name], select[name], textarea[name]` (includes `disabled` and `hidden` inputs; `reset()` clears them as well so CRUD edit→create flows do not leak stale values):
- Single checkbox → `boolean`; multiple checkboxes sharing a `name` → `string[]`
- Radio buttons → checked value (or `null` when none selected); `<select multiple>` → `string[]`; `<input type="file">` → `FileList`
- `coerce: true` converts `input[type="number" | "range"]` to finite `number` (or `null` when empty)
- Non-form elements with `data-mw-bind` bind to `textContent`

---

## Examples

Try every example live on **[GitHub Pages](https://pariad84.github.io/micro-web/)**, or open locally in a browser with zero build step:

- **[examples/quote.html](./examples/quote.html)** ([Live](https://pariad84.github.io/micro-web/examples/quote.html)) *(Core only)* — Interactive Quote / Cart Calculator (`mw.element`, `mw.component`, `mw.event`, `mw.data` with numeric `coerce`, SVG icons, delegated row actions, keyed `{ el, update }` rows)
- **[examples/dashboard.html](./examples/dashboard.html)** ([Live](https://pariad84.github.io/micro-web/examples/dashboard.html)) *(Core only)* — 500-Row Data Grid & Live SVG Analytics Dashboard (live SVG Bar & Donut charts, 500-row keyed sorting in ~14 ms, Grid ↔ Card view switching with `owner` auto-cleanup, `indeterminate` bulk selection, full-control modal editor, `grid:*` wildcard monitor)
- **[examples/issues.html](./examples/issues.html)** ([Live](https://pariad84.github.io/micro-web/examples/issues.html)) *(Core + `mw.store`)* — Mini Issue Tracker with `localStorage` persistence, Kanban ↔ Paginated Table view switching, single & batch CRUD (`add`/`set`/`remove`/`clear`), built-in `mw.store` filtering/sorting/pagination, and `store:*` wildcard monitor
- **[examples/spa.html](./examples/spa.html)** ([Live](https://pariad84.github.io/micro-web/examples/spa.html)) *(Core + `mw.store` + `mw.router`)* — Multi-Page Notes SPA with hash routing, URL query-synced filtering, async `:id` detail & edit views, `before()` admin route guard with redirect, 404 fallback, and browser Back/Forward history
- **[examples/ui.html](./examples/ui.html)** ([Live](https://pariad84.github.io/micro-web/examples/ui.html)) *(Core + `mw.ui`)* — UI Primitives Showcase demonstrating all 5 widgets (`toast`, `modal`, stacked `confirm`, `dropdown`, `tabs`) plus instant Dark/Light theming via `--mw-ui-*` CSS variables
- **[examples/grid.html](./examples/grid.html)** ([Live](https://pariad84.github.io/micro-web/examples/grid.html)) *(Core + `mw.grid` + `mw.ui`)* — Employee Directory Data Grid with 120 rows, natural column sorting, search & department filtering, `indeterminate` multi-selection, CSV export preview, bulk delete confirm, row detail modal, pagination, and Dark/Light theming
- **[examples/form.html](./examples/form.html)** ([Live](https://pariad84.github.io/micro-web/examples/form.html)) *(Core + `mw.form` + `mw.grid` + `mw.ui`)* — Table-Layout Registration & Edit Form with `cols: 2` / `colspan: 2` packing, lazy `form.set({ values })` on grid row click, `isDirty()` badge, validation & server error injection, and Dark/Light theming

---

## Security Built-in

- Uses `textContent` by default (never parses raw HTML).
- Blocks unsafe URL schemes (`javascript:`, `vbscript:`, `data:text/html`, `data:application/xhtml+xml`), inline `on*` string attributes, and `srcdoc`.
- `mw.store` and `mw.router` strip `__proto__`, `constructor`, and `prototype` keys (on store writes and route `params`/`query`), and `mw.store` backs up corrupt JSON to `<prefix><key>:corrupt` with automatic in-memory fallback.

## Build & Test

```bash
npm run build       # Builds mw.min.js and plugins/*.min.js and prints bundle sizes
npm run typecheck   # Type-checks mw.d.ts, plugins/*.d.ts, and tests/types.test.ts via tsc
npm test            # Runs unit tests via node --test (Node >= 18)
```

## License

[MIT](./LICENSE)

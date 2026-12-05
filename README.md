# micro-web (`mw.js` v1.0.0)

An **ultra-simple, zero-dependency Vanilla JS UI core** (**4.8 KB min+gzip** / **4.3 KB brotli**) with an **optional localStorage store extension** (**2.4 KB min+gzip**) — **100% single-object arguments**, no build step, no virtual DOM, no ceremony.

[한국어 문서 (README.ko.md)](./README.ko.md) · [Changelog](./CHANGELOG.md) · [Examples](#examples)

| Bundle | Role | Raw | Min | **gzip** | **brotli** |
|---|---|---:|---:|---:|---:|
| `mw.min.js` | Core (`element`, `component`, `event`, `data`, `use`) | 34.2 KB | 12.8 KB | **4.8 KB** | **4.3 KB** |
| `plugins/mw.store.min.js` | Optional extension (`mw.store` CRUD) | 14.3 KB | 5.8 KB | **2.4 KB** | **2.1 KB** |

## Design Principles

- **100% Single-Object Arguments**: Every method accepts one options object (`{ tag, ... }`, `{ target, ... }`, `{ name, handler }`). Zero argument order to memorize.
- **`h()` ↔ `render()` Symmetry**: Creating an element (`h({ tag, text, children, class, ... })`) and updating it (`render({ target, text, children, class, ... })`) share the exact same flat keys.
- **Core + Optional Extensions**: Keep UI/DOM pure in the 4.8 KB core (`element`, `component`, `event`, `data`), and plug in `mw.store` or your own extensions via `mw.use()` only when needed.
- **Safe by Default**: `textContent` by default, automatic XSS attribute/URL blocking, and automatic event/subscription cleanup via `clear`, `destroy`, and DOM `owner`.

---

## Quick Start (Core Only)

Drop a single `<script>` tag — no bundler or server required:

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

### Optional Extension: `mw.store`

Load `plugins/mw.store.min.js` after `mw.min.js` in the browser (auto-registers `mw.store`), or register it via `mw.use()` in ESM/CJS:

```js
import mw, { h, component, use, createInstance } from 'micro-web';
import store from 'micro-web/store';

use({ plugin: store, options: { prefix: 'app:' } });

const todos = mw.store({ key: 'todos' });
await todos.add({ item: { title: 'Buy milk', done: false } });
const open = await todos.get({ where: { done: false }, sort: '-id', page: 1, pageSize: 20 });

// Isolated instance (for micro-frontends or tests)
const app = createInstance().use({ plugin: store });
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

### Core — `mw.js` (13 methods)

| Module | Method | Purpose |
| --- | --- | --- |
| `mw.element` | `h({ tag, ...props })` | Create HTML (or `<svg>`) element with flat props, events, and XSS guard |
| | `svg({ tag, ...props })` | Create SVG-namespaced element (`circle`, `path`, `rect`, `g`, ...) |
| `mw.component` | `render({ target, ...props })` | Update element attrs/classes/styles/text/events or replace `children` (`children: null` clears) |
| | `render({ target, items, create, key?, empty? })` | Render list; `create(item, i)` returns `Node` or `{ el, update(item, i) }` for keyed reuse |
| | `clear({ target })` | Remove all children and auto-clean listeners, delegates, and `owner` subscriptions |
| | `destroy({ target })` | Clean up `target` subtree and remove `target` from its parent |
| `mw.event` | `on({ name, handler, owner? })` | Subscribe (`'store:*'`, `'*'` wildcards; auto-unsubscribes when `owner` is destroyed; returns `off()`) |
| | `off({ name, handler? })` | Unsubscribe one handler or all listeners for `name` |
| | `emit({ name, payload? })` | Notify matching listeners in registration order |
| `mw.data` | `get({ target, coerce? })` | Extract object from forms & `[data-mw-bind]` elements (`coerce: true` parses number/range) |
| | `set({ target, values })` | Populate matching form controls & `[data-mw-bind]` elements |
| | `reset({ target })` | Reset controls and bound text nodes to initial state |
| Top-level | `use({ plugin, options? })` | Attach an extension plugin to the current instance |
| | `createInstance()` | Create a fully isolated `mw` instance |

### Optional Extension — `plugins/mw.store.js` (8 methods)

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
- `delegate`: `{ 'click button.del': (e, matched) => ... }`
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

Open directly in a browser — zero build step:

- **[examples/quote.html](./examples/quote.html)** *(Core only)* — Interactive Quote / Cart Calculator (`mw.element`, `mw.component`, `mw.event`, `mw.data` with numeric `coerce`, SVG icons, delegated row actions, keyed `{ el, update }` rows)
- **[examples/dashboard.html](./examples/dashboard.html)** *(Core only)* — 500-Row Data Grid & Live SVG Analytics Dashboard (live SVG Bar & Donut charts, 500-row keyed sorting in ~14 ms, Grid ↔ Card view switching with `owner` auto-cleanup, `indeterminate` bulk selection, full-control modal editor, `grid:*` wildcard monitor)
- **[examples/issues.html](./examples/issues.html)** *(Core + `mw.store`)* — Mini Issue Tracker with `localStorage` persistence, Kanban ↔ Paginated Table view switching, single & batch CRUD (`add`/`set`/`remove`/`clear`), built-in `mw.store` filtering/sorting/pagination, and `store:*` wildcard monitor

---

## Security Built-in

- Uses `textContent` by default (never parses raw HTML).
- Blocks unsafe URL schemes (`javascript:`, `vbscript:`, `data:text/html`, `data:application/xhtml+xml`), inline `on*` string attributes, and `srcdoc`.
- `mw.store` strips `__proto__`, `constructor`, and `prototype` on `add`/`set`, backs up corrupt JSON to `<prefix><key>:corrupt`, and falls back to in-memory storage when `localStorage` is unavailable.

## Build & Test

```bash
npm run build   # Builds mw.min.js and plugins/mw.store.min.js and prints bundle sizes
npm test        # Runs unit tests via node --test (Node >= 18)
```

## License

[MIT](./LICENSE)

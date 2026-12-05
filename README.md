# micro-web (`mw.js`)

[![CI](https://github.com/pariad84/micro-web/actions/workflows/ci.yml/badge.svg)](https://github.com/pariad84/micro-web/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/pariad84/micro-web)](https://github.com/pariad84/micro-web/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Size](https://img.shields.io/badge/min%2Bgzip-~8.8%20KB-brightgreen.svg)](#)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#)

A **zero-dependency micro UI & CRUD library** (~8.8 KB min+gzip / 7.8 KB brotli) for clean, structured Vanilla JavaScript — no build step, no virtual DOM, no framework lock-in.

**[Live Todo Demo](https://pariad84.github.io/micro-web/examples/todo.html)** · **[Live Data Grid Demo](https://pariad84.github.io/micro-web/examples/grid.html)** · [한국어 문서 (README.ko.md)](./README.ko.md) · [Changelog](./CHANGELOG.md)

| Bundle | Size |
|---|---:|
| `mw.js` (unminified + JSDoc) | 77.9 KB |
| `mw.min.js` (minified) | 27.1 KB |
| `mw.min.js` (**gzip**) | **8.8 KB** |
| `mw.min.js` (**brotli**) | **7.8 KB** |

## Why `micro-web`?

`micro-web` is built for server-rendered apps, admin panels, internal dashboards, browser extensions, and quick prototypes where React or Vue feels heavy, but plain DOM code gets messy fast.

It gives you **five simple building blocks** in one file:

- **`mw.element`** — Create and update HTML/SVG elements (`create`, `h`, `patch`) with event delegation (`delegate`) and built-in XSS protection
- **`mw.event`** — Lightweight event bus (`on`, `once`, `off`, `emit`) with wildcard patterns (`data:*`, `*`) and automatic cleanup when a DOM node is destroyed
- **`mw.component`** — Reusable UI factories with `onMount` / `onDestroy` hooks and keyed list reconciliation (`render`)
- **`mw.state`** — Explicit, zero-magic reactive state container (`get`, `set`, `update`, `bind`) with automatic DOM owner cleanup
- **`mw.data`** — Unified async CRUD (`select`, `count`, `paginate`, `insert`/`insertMany`, `update`/`updateMany`, `delete`/`deleteMany`, `clear`) backed by `localStorage` (+ memory fallback), swappable adapters (`use`), request hooks (`intercept`), and form binding (`data.bind`)

---

## Quick Start

### How the pieces connect

1. Every record saved by the built-in store has the shape **`{ id, data }`** (for example, `{ id: 1, data: { title: 'Buy milk' } }`).
2. Whenever you call `insert`, `update`, `delete`, or `clear`, `mw.data` automatically emits a **`data:<key>`** event (for example, `'data:todos'`).
3. Subscribe to that event with `mw.event.on` and re-render your list.

### Browser (`<script>` via CDN)

```html
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v0.4.0/mw.min.js"></script>
<script>
  const { h } = mw.element;

  // 1. Define a reusable row component (each row is { id, data })
  mw.component.define('todo-item', ({ item }) =>
    h('li', { className: ['todo', item.data.done && 'done'] },
      h('span', item.data.title),
      h('button', {
        onClick: () => mw.data.delete({ key: 'todos', id: item.id })
      }, 'Delete')
    )
  );

  // 2. Mount the container
  const list = h('ul');
  mw.component.mount(list, document.body);

  // 3. Refresh the list whenever 'todos' changes
  async function refresh() {
    const rows = await mw.data.select({ key: 'todos', query: { sort: '-id' } });
    mw.component.render(list, rows, 'todo-item', {
      empty: () => h('li', 'No todos yet!')
    });
  }

  mw.event.on({ name: 'data:todos', handler: refresh, owner: list });
  mw.data.insert({ key: 'todos', data: { title: 'Try micro-web' } });
</script>
```

### ES Modules / TypeScript

```js
import mw, { h, component, state, data, event, createInstance } from 'micro-web';

// Need an isolated instance with no shared state?
const app = createInstance();
```

Try the **[Live Todo Demo](https://pariad84.github.io/micro-web/examples/todo.html)** or **[Live Data Grid Demo](https://pariad84.github.io/micro-web/examples/grid.html)** right in your browser.

---

## Common Patterns

### Form Binding (`mw.data.bind`)

Read, populate, and reset form inputs in one call — automatically handling `checkbox`, `radio`, `select`, `file`, and `[data-mw-bind]` elements without touching inputs inside nested child components.

```js
const form = h('form',
  h('input', { name: 'title', type: 'text' }),
  h('input', { name: 'done', type: 'checkbox' })
);

mw.data.bind.set(form, { title: 'Write docs', done: true });
const values = mw.data.bind.get(form); // { title: 'Write docs', done: true }
mw.data.bind.reset(form);              // Clears inputs back to initial state
```

### Explicit State Binding (`mw.state`)

Synchronize multiple DOM elements from a single UI state without a Virtual DOM or Proxy magic — bindings unsubscribe automatically when their DOM node is destroyed.

```js
const selected = mw.state(new Set());

selected.bind(deleteBtn, (ids, el) =>
  mw.element.patch(el, { disabled: ids.size === 0, text: `Delete (${ids.size})` })
);

selected.set(new Set([1, 2])); // Updates every bound element in sync
```

### Storage Adapters (`use`) vs Request Hooks (`intercept`)

- **`mw.data.use()`** replaces *where* data is stored (e.g., switch `'users'` from `localStorage` to a REST API). Any method you omit keeps the built-in behavior.
- **`mw.data.intercept()`** wraps *before and after* every CRUD call (great for logging, auth headers, validation, or caching).

```js
// Run before/after every CRUD operation
const stopLogging = mw.data.intercept(async (ctx, next) => {
  const start = Date.now();
  const result = await next();
  console.log(`[${ctx.action}] ${ctx.key} (${Date.now() - start}ms)`);
  return result;
});

// Switch only 'users' to a REST API
mw.data.use('users', {
  async select({ id }) {
    const res = await fetch(id != null ? `/api/users/${id}` : '/api/users');
    return res.json();
  }
});
```

---

## API Reference

### 1. `mw.element`
- `element.create(opt)` — Create an HTML/SVG element using an options object.
- `element.h(tagName, [opt], ...children)` — Shorter helper for building nested trees.
- `element.patch(el, opt)` — Update an existing element in place. Existing child nodes passed back in `children` keep their listeners and lifecycle; removed children are cleaned up automatically.

> **Quick tip (shorthands vs `attrs`/`props`)**: Common attributes (`id`, `name`, `type`, `placeholder`, `href`, `disabled`, `required`, `colspan`, `rowspan`), properties (`checked`, `multiple`, `indeterminate`), conditional `className` (string, array, or `{ active: true }` map), `on*` handlers (`onClick`, `onInput`, `onSubmit`), and delegated events (`delegate: { 'click button.del': (e, target) => ... }`) can be passed directly on the options object. Use `attrs` / `props` / `event` for custom attributes or explicit overrides.

### 2. `mw.event`
- `event.on({ name, handler, owner? })` / `event.once(...)` — Listen to exact event names or trailing wildcards (`'data:*'`, `'*'`). Passing a DOM node as `owner` automatically unsubscribes when that node is destroyed.
- `event.off({ name, handler? })` — Remove one handler, or all handlers for `name` if `handler` is omitted.
- `event.emit(name, payload?)` — Notify matching listeners in registration order (an error in one listener will not stop others).
- `event.reset()` — Clear all listeners. Set `event.debug = true` to log events to the console.

### 3. `mw.component`
- `component.define(name, factory | { create, update })` / `get(name)` / `undefine(name)` / `reset()`
- `component.create({ name, parent?, ...props })`
- `component.onMount(el, fn)` / `onDestroy(el, fn)`
- `component.mount(target, parent)` / `destroy(target)` / `swap(oldEl, newEl)`
- `component.clear(parent)` / `replaceChildren(parent, nodes)` / `render(parent, items, name, extra?)` *(supports `{ key, update, empty }` in `extra` for keyed DOM reuse & empty state)*

> **Important**: Always remove managed elements with `mw.component.destroy()`, `clear()`, `swap()`, `replaceChildren()`, `render()`, or `mw.element.patch()` instead of native `el.remove()`, so `onDestroy` hooks and `owner`-bound listeners are cleaned up properly.

### 4. `mw.state`
- `const box = mw.state(initialValue)` — Returns `{ get, set, update, notify, reset, subscribe(fn, owner?), bind(el, fn, opt?) }`. Uses `Object.is` deduplication and cleans up automatically when `owner` / `el` is destroyed.

### 5. `mw.data`
- `data.configure({ storagePrefix })` / `getConfig()` — Prefix keys in `localStorage` (default `'mw:'`).
- `data.use(adapter)` / `data.use(key, adapter)` — Replace the storage adapter globally or for a single key.
- `data.intercept(async (ctx, next) => ...)` / `clearInterceptors()` — Add or remove CRUD request hooks.
- `data.select / count / paginate / insert / insertMany / update / updateMany / delete / deleteMany / clear` — Async CRUD methods. `paginate` returns `{ rows, total, page, pageSize, totalPages }` in a single pass; batch methods perform one read/write and emit one `data:<key>` event.
- `data.bind.get(root, { coerce? })` / `set(root, values)` / `reset(root)` / `use(binder)` — Form and `[data-mw-bind]` helpers (pass `{ coerce: true }` to convert numeric inputs to numbers).

---

## Security Built-in

- Text values use `textContent` by default (never raw HTML).
- Blocks unsafe URL schemes (`javascript:`, `vbscript:`, `data:text/html`, `data:application/xhtml+xml`) in URL attributes (`href`, `src`, `action`, `formaction`, `xlink:href`, `data`) and `props`.
- Blocks inline `on*` event attributes and `srcdoc` (use `opt.event` instead).
- Strips `__proto__`, `constructor`, and `prototype` keys during partial `update` merges to prevent prototype pollution.
- **Storage note**: The built-in `localStorage` adapter saves plaintext JSON in the browser. Do not store passwords or auth tokens in `localStorage`; use a server adapter via `mw.data.use()` for sensitive data.

---

## Build & Testing

`micro-web` has **zero runtime dependencies** (`esbuild` is used only in `devDependencies` to build `mw.min.js`). Tests run on Node.js's built-in test runner (Node >= 18):

```bash
npm run build   # Builds mw.min.js and prints raw/min/gzip/brotli sizes
npm test        # Runs the unit test suite via node --test
```

## License

[MIT](./LICENSE)

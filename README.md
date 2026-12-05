# micro-web (`mw.js`)

[![CI](https://github.com/pariad84/micro-web/actions/workflows/ci.yml/badge.svg)](https://github.com/pariad84/micro-web/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/pariad84/micro-web)](https://github.com/pariad84/micro-web/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Size](https://img.shields.io/badge/min%2Bgzip-~10.6%20KB-brightgreen.svg)](#)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#)

A **zero-dependency micro UI & CRUD library** (~10.6 KB min+gzip / 9.5 KB brotli) for clean, structured Vanilla JavaScript — no build step, no virtual DOM, no framework lock-in.

**[Live MicroDesk Workspace](https://pariad84.github.io/micro-web/examples/workspace/index.html)** · **[Live Data Grid Demo](https://pariad84.github.io/micro-web/examples/grid.html)** · **[Live Todo Demo](https://pariad84.github.io/micro-web/examples/todo.html)** · [한국어 문서 (README.ko.md)](./README.ko.md) · [Changelog](./CHANGELOG.md)

| Bundle | Size |
|---|---:|
| `mw.js` (unminified + JSDoc) | 94.9 KB |
| `mw.min.js` (minified) | 32.3 KB |
| `mw.min.js` (**gzip**) | **10.6 KB** |
| `mw.min.js` (**brotli**) | **9.5 KB** |

## Why `micro-web`?

`micro-web` is built for server-rendered apps, admin panels, internal dashboards, browser extensions, and quick prototypes where React or Vue feels heavy, but plain DOM code gets messy fast.

It gives you **five simple building blocks** in one file:

- **`mw.element`** — Create and update HTML/SVG elements (`create`, `h`, `patch`) with `dataset` shorthands, event delegation (`delegate`), and built-in XSS protection
- **`mw.event`** — Lightweight event bus (`on`, `once`, `off`, `emit`) with wildcard patterns (`data:*`, `*`) and automatic cleanup when a DOM node is destroyed
- **`mw.component`** — Reusable UI factories (registered by name or passed directly) with `onMount` / `onDestroy` hooks and keyed list reconciliation (`render`)
- **`mw.state`** — Explicit, zero-magic reactive state (`get`, `set`, `update`, `bind`), derived `computed`, and `batch` updates with automatic DOM owner cleanup
- **`mw.data`** — Unified async CRUD (`select`, `count`, `paginate`, `insert`/`insertMany`, `update`/`updateMany`, `delete`/`deleteMany`, `clear`), key-scoped `collection(key)`, swappable adapters (`use`), request hooks (`intercept`), and form binding (`data.bind`)

---

## Quick Start

### How the pieces connect

1. Every record saved by the built-in store has the shape **`{ id, data }`** (for example, `{ id: 1, data: { title: 'Buy milk' } }`).
2. Whenever you call `insert`, `update`, `delete`, or `clear`, `mw.data` automatically emits a **`data:<key>`** event (for example, `'data:todos'`).
3. Subscribe to that event with `mw.event.on` and re-render your list.

### Browser (`<script>` via CDN)

```html
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v0.5.0/mw.min.js"></script>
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
import mw, { h, svg, component, state, data, event, createInstance } from 'micro-web';

// Need an isolated instance with no shared state?
const app = createInstance();
```

Try the **[Live MicroDesk Workspace](https://pariad84.github.io/micro-web/examples/workspace/index.html)** (6-page SaaS admin with SVG charts, data grid, Kanban, CRM, audit log, `Ctrl+K` command palette, dark mode & i18n), **[Live Data Grid Demo](https://pariad84.github.io/micro-web/examples/grid.html)**, or **[Live Todo Demo](https://pariad84.github.io/micro-web/examples/todo.html)** right in your browser.

---

## Common Patterns

### Form Binding (`mw.data.bind`)

Read, populate, and reset form inputs in one call — automatically handling single booleans and multi-checkbox groups (`string[]`), `radio`, `select`, `file`, and `[data-mw-bind]` elements without touching inputs inside nested child components.

```js
const form = h('form',
  h('input', { name: 'title', type: 'text' }),
  h('input', { name: 'done', type: 'checkbox' }),
  h('input', { name: 'tags', type: 'checkbox', value: 'ui' }),
  h('input', { name: 'tags', type: 'checkbox', value: 'crud' })
);

mw.data.bind.set(form, { title: 'Write docs', done: true, tags: ['ui'] });
const values = mw.data.bind.get(form); // { title: 'Write docs', done: true, tags: ['ui'] }
mw.data.bind.reset(form);              // Clears inputs back to initial state
```

### Explicit State, Computed & Batch (`mw.state`)

Synchronize multiple DOM elements from explicit UI state without a Virtual DOM or Proxy magic — bindings and `computed` dependencies unsubscribe automatically when their DOM node is destroyed.

```js
const selected = mw.state(new Set());
const pageRows = mw.state([]);
const summary = mw.state.computed([selected, pageRows], (ids, rows) => `${ids.size} / ${rows.length} selected`);

summary.bind(badge, (text, el) => mw.element.patch(el, { text }));

mw.state.batch(() => {
  selected.set(new Set([1, 2]));
  pageRows.set([{ id: 1 }, { id: 2 }, { id: 3 }]);
}); // Notifies `summary` once with "2 / 3 selected"
```

### Scoped Collections (`mw.data.collection`)

Bind a resource key once for concise CRUD and change subscriptions:

```js
const todos = mw.data.collection('todos');

todos.onChange(refresh, list);
await todos.insert({ title: 'Ship docs', done: false });
const page = await todos.paginate({ where: { done: false }, sort: '-id', page: 1, pageSize: 10 });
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
- `element.h(tagName, [opt], ...children)` — Shorter helper for building nested HTML/SVG trees.
- `element.svg(tagName, [opt], ...children)` — Hyperscript helper that always creates elements in the SVG namespace (ideal for standalone SVG children like `svg('circle', ...)`).
- `element.patch(el, opt)` — Update an existing element in place. Existing child nodes passed back in `children` keep their listeners and lifecycle; removed children are cleaned up automatically. Use `classToggle: { active: true, hidden: false }` to toggle individual classes without overwriting existing ones. Shorthand `on*` props update or remove (`null`/`false`/`undefined`) only their own event type, while passing `event` replaces all option-attached listeners.

> **Quick tip (shorthands vs `attrs`/`props`)**: Common attributes (`id`, `name`, `type`, `placeholder`, `href`, `disabled`, `required`, `tabindex`, `maxlength`, `pattern`, `autofocus`, `colspan`, `rowspan`, etc.), `dataset` (`{ delId: 1 }` → `data-del-id="1"`), properties (`checked`, `multiple`, `indeterminate`), conditional `className` (string, array, or `{ active: true }` map), `on*` handlers (`onClick`, `onInput`, `onSubmit`), and delegated events (`delegate: { 'click button.del': (e, target) => ... }`) can be passed directly on the options object. Use `attrs` / `props` / `event` for custom attributes or explicit overrides.

### 2. `mw.event`
- `event.on(name, handler, owner?)` / `event.on({ name, handler, owner? })` / `event.once(...)` — Listen to exact event names or trailing wildcards (`'data:*'`, `'*'`). Passing a DOM node as `owner` automatically unsubscribes when that node is destroyed.
- `event.off(name, handler?)` / `event.off({ name, handler? })` — Remove one handler, or all handlers for `name` if `handler` is omitted.
- `event.emit(name, payload?)` — Notify matching listeners in registration order (an error in one listener will not stop others).
- `event.reset()` — Clear all listeners. Set `event.debug = true` to log events to the console.

### 3. `mw.component`
- `component.define(name, factory | { create, update })` / `get(name)` / `undefine(name)` / `reset()`
- `component.create({ name, parent?, ...props })` / `component.create(factoryOrDef, props?)`
- `component.onMount(el, fn)` / `onDestroy(el, fn)`
- `component.mount(target, parent)` / `destroy(target)` / `swap(oldEl, newEl)`
- `component.clear(parent)` / `replaceChildren(parent, nodes)`
- `component.render(...)` — Unified rendering entry point supporting all 3 forms:
  - `component.render(el, opt)` — Patch an element's attributes, `classToggle`, style, text, or events.
  - `component.render(parent, content)` — Replace children with a `Node`, descriptor, mixed array, or text in a single `DocumentFragment` batch (or clear on `null`/`false`).
  - `component.render(parent, items, nameOrDef, extra?)` — Render/reconcile an item list with a registered name or direct factory / `{ name?, create, update }` object (`{ key, update, empty }`).

> **Important**: Always remove managed elements with `mw.component.destroy()`, `clear()`, `swap()`, `replaceChildren()`, `render()`, or `mw.element.patch()` instead of native `el.remove()`, so `onDestroy` hooks and `owner`-bound listeners are cleaned up properly.

### 4. `mw.state`
- `const box = mw.state(initialValue)` — Returns `{ get, set, update, notify, reset, subscribe(fn, owner?), bind(el, fn, opt?) }`. Uses `Object.is` deduplication and cleans up automatically when `owner` / `el` is destroyed.
- `mw.state.computed(dep | deps, fn, owner?)` — Creates a read-only glitch-free derived state (`get`, `subscribe`, `bind`, `dispose`) that auto-cleans up with `owner`.
- `mw.state.batch(fn)` — Groups multiple state updates so subscribers notify once at the end.

### 5. `mw.data`
- `data.configure({ storagePrefix })` / `getConfig()` — Prefix keys in `localStorage` (default `'mw:'`).
- `data.use(adapter)` / `data.use(key, adapter)` — Replace the storage adapter globally or for a single key.
- `data.intercept(async (ctx, next) => ...)` / `clearInterceptors()` — Add or remove CRUD request hooks.
- `data.collection(key)` — Returns a key-scoped handle (`select`, `count`, `paginate`, `insert`, `insertMany`, `update`, `updateMany`, `delete`, `deleteMany`, `clear`, `use`, `onChange`).
- `data.select / count / paginate / insert / insertMany / update / updateMany / delete / deleteMany / clear` — Async CRUD methods. `paginate` returns `{ rows, total, page, pageSize, totalPages }` in a single pass; batch methods perform one read/write and emit one `data:<key>` event.
- `data.bind.get(root, { coerce? })` / `set(root, values)` / `reset(root)` / `use(binder)` — Form and `[data-mw-bind]` helpers (supports `{ coerce: true }` for numeric inputs and multi-checkbox groups sharing the same `name`).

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

# micro-web (`mw.js` v1.0.0)

An **ultra-simple, zero-dependency Vanilla JS UI core** (**4.9 KB min+gzip** / **4.4 KB brotli**) with an **optional localStorage store extension** (**2.4 KB min+gzip**) — **100% single-object arguments**, no build step, no virtual DOM, no ceremony.

[한국어 문서 (README.ko.md)](./README.ko.md) · [Changelog](./CHANGELOG.md)

| Bundle | Role | Raw | Min | **gzip** | **brotli** |
|---|---|---:|---:|---:|---:|
| `mw.min.js` | Core (`element`, `component`, `event`, `data`, `use`) | 34.4 KB | 13.0 KB | **4.9 KB** | **4.4 KB** |
| `mw.store.min.js` | Optional extension (`mw.store` CRUD) | 14.4 KB | 5.9 KB | **2.4 KB** | **2.1 KB** |

## Core 4 Modules + Optional Extension (100% Object Arguments)

Every method takes a single options object — zero argument order to memorize:

- **`mw.element`** — Create DOM/SVG elements (`h`, `svg`) with flat props and built-in XSS protection
- **`mw.component`** — Update anything with one `render()` + automatic cleanup (`clear`, `destroy`)
- **`mw.event`** — Tiny pub/sub bus (`on`, `off`, `emit`) with wildcards (`store:*`, `*`) and DOM `owner` cleanup
- **`mw.data`** — Pure DOM ↔ data binding (`get`, `set`, `reset`) for forms and `[data-mw-bind]` elements
- **`mw.use`** — Attach optional extensions (`mw.use({ plugin, options? })`)
- **`mw.store`** *(optional extension: `mw.store.js`)* — Flat-record async CRUD (`get`, `add`, `set`, `remove`, `clear`, `on`) backed by `localStorage` + in-memory fallback

---

## Quick Start

```html
<script src="./mw.min.js"></script>
<!-- Optional: load only if you want localStorage CRUD store -->
<script src="./mw.store.min.js"></script>
<script>
  const { h } = mw.element;
  const { render } = mw.component;
  const todos = mw.store({ key: 'todos' });

  const createTodoRow = (item) =>
    h({
      tag: 'li',
      class: ['todo', item.done && 'done'],
      children: [
        h({
          tag: 'input',
          type: 'checkbox',
          checked: Boolean(item.done),
          onChange: (e) => todos.set({ id: item.id, patch: { done: e.target.checked } })
        }),
        h({ tag: 'span', text: item.title }),
        h({ tag: 'button', text: 'Delete', onClick: () => todos.remove({ id: item.id }) })
      ]
    });

  const list = h({ tag: 'ul' });
  render({ target: document.body, children: list });

  async function refresh() {
    render({
      target: list,
      items: await todos.get({ sort: '-id' }),
      create: createTodoRow,
      empty: () => h({ tag: 'li', text: 'No todos yet!' })
    });
  }

  todos.on({ handler: refresh, owner: list });
  todos.add({ item: { title: 'Try micro-web v1', done: false } });
</script>
```

### ES Modules / TypeScript

```js
import mw, { h, svg, component, event, data, use, createInstance } from 'micro-web';
import store from 'micro-web/store';

// Attach extension to default or isolated instance
use({ plugin: store, options: { prefix: 'app:' } });

const app = createInstance().use({ plugin: store });
```

---

## API Reference

### 1. `mw.element`
- `h({ tag, ...props })` — Create HTML (or `<svg>`) elements.
- `svg({ tag, ...props })` — Create SVG-namespaced elements (e.g. `svg({ tag: 'circle', cx: 10, cy: 10, r: 5 })`).

Pass attributes, properties, children, and events directly in one object:
- `tag`: tag name (required)
- `class`: string, conditional array `['btn', active && 'on']`, or `{ active: true }` map
- `classToggle`: `{ hidden: isHidden }` (preserves existing classes on update)
- `style`: `{ width: 120, opacity: 0.8, '--accent': 'blue' }`
- `text` / `children`: text content or single/array child nodes
- `onClick`, `onInput`, `onSubmit`, ...: event listeners (per-type update/removal on `render`)
- `delegate`: `{ 'click button.del': (e, target) => ... }`
- All other keys (`id`, `name`, `type`, `data-*`, `aria-*`, `disabled`, `checked`, `value`, `ref`, etc.) work directly at top level.

### 2. `mw.component`
- `render({ target, ...props })` — Update an element using the exact same flat keys as `h()` (`text`, `children`, `class`, `classToggle`, `style`, `on*`, `delegate`, attributes). Passing `children` replaces children in a single `DocumentFragment` batch (`children: null` clears).
- `render({ target, items, create, key?, empty? })` — Render a list with `create(item, index) => Node` (or `{ el, update(item, index) }` for zero-querySelector keyed DOM reuse). Pass `empty` for empty state.
- `clear({ target })` / `destroy({ target })` — Remove nodes and auto-clean all attached listeners, delegates, and `owner`-bound subscriptions.

### 3. `mw.event`
- `on({ name, handler, owner? })` — Subscribe to exact names or trailing wildcards (`'store:*'`, `'*'`). Returns `off()`.
- `off({ name, handler? })` — Remove one listener or all listeners for `name`.
- `emit({ name, payload? })` — Emit to matching listeners in registration order.

### 4. `mw.data` (Core DOM ↔ Data Binding)
- `get({ target, coerce? })` — Extract values from forms or `[data-mw-bind]` containers (single checkbox boolean, multi-checkbox `string[]`, radio, select, file, `coerce: true` for number/range).
- `set({ target, values })` — Populate matching controls and `[data-mw-bind]` elements.
- `reset({ target })` — Reset controls and bound text nodes.

### 5. `mw.use`
- `use({ plugin, options? })` — Register an extension (`({ mw, options }) => void`) on the current instance.

### 6. `mw.store` *(Optional Extension: `mw.store.js`)*
Every record is a **flat object**: `{ id: 1, title: 'Buy milk', done: false }`.

- `const todos = mw.store({ key })`
  - `await todos.get()` / `todos.get({ id })` / `todos.get({ where, sort, offset, limit, page, pageSize })`
  - `await todos.add({ item })` / `todos.add({ items })` — Single or batch insert
  - `await todos.set({ id, patch })` / `todos.set({ items })` — Single or batch partial update
  - `await todos.remove({ id })` / `todos.remove({ ids })` — Single or batch delete
  - `await todos.clear()` — Clear collection
  - `todos.on({ handler, owner? })` — Subscribe to collection changes (`store:<key>`)
- `mw.store.configure({ prefix })` — Change `localStorage` key prefix (default `'mw:'`)

---

## Security Built-in

- Uses `textContent` by default (never raw HTML).
- Blocks unsafe URL schemes (`javascript:`, `vbscript:`, `data:text/html`, `data:application/xhtml+xml`), inline `on*` string attributes, and `srcdoc`.
- `mw.store` strips `__proto__`, `constructor`, and `prototype` on `add`/`set`, backs up corrupt JSON to `<prefix><key>:corrupt`, and falls back to in-memory storage when `localStorage` is unavailable.

## Build & Test

```bash
npm run build   # Builds mw.min.js and mw.store.min.js and prints bundle sizes
npm test        # Runs unit tests via node --test (Node >= 18)
```

## License

[MIT](./LICENSE)

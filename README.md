# micro-web (`mw.js` v1.0.0)

An **ultra-simple, zero-dependency Vanilla JS UI & CRUD library** (**6.7 KB min+gzip** / **6.0 KB brotli**) — **100% single-object arguments**, no build step, no virtual DOM, no ceremony.

[한국어 문서 (README.ko.md)](./README.ko.md) · [Changelog](./CHANGELOG.md)

| Bundle | Size |
|---|---:|
| `mw.js` | 48.4 KB |
| `mw.min.js` | 18.8 KB |
| `mw.min.js` (**gzip**) | **6.7 KB** |
| `mw.min.js` (**brotli**) | **6.0 KB** |

## 4 Minimal Modules (100% Object Arguments)

Every method takes a single options object — zero argument order to memorize:

- **`mw.element`** — Create DOM/SVG elements (`h`, `svg`) with flat props and built-in XSS protection
- **`mw.component`** — Update anything with one `render()` + automatic cleanup (`clear`, `destroy`)
- **`mw.event`** — Tiny pub/sub bus (`on`, `off`, `emit`) with wildcards (`data:*`) and DOM `owner` cleanup
- **`mw.data`** — Flat-record async CRUD (`get`, `add`, `set`, `remove`, `clear`, `on`) + form binding (`mw.data.form`)

---

## Quick Start

```html
<script src="./mw.min.js"></script>
<script>
  const { h } = mw.element;
  const { render } = mw.component;
  const todos = mw.data({ key: 'todos' });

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
  render({ target: document.body, content: list });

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
import mw, { h, svg, component, event, data, createInstance } from 'micro-web';

const app = createInstance(); // Isolated instance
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
- `render({ target, props })` — Update an element's attributes, classes, styles, text, events, or children in place.
- `render({ target, content })` — Replace children with a `Node`, array, or text in a single `DocumentFragment` batch (or clear on `null`/`false`).
- `render({ target, items, create, update?, key?, empty? })` — Render a list with `create(item, index) => Node`. Pass `key` + `update(el, item, index)` for keyed DOM reuse & `empty` for empty state.
- `clear({ target })` / `destroy({ target })` — Remove nodes and auto-clean all attached listeners, delegates, and `owner`-bound subscriptions.

### 3. `mw.event`
- `on({ name, handler, owner? })` — Subscribe to exact names or trailing wildcards (`'data:*'`, `'*'`). Returns `off()`.
- `off({ name, handler? })` — Remove one listener or all listeners for `name`.
- `emit({ name, payload? })` — Emit to matching listeners in registration order.

### 4. `mw.data`
Every record is a **flat object**: `{ id: 1, title: 'Buy milk', done: false }`.

- `const store = mw.data({ key })`
  - `await store.get()` / `store.get({ id })` / `store.get({ where, sort, offset, limit, page, pageSize })`
  - `await store.add({ item })` / `store.add({ items })` — Single or batch insert
  - `await store.set({ id, patch })` / `store.set({ items })` — Single or batch partial update
  - `await store.remove({ id })` / `store.remove({ ids })` — Single or batch delete
  - `await store.clear()` — Clear collection
  - `store.on({ handler, owner? })` — Subscribe to collection changes (`data:<key>`)
- `mw.data.configure({ prefix })` — Change `localStorage` key prefix (default `'mw:'`)
- `mw.data.form`:
  - `get({ target, coerce? })` — Extract form values (single checkbox boolean, multi-checkbox `string[]`, radio, select, file, `coerce: true` for number/range)
  - `set({ target, values })` / `reset({ target })` — Populate or reset form controls

---

## Security Built-in

- Uses `textContent` by default (never raw HTML).
- Blocks unsafe URL schemes (`javascript:`, `vbscript:`, `data:text/html`, `data:application/xhtml+xml`), inline `on*` string attributes, and `srcdoc`.
- Strips `__proto__`, `constructor`, and `prototype` on `add`/`set` to prevent prototype pollution.
- Backs up corrupt JSON to `<prefix><key>:corrupt` and falls back to in-memory storage when `localStorage` is unavailable.

## Build & Test

```bash
npm run build   # Builds mw.min.js and prints bundle sizes
npm test        # Runs unit tests via node --test (Node >= 18)
```

## License

[MIT](./LICENSE)

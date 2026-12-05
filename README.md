# micro-web (`mw.js` v1.0.0)

An **ultra-simple, zero-dependency Vanilla JS UI & CRUD library** (**7.0 KB min+gzip** / **6.2 KB brotli**) — no build step, no virtual DOM, no ceremony.

[한국어 문서 (README.ko.md)](./README.ko.md) · [Changelog](./CHANGELOG.md)

| Bundle | Size |
|---|---:|
| `mw.js` | 51.8 KB |
| `mw.min.js` | 19.6 KB |
| `mw.min.js` (**gzip**) | **7.0 KB** |
| `mw.min.js` (**brotli**) | **6.2 KB** |

## 5 Minimal Modules

Learn the entire API in 2 minutes:

- **`mw.element`** — Create DOM/SVG elements (`h`, `svg`) with flat props and built-in XSS protection
- **`mw.component`** — Update anything with one `render()` + automatic cleanup (`clear`, `destroy`)
- **`mw.event`** — Tiny pub/sub bus (`on`, `off`, `emit`) with wildcards (`data:*`) and DOM `owner` cleanup
- **`mw.state`** — Reactive state box (`get`, `set`, `on`, `bind`) with automatic DOM cleanup
- **`mw.data`** — Flat-record async CRUD (`get`, `add`, `set`, `remove`, `clear`, `on`) + form binding (`mw.data.form`)

---

## Quick Start

```html
<script src="./mw.min.js"></script>
<script>
  const { h } = mw.element;
  const { render } = mw.component;
  const todos = mw.data('todos');

  const TodoRow = (item) =>
    h('li', { class: ['todo', item.done && 'done'] },
      h('input', {
        type: 'checkbox',
        checked: Boolean(item.done),
        onChange: (e) => todos.set(item.id, { done: e.target.checked })
      }),
      h('span', item.title),
      h('button', { onClick: () => todos.remove(item.id) }, 'Delete')
    );

  const list = h('ul');
  render(document.body, list);

  async function refresh() {
    render(list, await todos.get({ sort: '-id' }), TodoRow, {
      empty: () => h('li', 'No todos yet!')
    });
  }

  todos.on(refresh, list);
  todos.add({ title: 'Try micro-web v1', done: false });
</script>
```

### ES Modules / TypeScript

```js
import mw, { h, svg, component, event, state, data, createInstance } from 'micro-web';

const app = createInstance(); // Isolated instance
```

---

## API Reference

### 1. `mw.element`
- `h(tag, [props], ...children)` — Create HTML (or `<svg>`) elements.
- `svg(tag, [props], ...children)` — Create SVG-namespaced elements (e.g. `svg('circle', { cx: 10, cy: 10, r: 5 })`).

Pass attributes, properties, and events directly on `props`:
- `class`: string, conditional array `['btn', active && 'on']`, or `{ active: true }` map
- `classToggle`: `{ hidden: isHidden }` (preserves existing classes on update)
- `style`: `{ width: 120, opacity: 0.8, '--accent': 'blue' }`
- `onClick`, `onInput`, `onSubmit`, ...: event listeners (per-type update/removal on `render`)
- `delegate`: `{ 'click button.del': (e, target) => ... }`
- All other keys (`id`, `name`, `type`, `data-*`, `aria-*`, `disabled`, `checked`, `value`, `ref`, etc.) work directly at top level.

### 2. `mw.component`
- `render(el, props)` — Update an element's attributes, classes, styles, text, events, or children in place.
- `render(parent, content)` — Replace children with a `Node`, array, or text in a single `DocumentFragment` batch (or clear on `null`/`false`).
- `render(parent, items, rowFn, opt?)` — Render a list with `(item, index) => Node` or `{ create, update }`. Pass `{ key: 'id', empty }` for keyed DOM reuse & empty state.
- `clear(parent)` / `destroy(el)` — Remove nodes and auto-clean all attached listeners, delegates, and `owner`-bound subscriptions.

### 3. `mw.event`
- `on(name, fn, owner?)` — Subscribe to exact names or trailing wildcards (`'data:*'`, `'*'`). Returns `off()`.
- `off(name, fn?)` — Remove one listener or all listeners for `name`.
- `emit(name, payload?)` — Emit to matching listeners in registration order.

### 4. `mw.state`
- `const box = mw.state(initial)`
  - `box.get()` — Read current value
  - `box.set(next | (cur) => next)` — Update value (`Object.is` deduplicated)
  - `box.on(fn, owner?)` — Subscribe to changes (auto-unsubscribes when `owner` is destroyed)
  - `box.bind(el, fn)` — Run immediately + on every change (auto-unsubscribes when `el` is destroyed)

### 5. `mw.data`
Every record is a **flat object**: `{ id: 1, title: 'Buy milk', done: false }`.

- `const store = mw.data(key)`
  - `await store.get()` / `store.get(id)` / `store.get({ where, sort, offset, limit, page, pageSize })`
  - `await store.add(item | items[])` — Single or batch insert
  - `await store.set(id, patch)` / `store.set([{ id, ...patch }])` — Single or batch partial update
  - `await store.remove(id | ids[])` — Single or batch delete
  - `await store.clear()` — Clear collection
  - `store.on(fn, owner?)` — Subscribe to collection changes (`data:<key>`)
- `mw.data.configure({ prefix })` — Change `localStorage` key prefix (default `'mw:'`)
- `mw.data.form`:
  - `get(form, { coerce? })` — Extract form values (single checkbox boolean, multi-checkbox `string[]`, radio, select, file, `{ coerce: true }` for number/range)
  - `set(form, values)` / `reset(form)` — Populate or reset form controls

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

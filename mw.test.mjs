import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// =========================================================================
// Lightweight zero-dependency DOM + localStorage harness for Node tests
// =========================================================================

class MockNode {
    constructor(nodeType) {
        this.nodeType = nodeType;
        this.parentNode = null;
        this.childNodes = [];
    }
    get firstChild() { return this.childNodes[0] || null; }
    get nextSibling() {
        if (!this.parentNode) return null;
        const idx = this.parentNode.childNodes.indexOf(this);
        return idx >= 0 && idx + 1 < this.parentNode.childNodes.length ? this.parentNode.childNodes[idx + 1] : null;
    }
    contains(other) {
        let cur = other;
        while (cur) {
            if (cur === this) return true;
            cur = cur.parentNode;
        }
        return false;
    }
    appendChild(child) {
        if (child.nodeType === 11) {
            const moved = child.childNodes.slice();
            for (const c of moved) { child.removeChild(c); this._attach(c); }
            return child;
        }
        this._attach(child);
        return child;
    }
    _attach(child) {
        if (child.parentNode) child.parentNode.removeChild(child);
        child.parentNode = this;
        this.childNodes.push(child);
    }
    removeChild(child) {
        const idx = this.childNodes.indexOf(child);
        if (idx === -1) throw new Error('Child not found');
        this.childNodes.splice(idx, 1);
        child.parentNode = null;
        return child;
    }
    insertBefore(newChild, refChild) {
        if (!refChild) return this.appendChild(newChild);
        if (newChild.parentNode) newChild.parentNode.removeChild(newChild);
        const idx = this.childNodes.indexOf(refChild);
        if (idx === -1) throw new Error('Reference child not found');
        newChild.parentNode = this;
        this.childNodes.splice(idx, 0, newChild);
        return newChild;
    }
}

class MockText extends MockNode {
    constructor(text) { super(3); this.data = String(text); }
    get textContent() { return this.data; }
    set textContent(v) { this.data = String(v); }
}

function matchesSingle(el, sel) {
    const s = sel.trim();
    if (s === '[data-mw-managed]') return el.hasAttribute('data-mw-managed');
    if (s === '[data-mw-bind]') return el.hasAttribute('data-mw-bind');
    const attrOnly = /^\[([a-z0-9-]+)\]$/i.exec(s);
    if (attrOnly) return el.hasAttribute(attrOnly[1]);
    const tagAttr = /^([a-z]+)\[([a-z0-9-]+)\]$/i.exec(s);
    if (tagAttr) return el.tagName === tagAttr[1].toUpperCase() && el.hasAttribute(tagAttr[2]);
    const tagClass = /^([a-z]*)\.([a-z0-9_-]+)$/i.exec(s);
    if (tagClass) {
        const tagOk = !tagClass[1] || el.tagName === tagClass[1].toUpperCase();
        const cls = (el.getAttribute('class') || '').split(/\s+/);
        return tagOk && cls.includes(tagClass[2]);
    }
    return false;
}

function matchesList(el, selector) {
    if (el.nodeType !== 1) return false;
    return selector.split(',').some((p) => matchesSingle(el, p));
}

function queryAll(root, selector, out = []) {
    for (const child of root.childNodes) {
        if (child.nodeType === 1) {
            if (matchesList(child, selector)) out.push(child);
            queryAll(child, selector, out);
        }
    }
    return out;
}

class MockDocumentFragment extends MockNode {
    constructor() { super(11); }
    querySelectorAll(s) { return queryAll(this, s); }
}

class MockStyle {
    constructor() { this._props = new Map(); }
    setProperty(k, v) { this._props.set(k, String(v)); }
    removeProperty(k) { this._props.delete(k); }
    getPropertyValue(k) { return this._props.get(k) || ''; }
}

class MockElement extends MockNode {
    constructor(tagName, namespaceURI = 'http://www.w3.org/1999/xhtml') {
        super(1);
        this.namespaceURI = namespaceURI;
        this.tagName = namespaceURI === 'http://www.w3.org/1999/xhtml' ? tagName.toUpperCase() : tagName;
        this._attrs = new Map();
        this._listeners = new Map();
        this.style = new MockStyle();
        this.value = '';
        this.checked = false;
        this.multiple = false;
        this.selected = false;
        this.indeterminate = false;
        this.files = [];
    }
    get type() { return (this._attrs.get('type') || 'text').toLowerCase(); }
    set type(v) { this._attrs.set('type', String(v)); }
    get options() { return this.childNodes.filter((c) => c.nodeType === 1 && c.tagName === 'OPTION'); }
    get selectedOptions() { return this.options.filter((o) => o.selected); }
    get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
    set textContent(v) {
        for (const c of this.childNodes) c.parentNode = null;
        this.childNodes = [];
        if (v !== '' && v !== null && v !== undefined) this.appendChild(new MockText(String(v)));
    }
    setAttribute(k, v) { this._attrs.set(k, String(v)); }
    getAttribute(k) { return this._attrs.has(k) ? this._attrs.get(k) : null; }
    hasAttribute(k) { return this._attrs.has(k); }
    removeAttribute(k) { this._attrs.delete(k); }
    querySelectorAll(s) { return queryAll(this, s); }
    closest(s) {
        let cur = this;
        while (cur && cur.nodeType === 1) {
            if (matchesList(cur, s)) return cur;
            cur = cur.parentNode;
        }
        return null;
    }
    addEventListener(type, fn, options) {
        const capture = typeof options === 'boolean' ? options : Boolean(options && options.capture);
        if (!this._listeners.has(type)) this._listeners.set(type, []);
        this._listeners.get(type).push({ fn, capture });
    }
    removeEventListener(type, fn, options) {
        const capture = typeof options === 'boolean' ? options : Boolean(options && options.capture);
        const list = this._listeners.get(type);
        if (!list) return;
        const idx = list.findIndex((i) => i.fn === fn && i.capture === capture);
        if (idx !== -1) list.splice(idx, 1);
    }
    dispatchEvent(evt) {
        const list = (this._listeners.get(evt.type) || []).slice();
        for (const item of list) item.fn(evt);
    }
}

class MockStorage {
    constructor() { this.map = new Map(); }
    get length() { return this.map.size; }
    getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
    setItem(k, v) { this.map.set(String(k), String(v)); }
    removeItem(k) { this.map.delete(String(k)); }
    clear() { this.map.clear(); }
}

globalThis.Node = MockNode;
globalThis.document = {
    body: new MockElement('body'),
    createElement: (tag) => new MockElement(tag),
    createElementNS: (ns, tag) => new MockElement(tag, ns),
    createTextNode: (text) => new MockText(text),
    createDocumentFragment: () => new MockDocumentFragment()
};
globalThis.localStorage = new MockStorage();

const { default: mw, element, h, svg, component, event, data, use, createInstance, version } = await import('./mw.mjs');
const { default: storePlugin } = await import('./plugins/mw.store.mjs');

// =========================================================================
// Test Suites
// =========================================================================

describe('mw.js v1.0.0 — Clean 4-Module Core, Plugin Hook & Instance Isolation', () => {
    it('exports v1.0.0 core with 4 DOM modules, use(), and zero global pollution in ESM', () => {
        assert.equal(version, '1.0.0');
        assert.equal(mw.version, '1.0.0');
        assert.equal(globalThis.mw, undefined);
        assert.equal(mw.store, undefined);
        assert.deepEqual(Object.keys(element).sort(), ['h', 'svg']);
        assert.deepEqual(Object.keys(component).sort(), ['clear', 'destroy', 'render']);
        assert.deepEqual(Object.keys(event).sort(), ['emit', 'off', 'on']);
        assert.deepEqual(Object.keys(data).sort(), ['get', 'reset', 'set']);
        assert.equal(typeof use, 'function');
    });

    it('createInstance() creates completely isolated instances including plugins', async () => {
        const a = createInstance().use({ plugin: storePlugin, options: { prefix: 'appA:' } });
        const b = createInstance().use({ plugin: storePlugin, options: { prefix: 'appB:' } });

        const hits = [];
        a.event.on({ name: 'ping', handler: () => hits.push('a') });
        b.event.on({ name: 'ping', handler: () => hits.push('b') });
        a.event.emit({ name: 'ping' });
        assert.deepEqual(hits, ['a']);

        localStorage.clear();
        await a.store({ key: 'notes' }).add({ item: { title: 'only-a' } });
        assert.equal((await b.store({ key: 'notes' }).get()).length, 0);
    });

    it('auto-registers mw.store on global mw when loaded as browser scripts', async () => {
        const sandbox = {
            console,
            Node: MockNode,
            document: globalThis.document,
            localStorage: new MockStorage()
        };
        sandbox.window = sandbox;
        sandbox.globalThis = sandbox;
        vm.runInNewContext(readFileSync(new URL('./mw.js', import.meta.url), 'utf8'), sandbox);
        vm.runInNewContext(readFileSync(new URL('./plugins/mw.store.js', import.meta.url), 'utf8'), sandbox);

        assert.equal(typeof sandbox.mw.store, 'function');
        assert.equal(typeof sandbox.mw.store.configure, 'function');
        const row = await sandbox.mw.store({ key: 'demo' }).add({ item: { title: 'browser-ok' } });
        assert.equal(row.id, 1);
        assert.equal((await sandbox.mw.store({ key: 'demo' }).get({ id: 1 })).title, 'browser-ok');
    });
});

describe('mw.element — Single-object spec, SVG, security, events, and delegation', () => {
    it('creates HTML and SVG elements with flat attrs, conditional class, styles, and DOM props', () => {
        const btn = h({
            tag: 'button',
            id: 'save-btn',
            class: ['btn', false, ['primary'], { active: true, hidden: false }],
            'data-id': 42,
            'aria-pressed': true,
            disabled: false,
            style: { width: '120px', 'font-size': '14px', opacity: 0.8, '--accent': 'blue' },
            text: 'Save'
        });

        assert.equal(btn.hasAttribute('tag'), false);
        assert.equal(btn.getAttribute('id'), 'save-btn');
        assert.equal(btn.getAttribute('class'), 'btn primary active');
        assert.equal(btn.getAttribute('data-id'), '42');
        assert.equal(btn.getAttribute('aria-pressed'), 'true');
        assert.equal(btn.hasAttribute('disabled'), false);
        assert.equal(btn.style.width, '120px');
        assert.equal(btn.style.getPropertyValue('font-size'), '14px');
        assert.equal(btn.style.opacity, 0.8);
        assert.equal(btn.style.getPropertyValue('--accent'), 'blue');
        assert.equal(btn.textContent, 'Save');

        const fileInp = h({ tag: 'input', type: 'file', value: 'ignored.txt' });
        assert.equal(fileInp.value, '');

        const link = h({ tag: 'a', href: 'https://example.com', target: '_blank', text: 'Link' });
        assert.equal(link.getAttribute('target'), '_blank');

        const chart = h({
            tag: 'svg',
            viewBox: '0 0 100 100',
            children: svg({ tag: 'circle', cx: 50, cy: 50, r: 20, class: 'dot' })
        });
        assert.equal(chart.namespaceURI, 'http://www.w3.org/2000/svg');
        assert.equal(chart.childNodes[0].namespaceURI, 'http://www.w3.org/2000/svg');
        assert.equal(chart.childNodes[0].getAttribute('cx'), '50');
    });

    it('blocks unsafe URL schemes, inline on* attributes, and srcdoc', () => {
        const origWarn = console.warn;
        const warnings = [];
        console.warn = (m) => warnings.push(m);
        try {
            const el = h({
                tag: 'a',
                href: '  \tJaVaScRiPt:alert(1)',
                src: 'vbscript:msgbox(1)',
                'xlink:href': 'data:text/html,<script>1</script>',
                onclick: 'alert(1)',
                srcdoc: '<script>2</script>',
                'data-safe': 'javascript:allowed-in-data'
            });
            assert.equal(el.hasAttribute('href'), false);
            assert.equal(el.hasAttribute('src'), false);
            assert.equal(el.hasAttribute('xlink:href'), false);
            assert.equal(el.hasAttribute('onclick'), false);
            assert.equal(el.hasAttribute('srcdoc'), false);
            assert.equal(el.getAttribute('data-safe'), 'javascript:allowed-in-data');
            assert.equal(warnings.length, 5);
        } finally {
            console.warn = origWarn;
        }
    });

    it('updates/removes individual on* handlers and cleans up delegated listeners on destroy', () => {
        const log = [];
        const btn = h({
            tag: 'button',
            onClick: () => log.push('click-1'),
            onKeyDown: () => log.push('key-1'),
            text: 'Act'
        });

        component.render({ target: btn, onClick: () => log.push('click-2') });
        btn.dispatchEvent({ type: 'click' });
        btn.dispatchEvent({ type: 'keydown' });
        assert.deepEqual(log, ['click-2', 'key-1']);

        log.length = 0;
        component.render({ target: btn, onClick: null });
        btn.dispatchEvent({ type: 'click' });
        btn.dispatchEvent({ type: 'keydown' });
        assert.deepEqual(log, ['key-1']);

        // Event delegation scoped inside container
        const hits = [];
        const outerBtn = h({ tag: 'button', class: 'del', text: 'Outer' });
        const delBtn = h({ tag: 'button', class: 'del', text: 'Inner' });
        const list = h({
            tag: 'ul',
            delegate: { 'click button.del': (_e, matched) => hits.push(matched) },
            children: h({ tag: 'li', children: delBtn })
        });

        list.dispatchEvent({ type: 'click', target: delBtn });
        list.dispatchEvent({ type: 'click', target: outerBtn });
        assert.deepEqual(hits, [delBtn]);

        component.destroy({ target: list });
        assert.equal(list.hasAttribute('data-mw-managed'), false);
        list.dispatchEvent({ type: 'click', target: delBtn });
        assert.equal(hits.length, 1);
    });
});

describe('mw.component — Unified render(), clear(), destroy(), and keyed reconciliation', () => {
    beforeEach(() => {
        component.clear({ target: document.body });
    });

    it('handles element update, classToggle, text, single/array children replacement, and null clear', () => {
        const host = h({ tag: 'div' });
        component.render({ target: document.body, children: host });

        const btn = h({ tag: 'button', class: 'btn base', text: 'Idle' });
        component.render({
            target: btn,
            disabled: true,
            classToggle: { loading: true, base: false },
            text: 'Busy'
        });
        assert.equal(btn.hasAttribute('target'), false);
        assert.equal(btn.hasAttribute('disabled'), true);
        assert.equal(btn.getAttribute('class'), 'btn loading');
        assert.equal(btn.textContent, 'Busy');

        // Single node + retained child preservation
        let clicks = 0;
        const kept = h({ tag: 'button', onClick: () => clicks++, text: 'Keep' });
        const dropped = h({ tag: 'span', text: 'Drop' });
        component.render({ target: host, children: [kept, dropped] });
        assert.equal(host.childNodes.length, 2);

        const added = h({ tag: 'em', text: 'New' });
        component.render({ target: host, children: [added, kept] });
        assert.deepEqual(host.childNodes, [added, kept]);
        kept.dispatchEvent({ type: 'click' });
        assert.equal(clicks, 1);

        // Text update and null clear
        component.render({ target: host, text: 'Plain text' });
        assert.equal(host.textContent, 'Plain text');

        component.render({ target: host, children: null });
        assert.equal(host.childNodes.length, 0);
    });

    it('renders component lists (unkeyed & keyed { el, update } with minimal DOM moves + empty state)', () => {
        const ul = h({ tag: 'ul' });
        component.render({ target: document.body, children: ul });

        const createRow = (item) => {
            const li = h({ tag: 'li', 'data-id': item.id, text: item.title });
            return {
                el: li,
                update: (next) => component.render({ target: li, text: next.title })
            };
        };

        // Empty state
        component.render({
            target: ul,
            items: [],
            key: 'id',
            create: createRow,
            empty: () => h({ tag: 'li', text: 'Empty' })
        });
        assert.equal(ul.childNodes[0].textContent, 'Empty');

        // Initial keyed render
        const n1 = component.render({
            target: ul,
            items: [{ id: 1, title: 'A' }, { id: 2, title: 'B' }, { id: 3, title: 'C' }],
            key: 'id',
            create: createRow
        });
        assert.equal(n1.length, 3);

        // Same order -> 0 insertBefore calls (reuses row closure update even with inline create)
        let moves = 0;
        const origInsert = ul.insertBefore.bind(ul);
        ul.insertBefore = (node, ref) => { moves++; return origInsert(node, ref); };

        const n2 = component.render({
            target: ul,
            items: [{ id: 1, title: 'A1' }, { id: 2, title: 'B1' }, { id: 3, title: 'C1' }],
            key: 'id',
            create: () => { throw new Error('should reuse keyed row'); }
        });
        assert.equal(moves, 0);
        assert.equal(n2[0], n1[0]);
        assert.equal(n2[1].textContent, 'B1');

        // Reorder + remove + add
        const n3 = component.render({
            target: ul,
            items: [{ id: 3, title: 'C2' }, { id: 4, title: 'D2' }, { id: 1, title: 'A2' }],
            key: 'id',
            create: createRow
        });
        assert.equal(n3[0], n1[2]);
        assert.equal(n3[2], n1[0]);
        assert.deepEqual(ul.childNodes.map((n) => n.textContent), ['C2', 'D2', 'A2']);

        // Unkeyed list render (plain DOM Node return)
        const plain = component.render({
            target: ul,
            items: ['X', 'Y'],
            create: (item, i) => h({ tag: 'li', text: `${i}:${item}` })
        });
        assert.deepEqual(plain.map((n) => n.textContent), ['0:X', '1:Y']);
    });
});

describe('mw.event — Object-argument Pub/Sub, wildcards, ordering, and owner cleanup', () => {
    it('preserves registration order across exact and wildcard patterns and cleans up on owner destroy', () => {
        const inst = createInstance();
        const log = [];
        const owner = inst.element.h({ tag: 'div' });

        inst.event.on({ name: 'data:*', handler: () => log.push('wild-1') });
        inst.event.on({ name: 'data:todos', handler: () => log.push('exact-1'), owner });
        inst.event.on({ name: '*', handler: () => log.push('all-1') });

        inst.event.emit({ name: 'data:todos', payload: { ok: true } });
        assert.deepEqual(log, ['wild-1', 'exact-1', 'all-1']);

        log.length = 0;
        inst.component.destroy({ target: owner });
        inst.event.emit({ name: 'data:todos' });
        assert.deepEqual(log, ['wild-1', 'all-1']);

        inst.event.off({ name: 'data:*' });
        log.length = 0;
        inst.event.emit({ name: 'data:todos' });
        assert.deepEqual(log, ['all-1']);
    });
});

describe('mw.data — DOM <-> Data binding (get, set, reset)', () => {
    it('binds forms & data-mw-bind nodes including single/multi checkboxes, radio, select-multiple, coerce, and reset', () => {
        const form = h({
            tag: 'form',
            children: [
                h({ tag: 'input', name: 'title', type: 'text' }),
                h({ tag: 'input', name: 'price', type: 'number' }),
                h({ tag: 'input', name: 'agree', type: 'checkbox' }),
                h({ tag: 'input', name: 'tags', type: 'checkbox', value: 'js' }),
                h({ tag: 'input', name: 'tags', type: 'checkbox', value: 'ui' }),
                h({ tag: 'input', name: 'plan', type: 'radio', value: 'free' }),
                h({ tag: 'input', name: 'plan', type: 'radio', value: 'pro' }),
                h({ tag: 'span', 'data-mw-bind': 'status' }),
                h({
                    tag: 'select',
                    name: 'roles',
                    multiple: true,
                    children: [
                        h({ tag: 'option', value: 'admin', text: 'Admin' }),
                        h({ tag: 'option', value: 'dev', text: 'Dev' })
                    ]
                })
            ]
        });

        data.set({
            target: form,
            values: {
                title: 'Widget',
                price: 42.5,
                agree: true,
                tags: ['js', 'ui'],
                plan: 'pro',
                status: 'active',
                roles: ['dev']
            }
        });

        assert.deepEqual(data.get({ target: form, coerce: true }), {
            title: 'Widget',
            price: 42.5,
            agree: true,
            tags: ['js', 'ui'],
            plan: 'pro',
            status: 'active',
            roles: ['dev']
        });

        data.reset({ target: form });
        assert.deepEqual(data.get({ target: form, coerce: true }), {
            title: '',
            price: null,
            agree: false,
            tags: [],
            plan: null,
            status: '',
            roles: []
        });
    });
});

describe('mw.store (extension) — Flat-record CRUD, batch ops, pagination, and fallback', () => {
    let app;

    beforeEach(() => {
        localStorage.clear();
        app = createInstance().use({ plugin: storePlugin });
    });

    it('performs flat-record single & batch CRUD with query, sort, pagination, and change events', async () => {
        const todos = app.store({ key: 'todos' });
        const owner = app.element.h({ tag: 'ul' });
        const actions = [];
        todos.on({ handler: (ev) => actions.push(ev.action), owner });

        // Single add -> flat record { id, title, done, rank }
        const first = await todos.add({ item: { title: 'Milk', done: false, rank: 2 } });
        assert.equal(first.id, 1);
        assert.equal(first.title, 'Milk');

        // Batch add in 1 storage write + 1 event
        const batch = await todos.add({
            items: [
                { title: 'Bread', done: true, rank: 1 },
                { title: 'Eggs', done: false, rank: 3 },
                { title: 'Apples', done: false, rank: 4 }
            ]
        });
        assert.equal(batch.length, 3);
        assert.equal((await todos.get({ id: 1 })).title, 'Milk');
        assert.equal(await todos.get({ id: 999 }), null);

        // Query where + sort
        const open = await todos.get({ where: { done: false }, sort: '-rank' });
        assert.deepEqual(open.map((r) => r.title), ['Apples', 'Eggs', 'Milk']);

        // Pagination via page / pageSize
        const p1 = await todos.get({ where: { done: false }, sort: 'rank', page: 1, pageSize: 2 });
        assert.equal(p1.total, 3);
        assert.equal(p1.totalPages, 2);
        assert.equal(p1.page, 1);
        assert.deepEqual(p1.rows.map((r) => r.title), ['Milk', 'Eggs']);

        // Single set (with prototype pollution protection) & batch set
        const evil = JSON.parse('{"__proto__":{"polluted":true},"done":true}');
        const updated = await todos.set({ id: 1, patch: evil });
        assert.equal(({}).polluted, undefined);
        assert.equal(updated.done, true);
        assert.equal(updated.title, 'Milk');

        const batchUpdated = await todos.set({
            items: [{ id: 3, rank: 10 }, { id: 4, rank: 20 }]
        });
        assert.equal(batchUpdated.length, 2);
        assert.equal((await todos.get({ id: 3 })).rank, 10);

        // Single remove & batch remove
        assert.equal((await todos.remove({ id: 2 })).title, 'Bread');
        assert.equal(await todos.remove({ id: 999 }), null);
        const removed = await todos.remove({ ids: [1, 3] });
        assert.equal(removed.length, 2);
        assert.equal((await todos.get()).length, 1);

        assert.deepEqual(actions, ['add', 'add', 'set', 'set', 'remove', 'remove']);

        // Owner destroy unsubscribes todos.on()
        app.component.destroy({ target: owner });
        await todos.clear();
        assert.equal((await todos.get()).length, 0);
        assert.equal(actions.length, 6);
    });

    it('falls back to in-memory storage when localStorage throws and backs up corrupt JSON', async () => {
        localStorage.setItem('mw:broken', '{bad-json');
        await assert.rejects(() => app.store({ key: 'broken' }).get(), /invalid JSON/);
        assert.equal(localStorage.getItem('mw:broken:corrupt'), '{bad-json');

        const origStorage = globalThis.localStorage;
        const origWarn = console.warn;
        console.warn = () => {};
        globalThis.localStorage = {
            length: 0,
            setItem() { throw new Error('SecurityError'); },
            getItem() { throw new Error('SecurityError'); },
            removeItem() { throw new Error('SecurityError'); }
        };
        try {
            const mem = createInstance().use({ plugin: storePlugin });
            const row = await mem.store({ key: 'notes' }).add({ item: { text: 'in-mem' } });
            assert.equal(row.id, 1);
            assert.equal((await mem.store({ key: 'notes' }).get({ id: 1 })).text, 'in-mem');
        } finally {
            globalThis.localStorage = origStorage;
            console.warn = origWarn;
        }
    });
});

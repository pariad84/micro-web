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
    const tagOnly = /^([a-z]+)$/i.exec(s);
    if (tagOnly) return el.tagName === tagOnly[1].toUpperCase();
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
    focus() {
        if (globalThis.document) globalThis.document.activeElement = this;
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

const docEventMap = new Map();
function findById(node, id) {
    if (node.nodeType === 1 && node.getAttribute('id') === id) return node;
    for (const c of node.childNodes) {
        const found = findById(c, id);
        if (found) return found;
    }
    return null;
}

globalThis.Node = MockNode;
globalThis.document = {
    head: new MockElement('head'),
    body: new MockElement('body'),
    activeElement: null,
    createElement: (tag) => new MockElement(tag),
    createElementNS: (ns, tag) => new MockElement(tag, ns),
    createTextNode: (text) => new MockText(text),
    createDocumentFragment: () => new MockDocumentFragment(),
    getElementById: (id) => findById(globalThis.document.head, id) || findById(globalThis.document.body, id),
    addEventListener: (type, fn) => {
        if (!docEventMap.has(type)) docEventMap.set(type, []);
        docEventMap.get(type).push(fn);
    },
    removeEventListener: (type, fn) => {
        const list = docEventMap.get(type);
        if (!list) return;
        const idx = list.indexOf(fn);
        if (idx !== -1) list.splice(idx, 1);
    },
    dispatchEvent: (evt) => {
        const list = (docEventMap.get(evt.type) || []).slice();
        for (const fn of list) fn(evt);
    }
};
globalThis.localStorage = new MockStorage();

const { default: mw, element, h, svg, component, event, data, use, createInstance, version } = await import('./mw.mjs');
const { default: storePlugin } = await import('./plugins/mw.store.mjs');
const { default: routerPlugin } = await import('./plugins/mw.router.mjs');
const { default: uiPlugin } = await import('./plugins/mw.ui.mjs');
const { default: gridPlugin } = await import('./plugins/mw.grid.mjs');
const { default: formPlugin } = await import('./plugins/mw.form.mjs');

// =========================================================================
// Test Suites
// =========================================================================

describe('mw.js v1.4.2 — Clean 4-Module Core, Plugin Hook & Instance Isolation', () => {
    it('exports v1.4.2 core with 4 DOM modules, use(), and zero global pollution in ESM', () => {
        assert.equal(version, '1.4.2');
        assert.equal(mw.version, '1.4.2');
        assert.equal(globalThis.mw, undefined);
        assert.equal(mw.store, undefined);
        assert.deepEqual(Object.keys(element).sort(), ['h', 'svg']);
        assert.deepEqual(Object.keys(component).sort(), ['clear', 'destroy', 'onDestroy', 'render']);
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
        vm.runInNewContext(readFileSync(new URL('./plugins/mw.router.js', import.meta.url), 'utf8'), sandbox);
        vm.runInNewContext(readFileSync(new URL('./plugins/mw.ui.js', import.meta.url), 'utf8'), sandbox);
        vm.runInNewContext(readFileSync(new URL('./plugins/mw.grid.js', import.meta.url), 'utf8'), sandbox);
        vm.runInNewContext(readFileSync(new URL('./plugins/mw.form.js', import.meta.url), 'utf8'), sandbox);

        assert.equal(typeof sandbox.mw.store, 'function');
        assert.equal(typeof sandbox.mw.store.configure, 'function');
        assert.equal(typeof sandbox.mw.router, 'function');
        assert.equal(typeof sandbox.mw.ui.modal, 'function');
        assert.equal(typeof sandbox.mw.ui.toast, 'function');
        assert.equal(typeof sandbox.mw.ui.confirm, 'function');
        assert.equal(typeof sandbox.mw.ui.tabs, 'function');
        assert.equal(typeof sandbox.mw.ui.dropdown, 'function');
        assert.equal(typeof sandbox.mw.grid, 'function');
        assert.equal(typeof sandbox.mw.grid.configure, 'function');
        assert.equal(typeof sandbox.mw.form, 'function');
        assert.equal(typeof sandbox.mw.form.configure, 'function');
        const row = await sandbox.mw.store({ key: 'demo' }).add({ item: { title: 'browser-ok' } });
        assert.equal(row.id, 1);
        assert.equal((await sandbox.mw.store({ key: 'demo' }).get({ id: 1 })).title, 'browser-ok');

        const outlet = sandbox.mw.element.h({ tag: 'div' });
        const r = sandbox.mw.router({
            target: outlet,
            mode: 'memory',
            routes: [{ path: '/', render: () => sandbox.mw.element.h({ tag: 'p', text: 'router-browser-ok' }) }]
        }).start();
        assert.equal(outlet.textContent, 'router-browser-ok');
        r.stop();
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

        // Clearing delegate via render({ target, delegate: null }) removes delegated listeners
        component.render({ target: list, delegate: null });
        list.dispatchEvent({ type: 'click', target: delBtn });
        assert.equal(hits.length, 1);

        // Re-attach and verify destroy cleans up
        component.render({ target: list, delegate: { 'click button.del': (_e, matched) => hits.push(matched) } });
        list.dispatchEvent({ type: 'click', target: delBtn });
        assert.equal(hits.length, 2);

        component.destroy({ target: list });
        assert.equal(list.hasAttribute('data-mw-managed'), false);
        list.dispatchEvent({ type: 'click', target: delBtn });
        assert.equal(hits.length, 2);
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

        // onDestroy fires on ancestor clear() and supports early detach via returned off()
        const destroyedLog = [];
        const childA = h({ tag: 'div', text: 'A' });
        const childB = h({ tag: 'div', text: 'B' });
        component.onDestroy({ target: childA, handler: () => destroyedLog.push('A') });
        const offB = component.onDestroy({ target: childB, handler: () => destroyedLog.push('B') });
        offB();
        component.render({ target: host, children: [childA, childB] });
        component.clear({ target: host });
        assert.deepEqual(destroyedLog, ['A']);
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

        // Query where + sort (string shorthand & { by, dir } object)
        const open = await todos.get({ where: { done: false }, sort: '-rank' });
        assert.deepEqual(open.map((r) => r.title), ['Apples', 'Eggs', 'Milk']);
        const openAsc = await todos.get({ where: { done: false }, sort: { by: 'rank', dir: 'asc' } });
        assert.deepEqual(openAsc.map((r) => r.title), ['Milk', 'Eggs', 'Apples']);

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

describe('mw.router (plugin) — Routes, params, query, guards, async views, cleanup, and modes', () => {
    it('matches static, :param, * wildcard, query strings, notFound, and auto-cleans owner subscriptions on route change', () => {
        const app = createInstance().use({ plugin: routerPlugin });
        const outlet = app.element.h({ tag: 'main' });
        const pings = [];
        const changes = [];

        const r = app.router({
            target: outlet,
            mode: 'memory',
            routes: [
                {
                    path: '/',
                    meta: { title: 'Home' },
                    render: () => {
                        const page = app.element.h({ tag: 'section', text: 'Home' });
                        app.event.on({ name: 'ping', handler: () => pings.push('home'), owner: page });
                        return page;
                    }
                },
                {
                    path: '/issues/:id',
                    meta: { title: 'Issue Detail' },
                    render: ({ params, query }) => app.element.h({
                        tag: 'article',
                        text: `Issue #${params.id} tab=${query.tab || ''} tags=${Array.isArray(query.tag) ? query.tag.join(',') : (query.tag || '')}`
                    })
                },
                {
                    path: '/docs/*',
                    render: ({ params }) => app.element.h({ tag: 'div', text: `Doc:${params['*']}` })
                }
            ],
            notFound: ({ path }) => app.element.h({ tag: 'div', text: `404:${path}` })
        });

        r.on({ handler: ({ to }) => changes.push(to.fullPath) });
        r.start();

        assert.equal(outlet.textContent, 'Home');
        assert.equal(r.current().meta.title, 'Home');
        app.event.emit({ name: 'ping' });
        assert.deepEqual(pings, ['home']);

        // Navigate with :param + query (including repeated keys and prototype pollution guard)
        r.go({ path: '/issues/hello%20world/?__proto__=bad', query: { tab: 'log', tag: ['a', 'b'] } });
        assert.equal(({}).polluted, undefined);
        assert.equal(r.current().params.id, 'hello world');
        assert.deepEqual(r.current().query, { tab: 'log', tag: ['a', 'b'] });
        assert.equal(outlet.textContent, 'Issue #hello world tab=log tags=a,b');

        // Previous home page owner subscription must have been cleaned up automatically
        app.event.emit({ name: 'ping' });
        assert.deepEqual(pings, ['home']);

        // Wildcard route
        r.go({ path: '/docs/guide/getting-started' });
        assert.equal(outlet.textContent, 'Doc:guide/getting-started');
        assert.equal(r.current().params['*'], 'guide/getting-started');

        // Not found route
        r.go({ path: '/missing/page' });
        assert.equal(r.current().matched, false);
        assert.equal(outlet.textContent, '404:/missing/page');

        // Memory back & forward
        r.back();
        assert.equal(r.current().path, '/docs/guide/getting-started');
        r.forward();
        assert.equal(r.current().path, '/missing/page');

        assert.deepEqual(changes, [
            '/',
            '/issues/hello%20world?tab=log&tag=a&tag=b',
            '/docs/guide/getting-started',
            '/missing/page',
            '/docs/guide/getting-started',
            '/missing/page'
        ]);
        r.stop();
    });

    it('enforces route redirect, before guard (cancel & redirect), loop protection, and stale async cancellation', async () => {
        const app = createInstance().use({ plugin: routerPlugin });
        const outlet = app.element.h({ tag: 'div' });
        let authed = false;
        let blockLeave = false;

        let resolveSlow;
        const slowPromise = new Promise((res) => { resolveSlow = res; });

        const r = app.router({
            target: outlet,
            mode: 'memory',
            before: ({ to, from }) => {
                if (blockLeave && from && from.path === '/login') return false;
                if (to.meta.auth && !authed) return '/login';
            },
            routes: [
                { path: '/', redirect: '/home' },
                { path: '/home', render: () => app.element.h({ tag: 'p', text: 'Home' }) },
                { path: '/login', render: () => app.element.h({ tag: 'p', text: 'Login' }) },
                { path: '/admin', meta: { auth: true }, render: () => app.element.h({ tag: 'p', text: 'Admin' }) },
                {
                    path: '/slow',
                    render: async () => {
                        await slowPromise;
                        return app.element.h({ tag: 'p', text: 'Slow' });
                    }
                },
                { path: '/fast', render: () => app.element.h({ tag: 'p', text: 'Fast' }) },
                { path: '/loop-a', redirect: '/loop-b' },
                { path: '/loop-b', redirect: '/loop-a' }
            ]
        }).start();

        // Initial route redirect
        assert.equal(r.current().path, '/home');
        assert.equal(outlet.textContent, 'Home');

        // Guard redirect preserves /home in history so back() returns to /home
        r.go({ path: '/admin' });
        assert.equal(r.current().path, '/login');
        assert.equal(outlet.textContent, 'Login');

        // Guard cancel on back() restores memory index
        blockLeave = true;
        r.back();
        assert.equal(r.current().path, '/login');
        blockLeave = false;
        r.back();
        assert.equal(r.current().path, '/home');

        // Authed passes guard
        authed = true;
        r.go({ path: '/admin' });
        assert.equal(r.current().path, '/admin');

        // Stale async render is ignored if newer navigation commits first
        const pSlow = r.go({ path: '/slow' });
        r.go({ path: '/fast' });
        assert.equal(outlet.textContent, 'Fast');
        resolveSlow();
        await pSlow;
        assert.equal(r.current().path, '/fast');
        assert.equal(outlet.textContent, 'Fast');

        // Redirect loop throws cleanly
        assert.throws(() => r.go({ path: '/loop-a' }), /redirect loop/);
        r.stop();
    });

    it('supports hash mode and history mode with base path and href()', () => {
        const listeners = new Map();
        const historyStack = [];
        const mockWin = {
            location: {
                origin: 'https://example.com',
                href: 'https://example.com/app/items?sort=asc',
                pathname: '/app/items',
                search: '?sort=asc',
                hash: '#/start'
            },
            history: {
                pushState(_s, _t, url) {
                    historyStack.push({ type: 'push', url });
                    if (url.startsWith('#')) {
                        mockWin.location.hash = url;
                    } else {
                        const q = url.indexOf('?');
                        mockWin.location.pathname = q === -1 ? url : url.slice(0, q);
                        mockWin.location.search = q === -1 ? '' : url.slice(q);
                    }
                },
                replaceState(_s, _t, url) {
                    historyStack.push({ type: 'replace', url });
                    if (url.startsWith('#')) {
                        mockWin.location.hash = url;
                    } else {
                        const q = url.indexOf('?');
                        mockWin.location.pathname = q === -1 ? url : url.slice(0, q);
                        mockWin.location.search = q === -1 ? '' : url.slice(q);
                    }
                },
                back() {},
                forward() {}
            },
            addEventListener(type, fn) {
                if (!listeners.has(type)) listeners.set(type, []);
                listeners.get(type).push(fn);
            },
            removeEventListener(type, fn) {
                const list = listeners.get(type);
                if (!list) return;
                const idx = list.indexOf(fn);
                if (idx !== -1) list.splice(idx, 1);
            },
            dispatch(type) {
                (listeners.get(type) || []).slice().forEach((fn) => fn());
            }
        };

        const origWin = globalThis.window;
        const origDocAdd = globalThis.document.addEventListener;
        const origDocRem = globalThis.document.removeEventListener;
        const docListeners = new Map();
        globalThis.window = mockWin;
        globalThis.document.addEventListener = (t, fn) => {
            if (!docListeners.has(t)) docListeners.set(t, []);
            docListeners.get(t).push(fn);
        };
        globalThis.document.removeEventListener = (t, fn) => {
            const list = docListeners.get(t);
            if (!list) return;
            const idx = list.indexOf(fn);
            if (idx !== -1) list.splice(idx, 1);
        };

        try {
            const app = createInstance().use({ plugin: routerPlugin });

            // Hash mode
            const hOut = app.element.h({ tag: 'div' });
            const hr = app.router({
                target: hOut,
                mode: 'hash',
                routes: [
                    { path: '/start', render: () => app.element.h({ tag: 'span', text: 'HashStart' }) },
                    { path: '/next/:id', render: ({ params }) => app.element.h({ tag: 'span', text: `HashNext:${params.id}` }) }
                ]
            }).start();
            assert.equal(hOut.textContent, 'HashStart');
            assert.equal(hr.href({ path: '/next/7', query: { tab: 'a' } }), '#/next/7?tab=a');

            hr.go({ path: '/next/7' });
            assert.equal(mockWin.location.hash, '#/next/7');
            assert.equal(hOut.textContent, 'HashNext:7');

            // Simulated browser Back via hashchange
            mockWin.location.hash = '#/start';
            mockWin.dispatch('hashchange');
            assert.equal(hOut.textContent, 'HashStart');
            hr.stop();

            // History mode with base
            const pOut = app.element.h({ tag: 'div' });
            const pr = app.router({
                target: pOut,
                mode: 'history',
                base: '/app',
                routes: [
                    { path: '/items', render: ({ query }) => app.element.h({ tag: 'span', text: `Items:${query.sort || ''}` }) },
                    { path: '/items/:id', render: ({ params }) => app.element.h({ tag: 'span', text: `Item:${params.id}` }) }
                ]
            }).start();
            assert.equal(pOut.textContent, 'Items:asc');
            assert.equal(pr.href({ path: '/items/99' }), '/app/items/99');

            pr.go({ path: '/items/99' });
            assert.equal(mockWin.location.pathname, '/app/items/99');
            assert.equal(pOut.textContent, 'Item:99');

            // Link click interception in history mode
            const link = app.element.h({ tag: 'a', href: '/app/items?sort=desc' });
            let prevented = false;
            (docListeners.get('click') || []).forEach((fn) => fn({
                button: 0,
                defaultPrevented: false,
                target: link,
                preventDefault() { prevented = true; }
            }));
            assert.equal(prevented, true);
            assert.equal(pOut.textContent, 'Items:desc');

            // Native link with data-mw-native is not intercepted
            const nativeLink = app.element.h({ tag: 'a', href: '/app/items/5', 'data-mw-native': '' });
            let nativePrevented = false;
            (docListeners.get('click') || []).forEach((fn) => fn({
                button: 0,
                defaultPrevented: false,
                target: nativeLink,
                preventDefault() { nativePrevented = true; }
            }));
            assert.equal(nativePrevented, false);

            pr.stop();
        } finally {
            globalThis.window = origWin;
            globalThis.document.addEventListener = origDocAdd;
            globalThis.document.removeEventListener = origDocRem;
        }
    });
});

describe('mw.ui (plugin) — Styles, toast, modal, confirm, tabs, and dropdown', () => {
    beforeEach(() => {
        component.clear({ target: document.head });
        component.clear({ target: document.body });
        document.body.style.overflow = '';
    });

    it('injects CSS-variable styles once by default and respects injectStyles: false', () => {
        const headless = createInstance().use({ plugin: uiPlugin, options: { injectStyles: false } });
        const t0 = headless.ui.toast({ message: 'No style', duration: 0 });
        assert.equal(document.getElementById('mw-ui-styles'), null);
        t0.close();

        const styled = createInstance().use({ plugin: uiPlugin });
        const t1 = styled.ui.toast({ message: 'First', duration: 0 });
        const t2 = styled.ui.toast({ message: 'Second', duration: 0 });
        assert.equal(document.head.childNodes.length, 1);
        assert.equal(document.getElementById('mw-ui-styles').tagName, 'STYLE');
        t1.close();
        t2.close();
        // Host container auto-removed when last toast closes
        assert.equal(document.body.childNodes.length, 0);
    });

    it('handles toast action button, error role, and stacked modals with ESC, backdrop, and confirm()', async () => {
        const app = createInstance().use({ plugin: uiPlugin });
        const log = [];

        // Toast with action + error role
        const t = app.ui.toast({
            message: 'Deleted item',
            type: 'error',
            duration: 0,
            action: { label: 'Undo', onClick: () => log.push('undo') },
            onClose: () => log.push('toast-closed')
        });
        assert.equal(t.el.getAttribute('role'), 'alert');
        const undoBtn = t.el.querySelectorAll('button.mw-toast-act')[0];
        undoBtn.dispatchEvent({ type: 'click' });
        assert.deepEqual(log, ['undo', 'toast-closed']);

        // Stacked modals + owner cleanup inside modal body
        const innerOwner = app.element.h({ tag: 'div', text: 'Inside M1' });
        app.event.on({ name: 'ping', handler: () => log.push('m1-ping'), owner: innerOwner });
        const m1 = app.ui.modal({ title: 'Modal 1', body: innerOwner, width: '500px' });
        const m2 = app.ui.modal({ title: 'Modal 2', body: 'Top modal' });
        assert.equal(document.body.style.overflow, 'hidden');
        assert.equal(m1.dialogEl.style.maxWidth, '500px');

        // ESC closes ONLY topmost modal (m2)
        document.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault() {} });
        assert.equal(m2.el.parentNode, null);
        assert.equal(m1.el.parentNode, document.body);
        assert.equal(document.body.style.overflow, 'hidden');

        // Backdrop click closes m1, restores body overflow, and cleans owner listener
        m1.el.dispatchEvent({ type: 'click', target: m1.el });
        assert.equal(m1.el.parentNode, null);
        assert.equal(document.body.style.overflow, '');
        app.event.emit({ name: 'ping' });
        assert.equal(log.includes('m1-ping'), false);

        // confirm() resolves true on OK and false on Cancel
        const pOk = app.ui.confirm({ title: 'Delete?', message: 'Sure?', danger: true, confirmText: 'Yes' });
        const okBtn = document.body.querySelectorAll('button.mw-btn-danger')[0];
        okBtn.dispatchEvent({ type: 'click' });
        assert.equal(await pOk, true);

        const pCancel = app.ui.confirm({ message: 'Proceed?' });
        document.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault() {} });
        assert.equal(await pCancel, false);
    });

    it('traps Tab and Shift+Tab focus inside the topmost modal and restores focus on close', () => {
        const app = createInstance().use({ plugin: uiPlugin });
        const trigger = app.element.h({ tag: 'button', text: 'Open' });
        document.body.appendChild(trigger);
        trigger.focus();

        const firstInput = app.element.h({ tag: 'input', type: 'text' });
        const disabledBtn = app.element.h({ tag: 'button', disabled: true, text: 'Disabled' });
        const lastBtn = app.element.h({ tag: 'button', text: 'Done' });
        const m = app.ui.modal({
            title: 'Trap Test',
            closable: false,
            body: [firstInput, disabledBtn],
            footer: lastBtn
        });

        // Initial focus lands on dialogEl
        assert.equal(document.activeElement, m.dialogEl);

        // Shift+Tab from dialogEl wraps to last focusable (lastBtn)
        let prevented = 0;
        document.dispatchEvent({ type: 'keydown', key: 'Tab', shiftKey: true, preventDefault() { prevented++; } });
        assert.equal(document.activeElement, lastBtn);
        assert.equal(prevented, 1);

        // Tab from last focusable wraps to first focusable (firstInput), skipping disabledBtn
        document.dispatchEvent({ type: 'keydown', key: 'Tab', shiftKey: false, preventDefault() { prevented++; } });
        assert.equal(document.activeElement, firstInput);
        assert.equal(prevented, 2);

        // Shift+Tab from first focusable wraps back to lastBtn
        document.dispatchEvent({ type: 'keydown', key: 'Tab', shiftKey: true, preventDefault() { prevented++; } });
        assert.equal(document.activeElement, lastBtn);
        assert.equal(prevented, 3);

        // Close restores focus to trigger
        m.close();
        assert.equal(document.activeElement, trigger);

        // Modal with zero focusable children keeps Tab trapped on dialogEl
        const mEmpty = app.ui.modal({ closable: false, body: 'Read only' });
        document.dispatchEvent({ type: 'keydown', key: 'Tab', shiftKey: false, preventDefault() { prevented++; } });
        assert.equal(document.activeElement, mEmpty.dialogEl);
        assert.equal(prevented, 4);
        mEmpty.close();
    });

    it('renders accessible tabs (lazy content, keyboard nav, owner cleanup) and dropdown (single-open, outside click, ESC)', () => {
        const app = createInstance().use({ plugin: uiPlugin });
        const host = app.element.h({ tag: 'div' });
        document.body.appendChild(host);

        const tabEvents = [];
        const pings = [];
        const tabs = app.ui.tabs({
            target: host,
            active: 'a',
            onChange: ({ id, prevId }) => tabEvents.push(`${prevId}->${id}`),
            items: [
                {
                    id: 'a',
                    label: 'Tab A',
                    content: () => {
                        const pane = app.element.h({ tag: 'p', text: 'Pane A' });
                        app.event.on({ name: 'tab-ping', handler: () => pings.push('a'), owner: pane });
                        return pane;
                    }
                },
                { id: 'b', label: 'Disabled', disabled: true, content: 'Nope' },
                { id: 'c', label: 'Tab C', content: () => app.element.h({ tag: 'p', text: 'Pane C' }) }
            ]
        });

        assert.equal(tabs.current(), 'a');
        assert.equal(tabs.el.querySelectorAll('.mw-tabpanel')[0].textContent, 'Pane A');
        app.event.emit({ name: 'tab-ping' });
        assert.deepEqual(pings, ['a']);

        // ArrowRight skips disabled tab 'b' and activates 'c', cleaning up Pane A owner
        const tabBtns = tabs.el.querySelectorAll('button.mw-tab');
        tabBtns[0].dispatchEvent({ type: 'keydown', key: 'ArrowRight', preventDefault() {} });
        assert.equal(tabs.current(), 'c');
        assert.equal(tabs.el.querySelectorAll('.mw-tabpanel')[0].textContent, 'Pane C');
        assert.deepEqual(tabEvents, ['a->c']);
        app.event.emit({ name: 'tab-ping' });
        assert.deepEqual(pings, ['a']);

        // Dropdowns: single open at a time, item click ({ item }), outside click, ESC
        const picked = [];
        const d1 = app.ui.dropdown({
            trigger: 'Actions',
            onSelect: ({ id }) => picked.push(id),
            items: [
                { id: 'edit', label: 'Edit' },
                { divider: true },
                { id: 'del', label: 'Delete', danger: true, onClick: ({ item }) => picked.push('click:' + item.id) }
            ]
        });
        const d2 = app.ui.dropdown({
            trigger: 'More',
            align: 'right',
            items: [{ id: 'info', label: 'Info' }]
        });
        document.body.appendChild(d1.el);
        document.body.appendChild(d2.el);

        d1.open();
        assert.equal(d1.isOpen(), true);
        d2.open();
        assert.equal(d1.isOpen(), false);
        assert.equal(d2.isOpen(), true);

        // Outside click closes d2
        document.dispatchEvent({ type: 'click', target: host });
        assert.equal(d2.isOpen(), false);

        // Open d1 and click 'del'
        d1.open();
        const items = d1.el.querySelectorAll('button.mw-menu-item');
        items[1].dispatchEvent({ type: 'click' });
        assert.deepEqual(picked, ['click:del', 'del']);
        assert.equal(d1.isOpen(), false);

        // Custom trigger preserves existing onClick AND ancestor clear() auto-closes open dropdown via onDestroy
        let customClicks = 0;
        const customBtn = app.element.h({ tag: 'button', text: 'Custom', onClick: () => customClicks++ });
        const wrap = app.element.h({ tag: 'div' });
        document.body.appendChild(wrap);
        const d3 = app.ui.dropdown({ target: wrap, trigger: customBtn, items: [{ id: 'x', label: 'X' }] });
        customBtn.dispatchEvent({ type: 'click', stopPropagation() {} });
        assert.equal(customClicks, 1);
        assert.equal(d3.isOpen(), true);
        app.component.clear({ target: wrap });
        assert.equal(d3.isOpen(), false);

        // Viewport flip: menu flips to data-placement="top" when near bottom of viewport
        const origWin = globalThis.window;
        globalThis.window = { innerHeight: 500 };
        try {
            const flipBtn = app.element.h({ tag: 'button', text: 'Bottom' });
            flipBtn.getBoundingClientRect = () => ({ top: 440, bottom: 476 });
            const dFlip = app.ui.dropdown({ trigger: flipBtn, items: [{ id: 'a', label: 'A' }] });
            const menuNode = dFlip.el.querySelectorAll('.mw-menu')[0];
            menuNode.getBoundingClientRect = () => ({ height: 200 });
            dFlip.open();
            assert.equal(menuNode.getAttribute('data-placement'), 'top');
            dFlip.close();

            flipBtn.getBoundingClientRect = () => ({ top: 40, bottom: 76 });
            dFlip.open();
            assert.equal(menuNode.getAttribute('data-placement'), 'bottom');
            dFlip.destroy();
        } finally {
            globalThis.window = origWin;
        }

        tabs.destroy();
        d1.destroy();
        d2.destroy();
    });
});

describe('mw.grid (plugin) — Columns, sort, search/filter, keyed reuse, selection, pagination, and CSV', () => {
    beforeEach(() => {
        component.clear({ target: document.head });
        component.clear({ target: document.body });
    });

    it('renders declarative columns, sorts naturally, searches, filters, paginates, and exports CSV', () => {
        const app = createInstance().use({ plugin: gridPlugin });
        const host = app.element.h({ tag: 'div' });
        document.body.appendChild(host);

        const clicked = [];
        const rows = [
            { id: 1, name: 'Item 10', dept: 'Eng', salary: 90 },
            { id: 2, name: 'Item 2', dept: 'Design', salary: 120 },
            { id: 3, name: 'Alice, "A"', dept: 'Eng', salary: 110 },
            { id: 4, name: 'Bob', dept: 'Ops', salary: 80 },
            { id: 5, name: 'Carol', dept: 'Eng', salary: 150 }
        ];

        const g = app.grid({
            target: host,
            rows,
            pageSize: 2,
            selectable: true,
            columns: [
                { name: 'name', label: 'Name', sortable: true },
                { name: 'dept', label: 'Dept', sortable: true },
                { name: 'salary', label: 'Salary', sortable: true, align: 'right', render: ({ value }) => `$${value}` }
            ],
            onRowClick: ({ row }) => clicked.push(row.id)
        });

        // Style auto-injected once
        assert.equal(document.getElementById('mw-grid-styles').tagName, 'STYLE');
        assert.equal(g.getState().totalPages, 3);
        assert.equal(g.el.querySelectorAll('tr.mw-grid-row').length, 2);

        // Sort descending by salary -> Carol (150), Item 2 (120) on page 1
        g.setSort({ by: 'salary', dir: 'desc' });
        const trs1 = g.el.querySelectorAll('tr.mw-grid-row');
        assert.equal(trs1[0].querySelectorAll('td.mw-grid-td')[1].textContent, 'Carol');
        assert.equal(trs1[0].querySelectorAll('td.mw-grid-td')[3].textContent, '$150');
        assert.equal(trs1[1].querySelectorAll('td.mw-grid-td')[1].textContent, 'Item 2');

        // Natural sort on name ascending: Alice, Bob, Carol, Item 2, Item 10
        g.setSort({ by: 'name', dir: 'asc' });
        g.setPage({ page: 3 });
        assert.equal(g.el.querySelectorAll('tr.mw-grid-row')[0].querySelectorAll('td.mw-grid-td')[1].textContent, 'Item 10');

        // Search + filter
        g.setSearch({ search: 'eng' });
        assert.equal(g.getState().filtered, 3);
        g.setFilter({ filter: (r) => r.salary >= 110 });
        assert.equal(g.getState().filtered, 2);

        // Row click fires callback
        g.el.querySelectorAll('tr.mw-grid-row')[0].dispatchEvent({ type: 'click', target: g.el.querySelectorAll('td.mw-grid-td')[1] });
        assert.deepEqual(clicked, [3]);

        // CSV escaping for quotes & commas
        const csv = g.toCsv();
        assert.equal(csv.split('\r\n')[0], 'Name,Dept,Salary');
        assert.equal(csv.split('\r\n')[1], '"Alice, ""A""",Eng,110');

        // Empty state
        g.setSearch({ search: 'nonexistent-xyz' });
        assert.equal(g.el.querySelectorAll('td.mw-grid-empty').length, 1);

        g.destroy();
    });

    it('tracks keyless rows internally via WeakMap across sort/filter/setRows and reuses TR nodes', () => {
        const app = createInstance().use({ plugin: gridPlugin, options: { injectStyles: false } });
        const selLog = [];
        // Keyless rows (no "id" field at all — simulates composite DB keys)
        const rowA = { company: 'A', empNo: 1, label: 'Alpha', score: 10 };
        const rowB = { company: 'A', empNo: 2, label: 'Beta', score: 30 };
        const rowC = { company: 'B', empNo: 1, label: 'Gamma', score: 20 };

        const g = app.grid({
            pageSize: 0,
            selectable: true,
            rows: [rowA, rowB, rowC],
            columns: [
                { name: 'label', label: 'Label', sortable: true },
                { name: 'score', label: 'Score', sortable: true }
            ],
            onSelect: ({ rows }) => selLog.push(rows.map((r) => r.label))
        });

        assert.equal(document.getElementById('mw-grid-styles'), null);

        // Select rowB before sorting -> selection and TR node both move with rowB
        g.setSelected({ rows: [rowB] });
        const beforeRows = g.el.querySelectorAll('tr.mw-grid-row');
        const trA = beforeRows[0];
        const trB = beforeRows[1];
        g.setSort({ by: 'score', dir: 'desc' });
        const afterRows = g.el.querySelectorAll('tr.mw-grid-row');
        assert.equal(afterRows[0], trB);
        assert.equal(afterRows[2], trA);
        assert.deepEqual(g.getSelected(), [rowB]);
        assert.equal(g.getState().selectedCount, 1);
        assert.deepEqual(g.getState().sort, { by: 'score', dir: 'desc' });

        // Partial selection -> header indeterminate = true
        const headerChk = g.el.querySelectorAll('th.mw-grid-check-col')[0].childNodes[0];
        assert.equal(headerChk.checked, false);
        assert.equal(headerChk.indeterminate, true);
        assert.equal(g.toCsv({ selectedOnly: true }).split('\r\n').length, 2);

        // Prune removed row on setRows while keeping remaining references valid
        g.setRows({ rows: [rowA] });
        assert.equal(g.getSelected().length, 0);
        assert.equal(headerChk.indeterminate, false);

        g.destroy();
    });
});

describe('mw.form (plugin) — Table packing, lazy set(), validation, dirty tracking, and controls', () => {
    beforeEach(() => {
        component.clear({ target: document.head });
        component.clear({ target: document.body });
    });

    it('packs cols/colspan rows, creates empty then populates via set(), tracks isDirty, reset(), and clear()', () => {
        const app = createInstance().use({ plugin: formPlugin });
        const host = app.element.h({ tag: 'div' });
        document.body.appendChild(host);

        const changes = [];
        const f = app.form({
            target: host,
            cols: 2,
            onChange: ({ name, value }) => changes.push([name, value]),
            fields: [
                { name: 'code', label: 'Code', type: 'display' },
                { name: 'name', label: 'Name', type: 'text', required: true },
                { name: 'dept', label: 'Dept', type: 'select', options: ['Eng', 'Design'] },
                { name: 'salary', label: 'Salary', type: 'number', min: 100 },
                { name: 'role', label: 'Role', type: 'radio', options: ['admin', 'user'] },
                { name: 'active', label: 'Active', type: 'checkbox', checkLabel: 'Enabled' },
                { name: 'tags', label: 'Tags', type: 'checkbox', options: ['js', 'css', 'sql'] },
                { name: 'memo', label: 'Memo', type: 'textarea', colspan: 2 }
            ]
        });

        assert.equal(document.getElementById('mw-form-styles').tagName, 'STYLE');
        assert.equal(f.isDirty(), false);

        // Row packing: 7 single-slot fields -> 4th row has 1 field + 1 pad cell, then 5th row has colspan=2 (td colspan=3)
        const trs = f.el.querySelectorAll('tr.mw-form-tr');
        assert.equal(trs.length, 5);
        assert.equal(trs[3].querySelectorAll('td.mw-form-pad')[0].getAttribute('colspan'), '2');
        assert.equal(trs[4].querySelectorAll('td.mw-form-td')[0].getAttribute('colspan'), '3');

        // Lazy populate via set() updates baseline so isDirty() stays false
        f.set({
            values: {
                code: 'EMP-001',
                name: 'Alice',
                dept: 'Design',
                salary: 500,
                role: 'admin',
                active: true,
                tags: ['js', 'sql'],
                memo: 'Notes'
            }
        });
        assert.equal(f.isDirty(), false);
        assert.deepEqual(f.get(), {
            code: 'EMP-001',
            name: 'Alice',
            dept: 'Design',
            salary: 500,
            role: 'admin',
            active: true,
            tags: ['js', 'sql'],
            memo: 'Notes'
        });

        // Edit input -> isDirty() becomes true, onChange fires
        const nameInput = f.el.querySelectorAll('input.mw-form-input')[0];
        nameInput.value = 'Alice Edited';
        nameInput.dispatchEvent({ type: 'input' });
        assert.equal(f.isDirty(), true);
        assert.deepEqual(changes, [['name', 'Alice Edited']]);

        // reset() reverts to last set() baseline
        f.reset();
        assert.equal(f.get().name, 'Alice');
        assert.equal(f.isDirty(), false);

        // clear() empties all fields & resets baseline
        f.clear();
        assert.equal(f.get().name, '');
        assert.equal(f.get().salary, null);
        assert.equal(f.get().active, false);
        assert.deepEqual(f.get().tags, []);
        assert.equal(f.isDirty(), false);

        f.destroy();
    });

    it('validates rules, handles setErrors/setDisabled/custom fields, and respects injectStyles: false', () => {
        const app = createInstance().use({ plugin: formPlugin, options: { injectStyles: false } });
        const submitted = [];
        let customSetter = null;

        const f = app.form({
            cols: 1,
            submitText: 'Save',
            resetText: 'Reset',
            onSubmit: ({ values }) => submitted.push(values),
            fields: [
                { name: 'email', label: 'Email', type: 'email', required: 'Email required' },
                {
                    name: 'age',
                    label: 'Age',
                    type: 'number',
                    min: 18,
                    validate: ({ value }) => (value === 99 ? 'Reserved age' : null)
                },
                { name: 'locked', label: 'Locked', type: 'text', disabled: true, defaultValue: 'RO' },
                {
                    name: 'rating',
                    label: 'Rating',
                    type: 'custom',
                    defaultValue: 3,
                    render: ({ value, setValue }) => {
                        customSetter = setValue;
                        return app.element.h({ tag: 'span', text: `Stars:${value}` });
                    }
                }
            ]
        });

        assert.equal(document.getElementById('mw-form-styles'), null);

        // Invalid submit blocked
        f.el.dispatchEvent({ type: 'submit', preventDefault() {} });
        assert.equal(submitted.length, 0);
        const v1 = f.validate();
        assert.equal(v1.valid, false);
        assert.equal(v1.errors.email, 'Email required');

        // Custom field update + valid values
        customSetter(5);
        f.set({ values: { email: 'a@b.com', age: 25 } });
        f.el.dispatchEvent({ type: 'submit', preventDefault() {} });
        assert.equal(submitted.length, 1);
        assert.equal(submitted[0].email, 'a@b.com');
        assert.equal(submitted[0].age, 25);
        assert.equal(submitted[0].rating, 5);

        // Server error injection via setErrors()
        f.setErrors({ errors: { email: 'Already taken' } });
        assert.equal(f.el.querySelectorAll('.mw-form-error')[0].textContent, 'Already taken');
        f.clearErrors();
        assert.equal(f.el.querySelectorAll('.mw-form-error')[0].textContent, '');

        // setDisabled toggles form controls while preserving per-field disabled: true
        const inputs = f.el.querySelectorAll('input.mw-form-input');
        f.setDisabled({ disabled: true });
        assert.equal(inputs[0].hasAttribute('disabled'), true);
        assert.equal(inputs[2].hasAttribute('disabled'), true);
        f.setDisabled({ disabled: false });
        assert.equal(inputs[0].hasAttribute('disabled'), false);
        assert.equal(inputs[2].hasAttribute('disabled'), true);

        f.destroy();

        // Standard HTML input parity: range (numeric), file (FileList + set guard), color
        const mediaForm = app.form({
            cols: 1,
            fields: [
                { name: 'volume', label: 'Volume', type: 'range', min: 0, max: 100, step: 5, defaultValue: 40 },
                { name: 'accent', label: 'Accent', type: 'color', defaultValue: '#3b5bdb' },
                { name: 'doc', label: 'Document', type: 'file', accept: '.pdf', required: 'Attach a file' }
            ]
        });
        assert.equal(mediaForm.get().volume, 40);
        assert.equal(typeof mediaForm.get().volume, 'number');
        assert.equal(mediaForm.get().accent, '#3b5bdb');
        assert.equal(mediaForm.validate().errors.doc, 'Attach a file');

        // set() ignores non-empty file string safely (no InvalidStateError) and coerces range
        mediaForm.set({ values: { volume: 120, accent: '#ff0000', doc: 'C:\\fakepath\\x.pdf' } });
        assert.equal(mediaForm.get().volume, 120);
        assert.equal(mediaForm.validate().errors.volume, 'Volume must be at most 100.');

        const fileEl = mediaForm.el.querySelectorAll('input.mw-form-input')[2];
        assert.equal(fileEl.value, '');
        fileEl.files = [{ name: 'report.pdf' }];
        assert.equal(mediaForm.get().doc.length, 1);
        assert.equal(mediaForm.validate().errors.doc, undefined);
        mediaForm.destroy();
    });
});

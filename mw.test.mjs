import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// =========================================================================
// Lightweight zero-dependency DOM + localStorage harness for Node tests
// =========================================================================

class MockNode {
    constructor(nodeType) {
        this.nodeType = nodeType;
        this.parentNode = null;
        this.childNodes = [];
    }

    get firstChild() {
        return this.childNodes[0] || null;
    }

    get isConnected() {
        let cur = this;
        while (cur) {
            if (cur === globalThis.document.body || cur === globalThis.document) return true;
            cur = cur.parentNode;
        }
        return false;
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
            for (const c of moved) {
                child.removeChild(c);
                this._attachChild(c);
            }
            return child;
        }
        this._attachChild(child);
        return child;
    }

    _attachChild(child) {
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

    replaceChild(newChild, oldChild) {
        const idx = this.childNodes.indexOf(oldChild);
        if (idx === -1) throw new Error('Old child not found');
        oldChild.parentNode = null;
        if (newChild.nodeType === 11) {
            const moved = newChild.childNodes.slice();
            for (const c of moved) {
                newChild.removeChild(c);
                c.parentNode = this;
            }
            this.childNodes.splice(idx, 1, ...moved);
        } else {
            if (newChild.parentNode) newChild.parentNode.removeChild(newChild);
            newChild.parentNode = this;
            this.childNodes[idx] = newChild;
        }
        return oldChild;
    }
}

class MockText extends MockNode {
    constructor(text) {
        super(3);
        this.data = String(text);
    }
    get textContent() { return this.data; }
    set textContent(v) { this.data = String(v); }
}

function matchesSingleSelector(el, sel) {
    const s = sel.trim();
    if (s === '[data-mw-component]') return el.hasAttribute('data-mw-component');
    if (s === '[data-mw-managed]') return el.hasAttribute('data-mw-managed');
    if (s === '[data-mw-bind]') return el.hasAttribute('data-mw-bind');
    const tagAttr = /^([a-z]+)\[([a-z0-9-]+)\]$/i.exec(s);
    if (tagAttr) {
        return el.tagName === tagAttr[1].toUpperCase() && el.hasAttribute(tagAttr[2]);
    }
    return false;
}

function matchesSelectorList(el, selector) {
    if (el.nodeType !== 1) return false;
    return selector.split(',').some((part) => matchesSingleSelector(el, part));
}

function queryAll(root, selector, out = []) {
    for (const child of root.childNodes) {
        if (child.nodeType === 1) {
            if (matchesSelectorList(child, selector)) out.push(child);
            queryAll(child, selector, out);
        }
    }
    return out;
}

class MockDocumentFragment extends MockNode {
    constructor() {
        super(11);
    }
    querySelectorAll(selector) {
        return queryAll(this, selector);
    }
}

class MockStyle {
    constructor() {
        this._props = new Map();
    }
    setProperty(k, v) {
        this._props.set(k, String(v));
    }
    removeProperty(k) {
        this._props.delete(k);
    }
    getPropertyValue(k) {
        return this._props.get(k) || '';
    }
}

class MockElement extends MockNode {
    constructor(tagName, namespaceURI = 'http://www.w3.org/1999/xhtml') {
        super(1);
        this.namespaceURI = namespaceURI;
        this.tagName = namespaceURI === 'http://www.w3.org/1999/xhtml'
            ? tagName.toUpperCase()
            : tagName;
        this._attrs = new Map();
        this._listeners = new Map();
        this.style = new MockStyle();
        this.value = '';
        this.checked = false;
        this.multiple = false;
        this.selected = false;
        this.files = [];
    }

    get type() {
        return (this._attrs.get('type') || 'text').toLowerCase();
    }
    set type(v) {
        this._attrs.set('type', String(v));
    }

    get options() {
        return this.childNodes.filter((c) => c.nodeType === 1 && c.tagName === 'OPTION');
    }

    get selectedOptions() {
        return this.options.filter((o) => o.selected);
    }

    get textContent() {
        return this.childNodes.map((c) => c.textContent).join('');
    }
    set textContent(v) {
        for (const c of this.childNodes) c.parentNode = null;
        this.childNodes = [];
        if (v !== '' && v !== null && v !== undefined) {
            this.appendChild(new MockText(String(v)));
        }
    }

    setAttribute(k, v) { this._attrs.set(k, String(v)); }
    getAttribute(k) { return this._attrs.has(k) ? this._attrs.get(k) : null; }
    hasAttribute(k) { return this._attrs.has(k); }
    removeAttribute(k) { this._attrs.delete(k); }

    querySelectorAll(selector) {
        return queryAll(this, selector);
    }

    closest(selector) {
        let cur = this;
        while (cur && cur.nodeType === 1) {
            if (matchesSelectorList(cur, selector)) return cur;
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
        const idx = list.findIndex((item) => item.fn === fn && item.capture === capture);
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

const { default: mw, element, h, event, component, data, createInstance, version } = await import('./mw.mjs');

// =========================================================================
// Test Suites
// =========================================================================

describe('mw.js v0.3.1 — Module & Exports', () => {
    it('exports version 0.3.1 and all core modules via ESM without polluting globalThis', () => {
        assert.equal(version, '0.3.1');
        assert.equal(mw.version, '0.3.1');
        assert.equal(globalThis.mw, undefined);
        assert.equal(element, mw.element);
        assert.equal(h, mw.element.h);
        assert.equal(event, mw.event);
        assert.equal(component, mw.component);
        assert.equal(data, mw.data);
        assert.equal(createInstance, mw.createInstance);
    });

    it('createInstance() creates fully isolated instances', async () => {
        const a = createInstance();
        const b = createInstance();

        const hits = [];
        a.event.on({ name: 'ping', handler: () => hits.push('a') });
        b.event.on({ name: 'ping', handler: () => hits.push('b') });
        a.event.emit('ping');
        assert.deepEqual(hits, ['a']);

        a.component.define('badge', () => a.element.h('span', 'A'));
        assert.equal(typeof a.component.get('badge'), 'function');
        assert.equal(b.component.get('badge'), undefined);

        a.data.configure({ storagePrefix: 'appA:' });
        b.data.configure({ storagePrefix: 'appB:' });
        assert.equal(a.data.getConfig().storagePrefix, 'appA:');
        assert.equal(b.data.getConfig().storagePrefix, 'appB:');

        localStorage.clear();
        await a.data.insert({ key: 'notes', data: { text: 'only-a' } });
        const bRows = await b.data.select({ key: 'notes' });
        assert.equal(bRows.length, 0);
    });
});

describe('mw.element — DOM creation, patching, SVG, and URL security', () => {
    it('handles SVG namespace inheritance, className, unitless styles, and CSS vars', () => {
        const svg = element.create({
            tagName: 'svg',
            className: 'icon',
            style: { width: 24, opacity: 0.5, '--accent': 'blue' },
            children: [{ tagName: 'path', attrs: { d: 'M0 0', 'aria-hidden': true, disabled: false } }]
        });

        assert.equal(svg.namespaceURI, 'http://www.w3.org/2000/svg');
        assert.equal(svg.getAttribute('class'), 'icon');
        assert.equal(svg.style.width, '24px');
        assert.equal(svg.style.opacity, 0.5);
        assert.equal(svg.style.getPropertyValue('--accent'), 'blue');

        const path = svg.childNodes[0];
        assert.equal(path.namespaceURI, 'http://www.w3.org/2000/svg');
        assert.equal(path.getAttribute('aria-hidden'), 'true');
        assert.equal(path.hasAttribute('disabled'), false);
    });

    it('resets SVG namespace for <foreignObject> children on both create() and patch()', () => {
        const svg = element.create({
            tagName: 'svg',
            children: [
                {
                    tagName: 'foreignObject',
                    children: [
                        {
                            tagName: 'div',
                            children: [
                                { tagName: 'svg', children: [{ tagName: 'circle' }] }
                            ]
                        }
                    ]
                }
            ]
        });

        const fo = svg.childNodes[0];
        const htmlDiv = fo.childNodes[0];
        const innerSvg = htmlDiv.childNodes[0];
        const innerCircle = innerSvg.childNodes[0];

        assert.equal(fo.namespaceURI, 'http://www.w3.org/2000/svg');
        assert.equal(htmlDiv.namespaceURI, 'http://www.w3.org/1999/xhtml');
        assert.equal(innerSvg.namespaceURI, 'http://www.w3.org/2000/svg');
        assert.equal(innerCircle.namespaceURI, 'http://www.w3.org/2000/svg');

        element.patch(fo, { children: [{ tagName: 'p', text: 'html-child' }] });
        assert.equal(fo.childNodes[0].namespaceURI, 'http://www.w3.org/1999/xhtml');
        assert.equal(fo.childNodes[0].tagName, 'P');
    });

    it('blocks unsafe javascript: and vbscript: URLs in href/src/action/formaction', () => {
        const origWarn = console.warn;
        const warnings = [];
        console.warn = (msg) => warnings.push(msg);

        try {
            const a = element.create({
                tagName: 'a',
                attrs: {
                    href: '  \tJaVaScRiPt:alert(1)',
                    src: 'vbscript:msgbox(1)',
                    'data-safe': 'javascript:ok-in-data-attr'
                }
            });
            assert.equal(a.hasAttribute('href'), false);
            assert.equal(a.hasAttribute('src'), false);
            assert.equal(a.getAttribute('data-safe'), 'javascript:ok-in-data-attr');
            assert.equal(warnings.length, 2);

            element.patch(a, { attrs: { href: 'https://example.com' } });
            assert.equal(a.getAttribute('href'), 'https://example.com');

            // Patching an existing safe href to an unsafe URL removes the attribute
            element.patch(a, { attrs: { href: 'javascript:void(0)' } });
            assert.equal(a.hasAttribute('href'), false);

            // data:image URLs remain allowed
            const img = element.create({
                tagName: 'img',
                attrs: { src: 'data:image/png;base64,AAAA' }
            });
            assert.equal(img.getAttribute('src'), 'data:image/png;base64,AAAA');
        } finally {
            console.warn = origWarn;
        }
    });

    it('blocks inline event attrs, xlink:href/data/data:text/html, and props URL bypasses', () => {
        const origWarn = console.warn;
        const warnings = [];
        console.warn = (msg) => warnings.push(msg);

        try {
            const el = element.create({
                tagName: 'a',
                attrs: {
                    onclick: 'alert(1)',
                    OnError: 'alert(2)',
                    'xlink:href': 'javascript:alert(3)',
                    data: 'data:text/html,<script>alert(4)</script>',
                    href: 'data:application/xhtml+xml,<html/>'
                },
                props: {
                    href: 'javascript:alert(5)',
                    title: 'safe-title'
                }
            });

            assert.equal(el.hasAttribute('onclick'), false);
            assert.equal(el.hasAttribute('OnError'), false);
            assert.equal(el.hasAttribute('xlink:href'), false);
            assert.equal(el.hasAttribute('data'), false);
            assert.equal(el.hasAttribute('href'), false);
            assert.equal(el.href, undefined);
            assert.equal(el.title, 'safe-title');
            assert.equal(warnings.length, 6);
        } finally {
            console.warn = origWarn;
        }
    });

    it('preserves reused managed children during element.patch() while cleaning up removed siblings', () => {
        const logs = [];
        let clicks = 0;

        const kept = element.create({
            tagName: 'button',
            text: 'keep',
            event: { click: () => clicks++ }
        });
        component.onMount(kept, () => logs.push('mount:kept'));
        component.onDestroy(kept, () => logs.push('destroy:kept'));

        const removed = element.create({ tagName: 'span', text: 'drop' });
        component.onMount(removed, () => logs.push('mount:removed'));
        component.onDestroy(removed, () => logs.push('destroy:removed'));

        const host = element.create({ tagName: 'div', children: [kept, removed] });
        component.mount(host, document.body);
        assert.deepEqual(logs, ['mount:kept', 'mount:removed']);

        const added = element.create({ tagName: 'em', text: 'new' });
        component.onMount(added, () => logs.push('mount:added'));

        element.patch(host, { children: [added, kept] });

        assert.deepEqual(host.childNodes, [added, kept]);
        assert.deepEqual(logs, ['mount:kept', 'mount:removed', 'destroy:removed', 'mount:added']);

        kept.dispatchEvent({ type: 'click' });
        assert.equal(clicks, 1, 'Expected kept node event listener to survive patch');

        // null opt in patch is safely ignored
        assert.equal(element.patch(host, null), host);
        component.destroy(host);
    });

    it('supports h() hyperscript shorthand with options, nested children, and arrays', () => {
        const card = h(
            'div',
            { className: 'card', attrs: { 'data-id': 1 } },
            h('h2', 'Title'),
            [h('p', 'Line 1'), null, false, h('p', 'Line 2')],
            { tagName: 'span', text: 'Footer' }
        );

        assert.equal(card.tagName, 'DIV');
        assert.equal(card.getAttribute('class'), 'card');
        assert.equal(card.getAttribute('data-id'), '1');
        assert.equal(card.childNodes.length, 4);
        assert.equal(card.childNodes[0].textContent, 'Title');
        assert.equal(card.childNodes[1].textContent, 'Line 1');
        assert.equal(card.childNodes[2].textContent, 'Line 2');
        assert.equal(card.childNodes[3].textContent, 'Footer');

        // Merges opt.children with extra rest arguments
        const merged = h('ul', { children: [h('li', 'A')] }, h('li', 'B'));
        assert.equal(merged.childNodes.length, 2);
        assert.equal(merged.textContent, 'AB');

        // Plain child object with tagName as 2nd arg is treated as child, not options
        const wrapped = h('div', { tagName: 'em', text: 'nested' });
        assert.equal(wrapped.childNodes.length, 1);
        assert.equal(wrapped.childNodes[0].tagName, 'EM');
    });

    it('blocks srcdoc in both attrs and props and replaces event listeners with options on patch', () => {
        const origWarn = console.warn;
        const warnings = [];
        console.warn = (msg) => warnings.push(msg);

        try {
            const iframe = element.create({
                tagName: 'iframe',
                attrs: { srcdoc: '<script>alert(1)</script>' },
                props: { srcdoc: '<script>alert(2)</script>' }
            });
            assert.equal(iframe.hasAttribute('srcdoc'), false);
            assert.equal(iframe.srcdoc, undefined);
            assert.equal(warnings.length, 2);
        } finally {
            console.warn = origWarn;
        }

        let first = 0;
        let second = 0;
        let refSeen = null;
        const btn = element.create({
            tagName: 'button',
            attrs: { disabled: true, title: 'v1' },
            style: { color: 'red', '--bg': 'black' },
            event: { click: { handler: () => first++, options: { capture: true } } },
            ref: (el) => { refSeen = el; }
        });
        assert.equal(refSeen, btn);

        btn.dispatchEvent({ type: 'click' });
        assert.equal(first, 1);

        element.patch(btn, {
            attrs: { disabled: false, title: null },
            style: { color: null, '--bg': false },
            event: { click: () => second++ }
        });
        assert.equal(btn.hasAttribute('disabled'), false);
        assert.equal(btn.hasAttribute('title'), false);
        assert.equal(btn.style.color, '');
        assert.equal(btn.style.getPropertyValue('--bg'), '');

        btn.dispatchEvent({ type: 'click' });
        assert.equal(first, 1, 'Expected capture listener to be removed on patch');
        assert.equal(second, 1);
    });

    it('supports conditional className arrays/objects and shorthand attrs/props/on* events with XSS protection', () => {
        const origWarn = console.warn;
        const warnings = [];
        console.warn = (msg) => warnings.push(msg);

        let clicked = 0;
        let explicitClicked = 0;
        try {
            const box = h('div', {
                id: 'panel-1',
                className: ['card', false, null, ['nested', '  spaced  '], { active: true, hidden: false }]
            });
            assert.equal(box.getAttribute('id'), 'panel-1');
            assert.equal(box.getAttribute('class'), 'card nested spaced active');

            element.patch(box, { className: { active: false, closed: 1 } });
            assert.equal(box.getAttribute('class'), 'closed');

            const input = h('input', {
                type: 'checkbox',
                name: 'agree',
                checked: true,
                disabled: false,
                onClick: () => clicked++
            });
            assert.equal(input.getAttribute('type'), 'checkbox');
            assert.equal(input.getAttribute('name'), 'agree');
            assert.equal(input.checked, true);
            assert.equal(input.hasAttribute('disabled'), false);
            input.dispatchEvent({ type: 'click' });
            assert.equal(clicked, 1);

            // Explicit attrs/event take precedence over shorthand, and unsafe shorthand href is blocked
            const link = h('a', {
                href: 'javascript:alert(1)',
                title: 'short-title',
                attrs: { title: 'explicit-title' },
                onClick: () => clicked++,
                event: { click: () => explicitClicked++ }
            }, 'Go');
            assert.equal(link.hasAttribute('href'), false);
            assert.equal(link.getAttribute('title'), 'explicit-title');
            assert.equal(warnings.length, 1);

            link.dispatchEvent({ type: 'click' });
            assert.equal(clicked, 1, 'Explicit event.click should override shorthand onClick');
            assert.equal(explicitClicked, 1);

            // Undefined/null/false shorthand events do not mark nodes as managed or wipe listeners on patch
            const plainCell = h('td', { onDblClick: undefined, onClick: false }, 'cell');
            assert.equal(plainCell.hasAttribute('data-mw-managed'), false);

            const emptyEventEl = h('td', { event: { click: undefined } }, 'cell2');
            assert.equal(emptyEventEl.hasAttribute('data-mw-managed'), false);

            let liveClicks = 0;
            const liveBtn = h('button', { onClick: () => liveClicks++ }, 'ok');
            element.patch(liveBtn, { onDblClick: undefined, className: 'updated' });
            liveBtn.dispatchEvent({ type: 'click' });
            assert.equal(liveClicks, 1, 'Undefined shorthand on patch should not clear existing listeners');

            // Explicit empty event: {} on patch still clears previously attached option listeners
            element.patch(liveBtn, { event: {} });
            liveBtn.dispatchEvent({ type: 'click' });
            assert.equal(liveClicks, 1, 'Explicit event: {} on patch should clear listeners');
        } finally {
            console.warn = origWarn;
        }
    });
});

describe('mw.event — O(1) exact path, wildcard ordering, off({name}), re-entrancy', () => {
    beforeEach(() => {
        event.reset();
    });

    it('preserves registration order when exact and wildcard listeners are interleaved', () => {
        const log = [];
        event.on({ name: 'data:*', handler: () => log.push('wild-1') });
        event.on({ name: 'data:users', handler: () => log.push('exact-1') });
        event.on({ name: '*', handler: () => log.push('all-1') });
        event.on({ name: 'data:users', handler: () => log.push('exact-2') });

        event.emit('data:users', { ok: true });
        assert.deepEqual(log, ['wild-1', 'exact-1', 'all-1', 'exact-2']);
    });

    it('preserves registration order when multiple wildcard patterns match without any exact listener', () => {
        const log = [];
        event.on({ name: 'data:*', handler: () => log.push('data-1') });
        event.on({ name: '*', handler: () => log.push('all-1') });
        event.on({ name: 'data:*', handler: () => log.push('data-2') });
        event.on({ name: 'da*', handler: () => log.push('da-1') });

        event.emit('data:orders', { ok: true });
        assert.deepEqual(log, ['data-1', 'all-1', 'data-2', 'da-1']);
    });

    it('throws descriptive errors instead of TypeError when null is passed to on/once', () => {
        assert.throws(() => event.on(null), /mw\.event\.on needs a name/);
        assert.throws(() => event.once(null), /mw\.event\.once needs a handler function/);
    });

    it('supports off({ name }) without handler to remove all listeners for that event', () => {
        let calls = 0;
        event.on({ name: 'ping', handler: () => calls++ });
        event.on({ name: 'ping', handler: () => calls++ });
        event.on({ name: 'other', handler: () => calls++ });

        event.off({ name: 'ping' });
        event.emit('ping');
        assert.equal(calls, 0);

        event.emit('other');
        assert.equal(calls, 1);
    });

    it('skips listeners unsubscribed mid-emit (re-entrancy safety)', () => {
        const log = [];
        let offSecond;
        event.on({
            name: 'step',
            handler: () => {
                log.push('first');
                offSecond();
            }
        });
        offSecond = event.on({
            name: 'step',
            handler: () => log.push('second')
        });

        event.emit('step');
        assert.deepEqual(log, ['first']);
    });
});

describe('mw.component — Batch mounting via DocumentFragment & lifecycle', () => {
    beforeEach(() => {
        component.clear(document.body);
        event.reset();
    });

    it('render() mounts N items with a single parent.appendChild call and triggers all onMount hooks', () => {
        const mountedOrder = [];
        const destroyedOrder = [];

        component.define('row-item', (opt) => {
            const el = element.create({ tagName: 'li', text: opt.item });
            component.onMount(el, () => mountedOrder.push(opt.item));
            component.onDestroy(el, () => destroyedOrder.push(opt.item));
            return el;
        });

        const ul = element.create({ tagName: 'ul', parent: document.body });
        let appendCalls = 0;
        const origAppend = ul.appendChild.bind(ul);
        ul.appendChild = (node) => {
            appendCalls++;
            return origAppend(node);
        };

        const items = Array.from({ length: 25 }, (_, i) => `item-${i}`);
        const nodes = component.render(ul, items, 'row-item');

        assert.equal(nodes.length, 25);
        assert.equal(ul.childNodes.length, 25);
        assert.equal(appendCalls, 1, 'Expected single batch append via DocumentFragment');
        assert.deepEqual(mountedOrder, items);

        component.clear(ul);
        assert.equal(destroyedOrder.length, 25);
        assert.equal(ul.childNodes.length, 0);
    });

    it('replaceChildren() batches multiple nodes into a single append and fires onMount', () => {
        const container = element.create({ tagName: 'div', parent: document.body });
        let appendCalls = 0;
        const origAppend = container.appendChild.bind(container);
        container.appendChild = (node) => {
            appendCalls++;
            return origAppend(node);
        };

        const mounted = [];
        const a = element.create({ tagName: 'span', text: 'a' });
        const b = element.create({ tagName: 'span', text: 'b' });
        component.onMount(a, () => mounted.push('a'));
        component.onMount(b, () => mounted.push('b'));

        component.replaceChildren(container, [a, b]);
        assert.equal(appendCalls, 1);
        assert.deepEqual(mounted, ['a', 'b']);
    });

    it('replaceChildren() preserves reused existing children while cleaning up removed siblings', () => {
        const logs = [];
        let clicks = 0;

        const kept = h('button', { onClick: () => clicks++ }, 'keep');
        component.onMount(kept, () => logs.push('mount:kept'));
        component.onDestroy(kept, () => logs.push('destroy:kept'));

        const removed = h('span', 'drop');
        component.onMount(removed, () => logs.push('mount:removed'));
        component.onDestroy(removed, () => logs.push('destroy:removed'));

        const container = h('div');
        component.mount(container, document.body);
        component.replaceChildren(container, [kept, removed]);
        assert.deepEqual(logs, ['mount:kept', 'mount:removed']);

        const added = h('em', 'new');
        component.onMount(added, () => logs.push('mount:added'));

        component.replaceChildren(container, [added, kept]);
        assert.deepEqual(container.childNodes, [added, kept]);
        assert.deepEqual(logs, ['mount:kept', 'mount:removed', 'destroy:removed', 'mount:added']);

        kept.dispatchEvent({ type: 'click' });
        assert.equal(clicks, 1, 'Expected kept child listener to survive replaceChildren()');
    });

    it('swap() preserves a descendant newEl when replacing its ancestor oldEl', () => {
        const events = [];
        let clicks = 0;

        const child = element.create({
            tagName: 'button',
            text: 'inner',
            event: { click: () => clicks++ }
        });
        component.onDestroy(child, () => events.push('destroy:child'));

        const sibling = element.create({ tagName: 'span', text: 'bye' });
        component.onDestroy(sibling, () => events.push('destroy:sibling'));

        const wrapper = element.create({ tagName: 'div', children: [child, sibling] });
        component.onDestroy(wrapper, () => events.push('destroy:wrapper'));
        component.mount(wrapper, document.body);

        component.swap(wrapper, child);

        assert.equal(child.parentNode, document.body);
        assert.deepEqual(events, ['destroy:sibling', 'destroy:wrapper']);

        child.dispatchEvent({ type: 'click' });
        assert.equal(clicks, 1, 'Expected promoted descendant listener to remain active');
    });
});

describe('mw.data — Storage prefix, clear payload, query sorting, and security', () => {
    beforeEach(() => {
        localStorage.clear();
        event.reset();
        data.use(null);
        data.configure({ storagePrefix: 'mw:' });
    });

    it('isolates localStorage keys with configurable storagePrefix', async () => {
        localStorage.setItem('todos', 'external-app-value');

        await data.insert({ key: 'todos', data: { title: 'Buy milk' } });
        assert.equal(localStorage.getItem('todos'), 'external-app-value');
        assert.ok(localStorage.getItem('mw:todos'));

        await data.clear({ key: 'todos' });
        assert.equal(localStorage.getItem('todos'), 'external-app-value');
        assert.equal(localStorage.getItem('mw:todos'), null);

        data.configure({ storagePrefix: 'custom:' });
        assert.deepEqual(data.getConfig(), { storagePrefix: 'custom:' });
        await data.insert({ key: 'notes', data: { text: 'hello' } });
        assert.ok(localStorage.getItem('custom:notes'));
    });

    it('emits row: null on mw.data.clear() while returning true', async () => {
        const events = [];
        event.on({ name: 'data:tasks', handler: (payload) => events.push(payload) });

        await data.insert({ key: 'tasks', data: { title: 'A' } });
        const res = await data.clear({ key: 'tasks' });

        assert.equal(res, true);
        assert.equal(events.length, 2);
        assert.deepEqual(events[1], { action: 'clear', key: 'tasks', row: null });
    });

    it('sorts Korean/natural numeric strings and pushes null/undefined/NaN to the end', async () => {
        await data.insert({ key: 'items', data: { label: 'item10' } });
        await data.insert({ key: 'items', data: { label: null } });
        await data.insert({ key: 'items', data: { label: 'item2' } });
        await data.insert({ key: 'items', data: { label: 'item1' } });
        await data.insert({ key: 'items', data: { label: undefined } });

        const asc = await data.select({ key: 'items', query: { sort: 'label' } });
        assert.deepEqual(
            asc.map((r) => r.data.label),
            ['item1', 'item2', 'item10', null, undefined]
        );

        const desc = await data.select({ key: 'items', query: { sort: '-label' } });
        assert.deepEqual(
            desc.map((r) => r.data.label),
            ['item10', 'item2', 'item1', null, undefined]
        );
    });

    it('prevents prototype pollution and strips dangerous keys during partial update', async () => {
        const inserted = await data.insert({ key: 'users', data: { name: 'Alice' } });
        const malicious = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"bad":1},"prototype":{"bad":2},"role":"user"}');

        const updated = await data.update({ key: 'users', id: inserted.id, data: malicious });
        assert.equal(({}).polluted, undefined);
        assert.equal(Object.prototype.hasOwnProperty.call(updated.data, '__proto__'), false);
        assert.equal(Object.prototype.hasOwnProperty.call(updated.data, 'constructor'), false);
        assert.equal(Object.prototype.hasOwnProperty.call(updated.data, 'prototype'), false);
        assert.equal(updated.data.name, 'Alice');
        assert.equal(updated.data.role, 'user');
    });
});

describe('mw.data.bind — Form binding & file input reset', () => {
    it('resets <input type="file"> alongside other controls while respecting component boundaries', () => {
        const form = element.create({
            tagName: 'form',
            attrs: { 'data-mw-component': 'parent-form' },
            children: [
                { tagName: 'input', attrs: { name: 'title', type: 'text' }, value: 'Hello' },
                { tagName: 'input', attrs: { name: 'avatar', type: 'file' }, value: 'C:\\fakepath\\pic.png' },
                { tagName: 'input', attrs: { name: 'agree', type: 'checkbox' }, props: { checked: true } },
                {
                    tagName: 'div',
                    attrs: { 'data-mw-component': 'nested-child' },
                    children: [
                        { tagName: 'input', attrs: { name: 'childField', type: 'text' }, value: 'KeepMe' }
                    ]
                }
            ]
        });

        const before = data.bind.get(form);
        assert.equal(before.title, 'Hello');
        assert.equal(before.agree, true);
        assert.equal('childField' in before, false);

        data.bind.reset(form);

        const [titleEl, fileEl, checkEl, nestedDiv] = form.childNodes;
        const childInput = nestedDiv.childNodes[0];

        assert.equal(titleEl.value, '');
        assert.equal(fileEl.value, '', 'Expected <input type="file"> value to be cleared on reset');
        assert.equal(checkEl.checked, false);
        assert.equal(childInput.value, 'KeepMe', 'Expected nested component input to stay untouched');
    });

    it('supports set/get/reset for radio, select, select-multiple, data-mw-bind, ignored inputs, and custom binders', () => {
        const root = h('div',
            { tagName: 'input', attrs: { type: 'radio', name: 'plan' }, value: 'free' },
            { tagName: 'input', attrs: { type: 'radio', name: 'plan' }, value: 'pro' },
            {
                tagName: 'select',
                attrs: { name: 'country' },
                children: [
                    { tagName: 'option', value: 'kr', text: 'KR' },
                    { tagName: 'option', value: 'us', text: 'US' }
                ]
            },
            {
                tagName: 'select',
                attrs: { name: 'tags' },
                props: { multiple: true },
                children: [
                    { tagName: 'option', value: 'js', text: 'JS' },
                    { tagName: 'option', value: 'ts', text: 'TS' },
                    { tagName: 'option', value: 'ui', text: 'UI' }
                ]
            },
            { tagName: 'span', attrs: { 'data-mw-bind': 'summary' } },
            { tagName: 'input', attrs: { type: 'submit', name: 'ignoredBtn' }, value: 'Send' }
        );

        data.bind.set(root, {
            plan: 'pro',
            country: 'us',
            tags: ['js', 'ui'],
            summary: 'Ready'
        });

        const vals = data.bind.get(root);
        assert.deepEqual(vals, {
            plan: 'pro',
            country: 'us',
            tags: ['js', 'ui'],
            summary: 'Ready'
        });
        assert.equal('ignoredBtn' in vals, false);

        // Per-call custom binder override
        const customVal = data.bind.get(root, {
            binder: { get: () => ({ custom: true }) }
        });
        assert.deepEqual(customVal, { custom: true });

        // Global custom binder partial override + restore
        data.bind.use({ get: () => ({ globalCustom: 1 }) });
        assert.deepEqual(data.bind.get(root), { globalCustom: 1 });
        data.bind.use(null);

        data.bind.reset(root);
        const afterReset = data.bind.get(root);
        assert.equal('plan' in afterReset, false);
        assert.equal(afterReset.country, 'kr');
        assert.deepEqual(afterReset.tags, []);
        assert.equal(afterReset.summary, '');
    });
});

describe('mw.event — once, owner auto-cleanup, and listener error isolation', () => {
    beforeEach(() => {
        event.reset();
        component.clear(document.body);
    });

    it('once() fires once and supports off() with original handler before firing', () => {
        let count = 0;
        const fn = () => count++;

        event.once({ name: 'boot', handler: fn });
        event.off({ name: 'boot', handler: fn });
        event.emit('boot');
        assert.equal(count, 0);

        event.once({ name: 'boot', handler: fn });
        event.emit('boot');
        event.emit('boot');
        assert.equal(count, 1);
    });

    it('auto-unsubscribes listeners bound to an owner node on destroy() and isolates listener errors', () => {
        const owner = h('div', 'owner');
        component.mount(owner, document.body);

        const log = [];
        event.on({ name: 'tick', owner, handler: () => log.push('owner') });
        event.on({ name: 'tick', handler: () => { throw new Error('boom'); } });
        event.on({ name: 'tick', handler: () => log.push('after-error') });

        const origError = console.error;
        const errors = [];
        console.error = (...args) => errors.push(args);
        try {
            event.emit('tick');
            assert.deepEqual(log, ['owner', 'after-error']);
            assert.equal(errors.length, 1);

            component.destroy(owner);
            log.length = 0;
            event.emit('tick');
            assert.deepEqual(log, ['after-error']);
        } finally {
            console.error = origError;
        }
    });
});

describe('mw.component — Deferred mount, bottom-up destroy, undefine/reset', () => {
    beforeEach(() => {
        component.clear(document.body);
        component.reset();
        event.reset();
    });

    it('defers onMount until connected and runs onDestroy bottom-up for nested components', () => {
        const log = [];
        component.define('child-box', () => {
            const el = h('span', 'child');
            component.onMount(el, () => log.push('mount:child'));
            component.onDestroy(el, () => log.push('destroy:child'));
            return el;
        });
        component.define('parent-box', () => {
            const el = h('div');
            component.onMount(el, () => log.push('mount:parent'));
            component.onDestroy(el, () => log.push('destroy:parent'));
            component.create({ name: 'child-box', parent: el });
            return el;
        });

        const detachedRoot = component.create({ name: 'parent-box' });
        assert.deepEqual(log, [], 'Detached parent must not trigger onMount early');

        component.mount(detachedRoot, document.body);
        assert.deepEqual(log, ['mount:parent', 'mount:child']);

        component.destroy(detachedRoot);
        assert.deepEqual(log, ['mount:parent', 'mount:child', 'destroy:child', 'destroy:parent']);

        component.undefine('child-box');
        assert.equal(component.get('child-box'), undefined);
        assert.equal(typeof component.get('parent-box'), 'function');

        component.reset();
        assert.equal(component.get('parent-box'), undefined);
    });

    it('render() renders empty state (with lifecycle) when items is empty and hides empty prop from item factories', () => {
        const log = [];
        let seenEmptyProp = false;

        component.define('list-row', (opt) => {
            if ('empty' in opt) seenEmptyProp = true;
            return h('li', opt.item);
        });

        const ul = h('ul');
        component.mount(ul, document.body);

        const emptyResult = component.render(ul, [], 'list-row', {
            empty: () => {
                const el = h('li', { className: 'empty' }, 'Nothing here');
                component.onMount(el, () => log.push('mount:empty'));
                component.onDestroy(el, () => log.push('destroy:empty'));
                return el;
            }
        });

        assert.deepEqual(emptyResult, []);
        assert.equal(ul.childNodes.length, 1);
        assert.equal(ul.childNodes[0].textContent, 'Nothing here');
        assert.deepEqual(log, ['mount:empty']);

        // Rendering real items cleans up empty state and does not leak extra.empty
        const items = component.render(ul, ['A', 'B'], 'list-row', {
            empty: () => { throw new Error('Should not be called when non-empty'); }
        });
        assert.equal(items.length, 2);
        assert.equal(seenEmptyProp, false);
        assert.deepEqual(log, ['mount:empty', 'destroy:empty']);
    });
});

describe('mw.data — Queries, adapters, interceptors, corrupt backup, and memory fallback', () => {
    beforeEach(() => {
        localStorage.clear();
        event.reset();
        data.use(null);
        data.use('remote', null);
        data.clearInterceptors();
        data.configure({ storagePrefix: 'mw:' });
    });

    it('supports where (object/fn), offset/limit, select by id, replace update, silent, and null on missing id', async () => {
        const events = [];
        event.on({ name: 'data:books', handler: (p) => events.push(p) });

        const a = await data.insert({ key: 'books', data: { title: 'A', tag: 'js', price: 10 } });
        const b = await data.insert({ key: 'books', data: { title: 'B', tag: 'js', price: 30 } });
        const c = await data.insert({ key: 'books', data: { title: 'C', tag: 'py', price: 20 } });

        assert.equal((await data.select({ key: 'books', id: b.id })).data.title, 'B');
        assert.equal(await data.select({ key: 'books', id: 999 }), null);

        const byObj = await data.select({ key: 'books', query: { where: { tag: 'js' }, sort: '-price' } });
        assert.deepEqual(byObj.map((r) => r.data.title), ['B', 'A']);

        const byFn = await data.select({
            key: 'books',
            query: { where: (row) => row.data.price >= 20, sort: 'price', offset: 1, limit: 1 }
        });
        assert.deepEqual(byFn.map((r) => r.data.title), ['B']);

        const replaced = await data.update({ key: 'books', id: a.id, data: { title: 'A2' }, replace: true });
        assert.deepEqual(replaced.data, { title: 'A2' });

        // Missing ID returns null and does not emit event
        const beforeEvents = events.length;
        assert.equal(await data.update({ key: 'books', id: 999, data: { title: 'X' } }), null);
        assert.equal(await data.delete({ key: 'books', id: 999 }), null);
        assert.equal(events.length, beforeEvents);

        // silent: true suppresses data:* event
        await data.delete({ key: 'books', id: c.id, silent: true });
        assert.equal(events.length, beforeEvents);
    });

    it('supports custom default/per-key adapters with partial fallback and interceptors', async () => {
        const trace = [];
        const off1 = data.intercept(async (ctx, next) => {
            trace.push(`before-1:${ctx.action}:${ctx.key}`);
            const res = await next();
            trace.push(`after-1:${ctx.action}:${ctx.key}`);
            return res;
        });
        data.intercept(async (ctx, next) => {
            trace.push(`before-2:${ctx.action}`);
            if (ctx.action === 'insert' && ctx.opt.data) {
                ctx.opt = { ...ctx.opt, data: { ...ctx.opt.data, tagged: true } };
            }
            const res = await next();
            trace.push(`after-2:${ctx.action}`);
            return res;
        });

        const inserted = await data.insert({ key: 'logs', data: { msg: 'hi' } });
        assert.equal(inserted.data.tagged, true);
        assert.deepEqual(trace, [
            'before-1:insert:logs',
            'before-2:insert',
            'after-2:insert',
            'after-1:insert:logs'
        ]);

        off1();
        data.clearInterceptors();

        // Per-key partial adapter overrides select while insert falls back to builtinAdapter
        data.use('remote', {
            select: () => [{ id: 'r1', data: { from: 'remote-adapter' } }]
        });
        const remoteRows = await data.select({ key: 'remote' });
        assert.equal(remoteRows[0].data.from, 'remote-adapter');
        const insertedLocal = await data.insert({ key: 'remote', data: { from: 'builtin-fallback' } });
        assert.equal(insertedLocal.id, 1);

        // Calling next() twice inside an interceptor throws and emits error:data
        const dataErrors = [];
        event.on({ name: 'error:data', handler: (e) => dataErrors.push(e) });
        data.intercept(async (_ctx, next) => {
            await next();
            return next();
        });
        await assert.rejects(() => data.select({ key: 'logs' }), /next\(\) called multiple times/);
        assert.equal(dataErrors.length, 1);
    });

    it('backs up corrupt JSON and falls back to in-memory storage when localStorage throws', async () => {
        localStorage.setItem('mw:broken', '{not-json');
        const errEvents = [];
        event.on({ name: 'error:data', handler: (e) => errEvents.push(e) });

        await assert.rejects(() => data.select({ key: 'broken' }), /not valid JSON/);
        assert.equal(localStorage.getItem('mw:broken:corrupt'), '{not-json');
        assert.equal(errEvents.length, 1);

        // Simulate blocked localStorage using an isolated instance
        const origStorage = globalThis.localStorage;
        const origWarn = console.warn;
        const warnings = [];
        console.warn = (msg) => warnings.push(msg);
        globalThis.localStorage = {
            setItem() { throw new Error('SecurityError'); },
            getItem() { throw new Error('SecurityError'); },
            removeItem() { throw new Error('SecurityError'); }
        };

        try {
            const memInstance = createInstance();
            const row = await memInstance.data.insert({ key: 'mem', data: { ok: true } });
            assert.equal(row.id, 1);
            const rows = await memInstance.data.select({ key: 'mem' });
            assert.equal(rows.length, 1);
            assert.equal(rows[0].data.ok, true);
            assert.equal(warnings.length, 1);
        } finally {
            globalThis.localStorage = origStorage;
            console.warn = origWarn;
        }
    });

    it('count() counts total/filtered records, runs interceptors, and falls back to custom adapter select()', async () => {
        await data.insert({ key: 'tickets', data: { status: 'open', title: 'T1' } });
        await data.insert({ key: 'tickets', data: { status: 'closed', title: 'T2' } });
        await data.insert({ key: 'tickets', data: { status: 'open', title: 'T3' } });

        assert.equal(await data.count({ key: 'tickets' }), 3);
        assert.equal(await data.count({ key: 'tickets', query: { where: { status: 'open' }, offset: 1, limit: 1 } }), 2);
        assert.equal(await data.count({ key: 'tickets', query: { where: (r) => r.data.title === 'T2' } }), 1);

        // Interceptors observe action: 'count'
        const actions = [];
        data.intercept(async (ctx, next) => {
            actions.push(ctx.action);
            return next();
        });
        assert.equal(await data.count({ key: 'tickets' }), 3);
        assert.deepEqual(actions, ['count']);
        data.clearInterceptors();

        // Custom adapter with only select() falls back automatically
        data.use('remote-count', {
            select: ({ query }) => {
                const all = [{ id: 1, data: { ok: true } }, { id: 2, data: { ok: false } }];
                return query && query.where ? all.filter((r) => r.data.ok === query.where.ok) : all;
            }
        });
        assert.equal(await data.count({ key: 'remote-count' }), 2);
        assert.equal(await data.count({ key: 'remote-count', query: { where: { ok: true } } }), 1);

        // Custom adapter with explicit count() uses it directly
        data.use('remote-count', { count: () => 42 });
        assert.equal(await data.count({ key: 'remote-count' }), 42);
        data.use('remote-count', null);
    });

    it('keeps ctx.key and ctx.opt.key synchronized as a single source of truth in interceptors', async () => {
        const emitted = [];
        event.on({ name: 'data:*', handler: (payload) => emitted.push(payload.key) });

        // Rewriting ctx.key updates ctx.opt.key for storage & events without mutating caller opt
        const off1 = data.intercept((ctx, next) => {
            if (ctx.key === 'legacy') ctx.key = 'v2_items';
            return next();
        });
        const callerOpt = { key: 'legacy', data: { name: 'A' } };
        await data.insert(callerOpt);
        off1();
        assert.equal(callerOpt.key, 'legacy', 'Caller option object should not be mutated');
        assert.equal(localStorage.getItem('mw:legacy'), null);
        assert.equal((await data.select({ key: 'v2_items' })).length, 1);
        assert.equal((await data.select({ key: 'legacy' })).length, 0);
        assert.deepEqual(emitted, ['v2_items']);

        // Rewriting ctx.opt with a new key updates ctx.key and routes consistently
        const off2 = data.intercept((ctx, next) => {
            if (ctx.opt.key === 'alias') {
                ctx.opt = { ...ctx.opt, key: 'canonical' };
            }
            assert.equal(ctx.key, 'canonical');
            return next();
        });
        await data.insert({ key: 'alias', data: { name: 'B' } });
        off2();
        assert.equal(localStorage.getItem('mw:alias'), null);
        assert.equal((await data.select({ key: 'canonical' })).length, 1);
        assert.deepEqual(emitted, ['v2_items', 'canonical']);
    });

    it('treats QuotaExceededError on non-empty localStorage as available (allowing reads/deletes), but falls back when empty', async () => {
        const origStorage = globalThis.localStorage;
        const origWarn = console.warn;
        const warnings = [];
        console.warn = (msg) => warnings.push(msg);

        try {
            // Case 1: localStorage is full (length > 0) — probe setItem fails with QuotaExceededError
            const fullMap = new Map([['mw:existing', JSON.stringify({ seq: 1, rows: [{ id: 1, data: { text: 'saved' } }] })]]);
            globalThis.localStorage = {
                get length() { return fullMap.size; },
                getItem(k) { return fullMap.has(k) ? fullMap.get(k) : null; },
                setItem() {
                    const err = new Error('Quota exceeded');
                    err.name = 'QuotaExceededError';
                    throw err;
                },
                removeItem(k) { fullMap.delete(k); }
            };

            const fullInst = createInstance();
            const rows = await fullInst.data.select({ key: 'existing' });
            assert.equal(rows.length, 1);
            assert.equal(rows[0].data.text, 'saved');
            assert.equal(warnings.length, 0, 'Should not fall back to memory when existing localStorage is full');

            await fullInst.data.clear({ key: 'existing' });
            assert.equal(fullMap.has('mw:existing'), false);

            // Case 2: empty storage throwing QuotaExceededError (e.g. legacy private mode) still falls back to memory
            globalThis.localStorage = {
                length: 0,
                getItem() { return null; },
                setItem() {
                    const err = new Error('Quota exceeded');
                    err.name = 'QuotaExceededError';
                    throw err;
                },
                removeItem() {}
            };

            const privInst = createInstance();
            const inserted = await privInst.data.insert({ key: 'notes', data: { ok: true } });
            assert.equal(inserted.id, 1);
            assert.equal((await privInst.data.select({ key: 'notes' })).length, 1);
            assert.equal(warnings.length, 1);
        } finally {
            globalThis.localStorage = origStorage;
            console.warn = origWarn;
        }
    });
});

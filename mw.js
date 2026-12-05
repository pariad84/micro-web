/**
 * mw.js v1.0.0 (Micro Web) — Ultra-simple, zero-dependency Vanilla JS UI core
 * 4 core modules: mw.element, mw.component, mw.event, mw.data + mw.use()
 */

(function(global) {
    'use strict';

    const VERSION = '1.0.0';
    const isCommonJS = typeof module !== 'undefined' && module.exports;

    if (!isCommonJS && global.mw && global.mw.version) {
        return;
    }

    // =========================================================================
    // Shared constants and stateless helpers
    // =========================================================================

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const MANAGED_SELECTOR = '[data-mw-managed]';
    const hasOwn = Object.prototype.hasOwnProperty;

    const UNITLESS = Object.assign(Object.create(null), {
        opacity: 1, zIndex: 1, flex: 1, flexGrow: 1, flexShrink: 1,
        order: 1, fontWeight: 1, lineHeight: 1, zoom: 1,
        aspectRatio: 1, scale: 1, columnCount: 1, gridColumn: 1, gridRow: 1,
        fillOpacity: 1, strokeOpacity: 1, strokeMiterlimit: 1
    });

    const URL_ATTRS = Object.assign(Object.create(null), {
        href: 1, src: 1, action: 1, formaction: 1, 'xlink:href': 1, data: 1
    });

    const DOM_PROPS = Object.assign(Object.create(null), {
        checked: 1, selected: 1, multiple: 1, indeterminate: 1
    });

    const RESERVED_KEYS = Object.assign(Object.create(null), {
        tag: 1, class: 1, classToggle: 1, style: 1, text: 1,
        children: 1, value: 1, delegate: 1, ref: 1
    });

    const INLINE_EVENT_RE = /^on[a-z]/i;
    const HANDLER_KEY_RE = /^on([A-Z][A-Za-z0-9]*)$/;
    const DELEGATE_KEY_RE = /^\s*([^\s]+)\s+(.+)$/;
    const BIND_SELECTOR = '[data-mw-bind], input[name], select[name], textarea[name]';
    const IGNORED_INPUT_TYPES = Object.assign(Object.create(null), {
        button: 1, submit: 1, reset: 1, image: 1
    });

    function isPlainObject(val) {
        return val !== null && typeof val === 'object' && !Array.isArray(val);
    }

    function isDomNode(val) {
        return typeof Node !== 'undefined' && val instanceof Node;
    }

    function setOwnProp(obj, key, value) {
        Object.defineProperty(obj, key, {
            value: value,
            writable: true,
            enumerable: true,
            configurable: true
        });
    }

    function normalizeClass(val, out) {
        if (!out) {
            if (typeof val === 'string') return val;
            if (!val) return '';
            const tokens = [];
            normalizeClass(val, tokens);
            return tokens.join(' ');
        }
        if (!val) return;
        if (typeof val === 'string') {
            const trimmed = val.trim();
            if (trimmed) out.push(trimmed);
            return;
        }
        if (Array.isArray(val)) {
            for (let i = 0; i < val.length; i++) normalizeClass(val[i], out);
            return;
        }
        if (isPlainObject(val)) {
            const keys = Object.keys(val);
            for (let i = 0; i < keys.length; i++) {
                if (val[keys[i]]) {
                    const trimmed = keys[i].trim();
                    if (trimmed) out.push(trimmed);
                }
            }
        }
    }

    function applyClassToggle(el, map) {
        if (!isPlainObject(map)) return;
        const current = (el.getAttribute && el.getAttribute('class')) || '';
        const tokens = new Set(current.trim() ? current.trim().split(/\s+/) : []);
        const keys = Object.keys(map);
        for (let i = 0; i < keys.length; i++) {
            const rawKey = keys[i].trim();
            if (!rawKey) continue;
            const active = Boolean(map[keys[i]]);
            const parts = rawKey.split(/\s+/);
            for (let j = 0; j < parts.length; j++) {
                if (active) tokens.add(parts[j]);
                else tokens.delete(parts[j]);
            }
        }
        const next = Array.from(tokens).join(' ');
        if (next || (el.hasAttribute && el.hasAttribute('class'))) {
            el.setAttribute('class', next);
        }
    }

    function isUnsafeUrl(value) {
        const normalized = String(value).replace(/[\u0000-\u001F\u007F\s]+/g, '').toLowerCase();
        return normalized.indexOf('javascript:') === 0
            || normalized.indexOf('vbscript:') === 0
            || normalized.indexOf('data:text/html') === 0
            || normalized.indexOf('data:application/xhtml+xml') === 0;
    }

    function applyAttr(el, key, value, isUpdate) {
        if (value === null || value === undefined) {
            if (isUpdate) el.removeAttribute(key);
            return;
        }
        const lowerKey = key.toLowerCase();
        if (INLINE_EVENT_RE.test(lowerKey)) {
            console.warn('[mw.element] blocked inline event attribute "' + key + '" (use onClick/onInput instead)');
            if (isUpdate) el.removeAttribute(key);
            return;
        }
        if (lowerKey === 'srcdoc') {
            console.warn('[mw.element] blocked unsafe "srcdoc" attribute');
            if (isUpdate) el.removeAttribute(key);
            return;
        }
        if (typeof value === 'boolean') {
            if (lowerKey.indexOf('aria-') === 0) {
                el.setAttribute(key, String(value));
            } else if (value) {
                el.setAttribute(key, '');
            } else if (isUpdate) {
                el.removeAttribute(key);
            }
            return;
        }
        if (URL_ATTRS[lowerKey] && isUnsafeUrl(value)) {
            console.warn('[mw.element] blocked unsafe URL in "' + key + '"');
            if (isUpdate) el.removeAttribute(key);
            return;
        }
        el.setAttribute(key, String(value));
    }

    function applyStyles(el, style, isUpdate) {
        if (!isPlainObject(style)) return;
        for (const [key, value] of Object.entries(style)) {
            if (value === false || value === null || value === undefined) {
                if (isUpdate) {
                    if (key.indexOf('-') !== -1) el.style.removeProperty(key);
                    else el.style[key] = '';
                }
                continue;
            }
            if (key.indexOf('-') !== -1) {
                el.style.setProperty(key, String(value));
            } else {
                el.style[key] = (typeof value === 'number' && value !== 0 && !UNITLESS[key])
                    ? value + 'px' : value;
            }
        }
    }

    // --- DOM <-> Data binding ---

    function collectDataControls(root) {
        const entries = [];
        const checkboxCounts = Object.create(null);
        if (!root || !root.querySelectorAll) return { entries: entries, checkboxCounts: checkboxCounts };
        const nodes = root.querySelectorAll(BIND_SELECTOR);
        for (let i = 0; i < nodes.length; i++) {
            const el = nodes[i];
            if (el.tagName === 'INPUT' && IGNORED_INPUT_TYPES[el.type]) continue;
            const key = el.getAttribute('data-mw-bind') || el.getAttribute('name');
            if (!key) continue;
            const tag = el.tagName;
            const kind = tag === 'INPUT'
                ? (el.type === 'checkbox' || el.type === 'radio' || el.type === 'file' ? el.type : 'form')
                : (tag === 'SELECT' ? (el.multiple ? 'select-multiple' : 'select') : (tag === 'TEXTAREA' ? 'form' : 'text'));
            entries.push([el, key, kind]);
            if (kind === 'checkbox') checkboxCounts[key] = (checkboxCounts[key] || 0) + 1;
        }
        return { entries: entries, checkboxCounts: checkboxCounts };
    }

    const dataBinder = {
        get: function(opt) {
            const target = opt && opt.target;
            const coerce = Boolean(opt && opt.coerce);
            const result = {};
            const { entries, checkboxCounts } = collectDataControls(target);
            for (let i = 0; i < entries.length; i++) {
                const [el, key, kind] = entries[i];
                if (kind === 'checkbox') {
                    if (checkboxCounts[key] > 1) {
                        if (!hasOwn.call(result, key)) setOwnProp(result, key, []);
                        if (el.checked) result[key].push(el.value);
                    } else {
                        setOwnProp(result, key, el.checked);
                    }
                } else if (kind === 'radio') {
                    if (el.checked) setOwnProp(result, key, el.value);
                } else if (kind === 'file') {
                    setOwnProp(result, key, el.files);
                } else if (kind === 'select-multiple') {
                    setOwnProp(result, key, Array.from(el.selectedOptions).map(function(o) { return o.value; }));
                } else if (kind === 'select' || kind === 'form') {
                    let val = el.value;
                    if (coerce && el.tagName === 'INPUT' && (el.type === 'number' || el.type === 'range')) {
                        if (val === '') val = null;
                        else {
                            const num = Number(val);
                            if (Number.isFinite(num)) val = num;
                        }
                    }
                    setOwnProp(result, key, val);
                } else {
                    setOwnProp(result, key, el.textContent);
                }
            }
            return result;
        },

        set: function(opt) {
            const target = opt && opt.target;
            const values = opt && opt.values;
            if (!values) return target;
            const { entries, checkboxCounts } = collectDataControls(target);
            for (let i = 0; i < entries.length; i++) {
                const [el, key, kind] = entries[i];
                if (!hasOwn.call(values, key) || values[key] === undefined) continue;
                const val = values[key];
                if (kind === 'checkbox') {
                    if (checkboxCounts[key] > 1) {
                        const arr = Array.isArray(val) ? val.map(String) : [];
                        el.checked = arr.indexOf(String(el.value)) !== -1;
                    } else {
                        el.checked = Boolean(val);
                    }
                } else if (kind === 'radio') {
                    el.checked = (val !== null && String(el.value) === String(val));
                } else if (kind === 'file') {
                    continue;
                } else if (kind === 'select-multiple') {
                    const arr = Array.isArray(val) ? val.map(String) : [];
                    Array.from(el.options).forEach(function(o) { o.selected = arr.indexOf(o.value) !== -1; });
                } else if (kind === 'select' || kind === 'form') {
                    el.value = (val === null) ? '' : String(val);
                } else {
                    el.textContent = (val === null) ? '' : String(val);
                }
            }
            return target;
        },

        reset: function(opt) {
            const target = opt && opt.target;
            const entries = collectDataControls(target).entries;
            for (let i = 0; i < entries.length; i++) {
                const [el, , kind] = entries[i];
                if (kind === 'checkbox' || kind === 'radio') el.checked = false;
                else if (kind === 'file') el.value = '';
                else if (kind === 'select-multiple') Array.from(el.options).forEach(function(o) { o.selected = false; });
                else if (kind === 'select') el.value = (el.options && el.options.length > 0) ? el.options[0].value : '';
                else if (kind === 'form') el.value = '';
                else el.textContent = '';
            }
            return target;
        }
    };

    // =========================================================================
    // Per-instance factory
    // =========================================================================

    function createInstance() {
        const mw = {};
        const metaMap = new WeakMap();

        function ensureMeta(el) {
            let meta = metaMap.get(el);
            if (!meta) {
                meta = { cleanups: [] };
                metaMap.set(el, meta);
                if (el.setAttribute) {
                    el.setAttribute('data-mw-managed', '');
                }
            }
            return meta;
        }

        function cleanupEl(el) {
            const meta = el && metaMap.get(el);
            if (!meta) return;
            metaMap.delete(el);
            const list = meta.cleanups.slice();
            for (let i = 0; i < list.length; i++) {
                try {
                    list[i](el);
                } catch (err) {
                    console.error('[mw] cleanup error:', err);
                }
            }
        }

        function cleanupSubtree(target) {
            if (!target) return;
            if (typeof target.querySelectorAll === 'function') {
                const children = target.querySelectorAll(MANAGED_SELECTOR);
                for (let i = children.length - 1; i >= 0; i--) cleanupEl(children[i]);
            }
            cleanupEl(target);
        }

        function collectRetained(parent, list, set) {
            if (!Array.isArray(list)) return;
            for (let i = 0; i < list.length; i++) {
                const item = list[i];
                if (Array.isArray(item)) {
                    collectRetained(parent, item, set);
                } else if (isDomNode(item) && item !== parent
                    && typeof parent.contains === 'function' && parent.contains(item)) {
                    set.add(item);
                }
            }
        }

        function clearUnretained(parent, retained) {
            const meta = parent && metaMap.get(parent);
            if (meta && meta.keyedNodes) meta.keyedNodes.clear();
            if (retained.size === 0) {
                mw.component.clear({ target: parent });
                return;
            }
            if (typeof parent.querySelectorAll === 'function') {
                const children = parent.querySelectorAll(MANAGED_SELECTOR);
                for (let i = children.length - 1; i >= 0; i--) {
                    let keep = false;
                    for (const kept of retained) {
                        if (kept === children[i] || (typeof kept.contains === 'function' && kept.contains(children[i]))) {
                            keep = true;
                            break;
                        }
                    }
                    if (!keep) cleanupEl(children[i]);
                }
            }
            while (parent.firstChild) parent.removeChild(parent.firstChild);
        }

        function appendChildOf(el, child) {
            if (child === null || child === undefined || child === false || child === true) return;
            if (Array.isArray(child)) {
                for (let i = 0; i < child.length; i++) appendChildOf(el, child[i]);
            } else if (isDomNode(child)) {
                el.appendChild(child);
            } else if (typeof child === 'string' || typeof child === 'number') {
                el.appendChild(document.createTextNode(String(child)));
            }
        }

        function applyEventEntries(el, entries) {
            let hasAdditions = false;
            for (let i = 0; i < entries.length; i++) {
                if (entries[i][1]) { hasAdditions = true; break; }
            }
            const existing = metaMap.get(el);
            if (!hasAdditions) {
                if (existing && existing.eventOffs) {
                    for (let i = 0; i < entries.length; i++) {
                        const type = entries[i][0];
                        const prevOff = existing.eventOffs.get(type);
                        if (prevOff) {
                            prevOff();
                            existing.eventOffs.delete(type);
                        }
                    }
                }
                return;
            }

            const meta = ensureMeta(el);
            if (!meta.eventOffs) {
                meta.eventOffs = new Map();
                meta.cleanups.push(function() {
                    meta.eventOffs.forEach(function(off) { off(); });
                    meta.eventOffs.clear();
                });
            }
            for (let i = 0; i < entries.length; i++) {
                const [type, listener, options] = entries[i];
                const prevOff = meta.eventOffs.get(type);
                if (prevOff) {
                    prevOff();
                    meta.eventOffs.delete(type);
                }
                if (listener) {
                    el.addEventListener(type, listener, options);
                    meta.eventOffs.set(type, function() {
                        el.removeEventListener(type, listener, options);
                    });
                }
            }
        }

        function applyDelegates(el, map, isUpdate) {
            const valid = [];
            for (const [key, spec] of Object.entries(map)) {
                const parsed = DELEGATE_KEY_RE.exec(key);
                if (!parsed) continue;
                const handler = typeof spec === 'function' ? spec : spec && spec.handler;
                const options = typeof spec === 'function' ? undefined : spec && spec.options;
                if (typeof handler !== 'function') continue;
                const selector = parsed[2].trim();
                const listener = function(e) {
                    const origin = e && e.target;
                    const start = origin && typeof origin.closest === 'function'
                        ? origin
                        : (origin && origin.parentNode && typeof origin.parentNode.closest === 'function'
                            ? origin.parentNode : null);
                    if (!start) return;
                    const matched = start.closest(selector);
                    if (matched && (matched === el || (typeof el.contains === 'function' && el.contains(matched)))) {
                        handler.call(matched, e, matched);
                    }
                };
                valid.push([parsed[1], listener, options]);
            }

            if (valid.length === 0) {
                if (isUpdate) {
                    const existing = metaMap.get(el);
                    if (existing && existing.delegateOffs) {
                        existing.delegateOffs.forEach(function(f) { f(); });
                        existing.delegateOffs = [];
                    }
                }
                return;
            }

            const meta = ensureMeta(el);
            if (!meta.delegateOffs) {
                meta.delegateOffs = [];
                meta.cleanups.push(function() {
                    meta.delegateOffs.forEach(function(f) { f(); });
                    meta.delegateOffs = [];
                });
            }
            if (isUpdate) {
                meta.delegateOffs.forEach(function(f) { f(); });
                meta.delegateOffs = [];
            }
            for (let i = 0; i < valid.length; i++) {
                const [type, listener, options] = valid[i];
                el.addEventListener(type, listener, options);
                meta.delegateOffs.push(function() {
                    el.removeEventListener(type, listener, options);
                });
            }
        }

        function applyProps(el, props, isUpdate) {
            if (!props) return;

            const hasChildren = hasOwn.call(props, 'children') && props.children !== undefined;
            if (isUpdate && (hasChildren || props.text !== undefined)) {
                const retained = new Set();
                if (hasChildren) {
                    collectRetained(el, Array.isArray(props.children) ? props.children : [props.children], retained);
                }
                clearUnretained(el, retained);
            }

            if (props.class !== undefined) el.setAttribute('class', normalizeClass(props.class));
            if (props.classToggle) applyClassToggle(el, props.classToggle);
            if (props.style) applyStyles(el, props.style, isUpdate);

            const eventEntries = [];
            const keys = Object.keys(props);
            for (let i = 0; i < keys.length; i++) {
                const k = keys[i];
                if (RESERVED_KEYS[k]) continue;
                const val = props[k];
                if (DOM_PROPS[k]) {
                    el[k] = val;
                    continue;
                }
                if (k.charCodeAt(0) === 111 && k.charCodeAt(1) === 110) {
                    const match = HANDLER_KEY_RE.exec(k);
                    if (match) {
                        const evName = match[1].toLowerCase();
                        const handler = typeof val === 'function' ? val : (val && val.handler);
                        const options = typeof val === 'function' ? undefined : (val && val.options);
                        eventEntries.push([evName, typeof handler === 'function' ? handler : null, options]);
                        continue;
                    }
                }
                applyAttr(el, k, val, isUpdate);
            }

            if (props.text !== undefined && props.text !== null && props.text !== false) {
                el.textContent = String(props.text);
            }
            if (hasChildren) {
                const frag = document.createDocumentFragment();
                appendChildOf(frag, props.children);
                if (frag.firstChild) el.appendChild(frag);
            }
            if (props.value !== undefined) {
                el.value = props.value === null ? '' : props.value;
            }
            if (eventEntries.length > 0) {
                applyEventEntries(el, eventEntries);
            }
            if (props.delegate) {
                applyDelegates(el, props.delegate, isUpdate);
            }
            if (typeof props.ref === 'function') {
                props.ref(el);
            }
        }

        function buildNode(spec, forceSvg) {
            if (!isPlainObject(spec) || typeof spec.tag !== 'string' || spec.tag === '') {
                throw new Error('mw.element: "tag" must be a non-empty string');
            }
            const ns = forceSvg || spec.tag === 'svg' ? SVG_NS : null;
            const el = ns ? document.createElementNS(ns, spec.tag) : document.createElement(spec.tag);
            applyProps(el, spec, false);
            return el;
        }

        function replaceContent(parent, content) {
            const list = Array.isArray(content) ? content : [content];
            const retained = new Set();
            collectRetained(parent, list, retained);
            clearUnretained(parent, retained);

            const frag = document.createDocumentFragment();
            appendChildOf(frag, list);
            if (frag.firstChild) parent.appendChild(frag);
            return parent;
        }

        // =====================================================================
        // 1. mw.element — Create HTML & SVG elements
        // =====================================================================

        mw.element = {
            h: function(spec) {
                return buildNode(spec, false);
            },
            svg: function(spec) {
                return buildNode(spec, true);
            }
        };

        // =====================================================================
        // 2. mw.component — Render, clear, destroy
        // =====================================================================

        mw.component = {
            render: function(opt) {
                if (!isPlainObject(opt)) return undefined;
                const target = opt.target;

                if (hasOwn.call(opt, 'items') && opt.items !== undefined) {
                    if (!target) return [];

                    const list = opt.items || [];
                    const createFn = opt.create;
                    if (typeof createFn !== 'function') {
                        throw new Error('mw.component.render needs a "create" function');
                    }
                    const updateFn = typeof opt.update === 'function' ? opt.update : null;

                    if (list.length === 0) {
                        mw.component.clear({ target: target });
                        if (opt.empty !== undefined && opt.empty !== null && opt.empty !== false) {
                            const emptyContent = typeof opt.empty === 'function' ? opt.empty() : opt.empty;
                            replaceContent(target, emptyContent);
                        }
                        return [];
                    }

                    const keySpec = (typeof opt.key === 'function' || typeof opt.key === 'string') ? opt.key : null;

                    if (keySpec) {
                        const parentMeta = ensureMeta(target);
                        const prevMap = parentMeta.keyedNodes;
                        const oldMap = new Map();
                        if (prevMap) {
                            prevMap.forEach(function(node, k) {
                                if (node && node.parentNode === target) {
                                    oldMap.set(k, node);
                                }
                            });
                        }

                        const nextMap = new Map();
                        const keptSet = new Set();
                        const ordered = [];
                        let warned = false;

                        for (let i = 0; i < list.length; i++) {
                            const item = list[i];
                            const rawKey = typeof keySpec === 'function'
                                ? keySpec(item, i)
                                : (item != null ? item[keySpec] : i);
                            const k = String(rawKey);
                            const existing = oldMap.get(k);

                            if (existing && !nextMap.has(k)) {
                                oldMap.delete(k);
                                nextMap.set(k, existing);
                                keptSet.add(existing);
                                if (updateFn) {
                                    try { updateFn(existing, item, i); }
                                    catch (err) { console.error('[mw.component] error in update:', err); }
                                } else if (!warned) {
                                    warned = true;
                                    console.warn('[mw.component] keyed render() reused node without an update hook');
                                }
                                ordered.push(existing);
                            } else {
                                const el = createFn(item, i);
                                if (!isDomNode(el)) {
                                    throw new Error('mw.component.render: "create" must return a DOM Node');
                                }
                                if (!nextMap.has(k)) nextMap.set(k, el);
                                keptSet.add(el);
                                ordered.push(el);
                            }
                        }

                        const existingChildren = target.childNodes ? Array.prototype.slice.call(target.childNodes) : [];
                        for (let i = existingChildren.length - 1; i >= 0; i--) {
                            const child = existingChildren[i];
                            if (!keptSet.has(child)) {
                                cleanupSubtree(child);
                                if (child.parentNode === target) target.removeChild(child);
                            }
                        }

                        let refNode = null;
                        for (let i = ordered.length - 1; i >= 0; i--) {
                            const node = ordered[i];
                            if (node.parentNode !== target || node.nextSibling !== refNode) {
                                target.insertBefore(node, refNode);
                            }
                            refNode = node;
                        }

                        parentMeta.keyedNodes = nextMap;
                        return ordered;
                    }

                    mw.component.clear({ target: target });
                    const frag = document.createDocumentFragment();
                    const created = [];
                    for (let i = 0; i < list.length; i++) {
                        const el = createFn(list[i], i);
                        if (!isDomNode(el)) {
                            throw new Error('mw.component.render: "create" must return a DOM Node');
                        }
                        frag.appendChild(el);
                        created.push(el);
                    }
                    if (frag.firstChild) target.appendChild(frag);
                    return created;
                }

                if (!target) return target;
                if (hasOwn.call(opt, 'props') && isPlainObject(opt.props)) {
                    applyProps(target, opt.props, true);
                    return target;
                }
                const content = opt.content;
                if (content === null || content === undefined || content === false) {
                    mw.component.clear({ target: target });
                    return target;
                }
                if (typeof content === 'string' || typeof content === 'number') {
                    applyProps(target, { text: content }, true);
                    return target;
                }
                return replaceContent(target, content);
            },

            clear: function(opt) {
                const target = opt && opt.target;
                if (!target) return;
                const meta = metaMap.get(target);
                if (meta && meta.keyedNodes) meta.keyedNodes.clear();
                if (typeof target.querySelectorAll === 'function') {
                    const children = target.querySelectorAll(MANAGED_SELECTOR);
                    for (let i = children.length - 1; i >= 0; i--) cleanupEl(children[i]);
                }
                while (target.firstChild) target.removeChild(target.firstChild);
            },

            destroy: function(opt) {
                const target = opt && opt.target;
                if (!target) return;
                cleanupSubtree(target);
                if (target.parentNode) target.parentNode.removeChild(target);
            }
        };

        // =====================================================================
        // 3. mw.event — Lightweight event bus with wildcards & owner cleanup
        // =====================================================================

        const exactHandlers = new Map();
        const wildcardHandlers = new Map();
        let listenerSeq = 0;

        function getStore(name) {
            return name.charAt(name.length - 1) === '*' ? wildcardHandlers : exactHandlers;
        }

        mw.event = {
            on: function(opt) {
                const name = opt && opt.name;
                const handler = opt && opt.handler;
                const owner = opt && opt.owner;
                if (typeof name !== 'string' || name === '') {
                    throw new Error('mw.event.on needs an event "name"');
                }
                if (typeof handler !== 'function') {
                    throw new Error('mw.event.on needs a "handler" function');
                }

                const store = getStore(name);
                if (!store.has(name)) store.set(name, []);

                const entry = { handler: handler, detachOwner: null, active: true, seq: ++listenerSeq };
                store.get(name).push(entry);

                let ownerMeta = isDomNode(owner) ? ensureMeta(owner) : null;
                const detachOwner = function() {
                    if (!ownerMeta) return;
                    const idx = ownerMeta.cleanups.indexOf(off);
                    if (idx !== -1) ownerMeta.cleanups.splice(idx, 1);
                    ownerMeta = null;
                };
                const off = function() {
                    entry.active = false;
                    const list = store.get(name);
                    if (list) {
                        const idx = list.indexOf(entry);
                        if (idx !== -1) list.splice(idx, 1);
                        if (list.length === 0) store.delete(name);
                    }
                    detachOwner();
                };

                if (ownerMeta) ownerMeta.cleanups.push(off);
                entry.detachOwner = detachOwner;
                return off;
            },

            off: function(opt) {
                const name = opt && opt.name;
                const handler = opt && opt.handler;
                if (typeof name !== 'string' || name === '') return;
                const store = getStore(name);
                const list = store.get(name);
                if (!list) return;

                if (handler === undefined) {
                    for (let i = 0; i < list.length; i++) {
                        list[i].active = false;
                        if (list[i].detachOwner) list[i].detachOwner();
                    }
                    store.delete(name);
                    return;
                }

                const rest = [];
                for (let i = 0; i < list.length; i++) {
                    const entry = list[i];
                    if (entry.handler === handler) {
                        entry.active = false;
                        if (entry.detachOwner) entry.detachOwner();
                    } else {
                        rest.push(entry);
                    }
                }
                if (rest.length === 0) store.delete(name);
                else store.set(name, rest);
            },

            emit: function(opt) {
                const name = opt && opt.name;
                const payload = opt && opt.payload;
                if (typeof name !== 'string' || name === '') return;
                const exactList = exactHandlers.get(name);
                const hasExact = Boolean(exactList && exactList.length > 0);
                const targets = hasExact ? exactList.slice() : [];
                let buckets = hasExact ? 1 : 0;

                if (wildcardHandlers.size > 0) {
                    wildcardHandlers.forEach(function(list, pattern) {
                        const prefix = pattern.slice(0, -1);
                        if (name.indexOf(prefix) === 0 && list.length > 0) {
                            buckets++;
                            for (let i = 0; i < list.length; i++) targets.push(list[i]);
                        }
                    });
                    if (buckets > 1) {
                        targets.sort(function(a, b) { return a.seq - b.seq; });
                    }
                }

                for (let i = 0; i < targets.length; i++) {
                    const entry = targets[i];
                    if (!entry.active) continue;
                    try {
                        entry.handler(payload, name);
                    } catch (err) {
                        console.error('[mw.event] error in listener for "' + name + '":', err);
                    }
                }
            }
        };

        // =====================================================================
        // 4. mw.data — DOM <-> Data binding (get, set, reset)
        // =====================================================================

        mw.data = dataBinder;

        // =====================================================================
        // 5. Plugin hook & instance metadata
        // =====================================================================

        mw.use = function(opt) {
            const plugin = opt && opt.plugin;
            if (typeof plugin !== 'function') {
                throw new Error('mw.use needs a "plugin" function');
            }
            plugin({ mw: mw, options: opt.options });
            return mw;
        };

        mw.version = VERSION;
        mw.createInstance = createInstance;
        return mw;
    }

    const defaultInstance = createInstance();

    if (isCommonJS) {
        module.exports = defaultInstance;
    } else {
        const target = global.mw = global.mw || {};
        Object.assign(target, defaultInstance);
    }
})(typeof globalThis !== 'undefined' ? globalThis : window);

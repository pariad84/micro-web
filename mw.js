/**
 * mw.js v0.5.0 (Micro Web) — Zero-dependency micro UI & CRUD interface library
 * Core modules: mw.element, mw.event, mw.component, mw.state, mw.data (Built-in localStorage + Memory Fallback)
 */

/**
 * @typedef {string|false|null|undefined|Array<ClassNameInput>|Object.<string, *>} ClassNameInput
 */

/**
 * @typedef {Object} ElementOptions
 * @property {string} [tagName] - HTML/SVG tag name to create (required for create)
 * @property {string} [namespace] - Namespace URI (auto-assigned for <svg> and inherited by children)
 * @property {ClassNameInput} [className] - Element class string, conditional array, or { className: truthy } map
 * @property {Object.<string, *>} [classToggle] - Partial class toggle map ({ active: true, hidden: false }); preserves existing classes on patch
 * @property {Object.<string, string|number|boolean|null|undefined>} [attrs] - HTML/SVG attributes (boolean false/null omitted or removed on patch; aria-* booleans kept as strings; blocks javascript:/vbscript:/data:text/html in URL attrs, inline on* handlers, and srcdoc)
 * @property {Object.<string, string|number|boolean|null|undefined>} [dataset] - Data attributes map (camelCase keys convert to data-* kebab-case; false/null/undefined omitted or removed on patch)
 * @property {Object.<string, string|number|null|undefined|false>} [style] - Inline styles ('--x' and kebab-case use setProperty; false/null removed on patch; numeric camelCase values get 'px' unless unitless)
 * @property {Object.<string, *>} [props] - Arbitrary DOM properties (checked, disabled, htmlFor, innerHTML, etc.). Note: innerHTML is not escaped and skips child cleanup/onDestroy — use only with trusted static markup
 * @property {string|number|boolean|null} [text] - textContent value (clears managed children on patch; null/false clears text)
 * @property {string|number|null} [value] - Form control value (applied after children are appended)
 * @property {Object.<string, EventListener|{handler: EventListener, options: (boolean|AddEventListenerOptions)}|null|false|undefined>} [event] - Event listener map (replaces all previously attached option listeners on patch; shorthand on* props like onClick/onInput update or remove only their own event type)
 * @property {Object.<string, function(Event, Element): void|{handler: function(Event, Element): void, options: (boolean|AddEventListenerOptions)}|null|false|undefined>} [delegate] - Delegated event map keyed by '<event> <selector>' (e.g. 'click button.del')
 * @property {Array<Node|ElementOptions|string|number|Array|false|null|undefined>} [children] - Child nodes/descriptors (nested arrays allowed; on patch, unretained children are cleaned up and newly added children fire onMount if connected)
 * @property {function(HTMLElement|SVGElement): void} [ref] - Callback receiving the created/patched element
 * @property {Node} [parent] - Parent node to append to (plain appendChild; use mw.component.mount to trigger onMount)
 */

/**
 * @typedef {Object} EventSubscribeOptions
 * @property {string} name - Event name (trailing '*' acts as prefix wildcard e.g. 'data:*', '*' matches all)
 * @property {function(*, string): void} handler - Listener callback (payload, actual event name)
 * @property {Node} [owner] - Owner DOM node for automatic unsubscribe on destroy/clear (not cleaned up if removed outside mw.component)
 */

/**
 * @typedef {Object} QueryOptions
 * @property {Object|function(Object): boolean} [where] - Exact field-match object or row predicate function
 * @property {string|{field: string, dir: ('asc'|'desc')}} [sort] - 'field' | '-field' | {field, dir} (empty values sort last; strings use numeric collation)
 * @property {number} [offset]
 * @property {number} [limit]
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * @typedef {Object} DataOptions
 * @property {string} key - Data resource key (required, non-empty string)
 * @property {string|number} [id] - Target record ID
 * @property {Array<string|number>} [ids] - Target record IDs for deleteMany
 * @property {*} [data] - Record payload to insert or update (or array of payloads for insertMany)
 * @property {Array<*>} [items] - Batch payloads/specs for insertMany or updateMany
 * @property {boolean} [replace] - Replace entire data object instead of shallow merge on update
 * @property {boolean} [silent] - Suppress 'data:<key>' event on success (failures still emit 'error:data')
 * @property {QueryOptions} [query] - Query options for select/count/paginate
 */

/**
 * @typedef {Object} DataConfig
 * @property {string} [storagePrefix] - Built-in localStorage/memoryStore key prefix (default 'mw:', set '' for unprefixed keys)
 */

/**
 * @typedef {Object} DataAdapter
 * @property {function(DataOptions): (Promise<*>|*)} [select] - Query records
 * @property {function(DataOptions): (Promise<number>|number)} [count] - Count records matching optional query.where
 * @property {function(DataOptions): (Promise<*>|*)} [paginate] - Single-pass pagination returning { rows, total, page, pageSize, totalPages }
 * @property {function(DataOptions): (Promise<*>|*)} [insert] - Create a record
 * @property {function(DataOptions): (Promise<Array<*>>|Array<*>)} [insertMany] - Create multiple records in one batch
 * @property {function(DataOptions): (Promise<*>|*)} [update] - Update a record (return null if not found to suppress event)
 * @property {function(DataOptions): (Promise<Array<*>>|Array<*>)} [updateMany] - Update multiple records in one batch
 * @property {function(DataOptions): (Promise<*>|*)} [delete] - Delete a record (return null if not found to suppress event)
 * @property {function(DataOptions): (Promise<Array<*>>|Array<*>)} [deleteMany] - Delete multiple records in one batch
 * @property {function(DataOptions): (Promise<*>|*)} [clear] - Clear all records for a key
 */

/**
 * @typedef {Object} DataBinder
 * @property {function(HTMLElement, *=): *} [get] - Extract bound values from a container (single checkbox returns boolean; multiple checkboxes with the same name return an array of checked values)
 * @property {function(HTMLElement, *, *=): HTMLElement} [set] - Populate bound elements inside a container
 * @property {function(HTMLElement, *=): HTMLElement} [reset] - Reset bound elements inside a container
 */

(function(global) {
    'use strict';

    const VERSION = '0.5.0';
    const isCommonJS = typeof module !== 'undefined' && module.exports;

    // Guard against duplicate browser <script> loads while avoiding global pollution in CJS/ESM
    if (!isCommonJS && global.mw && global.mw.version) {
        return;
    }

    // =========================================================================
    // Shared constants and stateless helpers (shared across instances)
    // =========================================================================

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const MANAGED_SELECTOR = '[data-mw-component], [data-mw-managed]';
    const hasOwn = Object.prototype.hasOwnProperty;
    const FORBIDDEN_MERGE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
    const numericCollator = (typeof Intl !== 'undefined' && typeof Intl.Collator === 'function')
        ? new Intl.Collator(undefined, { numeric: true })
        : null;

    function isPlainObject(val) {
        return val !== null && typeof val === 'object' && !Array.isArray(val);
    }

    function isDomNode(val) {
        return typeof Node !== 'undefined' && val instanceof Node;
    }

    function isElementOptionsArg(val) {
        return isPlainObject(val) && !isDomNode(val) && !hasOwn.call(val, 'tagName');
    }

    function appendClassTokens(val, out) {
        if (!val) return;
        if (typeof val === 'string') {
            const trimmed = val.trim();
            if (trimmed) out.push(trimmed);
            return;
        }
        if (Array.isArray(val)) {
            for (let i = 0; i < val.length; i++) {
                appendClassTokens(val[i], out);
            }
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

    function normalizeClassName(val) {
        if (typeof val === 'string') return val;
        if (!val) return '';
        const out = [];
        appendClassTokens(val, out);
        return out.join(' ');
    }

    function compareStrings(a, b) {
        return numericCollator
            ? numericCollator.compare(a, b)
            : a.localeCompare(b, undefined, { numeric: true });
    }

    function setOwnProp(obj, key, value) {
        Object.defineProperty(obj, key, {
            value: value,
            writable: true,
            enumerable: true,
            configurable: true
        });
    }

    function copySafeProps(target, src) {
        const keys = Object.keys(src);
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            if (FORBIDDEN_MERGE_KEYS.has(k)) continue;
            setOwnProp(target, k, src[k]);
        }
    }

    function safeMerge(base, patch) {
        const merged = {};
        copySafeProps(merged, base);
        copySafeProps(merged, patch);
        return merged;
    }

    // --- Element shared constants & stateless helpers ---

    const UNITLESS = Object.assign(Object.create(null), {
        opacity: 1, zIndex: 1, flex: 1, flexGrow: 1, flexShrink: 1,
        order: 1, fontWeight: 1, lineHeight: 1, zoom: 1,
        aspectRatio: 1, scale: 1, columnCount: 1, gridColumn: 1, gridRow: 1,
        fillOpacity: 1, strokeOpacity: 1, strokeMiterlimit: 1
    });

    const URL_ATTRS = Object.assign(Object.create(null), {
        href: 1, src: 1, action: 1, formaction: 1, 'xlink:href': 1, data: 1
    });

    const INLINE_EVENT_ATTR_RE = /^on[a-z]/i;
    const SHORTHAND_EVENT_RE = /^on([A-Z][A-Za-z0-9]*)$/;
    const DELEGATE_KEY_RE = /^\s*([^\s]+)\s+(.+)$/;
    const CAMEL_CASE_RE = /[A-Z]/g;
    const SHORTHAND_ATTRS = Object.assign(Object.create(null), {
        id: 1, name: 1, type: 1, placeholder: 1, href: 1, src: 1, action: 1,
        formaction: 1, target: 1, rel: 1, title: 1, alt: 1, role: 1, for: 1,
        disabled: 1, required: 1, readonly: 1, hidden: 1, autofocus: 1, draggable: 1,
        tabindex: 1, maxlength: 1, minlength: 1, pattern: 1, accept: 1, download: 1,
        width: 1, height: 1, min: 1, max: 1, step: 1, rows: 1, cols: 1,
        colspan: 1, rowspan: 1, autocomplete: 1
    });
    const SHORTHAND_PROPS = Object.assign(Object.create(null), {
        checked: 1, selected: 1, multiple: 1, indeterminate: 1
    });

    function toDataAttr(key) {
        return 'data-' + key.replace(CAMEL_CASE_RE, function(ch) { return '-' + ch.toLowerCase(); });
    }

    function applyDataset(el, dataset, isPatch) {
        for (const [key, value] of Object.entries(dataset)) {
            const attrName = toDataAttr(key);
            if (value === null || value === undefined || value === false) {
                if (isPatch) el.removeAttribute(attrName);
                continue;
            }
            el.setAttribute(attrName, String(value));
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

    function applyAttrs(el, attrs, isPatch) {
        for (const [key, value] of Object.entries(attrs)) {
            if (value === null || value === undefined) {
                if (isPatch) el.removeAttribute(key);
                continue;
            }
            const lowerKey = key.toLowerCase();
            if (INLINE_EVENT_ATTR_RE.test(lowerKey)) {
                console.warn('[mw.element] blocked inline event attribute "' + key + '" (use opt.event instead)');
                if (isPatch) el.removeAttribute(key);
                continue;
            }
            if (lowerKey === 'srcdoc') {
                console.warn('[mw.element] blocked unsafe "srcdoc" attribute');
                if (isPatch) el.removeAttribute(key);
                continue;
            }
            if (typeof value === 'boolean') {
                if (lowerKey.indexOf('aria-') === 0) {
                    el.setAttribute(key, String(value));
                } else if (value) {
                    el.setAttribute(key, '');
                } else if (isPatch) {
                    el.removeAttribute(key);
                }
                continue;
            }
            if (URL_ATTRS[lowerKey] && isUnsafeUrl(value)) {
                console.warn('[mw.element] blocked unsafe URL in "' + key + '"');
                if (isPatch) el.removeAttribute(key);
                continue;
            }
            el.setAttribute(key, String(value));
        }
    }

    function applyStyles(el, style, isPatch) {
        for (const [key, value] of Object.entries(style)) {
            if (value === false || value === null || value === undefined) {
                if (isPatch) {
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

    function getChildNamespace(el, ns) {
        if (ns !== SVG_NS) return ns;
        const tag = el && typeof el.tagName === 'string' ? el.tagName.toLowerCase() : '';
        return tag === 'foreignobject' ? null : SVG_NS;
    }

    function isWildcardPattern(name) {
        return name.charAt(name.length - 1) === '*';
    }

    function normalizeEventArgs(optOrName, handler, ownerOrOpt) {
        if (typeof optOrName === 'string') {
            const owner = isDomNode(ownerOrOpt)
                ? ownerOrOpt
                : (isPlainObject(ownerOrOpt) ? ownerOrOpt.owner : undefined);
            return { name: optOrName, handler: handler, owner: owner };
        }
        return optOrName || {};
    }

    function toQueryOpt(key, arg) {
        if (arg === undefined || arg === null) return { key: key };
        if (isPlainObject(arg)) {
            if (hasOwn.call(arg, 'query') || hasOwn.call(arg, 'id')) {
                return Object.assign({}, arg, { key: key });
            }
            return { key: key, query: arg };
        }
        return { key: key };
    }

    // --- Data & Binder shared constants & stateless helpers ---

    const BIND_SELECTOR = '[data-mw-bind], input[name], select[name], textarea[name]';
    const IGNORED_INPUT_TYPES = Object.assign(Object.create(null), {
        button: 1, submit: 1, reset: 1, image: 1
    });

    function isQuotaExceededError(error) {
        if (!error) return false;
        return error.name === 'QuotaExceededError'
            || error.name === 'NS_ERROR_DOM_QUOTA_REACHED'
            || error.code === 22
            || error.code === 1014;
    }

    function hasId(value) {
        return value !== undefined && value !== null;
    }

    function sameId(a, b) {
        return hasId(a) && hasId(b) && String(a) === String(b);
    }

    function maxId(rows) {
        return rows.reduce(function(max, row) {
            const id = row && Number(row.id);
            return Number.isFinite(id) ? Math.max(max, id) : max;
        }, 0);
    }

    function getField(row, field) {
        if (!row || typeof row !== 'object') return undefined;
        if (field === 'id') return row.id;
        if (isPlainObject(row.data) && hasOwn.call(row.data, field)) {
            return row.data[field];
        }
        return field !== 'data' && hasOwn.call(row, field) ? row[field] : undefined;
    }

    function isEmptySortValue(v) {
        return v === undefined || v === null || (typeof v === 'number' && Number.isNaN(v));
    }

    function compareSortValues(a, b) {
        if (typeof a === 'number' && typeof b === 'number') {
            return a < b ? -1 : (a > b ? 1 : 0);
        }
        if (typeof a === 'boolean' && typeof b === 'boolean') {
            return (a ? 1 : 0) - (b ? 1 : 0);
        }
        if (a instanceof Date && b instanceof Date) {
            return a.getTime() - b.getTime();
        }
        if (typeof a === 'string' && typeof b === 'string') {
            return compareStrings(a, b);
        }
        return compareStrings(String(a), String(b));
    }

    function applyQuery(rows, query) {
        let out = rows;
        const where = query.where;
        if (typeof where === 'function') {
            out = out.filter(where);
        } else if (isPlainObject(where)) {
            const fields = Object.keys(where);
            out = out.filter(function(row) {
                return fields.every(function(field) { return getField(row, field) === where[field]; });
            });
        }

        let sort = query.sort;
        if (sort) {
            if (typeof sort === 'string') {
                sort = sort.charAt(0) === '-'
                    ? { field: sort.slice(1), dir: 'desc' }
                    : { field: sort, dir: 'asc' };
            }
            const sign = sort.dir === 'desc' ? -1 : 1;
            out = out.slice().sort(function(x, y) {
                const a = getField(x, sort.field);
                const b = getField(y, sort.field);
                const an = isEmptySortValue(a);
                const bn = isEmptySortValue(b);
                if (an || bn) return an && bn ? 0 : (an ? 1 : -1);
                return sign * compareSortValues(a, b);
            });
        }

        if (query.offset !== undefined || query.limit !== undefined) {
            const start = Math.max(0, Number(query.offset) || 0);
            const end = query.limit === undefined
                ? undefined
                : start + Math.max(0, Number(query.limit) || 0);
            out = out.slice(start, end);
        }
        return out;
    }

    function paginateRows(rows, query) {
        const q = query || {};
        const filtered = q.where ? applyQuery(rows, { where: q.where }) : rows;
        const total = filtered.length;
        const sorted = q.sort ? applyQuery(filtered, { sort: q.sort }) : filtered;

        const pageSize = Math.max(1, Number(q.pageSize !== undefined ? q.pageSize : q.limit) || 20);
        const totalPages = Math.max(1, Math.ceil(total / pageSize));
        let page;
        let start;
        if (q.page !== undefined) {
            page = Math.min(totalPages, Math.max(1, Math.floor(Number(q.page) || 1)));
            start = (page - 1) * pageSize;
        } else if (q.offset !== undefined) {
            start = Math.max(0, Number(q.offset) || 0);
            page = Math.min(totalPages, Math.floor(start / pageSize) + 1);
        } else {
            page = 1;
            start = 0;
        }
        return {
            rows: sorted.slice(start, start + pageSize),
            total: total,
            page: page,
            pageSize: pageSize,
            totalPages: totalPages
        };
    }

    function applyRowUpdate(row, nextData, replace) {
        if (!replace && isPlainObject(row.data) && isPlainObject(nextData)) {
            row.data = safeMerge(row.data, nextData);
        } else {
            row.data = nextData;
        }
    }

    function getBindKey(el) {
        return el.getAttribute('data-mw-bind') || el.getAttribute('name');
    }

    function isIgnoredInput(el) {
        return el.tagName === 'INPUT' && Boolean(IGNORED_INPUT_TYPES[el.type]);
    }

    /** Check whether `el` belongs directly to `root` (false if inside a nested component) */
    function ownsNode(root, el) {
        const owner = el.closest('[data-mw-component]');
        return !owner || owner === root || !root.contains(owner);
    }

    function getControlKind(el) {
        const tag = el.tagName;
        if (tag === 'INPUT') {
            if (el.type === 'checkbox') return 'checkbox';
            if (el.type === 'radio') return 'radio';
            if (el.type === 'file') return 'file';
            return 'form';
        }
        if (tag === 'SELECT') return el.multiple ? 'select-multiple' : 'select';
        if (tag === 'TEXTAREA') return 'form';
        return 'text';
    }

    function forEachBoundNode(root, fn) {
        if (!root || !root.querySelectorAll) return;
        const nodes = root.querySelectorAll(BIND_SELECTOR);
        for (let i = 0; i < nodes.length; i++) {
            const el = nodes[i];
            if (!ownsNode(root, el) || isIgnoredInput(el)) continue;
            const key = getBindKey(el);
            if (!key) continue;
            fn(el, key, getControlKind(el));
        }
    }

    function collectBoundNodes(root) {
        const entries = [];
        const checkboxCounts = Object.create(null);
        forEachBoundNode(root, function(el, key, kind) {
            entries.push([el, key, kind]);
            if (kind === 'checkbox') {
                checkboxCounts[key] = (checkboxCounts[key] || 0) + 1;
            }
        });
        return { entries: entries, checkboxCounts: checkboxCounts };
    }

    const defaultBinder = {
        get: function(root, opt) {
            const coerce = Boolean(opt && opt.coerce);
            const result = {};
            const collected = collectBoundNodes(root);
            const entries = collected.entries;
            const checkboxCounts = collected.checkboxCounts;
            for (let i = 0; i < entries.length; i++) {
                const el = entries[i][0];
                const key = entries[i][1];
                const kind = entries[i][2];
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

        set: function(root, values) {
            if (!values) return root;
            const collected = collectBoundNodes(root);
            const entries = collected.entries;
            const checkboxCounts = collected.checkboxCounts;
            for (let i = 0; i < entries.length; i++) {
                const el = entries[i][0];
                const key = entries[i][1];
                const kind = entries[i][2];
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
                    continue; // File inputs cannot be set programmatically for security reasons
                } else if (kind === 'select-multiple') {
                    const arr = Array.isArray(val) ? val.map(String) : [];
                    Array.from(el.options).forEach(function(o) { o.selected = arr.indexOf(o.value) !== -1; });
                } else if (kind === 'select' || kind === 'form') {
                    el.value = (val === null) ? '' : String(val);
                } else {
                    el.textContent = (val === null) ? '' : String(val);
                }
            }
            return root;
        },

        reset: function(root) {
            forEachBoundNode(root, function(el, _key, kind) {
                if (kind === 'checkbox' || kind === 'radio') el.checked = false;
                else if (kind === 'file') el.value = '';
                else if (kind === 'select-multiple') Array.from(el.options).forEach(function(o) { o.selected = false; });
                else if (kind === 'select') el.value = (el.options && el.options.length > 0) ? el.options[0].value : '';
                else if (kind === 'form') el.value = '';
                else el.textContent = '';
            });
            return root;
        }
    };

    function createInstance() {
    // =========================================================================
    // Per-instance lifecycle metadata and namespace
    // =========================================================================

    const mw = {};
    const metaMap = new WeakMap();

    function ensureMeta(el) {
        let meta = metaMap.get(el);
        if (!meta) {
            meta = { cleanups: [], mountHooks: [], destroyHooks: [], mounted: false };
            metaMap.set(el, meta);
            if (el.setAttribute) {
                el.setAttribute('data-mw-managed', '');
            }
        }
        return meta;
    }

    function safeCall(fn, el, label) {
        try {
            fn(el);
        } catch (error) {
            console.error('[mw.component] error in ' + label + ':', error);
        }
    }

    function triggerMount(el) {
        const meta = el && metaMap.get(el);
        if (!meta || meta.mounted) return;
        meta.mounted = true;
        meta.mountHooks.slice().forEach(function(fn) { safeCall(fn, el, 'onMount'); });
    }

    function flushMounts(parent, targets) {
        if (!parent || !parent.isConnected) return;
        for (let i = 0; i < targets.length; i++) {
            triggerMount(targets[i]);
        }
    }

    function clearKeyedNodes(parent) {
        const parentMeta = parent && metaMap.get(parent);
        if (parentMeta && parentMeta.keyedNodes) {
            parentMeta.keyedNodes.clear();
        }
    }

    function attachOwnerCleanup(owner, off) {
        let ownerMeta = isDomNode(owner) ? ensureMeta(owner) : null;
        if (ownerMeta) {
            ownerMeta.cleanups.push(off);
        }
        return function() {
            if (!ownerMeta) return;
            const cIdx = ownerMeta.cleanups.indexOf(off);
            if (cIdx !== -1) ownerMeta.cleanups.splice(cIdx, 1);
            ownerMeta = null;
        };
    }

    function collectMountTargets(node, out) {
        const list = out || [];
        if (!node) return list;
        if (metaMap.has(node)) {
            list.push(node);
        }
        if (typeof node.querySelectorAll === 'function') {
            const children = node.querySelectorAll(MANAGED_SELECTOR);
            for (let i = 0; i < children.length; i++) {
                list.push(children[i]);
            }
        }
        return list;
    }

    function cleanupEl(el) {
        const meta = el && metaMap.get(el);
        if (!meta) return;
        metaMap.delete(el);

        meta.cleanups.slice().forEach(function(fn) { safeCall(fn, el, 'cleanup'); });
        meta.destroyHooks.slice().forEach(function(fn) { safeCall(fn, el, 'onDestroy'); });
    }

    function cleanupSubtree(target) {
        if (!target) return;
        if (typeof target.querySelectorAll === 'function') {
            const children = target.querySelectorAll(MANAGED_SELECTOR);
            for (let i = children.length - 1; i >= 0; i--) {
                cleanupEl(children[i]);
            }
        }
        cleanupEl(target);
    }

    // =========================================================================
    // 1. mw.element — DOM creation and patching primitives
    // =========================================================================

    function bindListenerList(el, metaProp, entries, isPatch) {
        if (entries.length === 0) {
            if (isPatch) {
                const existing = metaMap.get(el);
                if (existing && existing[metaProp]) {
                    existing[metaProp].forEach(function(f) { f(); });
                    existing[metaProp] = [];
                }
            }
            return;
        }

        const meta = ensureMeta(el);
        if (!meta[metaProp]) {
            meta[metaProp] = [];
            meta.cleanups.push(function() {
                meta[metaProp].forEach(function(f) { f(); });
                meta[metaProp] = [];
            });
        }
        if (isPatch) {
            meta[metaProp].forEach(function(f) { f(); });
            meta[metaProp] = [];
        }
        for (let i = 0; i < entries.length; i++) {
            const type = entries[i][0];
            const listener = entries[i][1];
            const options = entries[i][2];
            el.addEventListener(type, listener, options);
            meta[metaProp].push(function() {
                el.removeEventListener(type, listener, options);
            });
        }
    }

    function applyEvents(el, eventMap, replaceAll) {
        const entries = [];
        let hasAdditions = false;
        for (const [type, spec] of Object.entries(eventMap)) {
            const handler = typeof spec === 'function' ? spec : spec && spec.handler;
            const options = typeof spec === 'function' ? undefined : spec && spec.options;
            if (typeof handler === 'function') {
                entries.push([type, handler, options]);
                hasAdditions = true;
            } else {
                entries.push([type, null, undefined]);
            }
        }

        const existing = metaMap.get(el);
        if (replaceAll && existing && existing.eventOffs) {
            existing.eventOffs.forEach(function(off) { off(); });
            existing.eventOffs.clear();
        }

        if (!hasAdditions) {
            if (!replaceAll && existing && existing.eventOffs) {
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
            const type = entries[i][0];
            const listener = entries[i][1];
            const options = entries[i][2];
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

    function applyDelegates(el, delegateMap, isPatch) {
        const valid = [];
        for (const [key, spec] of Object.entries(delegateMap)) {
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
        bindListenerList(el, 'delegateOffs', valid, isPatch);
    }

    function appendChildOf(el, child, ns) {
        if (child === null || child === undefined || child === false || child === true) return;
        if (Array.isArray(child)) {
            child.forEach(function(c) { appendChildOf(el, c, ns); });
        } else if (isDomNode(child)) {
            el.appendChild(child);
        } else if (typeof child === 'string' || typeof child === 'number') {
            el.appendChild(document.createTextNode(String(child)));
        } else if (typeof child === 'object' && child.tagName) {
            el.appendChild(buildElement(child, ns));
        }
    }

    function collectRetainedNodes(parent, children, set) {
        if (!Array.isArray(children)) return;
        for (let i = 0; i < children.length; i++) {
            const child = children[i];
            if (Array.isArray(child)) {
                collectRetainedNodes(parent, child, set);
            } else if (isDomNode(child) && child !== parent
                && typeof parent.contains === 'function' && parent.contains(child)) {
                set.add(child);
            }
        }
    }

    function isNodeRetained(node, retainedSet) {
        for (const kept of retainedSet) {
            if (kept === node || (typeof kept.contains === 'function' && kept.contains(node))) {
                return true;
            }
        }
        return false;
    }

    function clearUnretainedChildren(parent, retainedSet) {
        if (retainedSet.size === 0) {
            mw.component.clear(parent);
            return;
        }
        if (typeof parent.querySelectorAll === 'function') {
            const children = parent.querySelectorAll(MANAGED_SELECTOR);
            for (let i = children.length - 1; i >= 0; i--) {
                if (!isNodeRetained(children[i], retainedSet)) {
                    cleanupEl(children[i]);
                }
            }
        }
        while (parent.firstChild) {
            parent.removeChild(parent.firstChild);
        }
    }

    function applyElementOptions(el, opt, ns, isPatch) {
        // When patching children or text, clean up removed managed descendants first
        // while preserving any existing descendant nodes reused in opt.children
        if (isPatch && (Array.isArray(opt.children) || opt.text !== undefined)) {
            const retained = new Set();
            if (Array.isArray(opt.children)) {
                collectRetainedNodes(el, opt.children, retained);
            }
            clearUnretainedChildren(el, retained);
        }

        let shortAttrs = null;
        let shortProps = null;
        let shortEvents = null;
        const optKeys = Object.keys(opt);
        for (let i = 0; i < optKeys.length; i++) {
            const k = optKeys[i];
            if (SHORTHAND_ATTRS[k]) {
                if (!opt.attrs || !hasOwn.call(opt.attrs, k)) {
                    if (!shortAttrs) shortAttrs = {};
                    shortAttrs[k] = opt[k];
                }
            } else if (SHORTHAND_PROPS[k]) {
                if (!opt.props || !hasOwn.call(opt.props, k)) {
                    if (!shortProps) shortProps = {};
                    shortProps[k] = opt[k];
                }
            } else if (k.charCodeAt(0) === 111 && k.charCodeAt(1) === 110) {
                const match = SHORTHAND_EVENT_RE.exec(k);
                if (match) {
                    const evName = match[1].toLowerCase();
                    if (!opt.event || !hasOwn.call(opt.event, evName)) {
                        if (!shortEvents) shortEvents = {};
                        shortEvents[evName] = opt[k];
                    }
                }
            }
        }

        if (opt.className !== undefined) el.setAttribute('class', normalizeClassName(opt.className));
        if (opt.classToggle) applyClassToggle(el, opt.classToggle);
        if (shortAttrs) applyAttrs(el, shortAttrs, isPatch);
        if (opt.dataset) applyDataset(el, opt.dataset, isPatch);
        if (opt.attrs) applyAttrs(el, opt.attrs, isPatch);
        if (opt.style) applyStyles(el, opt.style, isPatch);
        if (shortProps) {
            for (const [key, value] of Object.entries(shortProps)) {
                el[key] = value;
            }
        }
        if (opt.props) {
            for (const [key, value] of Object.entries(opt.props)) {
                const lowerKey = key.toLowerCase();
                if (lowerKey === 'srcdoc') {
                    console.warn('[mw.element] blocked unsafe "srcdoc" prop');
                    continue;
                }
                if (URL_ATTRS[lowerKey] && value !== null && value !== undefined && isUnsafeUrl(value)) {
                    console.warn('[mw.element] blocked unsafe URL in prop "' + key + '"');
                    continue;
                }
                el[key] = value;
            }
        }
        if (opt.text !== undefined && opt.text !== null && opt.text !== false) {
            el.textContent = String(opt.text);
        }
        if (Array.isArray(opt.children)) {
            appendChildOf(el, opt.children, ns);
            if (isPatch && el.isConnected && typeof el.querySelectorAll === 'function') {
                const mounted = el.querySelectorAll(MANAGED_SELECTOR);
                for (let i = 0; i < mounted.length; i++) {
                    triggerMount(mounted[i]);
                }
            }
        }
        if (opt.value !== undefined) el.value = opt.value === null ? '' : opt.value;
        if (shortEvents || opt.event) {
            const mergedEvents = shortEvents && opt.event
                ? Object.assign({}, shortEvents, opt.event)
                : (opt.event || shortEvents);
            applyEvents(el, mergedEvents, Boolean(isPatch && opt.event));
        }
        if (opt.delegate) applyDelegates(el, opt.delegate, isPatch);
        if (typeof opt.ref === 'function') opt.ref(el);
    }

    function buildElement(opt, inheritedNs) {
        if (!opt || !opt.tagName) {
            throw new Error('mw.element.create needs a tagName');
        }
        const ns = opt.namespace || (opt.tagName === 'svg' ? SVG_NS : inheritedNs) || null;
        const el = ns
            ? document.createElementNS(ns, opt.tagName)
            : document.createElement(opt.tagName);

        applyElementOptions(el, opt, getChildNamespace(el, ns), false);

        if (opt.parent) {
            opt.parent.appendChild(el);
        }
        return el;
    }

    function buildHyperscript(tagName, args, namespace) {
        const propsOrChild = args[1];
        const extraChildren = [];
        for (let i = 2; i < args.length; i++) {
            extraChildren.push(args[i]);
        }
        let opt;
        if (isElementOptionsArg(propsOrChild)) {
            opt = Object.assign({}, propsOrChild, { tagName: tagName });
            if (extraChildren.length > 0) {
                opt.children = Array.isArray(propsOrChild.children)
                    ? propsOrChild.children.concat(extraChildren)
                    : extraChildren;
            }
        } else if (args.length >= 2) {
            opt = { tagName: tagName, children: [propsOrChild].concat(extraChildren) };
        } else {
            opt = { tagName: tagName };
        }
        if (namespace && !opt.namespace) {
            opt.namespace = namespace;
        }
        return buildElement(opt, namespace || null);
    }

    mw.element = {
        /**
         * Create a DOM or SVG element.
         * @param {ElementOptions} [opt]
         * @returns {HTMLElement|SVGElement}
         */
        create: function(opt = {}) {
            return buildElement(opt, null);
        },

        /**
         * Create a DOM element using concise hyperscript syntax.
         * Example: mw.element.h('div', { className: 'card' }, mw.element.h('h2', 'Title'), 'Body')
         * @param {string} tagName
         * @param {ElementOptions|*} [propsOrChild]
         * @param {...*} restChildren
         * @returns {HTMLElement|SVGElement}
         */
        h: function(tagName) {
            return buildHyperscript(tagName, arguments, null);
        },

        /**
         * Create an SVG-namespaced element using concise hyperscript syntax.
         * Useful for standalone SVG child nodes such as `svg('circle', { attrs: { cx: 10, cy: 10, r: 5 } })`.
         * @param {string} tagName
         * @param {ElementOptions|*} [propsOrChild]
         * @param {...*} restChildren
         * @returns {SVGElement}
         */
        svg: function(tagName) {
            return buildHyperscript(tagName, arguments, SVG_NS);
        },

        /**
         * Patch an existing DOM element's class, attrs, style, text, children, or events.
         * Unretained managed children are cleaned up on text/children replacement,
         * and newly added children fire onMount when connected to the document.
         * Passing `event` replaces all listeners previously attached via element options;
         * shorthand `on*` props update or remove only their own event type.
         * @param {HTMLElement|SVGElement} el
         * @param {ElementOptions} [opt]
         * @returns {HTMLElement|SVGElement}
         */
        patch: function(el, opt = {}) {
            if (!el) return el;
            const ns = el.namespaceURI === SVG_NS ? getChildNamespace(el, SVG_NS) : null;
            applyElementOptions(el, opt || {}, ns, true);
            return el;
        }
    };

    // =========================================================================
    // 2. mw.event — Pub/Sub event bus
    // =========================================================================

    const exactHandlers = new Map();
    const wildcardHandlers = new Map();
    let listenerSeq = 0;

    function getHandlerStore(name) {
        return isWildcardPattern(name) ? wildcardHandlers : exactHandlers;
    }

    mw.event = {
        debug: false,

        /**
         * Subscribe to an event by options object or positional args `(name, handler, ownerOrOpt?)`.
         * @param {EventSubscribeOptions|string} [optOrName]
         * @param {function(*, string): void} [handler]
         * @param {Node|{ owner?: Node }} [ownerOrOpt]
         * @returns {function(): void}
         */
        on: function(optOrName, handler, ownerOrOpt) {
            const safeOpt = normalizeEventArgs(optOrName, handler, ownerOrOpt);
            if (typeof safeOpt.name !== 'string' || safeOpt.name === '') {
                throw new Error('mw.event.on needs a name');
            }
            if (typeof safeOpt.handler !== 'function') {
                throw new Error('mw.event.on needs a handler function');
            }

            const store = getHandlerStore(safeOpt.name);
            if (!store.has(safeOpt.name)) {
                store.set(safeOpt.name, []);
            }

            const entry = {
                handler: safeOpt.handler,
                detachOwner: null,
                active: true,
                seq: ++listenerSeq
            };
            store.get(safeOpt.name).push(entry);

            let detachOwner = null;
            const off = function() {
                entry.active = false;
                const list = store.get(safeOpt.name);
                if (list) {
                    const idx = list.indexOf(entry);
                    if (idx !== -1) list.splice(idx, 1);
                    if (list.length === 0) store.delete(safeOpt.name);
                }
                if (detachOwner) detachOwner();
            };

            detachOwner = attachOwnerCleanup(safeOpt.owner, off);
            entry.detachOwner = detachOwner;
            return off;
        },

        /**
         * Subscribe once by options object or positional args `(name, handler, ownerOrOpt?)`.
         * @param {EventSubscribeOptions|string} [optOrName]
         * @param {function(*, string): void} [handler]
         * @param {Node|{ owner?: Node }} [ownerOrOpt]
         * @returns {function(): void}
         */
        once: function(optOrName, handler, ownerOrOpt) {
            const safeOpt = normalizeEventArgs(optOrName, handler, ownerOrOpt);
            if (typeof safeOpt.handler !== 'function') {
                throw new Error('mw.event.once needs a handler function');
            }
            let off = null;
            const wrapped = function(data, name) {
                if (off) off();
                safeOpt.handler(data, name);
            };
            wrapped.original = safeOpt.handler;
            off = mw.event.on({
                name: safeOpt.name,
                owner: safeOpt.owner,
                handler: wrapped
            });
            return off;
        },

        /**
         * Unsubscribe a specific handler, or all listeners for `name` when `handler` is omitted.
         * Supports options object or positional args `(name, handler?)`.
         * @param {{ name: string, handler?: function(*, string): void }|string} [optOrName]
         * @param {function(*, string): void} [handler]
         */
        off: function(optOrName, handler) {
            const safeOpt = normalizeEventArgs(optOrName, handler);
            if (typeof safeOpt.name !== 'string' || safeOpt.name === '') return;

            const store = getHandlerStore(safeOpt.name);
            const list = store.get(safeOpt.name);
            if (!list) return;

            if (safeOpt.handler === undefined) {
                for (let i = 0; i < list.length; i++) {
                    list[i].active = false;
                    if (list[i].detachOwner) list[i].detachOwner();
                }
                store.delete(safeOpt.name);
                return;
            }

            const rest = [];
            for (let i = 0; i < list.length; i++) {
                const entry = list[i];
                if (entry.handler === safeOpt.handler || entry.handler.original === safeOpt.handler) {
                    entry.active = false;
                    if (entry.detachOwner) entry.detachOwner();
                } else {
                    rest.push(entry);
                }
            }
            if (rest.length === 0) {
                store.delete(safeOpt.name);
            } else {
                store.set(safeOpt.name, rest);
            }
        },

        /**
         * @param {string} name
         * @param {*} [data]
         */
        emit: function(name, data) {
            if (typeof name !== 'string' || name === '') return;

            const exactList = exactHandlers.get(name);
            const hasExact = Boolean(exactList && exactList.length > 0);
            let targets = hasExact ? exactList.slice() : [];
            let matchedBuckets = hasExact ? 1 : 0;

            if (wildcardHandlers.size > 0) {
                wildcardHandlers.forEach(function(list, pattern) {
                    const prefix = pattern.slice(0, -1);
                    if (name.indexOf(prefix) === 0 && list.length > 0) {
                        matchedBuckets++;
                        for (let i = 0; i < list.length; i++) {
                            targets.push(list[i]);
                        }
                    }
                });
                if (matchedBuckets > 1) {
                    targets.sort(function(a, b) { return a.seq - b.seq; });
                }
            }

            if (mw.event.debug) {
                console.log('[mw.event] ' + name + ' (' + targets.length + ' listeners)', data);
            }

            for (let i = 0; i < targets.length; i++) {
                const entry = targets[i];
                if (!entry.active) continue;
                try {
                    entry.handler(data, name);
                } catch (error) {
                    console.error('[mw.event] error in listener for "' + name + '":', error);
                }
            }
        },

        reset: function() {
            const clearStore = function(store) {
                store.forEach(function(list) {
                    list.forEach(function(entry) {
                        entry.active = false;
                        if (entry.detachOwner) entry.detachOwner();
                    });
                });
                store.clear();
            };
            clearStore(exactHandlers);
            clearStore(wildcardHandlers);
        }
    };

    // =========================================================================
    // 3. mw.component — Component registry and lifecycle
    // =========================================================================

    const definitions = Object.create(null);
    const updateHooks = Object.create(null);

    function isDirectComponentDef(val) {
        return typeof val === 'function'
            || (isPlainObject(val) && typeof val.create === 'function' && typeof val.name !== 'string');
    }

    function resolveComponent(nameOrDef) {
        if (typeof nameOrDef === 'string') {
            const factory = definitions[nameOrDef];
            if (!factory) {
                throw new Error('mw.component: unknown component "' + nameOrDef + '"');
            }
            return {
                key: nameOrDef,
                attrName: nameOrDef,
                create: factory,
                update: updateHooks[nameOrDef]
            };
        }
        if (typeof nameOrDef === 'function') {
            return {
                key: nameOrDef,
                attrName: nameOrDef.name || 'anonymous',
                create: nameOrDef,
                update: undefined
            };
        }
        if (isPlainObject(nameOrDef) && typeof nameOrDef.create === 'function') {
            return {
                key: nameOrDef,
                attrName: (typeof nameOrDef.name === 'string' && nameOrDef.name) ? nameOrDef.name : 'anonymous',
                create: nameOrDef.create,
                update: typeof nameOrDef.update === 'function' ? nameOrDef.update : undefined
            };
        }
        throw new Error('mw.component: unknown component "' + nameOrDef + '"');
    }

    function instantiateComponent(def, opt) {
        const componentOpt = Object.assign({}, opt, { name: def.attrName, parent: null });
        const el = def.create(componentOpt);
        if (!el || !isDomNode(el)) {
            throw new Error('mw.component: factory "' + def.attrName + '" must return a DOM Node');
        }
        const meta = ensureMeta(el);
        meta.componentKey = def.key;
        if (el.setAttribute) {
            el.setAttribute('data-mw-component', def.attrName);
        }
        return el;
    }

    function replaceContent(parent, items) {
        const list = Array.isArray(items) ? items : [items];
        const retained = new Set();
        if (list.length > 0) {
            collectRetainedNodes(parent, list, retained);
        }
        clearUnretainedChildren(parent, retained);

        if (list.length === 0) return parent;

        const ns = parent.namespaceURI === SVG_NS ? getChildNamespace(parent, SVG_NS) : null;
        const frag = document.createDocumentFragment();
        appendChildOf(frag, list, ns);
        if (!frag.firstChild) return parent;

        const mountTargets = collectMountTargets(frag);
        parent.appendChild(frag);
        flushMounts(parent, mountTargets);
        return parent;
    }

    mw.component = {
        /**
         * Register a component factory (or `{ create, update }` definition).
         * @param {string} name
         * @param {(function(Object): (HTMLElement|SVGElement))|{ create: function(Object): (HTMLElement|SVGElement), update?: function(HTMLElement|SVGElement, Object): void }} factoryOrDef
         */
        define: function(name, factoryOrDef) {
            if (typeof name !== 'string' || name === '') {
                throw new Error('mw.component.define needs a name');
            }
            if (typeof factoryOrDef === 'function') {
                definitions[name] = factoryOrDef;
                delete updateHooks[name];
                return;
            }
            if (isPlainObject(factoryOrDef) && typeof factoryOrDef.create === 'function') {
                definitions[name] = factoryOrDef.create;
                if (typeof factoryOrDef.update === 'function') {
                    updateHooks[name] = factoryOrDef.update;
                } else {
                    delete updateHooks[name];
                }
                return;
            }
            throw new Error('mw.component.define needs a factory function or { create, update } object');
        },

        /**
         * Look up a registered component factory.
         * @param {string} name
         * @returns {(function(Object): (HTMLElement|SVGElement))|undefined}
         */
        get: function(name) {
            return definitions[name];
        },

        /**
         * Unregister a component definition by name.
         * @param {string} name
         */
        undefine: function(name) {
            delete definitions[name];
            delete updateHooks[name];
        },

        /**
         * Clear all registered component definitions.
         */
        reset: function() {
            const names = Object.keys(definitions);
            for (let i = 0; i < names.length; i++) {
                delete definitions[names[i]];
                delete updateHooks[names[i]];
            }
        },

        create: function(optOrDef = {}, props) {
            let target;
            let safeOpt;
            if (isDirectComponentDef(optOrDef)) {
                target = optOrDef;
                safeOpt = isPlainObject(props) ? props : {};
            } else {
                safeOpt = optOrDef || {};
                target = safeOpt.name;
            }
            const def = resolveComponent(target);
            const el = instantiateComponent(def, safeOpt);

            if (safeOpt.parent) {
                mw.component.mount(el, safeOpt.parent);
            }
            return el;
        },

        onMount: function(el, fn) {
            if (!el || !isDomNode(el)) {
                throw new Error('mw.component.onMount needs a DOM Node');
            }
            if (typeof fn !== 'function') {
                throw new Error('mw.component.onMount needs a callback function');
            }
            const meta = ensureMeta(el);
            if (meta.mounted) {
                safeCall(fn, el, 'onMount');
            } else {
                meta.mountHooks.push(fn);
            }
            return el;
        },

        onDestroy: function(el, fn) {
            if (!el || !isDomNode(el)) {
                throw new Error('mw.component.onDestroy needs a DOM Node');
            }
            if (typeof fn !== 'function') {
                throw new Error('mw.component.onDestroy needs a callback function');
            }
            ensureMeta(el).destroyHooks.push(fn);
            return el;
        },

        mount: function(target, parent) {
            if (!target || !parent) return target;

            const mountTargets = collectMountTargets(target);
            parent.appendChild(target);
            flushMounts(parent, mountTargets);
            return target;
        },

        destroy: function(target) {
            if (!target) return;

            cleanupSubtree(target);

            if (target.parentNode) {
                target.parentNode.removeChild(target);
            }
        },

        swap: function(oldEl, newEl) {
            if (!oldEl || !newEl) return newEl || null;
            if (oldEl === newEl) return oldEl;

            const parent = oldEl.parentNode;

            // If newEl is a descendant of oldEl, detach it before cleaning up oldEl's subtree
            if (typeof oldEl.contains === 'function' && oldEl.contains(newEl) && newEl.parentNode) {
                newEl.parentNode.removeChild(newEl);
            }

            cleanupSubtree(oldEl);

            if (parent) {
                const mountTargets = collectMountTargets(newEl);
                parent.replaceChild(newEl, oldEl);
                flushMounts(parent, mountTargets);
            }
            return newEl;
        },

        clear: function(parent) {
            if (!parent) return;

            clearKeyedNodes(parent);
            if (typeof parent.querySelectorAll === 'function') {
                const children = parent.querySelectorAll(MANAGED_SELECTOR);
                for (let i = children.length - 1; i >= 0; i--) {
                    cleanupEl(children[i]);
                }
            }
            while (parent.firstChild) {
                parent.removeChild(parent.firstChild);
            }
        },

        replaceChildren: function(parent, nodes) {
            if (!parent) return parent;
            return replaceContent(parent, nodes || []);
        },

        render: function(parent, contentOrItems, nameOrDef, extra) {
            if (arguments.length < 3 || nameOrDef === undefined) {
                if (!parent) return parent;
                if (contentOrItems === null || contentOrItems === undefined || contentOrItems === false) {
                    mw.component.clear(parent);
                    return parent;
                }
                if (isElementOptionsArg(contentOrItems)) {
                    return mw.element.patch(parent, contentOrItems);
                }
                if (typeof contentOrItems === 'string' || typeof contentOrItems === 'number') {
                    return mw.element.patch(parent, { text: contentOrItems });
                }
                return replaceContent(parent, contentOrItems);
            }

            if (!parent) return [];

            const list = contentOrItems || [];
            const keySpec = extra && (typeof extra.key === 'function' || typeof extra.key === 'string')
                ? extra.key
                : null;

            if (list.length === 0) {
                mw.component.clear(parent);
                if (extra && extra.empty !== undefined && extra.empty !== null && extra.empty !== false) {
                    const emptyContent = typeof extra.empty === 'function' ? extra.empty() : extra.empty;
                    const ns = parent.namespaceURI === SVG_NS ? getChildNamespace(parent, SVG_NS) : null;
                    const frag = document.createDocumentFragment();
                    appendChildOf(frag, emptyContent, ns);
                    const mountTargets = collectMountTargets(frag);
                    parent.appendChild(frag);
                    flushMounts(parent, mountTargets);
                }
                return [];
            }

            const def = resolveComponent(nameOrDef);

            let itemExtra = extra;
            if (extra && (hasOwn.call(extra, 'empty') || hasOwn.call(extra, 'key') || hasOwn.call(extra, 'update'))) {
                itemExtra = Object.assign({}, extra);
                delete itemExtra.empty;
                delete itemExtra.key;
                delete itemExtra.update;
            }

            if (keySpec) {
                const parentMeta = ensureMeta(parent);
                const prevMap = parentMeta.keyedNodes;
                const oldMap = new Map();
                if (prevMap) {
                    prevMap.forEach(function(node, k) {
                        const nodeMeta = node && metaMap.get(node);
                        if (node && node.parentNode === parent && nodeMeta && nodeMeta.componentKey === def.key) {
                            oldMap.set(k, node);
                        }
                    });
                }

                const updateFn = (extra && typeof extra.update === 'function')
                    ? extra.update
                    : def.update;

                const nextMap = new Map();
                const keptSet = new Set();
                const ordered = [];
                const mountTargets = [];
                let warnedMissingUpdate = false;

                for (let i = 0; i < list.length; i++) {
                    const item = list[i];
                    const rawKey = typeof keySpec === 'function'
                        ? keySpec(item, i)
                        : (item != null ? item[keySpec] : i);
                    const k = String(rawKey);
                    const opt = Object.assign({}, itemExtra, { name: def.attrName, item: item, index: i, parent: null });
                    const existing = oldMap.get(k);

                    if (existing && !nextMap.has(k)) {
                        oldMap.delete(k);
                        nextMap.set(k, existing);
                        keptSet.add(existing);
                        if (typeof updateFn === 'function') {
                            try {
                                updateFn(existing, opt);
                            } catch (error) {
                                console.error('[mw.component] error in update:', error);
                            }
                        } else if (!warnedMissingUpdate) {
                            warnedMissingUpdate = true;
                            console.warn('[mw.component] keyed render() reused "' + def.attrName + '" without an update hook — pass { create, update } or extra.update to refresh reused nodes');
                        }
                        ordered.push(existing);
                    } else {
                        const el = instantiateComponent(def, opt);
                        if (!nextMap.has(k)) nextMap.set(k, el);
                        keptSet.add(el);
                        collectMountTargets(el, mountTargets);
                        ordered.push(el);
                    }
                }

                // Remove any direct children of parent not in keptSet (removed items or previous empty state)
                const existingChildren = parent.childNodes ? Array.prototype.slice.call(parent.childNodes) : [];
                for (let i = existingChildren.length - 1; i >= 0; i--) {
                    const child = existingChildren[i];
                    if (!keptSet.has(child)) {
                        cleanupSubtree(child);
                        if (child.parentNode === parent) {
                            parent.removeChild(child);
                        }
                    }
                }

                // Reorder/insert with minimal DOM moves so in-place inputs keep focus
                let refNode = null;
                for (let i = ordered.length - 1; i >= 0; i--) {
                    const node = ordered[i];
                    if (node.parentNode !== parent || node.nextSibling !== refNode) {
                        parent.insertBefore(node, refNode);
                    }
                    refNode = node;
                }

                parentMeta.keyedNodes = nextMap;
                flushMounts(parent, mountTargets);
                return ordered;
            }

            mw.component.clear(parent);

            const frag = document.createDocumentFragment();
            const created = [];
            const mountTargets = [];

            for (let i = 0; i < list.length; i++) {
                const el = instantiateComponent(
                    def,
                    Object.assign({}, itemExtra, { item: list[i], index: i })
                );
                collectMountTargets(el, mountTargets);
                frag.appendChild(el);
                created.push(el);
            }

            parent.appendChild(frag);
            flushMounts(parent, mountTargets);
            return created;
        }
    };

    // =========================================================================
    // 4. mw.state — Explicit reactive state box with DOM owner auto-cleanup
    // =========================================================================

    let batchDepth = 0;
    let batchFlushing = false;
    const pendingStateUpdates = new Map();

    function scheduleStateNotify(boxKey, entry) {
        if (batchDepth > 0) {
            const existing = pendingStateUpdates.get(boxKey);
            if (existing) {
                existing.force = existing.force || entry.force;
            } else {
                pendingStateUpdates.set(boxKey, entry);
            }
            return;
        }
        entry.flush();
    }

    function flushStateBatch() {
        if (batchFlushing) return;
        batchFlushing = true;
        try {
            while (pendingStateUpdates.size > 0) {
                const batch = Array.from(pendingStateUpdates.values());
                pendingStateUpdates.clear();
                for (let i = 0; i < batch.length; i++) {
                    batch[i].flush();
                }
            }
        } finally {
            batchFlushing = false;
        }
    }

    /**
     * Create an explicit state container that notifies subscribers on change
     * and supports automatic DOM owner cleanup via `subscribe(fn, owner)` or `bind(el, fn)`.
     * @template T
     * @param {T} initialValue
     */
    mw.state = function(initialValue) {
        let value = initialValue;
        const subscribers = [];

        function emitState(nextVal, prevVal) {
            const list = subscribers.slice();
            for (let i = 0; i < list.length; i++) {
                const entry = list[i];
                if (!entry.active) continue;
                try {
                    entry.fn(nextVal, prevVal);
                } catch (error) {
                    console.error('[mw.state] error in subscriber:', error);
                }
            }
        }

        const box = {
            get: function() {
                return value;
            },

            set: function(nextValue) {
                if (Object.is(value, nextValue)) return value;
                const prev = value;
                value = nextValue;
                scheduleStateNotify(box, {
                    prev: prev,
                    force: false,
                    flush: function() {
                        if (!this.force && Object.is(value, this.prev)) return;
                        emitState(value, this.prev);
                    }
                });
                return value;
            },

            update: function(updater) {
                if (typeof updater !== 'function') {
                    throw new Error('mw.state.update needs an updater function');
                }
                return box.set(updater(value));
            },

            notify: function() {
                scheduleStateNotify(box, {
                    prev: value,
                    force: true,
                    flush: function() {
                        emitState(value, this.prev);
                    }
                });
            },

            reset: function() {
                return box.set(initialValue);
            },

            subscribe: function(fn, owner) {
                if (typeof fn !== 'function') {
                    throw new Error('mw.state.subscribe needs a callback function');
                }
                const entry = { fn: fn, active: true };
                subscribers.push(entry);

                let detachOwner = null;
                const off = function() {
                    entry.active = false;
                    const idx = subscribers.indexOf(entry);
                    if (idx !== -1) subscribers.splice(idx, 1);
                    if (detachOwner) detachOwner();
                };
                detachOwner = attachOwnerCleanup(owner, off);
                return off;
            },

            bind: function(el, fn, opt) {
                if (!isDomNode(el)) {
                    throw new Error('mw.state.bind needs a DOM Node');
                }
                if (typeof fn !== 'function') {
                    throw new Error('mw.state.bind needs a render callback');
                }
                const immediate = !opt || opt.immediate !== false;
                if (immediate) {
                    try {
                        fn(value, el, undefined);
                    } catch (error) {
                        console.error('[mw.state] error in bind:', error);
                    }
                }
                return box.subscribe(function(nextVal, prevVal) {
                    fn(nextVal, el, prevVal);
                }, el);
            }
        };

        return box;
    };

    /**
     * Batch multiple state updates so subscribers are notified once at the end.
     * @template T
     * @param {function(): T} fn
     * @returns {T}
     */
    mw.state.batch = function(fn) {
        if (typeof fn !== 'function') {
            throw new Error('mw.state.batch needs a callback function');
        }
        batchDepth++;
        try {
            return fn();
        } finally {
            batchDepth--;
            if (batchDepth === 0) {
                flushStateBatch();
            }
        }
    };

    /**
     * Create a read-only derived state computed from one or more state boxes.
     * Automatically cleans up dependency subscriptions when `owner` is destroyed or `dispose()` is called.
     * @param {Object|Array<Object>} deps
     * @param {function(...*): *} computeFn
     * @param {Node} [owner]
     */
    mw.state.computed = function(deps, computeFn, owner) {
        const depList = Array.isArray(deps) ? deps : [deps];
        if (depList.length === 0 || !depList.every(function(d) {
            return d && typeof d.get === 'function' && typeof d.subscribe === 'function';
        })) {
            throw new Error('mw.state.computed needs one or more state boxes');
        }
        if (typeof computeFn !== 'function') {
            throw new Error('mw.state.computed needs a compute function');
        }

        function readDeps() {
            const vals = new Array(depList.length);
            for (let i = 0; i < depList.length; i++) vals[i] = depList[i].get();
            return vals;
        }

        let lastDeps = readDeps();
        let cached = computeFn.apply(null, lastDeps);
        let disposed = false;

        function sync(force) {
            if (disposed) return cached;
            const nextDeps = readDeps();
            if (!force) {
                let changed = false;
                for (let i = 0; i < nextDeps.length; i++) {
                    if (!Object.is(lastDeps[i], nextDeps[i])) {
                        changed = true;
                        break;
                    }
                }
                if (!changed) return cached;
            }
            lastDeps = nextDeps;
            cached = computeFn.apply(null, nextDeps);
            return cached;
        }

        const inner = mw.state(cached);
        const recompute = function() {
            inner.set(sync(true));
        };
        const unsubs = depList.map(function(d) { return d.subscribe(recompute); });

        let detachOwner = null;
        function dispose() {
            if (disposed) return;
            disposed = true;
            for (let i = 0; i < unsubs.length; i++) unsubs[i]();
            unsubs.length = 0;
            if (detachOwner) detachOwner();
        }
        detachOwner = attachOwnerCleanup(owner, dispose);

        return {
            get: function() {
                return sync(false);
            },
            subscribe: inner.subscribe,
            bind: function(el, fn, opt) {
                if (!isDomNode(el)) {
                    throw new Error('mw.state.bind needs a DOM Node');
                }
                if (typeof fn !== 'function') {
                    throw new Error('mw.state.bind needs a render callback');
                }
                const immediate = !opt || opt.immediate !== false;
                if (immediate) {
                    try {
                        fn(sync(false), el, undefined);
                    } catch (error) {
                        console.error('[mw.state] error in bind:', error);
                    }
                }
                return inner.subscribe(function(nextVal, prevVal) {
                    fn(nextVal, el, prevVal);
                }, el);
            },
            dispose: dispose
        };
    };

    // =========================================================================
    // 5. mw.data — Built-in localStorage (memory fallback), adapters & DOM binder
    // =========================================================================

    /** @type {DataAdapter|null} */
    let customDefaultAdapter = null;
    /** @type {Object.<string, DataAdapter>} */
    const keyAdapters = Object.create(null);

    let storagePrefix = 'mw:';
    const memoryStore = new Map();
    let storageChecked = false;
    let canUseLocal = false;

    function storageKey(key) {
        return storagePrefix + key;
    }

    function checkLocalStorage() {
        if (storageChecked) return canUseLocal;
        storageChecked = true;
        try {
            const testKey = '__mw_storage_test__';
            localStorage.setItem(testKey, '1');
            localStorage.removeItem(testKey);
            canUseLocal = true;
        } catch (error) {
            if (isQuotaExceededError(error) && typeof localStorage !== 'undefined' && localStorage.length > 0) {
                canUseLocal = true;
            } else {
                canUseLocal = false;
                console.warn('[mw.data] localStorage unavailable (' + (error && error.name) + '), falling back to in-memory storage');
            }
        }
        return canUseLocal;
    }

    function storageGet(key) {
        const k = storageKey(key);
        if (checkLocalStorage()) return localStorage.getItem(k);
        return memoryStore.has(k) ? memoryStore.get(k) : null;
    }

    function storageSet(key, value) {
        const k = storageKey(key);
        if (checkLocalStorage()) localStorage.setItem(k, value);
        else memoryStore.set(k, value);
    }

    function storageRemove(key) {
        const k = storageKey(key);
        if (checkLocalStorage()) localStorage.removeItem(k);
        else memoryStore.delete(k);
    }

    function readLocal(key) {
        const raw = storageGet(key);
        if (raw === null) return { seq: 0, rows: [] };

        let stored;
        try {
            stored = JSON.parse(raw);
        } catch (error) {
            try { storageSet(key + ':corrupt', raw); } catch (ignore) {}
            throw new Error('mw.data: "' + key + '" is not valid JSON (backed up to "' + storageKey(key + ':corrupt') + '")');
        }

        const rows = Array.isArray(stored) ? stored : (stored && Array.isArray(stored.rows) ? stored.rows : null);
        if (!rows) {
            try { storageSet(key + ':corrupt', raw); } catch (ignore) {}
            throw new Error('mw.data: "' + key + '" has invalid store shape (backed up to "' + storageKey(key + ':corrupt') + '")');
        }

        const seq = Math.max(Number(stored && stored.seq) || 0, maxId(rows));
        return { seq: seq, rows: rows };
    }

    function writeLocal(key, store) {
        storageSet(key, JSON.stringify(store));
    }

    const builtinAdapter = {
        select: function(opt = {}) {
            const rows = readLocal(opt.key).rows;
            if (hasId(opt.id)) {
                return rows.find(function(row) { return sameId(row.id, opt.id); }) || null;
            }
            return opt.query ? applyQuery(rows, opt.query) : rows;
        },

        count: function(opt = {}) {
            const rows = readLocal(opt.key).rows;
            if (opt.query && opt.query.where) {
                return applyQuery(rows, { where: opt.query.where }).length;
            }
            return rows.length;
        },

        paginate: function(opt = {}) {
            const rows = readLocal(opt.key).rows;
            return paginateRows(rows, opt.query);
        },

        insert: function(opt = {}) {
            const store = readLocal(opt.key);
            const row = { id: store.seq + 1, data: opt.data };
            store.seq = row.id;
            store.rows.push(row);
            writeLocal(opt.key, store);
            return row;
        },

        insertMany: function(opt = {}) {
            const payloads = Array.isArray(opt.data) ? opt.data : (Array.isArray(opt.items) ? opt.items : []);
            if (payloads.length === 0) return [];
            const store = readLocal(opt.key);
            const inserted = [];
            for (let i = 0; i < payloads.length; i++) {
                const row = { id: store.seq + 1, data: payloads[i] };
                store.seq = row.id;
                store.rows.push(row);
                inserted.push(row);
            }
            writeLocal(opt.key, store);
            return inserted;
        },

        update: function(opt = {}) {
            const store = readLocal(opt.key);
            const row = store.rows.find(function(candidate) { return sameId(candidate.id, opt.id); });
            if (!row) return null;

            applyRowUpdate(row, opt.data, opt.replace);
            writeLocal(opt.key, store);
            return row;
        },

        updateMany: function(opt = {}) {
            const specs = Array.isArray(opt.items) ? opt.items : (Array.isArray(opt.data) ? opt.data : []);
            if (specs.length === 0) return [];
            const store = readLocal(opt.key);
            const byId = new Map();
            for (let i = 0; i < store.rows.length; i++) {
                byId.set(String(store.rows[i].id), store.rows[i]);
            }
            const updated = [];
            for (let i = 0; i < specs.length; i++) {
                const spec = specs[i];
                if (!spec || !hasId(spec.id)) continue;
                const row = byId.get(String(spec.id));
                if (!row) continue;
                applyRowUpdate(row, spec.data, spec.replace !== undefined ? spec.replace : opt.replace);
                updated.push(row);
            }
            if (updated.length > 0) {
                writeLocal(opt.key, store);
            }
            return updated;
        },

        delete: function(opt = {}) {
            const store = readLocal(opt.key);
            const row = store.rows.find(function(candidate) { return sameId(candidate.id, opt.id); });
            if (!row) return null;

            store.rows = store.rows.filter(function(candidate) { return candidate !== row; });
            writeLocal(opt.key, store);
            return row;
        },

        deleteMany: function(opt = {}) {
            const rawIds = Array.isArray(opt.ids) ? opt.ids : [];
            if (rawIds.length === 0) return [];
            const idSet = new Set();
            for (let i = 0; i < rawIds.length; i++) {
                if (hasId(rawIds[i])) idSet.add(String(rawIds[i]));
            }
            if (idSet.size === 0) return [];
            const store = readLocal(opt.key);
            const deleted = [];
            const remaining = [];
            for (let i = 0; i < store.rows.length; i++) {
                const row = store.rows[i];
                if (idSet.has(String(row.id))) deleted.push(row);
                else remaining.push(row);
            }
            if (deleted.length > 0) {
                store.rows = remaining;
                writeLocal(opt.key, store);
            }
            return deleted;
        },

        clear: function(opt = {}) {
            storageRemove(opt.key);
            return true;
        }
    };

    function resolveAdapter(key, method) {
        const candidates = [keyAdapters[key], customDefaultAdapter, builtinAdapter];
        for (let i = 0; i < candidates.length; i++) {
            const adapter = candidates[i];
            if (!adapter) continue;
            if (typeof adapter[method] === 'function') {
                return adapter[method].bind(adapter);
            }
            if (method === 'count' && typeof adapter.select === 'function') {
                return async function(opt) {
                    const q = opt && opt.query;
                    const selectOpt = q
                        ? Object.assign({}, opt, { query: q.where !== undefined ? { where: q.where } : undefined })
                        : opt;
                    const rows = await adapter.select(selectOpt);
                    if (!Array.isArray(rows)) return 0;
                    return q && q.where !== undefined ? applyQuery(rows, { where: q.where }).length : rows.length;
                };
            }
            if (method === 'paginate' && typeof adapter.select === 'function') {
                return async function(opt) {
                    const q = opt && opt.query;
                    let selectOpt = opt;
                    if (q) {
                        const subQuery = {};
                        if (q.where !== undefined) subQuery.where = q.where;
                        if (q.sort !== undefined) subQuery.sort = q.sort;
                        selectOpt = Object.assign({}, opt, {
                            query: Object.keys(subQuery).length > 0 ? subQuery : undefined
                        });
                    }
                    const rows = await adapter.select(selectOpt);
                    return paginateRows(Array.isArray(rows) ? rows : [], q);
                };
            }
            if (method === 'insertMany' && typeof adapter.insert === 'function') {
                return async function(opt) {
                    const payloads = Array.isArray(opt.data) ? opt.data : (Array.isArray(opt.items) ? opt.items : []);
                    const inserted = [];
                    for (let j = 0; j < payloads.length; j++) {
                        inserted.push(await adapter.insert(Object.assign({}, opt, { data: payloads[j] })));
                    }
                    return inserted;
                };
            }
            if (method === 'updateMany' && typeof adapter.update === 'function') {
                return async function(opt) {
                    const specs = Array.isArray(opt.items) ? opt.items : (Array.isArray(opt.data) ? opt.data : []);
                    const updated = [];
                    for (let j = 0; j < specs.length; j++) {
                        const spec = specs[j];
                        if (!spec || !hasId(spec.id)) continue;
                        const row = await adapter.update(Object.assign({}, opt, {
                            id: spec.id,
                            data: spec.data,
                            replace: spec.replace !== undefined ? spec.replace : opt.replace
                        }));
                        if (row !== null && row !== undefined) updated.push(row);
                    }
                    return updated;
                };
            }
            if (method === 'deleteMany' && typeof adapter.delete === 'function') {
                return async function(opt) {
                    const ids = Array.isArray(opt.ids) ? opt.ids : [];
                    const deleted = [];
                    for (let j = 0; j < ids.length; j++) {
                        const row = await adapter.delete(Object.assign({}, opt, { id: ids[j] }));
                        if (row !== null && row !== undefined) deleted.push(row);
                    }
                    return deleted;
                };
            }
        }
        throw new Error('mw.data: no implementation found for "' + method + '"');
    }

    /** @type {Array<function({ action: string, key: string, opt: DataOptions }, function(): Promise<*>): Promise<*>>} */
    const interceptors = [];

    async function runDataAction(action, opt, emitOnSuccess) {
        const safeOpt = opt || {};
        let finalKey = safeOpt.key;
        let finalOpt = safeOpt;
        let activeCtx = null;
        try {
            if (typeof safeOpt.key !== 'string' || safeOpt.key === '') {
                throw new Error('mw.data.' + action + ': "key" must be a non-empty string');
            }

            let result;

            if (interceptors.length > 0) {
                const ctx = activeCtx = {
                    action: action,
                    opt: safeOpt,
                    get key() {
                        return this.opt ? this.opt.key : undefined;
                    },
                    set key(nextKey) {
                        this.opt = Object.assign({}, this.opt, { key: nextKey });
                    }
                };
                const chain = interceptors.slice();
                let lastIdx = -1;
                const dispatch = async function(i) {
                    if (i <= lastIdx) {
                        throw new Error('mw.data.intercept: next() called multiple times');
                    }
                    lastIdx = i;
                    if (i < chain.length) {
                        return chain[i](ctx, function() { return dispatch(i + 1); });
                    }
                    const activeOpt = ctx.opt || safeOpt;
                    const activeKey = activeOpt.key;
                    if (typeof activeKey !== 'string' || activeKey === '') {
                        throw new Error('mw.data.' + ctx.action + ': "key" must be a non-empty string');
                    }
                    return resolveAdapter(activeKey, ctx.action)(activeOpt);
                };
                result = await dispatch(0);
                finalOpt = ctx.opt || safeOpt;
                finalKey = finalOpt.key;
            } else {
                result = await resolveAdapter(safeOpt.key, action)(safeOpt);
            }

            const isEmptyBatch = (action === 'insertMany' || action === 'updateMany' || action === 'deleteMany')
                && Array.isArray(result) && result.length === 0;
            if (emitOnSuccess && !finalOpt.silent && result !== null && !isEmptyBatch) {
                let rowPayload;
                if (action === 'clear') {
                    rowPayload = null;
                } else if (result === undefined) {
                    rowPayload = { id: finalOpt.id, data: action === 'delete' ? undefined : finalOpt.data };
                } else {
                    rowPayload = result;
                }
                mw.event.emit('data:' + finalKey, {
                    action: action,
                    key: finalKey,
                    row: rowPayload
                });
            }
            return result;
        } catch (error) {
            mw.event.emit('error:data', {
                action: action,
                key: (activeCtx && activeCtx.key) || finalKey,
                error: error
            });
            throw error;
        }
    }

    let currentBinder = defaultBinder;

    mw.data = {
        /**
         * Update built-in storage configuration (e.g. { storagePrefix: 'myapp:' } or '' for unprefixed keys).
         * @param {DataConfig} [opt]
         */
        configure: function(opt = {}) {
            if (opt && typeof opt.storagePrefix === 'string') {
                storagePrefix = opt.storagePrefix;
            }
        },

        /**
         * Return the current built-in storage configuration.
         * @returns {{ storagePrefix: string }}
         */
        getConfig: function() {
            return { storagePrefix: storagePrefix };
        },

        /**
         * Register a global or per-key data adapter. Unimplemented methods fall back to the default adapter.
         * @param {string|DataAdapter|null} keyOrAdapter
         * @param {DataAdapter|null} [maybeAdapter]
         */
        use: function(keyOrAdapter, maybeAdapter) {
            if (typeof keyOrAdapter === 'string') {
                if (maybeAdapter == null) {
                    delete keyAdapters[keyOrAdapter];
                } else {
                    keyAdapters[keyOrAdapter] = maybeAdapter;
                }
            } else {
                customDefaultAdapter = keyOrAdapter || null;
            }
        },

        /**
         * Register a middleware interceptor that wraps every CRUD action.
         * Returns an unsubscribe function.
         * @param {function({ action: string, key: string, opt: DataOptions }, function(): Promise<*>): (Promise<*>|*)} fn
         * @returns {function(): void}
         */
        intercept: function(fn) {
            if (typeof fn !== 'function') {
                throw new Error('mw.data.intercept needs a middleware function');
            }
            interceptors.push(fn);
            return function() {
                const idx = interceptors.indexOf(fn);
                if (idx !== -1) interceptors.splice(idx, 1);
            };
        },

        /**
         * Remove all registered data interceptors.
         */
        clearInterceptors: function() {
            interceptors.length = 0;
        },

        bind: {
            /**
             * Replace the DOM binder (get/set/reset). Pass null to restore the built-in binder.
             * @param {DataBinder|null} binder
             */
            use: function(binder) {
                if (!binder) {
                    currentBinder = defaultBinder;
                    return;
                }
                currentBinder = {
                    get: typeof binder.get === 'function' ? binder.get : defaultBinder.get,
                    set: typeof binder.set === 'function' ? binder.set : defaultBinder.set,
                    reset: typeof binder.reset === 'function' ? binder.reset : defaultBinder.reset
                };
            },

            /**
             * Extract bound values from a container element.
             * Pass opt.binder.get to override the binder for this call only.
             * @param {HTMLElement} root
             * @param {{ binder?: DataBinder }} [opt]
             * @returns {*}
             */
            get: function(root, opt) {
                const fnGet = (opt && opt.binder && typeof opt.binder.get === 'function')
                    ? opt.binder.get
                    : currentBinder.get;
                return fnGet(root, opt);
            },

            /**
             * Populate bound elements inside a container with the given values.
             * Pass opt.binder.set to override the binder for this call only.
             * @param {HTMLElement} root
             * @param {*} values
             * @param {{ binder?: DataBinder }} [opt]
             * @returns {HTMLElement}
             */
            set: function(root, values, opt) {
                const fnSet = (opt && opt.binder && typeof opt.binder.set === 'function')
                    ? opt.binder.set
                    : currentBinder.set;
                return fnSet(root, values, opt);
            },

            /**
             * Reset bound elements inside a container to their initial empty state.
             * Pass opt.binder.reset to override the binder for this call only.
             * @param {HTMLElement} root
             * @param {{ binder?: DataBinder }} [opt]
             * @returns {HTMLElement}
             */
            reset: function(root, opt) {
                const fnReset = (opt && opt.binder && typeof opt.binder.reset === 'function')
                    ? opt.binder.reset
                    : currentBinder.reset;
                return fnReset(root, opt);
            }
        },

        select: function(opt = {}) {
            return runDataAction('select', opt, false);
        },

        count: function(opt = {}) {
            return runDataAction('count', opt, false);
        },

        paginate: function(opt = {}) {
            return runDataAction('paginate', opt, false);
        },

        insert: function(opt = {}) {
            return runDataAction('insert', opt, true);
        },

        insertMany: function(opt = {}) {
            return runDataAction('insertMany', opt, true);
        },

        update: function(opt = {}) {
            return runDataAction('update', opt, true);
        },

        updateMany: function(opt = {}) {
            return runDataAction('updateMany', opt, true);
        },

        delete: function(opt = {}) {
            return runDataAction('delete', opt, true);
        },

        deleteMany: function(opt = {}) {
            return runDataAction('deleteMany', opt, true);
        },

        clear: function(opt = {}) {
            return runDataAction('clear', opt, true);
        },

        /**
         * Create a key-scoped collection handle for concise CRUD and change subscriptions.
         * @param {string} key
         */
        collection: function(key) {
            if (typeof key !== 'string' || key === '') {
                throw new Error('mw.data.collection: "key" must be a non-empty string');
            }
            return {
                key: key,
                use: function(adapter) {
                    return mw.data.use(key, adapter);
                },
                select: function(optOrId) {
                    if (typeof optOrId === 'string' || typeof optOrId === 'number') {
                        return mw.data.select({ key: key, id: optOrId });
                    }
                    return mw.data.select(toQueryOpt(key, optOrId));
                },
                count: function(queryOrOpt) {
                    return mw.data.count(toQueryOpt(key, queryOrOpt));
                },
                paginate: function(queryOrOpt) {
                    return mw.data.paginate(toQueryOpt(key, queryOrOpt));
                },
                insert: function(data, opt) {
                    return mw.data.insert(Object.assign({}, opt, { key: key, data: data }));
                },
                insertMany: function(items, opt) {
                    return mw.data.insertMany(Object.assign({}, opt, { key: key, data: items }));
                },
                update: function(id, data, opt) {
                    return mw.data.update(Object.assign({}, opt, { key: key, id: id, data: data }));
                },
                updateMany: function(items, opt) {
                    return mw.data.updateMany(Object.assign({}, opt, { key: key, items: items }));
                },
                delete: function(id, opt) {
                    return mw.data.delete(Object.assign({}, opt, { key: key, id: id }));
                },
                deleteMany: function(ids, opt) {
                    return mw.data.deleteMany(Object.assign({}, opt, { key: key, ids: ids }));
                },
                clear: function(opt) {
                    return mw.data.clear(Object.assign({}, opt, { key: key }));
                },
                onChange: function(handler, ownerOrOpt) {
                    return mw.event.on('data:' + key, handler, ownerOrOpt);
                }
            };
        }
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

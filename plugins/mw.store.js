/**
 * mw.store.js v1.4.2 — Optional localStorage (+ memory fallback) CRUD store extension for micro-web
 * Browser: load after mw.js / mw.min.js to auto-register mw.store
 * ESM/CJS: mw.use({ plugin: store, options: { prefix: 'mw:' } })
 */

(function(global) {
    'use strict';

    const isCommonJS = typeof module !== 'undefined' && module.exports;
    const hasOwn = Object.prototype.hasOwnProperty;
    const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
    const numericCollator = (typeof Intl !== 'undefined' && typeof Intl.Collator === 'function')
        ? new Intl.Collator(undefined, { numeric: true })
        : null;

    function isPlainObject(val) {
        return val !== null && typeof val === 'object' && !Array.isArray(val);
    }

    function setOwnProp(obj, key, value) {
        Object.defineProperty(obj, key, {
            value: value,
            writable: true,
            enumerable: true,
            configurable: true
        });
    }

    function copySafe(target, src, skipId) {
        const keys = Object.keys(src);
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            if (FORBIDDEN_KEYS.has(k) || (skipId && k === 'id')) continue;
            setOwnProp(target, k, src[k]);
        }
        return target;
    }

    function safeMerge(base, patch) {
        const out = {};
        copySafe(out, base, false);
        copySafe(out, patch, true);
        return out;
    }

    function hasId(v) {
        return v !== undefined && v !== null && v !== '';
    }

    function sameId(a, b) {
        return hasId(a) && hasId(b) && String(a) === String(b);
    }

    function queryRows(rows, query) {
        let out = rows;
        const where = query.where;
        if (typeof where === 'function') {
            out = out.filter(where);
        } else if (isPlainObject(where)) {
            const fields = Object.keys(where);
            out = out.filter(function(row) {
                return row && fields.every(function(f) { return hasOwn.call(row, f) && row[f] === where[f]; });
            });
        }

        const total = out.length;

        let sort = query.sort;
        if (sort) {
            if (typeof sort === 'string') {
                sort = sort.charAt(0) === '-'
                    ? { by: sort.slice(1), dir: 'desc' }
                    : { by: sort, dir: 'asc' };
            }
            const sign = sort.dir === 'desc' ? -1 : 1;
            const by = sort.by;
            if (typeof by === 'string' && by !== '') {
                out = out.slice().sort(function(x, y) {
                    const a = x && hasOwn.call(x, by) ? x[by] : undefined;
                    const b = y && hasOwn.call(y, by) ? y[by] : undefined;
                    const an = a === undefined || a === null || (typeof a === 'number' && Number.isNaN(a));
                    const bn = b === undefined || b === null || (typeof b === 'number' && Number.isNaN(b));
                    if (an || bn) return an && bn ? 0 : (an ? 1 : -1);
                    let cmp;
                    if (typeof a === 'number' && typeof b === 'number') cmp = a < b ? -1 : (a > b ? 1 : 0);
                    else if (typeof a === 'boolean' && typeof b === 'boolean') cmp = (a ? 1 : 0) - (b ? 1 : 0);
                    else {
                        const sa = String(a);
                        const sb = String(b);
                        cmp = numericCollator ? numericCollator.compare(sa, sb) : sa.localeCompare(sb, undefined, { numeric: true });
                    }
                    return sign * cmp;
                });
            }
        }

        if (query.page !== undefined || query.pageSize !== undefined) {
            const pageSize = Math.max(1, Number(query.pageSize) || 20);
            const totalPages = Math.max(1, Math.ceil(total / pageSize));
            const page = Math.min(totalPages, Math.max(1, Math.floor(Number(query.page) || 1)));
            const start = (page - 1) * pageSize;
            return {
                rows: out.slice(start, start + pageSize),
                total: total,
                page: page,
                pageSize: pageSize,
                totalPages: totalPages
            };
        }

        if (query.offset !== undefined || query.limit !== undefined) {
            const start = Math.max(0, Number(query.offset) || 0);
            const end = query.limit === undefined ? undefined : start + Math.max(0, Number(query.limit) || 0);
            out = out.slice(start, end);
        }

        return out;
    }

    function storePlugin(ctx) {
        const mw = ctx && ctx.mw;
        const options = ctx && ctx.options;
        if (!mw) {
            throw new Error('mw.store plugin requires a "mw" instance');
        }

        let storagePrefix = (options && typeof options.prefix === 'string') ? options.prefix : 'mw:';
        const memoryStore = new Map();
        let storageChecked = false;
        let canUseLocal = false;

        function checkLocal() {
            if (storageChecked) return canUseLocal;
            storageChecked = true;
            try {
                const k = '__mw_test__';
                localStorage.setItem(k, '1');
                localStorage.removeItem(k);
                canUseLocal = true;
            } catch (err) {
                const quota = err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err.code === 22 || err.code === 1014);
                if (quota && typeof localStorage !== 'undefined' && localStorage.length > 0) {
                    canUseLocal = true;
                } else {
                    canUseLocal = false;
                    console.warn('[mw.store] localStorage unavailable, using in-memory fallback');
                }
            }
            return canUseLocal;
        }

        function rawSet(key, val) {
            const k = storagePrefix + key;
            if (checkLocal()) localStorage.setItem(k, val);
            else memoryStore.set(k, val);
        }

        function readStore(key) {
            const k = storagePrefix + key;
            const raw = checkLocal() ? localStorage.getItem(k) : (memoryStore.has(k) ? memoryStore.get(k) : null);
            if (raw === null) return { seq: 0, rows: [] };
            let parsed;
            try {
                parsed = JSON.parse(raw);
            } catch (_) {
                try { rawSet(key + ':corrupt', raw); } catch (_) {}
                throw new Error('mw.store: "' + key + '" contains invalid JSON (backed up to "' + storagePrefix + key + ':corrupt")');
            }
            const rows = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.rows) ? parsed.rows : null);
            if (!rows) {
                try { rawSet(key + ':corrupt', raw); } catch (_) {}
                throw new Error('mw.store: "' + key + '" has invalid store shape');
            }
            let max = Number(parsed && parsed.seq) || 0;
            for (let i = 0; i < rows.length; i++) {
                const n = rows[i] && Number(rows[i].id);
                if (Number.isFinite(n) && n > max) max = n;
            }
            return { seq: max, rows: rows };
        }

        function makeRow(store, input) {
            const row = {};
            const id = (isPlainObject(input) && hasId(input.id)) ? input.id : (store.seq + 1);
            const numId = Number(id);
            if (Number.isFinite(numId) && numId > store.seq) store.seq = numId;
            setOwnProp(row, 'id', id);
            if (isPlainObject(input)) copySafe(row, input, true);
            return row;
        }

        function emitChange(key, payload) {
            if (mw.event && typeof mw.event.emit === 'function') {
                mw.event.emit({ name: 'store:' + key, payload: payload });
            }
        }

        function store(opt) {
            const key = opt && opt.key;
            if (typeof key !== 'string' || key === '') {
                throw new Error('mw.store: "key" must be a non-empty string');
            }

            return {
                key: key,

                get: async function(query) {
                    const rows = readStore(key).rows;
                    if (!isPlainObject(query)) return rows;
                    if (hasId(query.id)) {
                        return rows.find(function(r) { return sameId(r && r.id, query.id); }) || null;
                    }
                    return queryRows(rows, query);
                },

                add: async function(input) {
                    if (!isPlainObject(input)) {
                        throw new Error('mw.store.add requires an object ({ item } or { items })');
                    }
                    const current = readStore(key);
                    if (Array.isArray(input.items)) {
                        if (input.items.length === 0) return [];
                        const added = [];
                        for (let i = 0; i < input.items.length; i++) {
                            const row = makeRow(current, input.items[i]);
                            current.rows.push(row);
                            added.push(row);
                        }
                        rawSet(key, JSON.stringify(current));
                        emitChange(key, { action: 'add', key: key, rows: added });
                        return added;
                    }
                    const row = makeRow(current, input.item);
                    current.rows.push(row);
                    rawSet(key, JSON.stringify(current));
                    emitChange(key, { action: 'add', key: key, row: row });
                    return row;
                },

                set: async function(input) {
                    if (!isPlainObject(input)) {
                        throw new Error('mw.store.set requires an object ({ id, patch } or { items })');
                    }
                    const current = readStore(key);
                    if (Array.isArray(input.items)) {
                        if (input.items.length === 0) return [];
                        const byId = new Map();
                        for (let i = 0; i < current.rows.length; i++) {
                            byId.set(String(current.rows[i].id), i);
                        }
                        const updated = [];
                        for (let i = 0; i < input.items.length; i++) {
                            const spec = input.items[i];
                            if (!isPlainObject(spec) || !hasId(spec.id)) continue;
                            const idx = byId.get(String(spec.id));
                            if (idx === undefined) continue;
                            const merged = safeMerge(current.rows[idx], spec);
                            current.rows[idx] = merged;
                            updated.push(merged);
                        }
                        if (updated.length > 0) {
                            rawSet(key, JSON.stringify(current));
                            emitChange(key, { action: 'set', key: key, rows: updated });
                        }
                        return updated;
                    }

                    const idx = current.rows.findIndex(function(r) { return sameId(r && r.id, input.id); });
                    if (idx === -1) return null;
                    const merged = isPlainObject(input.patch) ? safeMerge(current.rows[idx], input.patch) : current.rows[idx];
                    current.rows[idx] = merged;
                    rawSet(key, JSON.stringify(current));
                    emitChange(key, { action: 'set', key: key, row: merged });
                    return merged;
                },

                remove: async function(input) {
                    if (!isPlainObject(input)) {
                        throw new Error('mw.store.remove requires an object ({ id } or { ids })');
                    }
                    const current = readStore(key);
                    if (Array.isArray(input.ids)) {
                        if (input.ids.length === 0) return [];
                        const idSet = new Set();
                        for (let i = 0; i < input.ids.length; i++) {
                            if (hasId(input.ids[i])) idSet.add(String(input.ids[i]));
                        }
                        if (idSet.size === 0) return [];
                        const removed = [];
                        const remaining = [];
                        for (let i = 0; i < current.rows.length; i++) {
                            if (idSet.has(String(current.rows[i].id))) removed.push(current.rows[i]);
                            else remaining.push(current.rows[i]);
                        }
                        if (removed.length > 0) {
                            current.rows = remaining;
                            rawSet(key, JSON.stringify(current));
                            emitChange(key, { action: 'remove', key: key, rows: removed });
                        }
                        return removed;
                    }

                    const idx = current.rows.findIndex(function(r) { return sameId(r && r.id, input.id); });
                    if (idx === -1) return null;
                    const removed = current.rows.splice(idx, 1)[0];
                    rawSet(key, JSON.stringify(current));
                    emitChange(key, { action: 'remove', key: key, row: removed });
                    return removed;
                },

                clear: async function() {
                    const k = storagePrefix + key;
                    if (checkLocal()) localStorage.removeItem(k);
                    else memoryStore.delete(k);
                    emitChange(key, { action: 'clear', key: key });
                    return true;
                },

                on: function(input) {
                    return mw.event.on({
                        name: 'store:' + key,
                        handler: input && input.handler,
                        owner: input && input.owner
                    });
                }
            };
        }

        store.configure = function(opt) {
            if (opt && typeof opt.prefix === 'string') {
                storagePrefix = opt.prefix;
            }
        };

        mw.store = store;
    }

    if (isCommonJS) {
        module.exports = storePlugin;
    } else {
        global.mwStore = storePlugin;
        if (global.mw && typeof global.mw.use === 'function') {
            global.mw.use({ plugin: storePlugin });
        }
    }
})(typeof globalThis !== 'undefined' ? globalThis : window);

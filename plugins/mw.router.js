/**
 * mw.router.js v1.4.2 — Optional zero-dependency SPA router plugin for micro-web
 * Supports hash, history, and memory modes, :param & * wildcards, query parsing,
 * sync/async guards & views, and automatic outlet cleanup via mw.component.render.
 * Browser: load after mw.js / mw.min.js to auto-register mw.router
 * ESM/CJS: mw.use({ plugin: router, options: { mode: 'hash', base: '' } })
 */

(function(global) {
    'use strict';

    const isCommonJS = typeof module !== 'undefined' && module.exports;
    const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
    const MAX_REDIRECTS = 10;

    function isPlainObject(val) {
        return val !== null && typeof val === 'object' && !Array.isArray(val);
    }

    function isThenable(val) {
        return val !== null && (typeof val === 'object' || typeof val === 'function') && typeof val.then === 'function';
    }

    function setOwnProp(obj, key, value) {
        Object.defineProperty(obj, key, {
            value: value,
            writable: true,
            enumerable: true,
            configurable: true
        });
    }

    function safeDecode(str) {
        try {
            return decodeURIComponent(str);
        } catch (_) {
            return str;
        }
    }

    function normalizeBase(base) {
        if (typeof base !== 'string') return '';
        let b = base.trim();
        if (!b || b === '/') return '';
        if (b.charAt(0) !== '/') b = '/' + b;
        while (b.length > 1 && b.charAt(b.length - 1) === '/') {
            b = b.slice(0, -1);
        }
        return b;
    }

    function normalizePath(rawPath) {
        if (typeof rawPath !== 'string' || rawPath === '') return '/';
        let p = rawPath.trim();
        if (p.charAt(0) !== '/') p = '/' + p;
        p = p.replace(/\/{2,}/g, '/');
        if (p.length > 1 && p.charAt(p.length - 1) === '/') {
            p = p.slice(0, -1);
        }
        return p;
    }

    function parseQuery(search) {
        const out = {};
        if (!search) return out;
        const raw = search.charAt(0) === '?' ? search.slice(1) : search;
        if (!raw) return out;
        const pairs = raw.split('&');
        for (let i = 0; i < pairs.length; i++) {
            const part = pairs[i];
            if (!part) continue;
            const eq = part.indexOf('=');
            const rawKey = eq === -1 ? part : part.slice(0, eq);
            const rawVal = eq === -1 ? '' : part.slice(eq + 1);
            const key = safeDecode(rawKey.replace(/\+/g, ' '));
            if (!key || FORBIDDEN_KEYS.has(key)) continue;
            const val = safeDecode(rawVal.replace(/\+/g, ' '));
            if (Object.prototype.hasOwnProperty.call(out, key)) {
                if (Array.isArray(out[key])) out[key].push(val);
                else setOwnProp(out, key, [out[key], val]);
            } else {
                setOwnProp(out, key, val);
            }
        }
        return out;
    }

    function serializeQuery(query) {
        if (!isPlainObject(query)) return '';
        const keys = Object.keys(query);
        const parts = [];
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            if (FORBIDDEN_KEYS.has(k)) continue;
            const v = query[k];
            if (v === undefined || v === null) continue;
            const encK = encodeURIComponent(k);
            if (Array.isArray(v)) {
                for (let j = 0; j < v.length; j++) {
                    if (v[j] !== undefined && v[j] !== null) {
                        parts.push(encK + '=' + encodeURIComponent(String(v[j])));
                    }
                }
            } else {
                parts.push(encK + '=' + encodeURIComponent(String(v)));
            }
        }
        return parts.length > 0 ? '?' + parts.join('&') : '';
    }

    function parseLocation(input, extraQuery) {
        let str = typeof input === 'string' ? input.trim() : '/';
        if (!str) str = '/';
        const hashIdx = str.indexOf('#');
        if (hashIdx !== -1) str = str.slice(0, hashIdx);

        let pathPart = str;
        let searchPart = '';
        const qIdx = str.indexOf('?');
        if (qIdx !== -1) {
            pathPart = str.slice(0, qIdx);
            searchPart = str.slice(qIdx);
        }

        const path = normalizePath(pathPart);
        const query = parseQuery(searchPart);

        if (isPlainObject(extraQuery)) {
            const extraKeys = Object.keys(extraQuery);
            for (let i = 0; i < extraKeys.length; i++) {
                const k = extraKeys[i];
                if (FORBIDDEN_KEYS.has(k)) continue;
                const v = extraQuery[k];
                if (v === undefined || v === null) {
                    delete query[k];
                } else if (Array.isArray(v)) {
                    const arr = [];
                    for (let j = 0; j < v.length; j++) {
                        if (v[j] !== undefined && v[j] !== null) arr.push(String(v[j]));
                    }
                    if (arr.length > 0) setOwnProp(query, k, arr);
                    else delete query[k];
                } else {
                    setOwnProp(query, k, String(v));
                }
            }
        }

        const finalSearch = isPlainObject(extraQuery) ? serializeQuery(query) : searchPart;
        return {
            path: path,
            query: query,
            fullPath: path + finalSearch
        };
    }

    function compileRoute(def) {
        if (!isPlainObject(def) || typeof def.path !== 'string' || def.path === '') {
            throw new Error('mw.router: each route requires a non-empty "path" string');
        }
        const pattern = def.path === '*' ? '*' : normalizePath(def.path);
        const segments = pattern === '/' ? [] : pattern.split('/').filter(Boolean);
        return {
            pattern: pattern,
            segments: segments,
            render: typeof def.render === 'function' ? def.render : null,
            redirect: typeof def.redirect === 'string' && def.redirect !== '' ? def.redirect : null,
            meta: isPlainObject(def.meta) ? def.meta : {}
        };
    }

    function matchCompiled(compiled, path) {
        if (compiled.pattern === '*') {
            const params = {};
            setOwnProp(params, '*', path.charAt(0) === '/' ? path.slice(1) : path);
            return params;
        }
        const pathSegments = path === '/' ? [] : path.split('/').filter(Boolean);
        const patSegments = compiled.segments;
        const params = {};

        for (let i = 0; i < patSegments.length; i++) {
            const seg = patSegments[i];
            if (seg === '*') {
                const rest = pathSegments.slice(i).map(safeDecode).join('/');
                setOwnProp(params, '*', rest);
                return params;
            }
            if (i >= pathSegments.length) return null;
            if (seg.charAt(0) === ':') {
                const name = seg.slice(1);
                if (name && !FORBIDDEN_KEYS.has(name)) {
                    setOwnProp(params, name, safeDecode(pathSegments[i]));
                }
            } else if (seg !== pathSegments[i]) {
                return null;
            }
        }

        return pathSegments.length === patSegments.length ? params : null;
    }

    function routerPlugin(ctx) {
        const mw = ctx && ctx.mw;
        const pluginOptions = ctx && ctx.options;
        if (!mw) {
            throw new Error('mw.router plugin requires a "mw" instance');
        }

        const defaultMode = (pluginOptions && pluginOptions.mode) || 'hash';
        const defaultBase = normalizeBase(pluginOptions && pluginOptions.base);

        function createRouter(spec) {
            if (!isPlainObject(spec)) {
                throw new Error('mw.router requires an options object');
            }
            if (!Array.isArray(spec.routes)) {
                throw new Error('mw.router requires a "routes" array');
            }

            const target = spec.target || null;
            const mode = spec.mode || defaultMode;
            if (mode !== 'hash' && mode !== 'history' && mode !== 'memory') {
                throw new Error('mw.router: "mode" must be "hash", "history", or "memory"');
            }

            const base = spec.base !== undefined ? normalizeBase(spec.base) : defaultBase;
            const compiledRoutes = spec.routes.map(compileRoute);
            const notFound = typeof spec.notFound === 'function' ? spec.notFound : null;
            const before = typeof spec.before === 'function' ? spec.before : null;
            const interceptLinks = spec.interceptLinks !== undefined ? Boolean(spec.interceptLinks) : (mode === 'history');

            const win = typeof window !== 'undefined' ? window : null;
            const doc = typeof document !== 'undefined' ? document : null;

            const memoryEntries = [parseLocation(spec.initialPath || '/').fullPath];
            let memoryIndex = 0;

            let currentState = null;
            let started = false;
            let navSeq = 0;
            let onWindowEvent = null;
            let onLinkClick = null;

            function stripBase(pathname) {
                if (!base) return pathname || '/';
                if (pathname === base) return '/';
                if (pathname.indexOf(base + '/') === 0) return pathname.slice(base.length);
                return pathname || '/';
            }

            function readBrowserLocation() {
                if (mode === 'memory') {
                    return memoryEntries[memoryIndex] || '/';
                }
                if (!win || !win.location) return '/';
                if (mode === 'hash') {
                    const h = win.location.hash || '';
                    return h.charAt(0) === '#' ? (h.slice(1) || '/') : '/';
                }
                const pathPart = stripBase(win.location.pathname || '/');
                const searchPart = win.location.search || '';
                return pathPart + searchPart;
            }

            function formatHref(fullPath) {
                if (mode === 'hash') return '#' + fullPath;
                if (mode === 'history') return base + fullPath;
                return fullPath;
            }

            function writeUrl(fullPath, replace) {
                if (mode === 'memory') {
                    if (replace) {
                        memoryEntries[memoryIndex] = fullPath;
                    } else {
                        memoryEntries.splice(memoryIndex + 1);
                        memoryEntries.push(fullPath);
                        memoryIndex = memoryEntries.length - 1;
                    }
                    return;
                }
                if (!win || !win.location) return;
                const url = formatHref(fullPath);
                if (mode === 'hash') {
                    if (win.location.hash === url) return;
                    if (replace && win.history && typeof win.history.replaceState === 'function') {
                        win.history.replaceState(null, '', url);
                    } else if (replace && typeof win.location.replace === 'function') {
                        win.location.replace(url);
                    } else {
                        win.location.hash = url;
                    }
                    return;
                }
                if (win.history) {
                    if (replace && typeof win.history.replaceState === 'function') {
                        win.history.replaceState(null, '', url);
                    } else if (typeof win.history.pushState === 'function') {
                        win.history.pushState(null, '', url);
                    }
                }
            }

            function resolveRoute(rawFullPath) {
                const loc = parseLocation(rawFullPath);
                for (let i = 0; i < compiledRoutes.length; i++) {
                    const route = compiledRoutes[i];
                    const params = matchCompiled(route, loc.path);
                    if (params !== null) {
                        return {
                            route: route,
                            state: {
                                path: loc.path,
                                fullPath: loc.fullPath,
                                pattern: route.pattern,
                                params: params,
                                query: loc.query,
                                meta: route.meta,
                                matched: true
                            }
                        };
                    }
                }
                return {
                    route: null,
                    state: {
                        path: loc.path,
                        fullPath: loc.fullPath,
                        pattern: null,
                        params: {},
                        query: loc.query,
                        meta: {},
                        matched: false
                    }
                };
            }

            function mountView(view) {
                if (!target || view === undefined) return;
                mw.component.render({ target: target, children: view });
            }

            function finishCommit(state, route, source, replace, seq) {
                if (seq !== navSeq) return;
                const prev = currentState;

                if (source === 'go' || source === 'redirect') {
                    writeUrl(state.fullPath, Boolean(replace));
                }

                currentState = state;

                const renderFn = route ? route.render : notFound;
                const renderCtx = {
                    path: state.path,
                    fullPath: state.fullPath,
                    pattern: state.pattern,
                    params: state.params,
                    query: state.query,
                    meta: state.meta,
                    matched: state.matched,
                    router: api
                };

                function afterMount() {
                    if (seq !== navSeq) return;
                    if (mw.event && typeof mw.event.emit === 'function') {
                        mw.event.emit({ name: 'router:change', payload: { to: state, from: prev } });
                    }
                }

                if (renderFn) {
                    const out = renderFn(renderCtx);
                    if (isThenable(out)) {
                        return out.then(function(resolved) {
                            if (seq !== navSeq) return;
                            mountView(resolved);
                            afterMount();
                        });
                    }
                    mountView(out);
                } else if (target && !route) {
                    mw.component.clear({ target: target });
                }

                afterMount();
            }

            function cancelBrowserNav(restoreMemoryIndex) {
                if (mode === 'memory' && typeof restoreMemoryIndex === 'number') {
                    memoryIndex = restoreMemoryIndex;
                    return;
                }
                if (!currentState) return;
                if (mode === 'hash' || mode === 'history') {
                    writeUrl(currentState.fullPath, true);
                }
            }

            function navigate(rawFullPath, opts) {
                const source = opts.source;
                const replace = Boolean(opts.replace);
                const redirects = opts.redirects || 0;
                const seq = opts.seq !== undefined ? opts.seq : ++navSeq;

                if (redirects > MAX_REDIRECTS) {
                    throw new Error('mw.router: redirect loop detected (exceeded ' + MAX_REDIRECTS + ' redirects)');
                }

                const resolved = resolveRoute(rawFullPath);
                const route = resolved.route;
                const to = resolved.state;

                if (route && route.redirect) {
                    const nextLoc = parseLocation(route.redirect);
                    return navigate(nextLoc.fullPath, {
                        source: 'redirect',
                        replace: source === 'go' ? replace : true,
                        redirects: redirects + 1,
                        seq: seq
                    });
                }

                if (source === 'go' && currentState && currentState.fullPath === to.fullPath) {
                    return;
                }

                const from = currentState;

                function handleGuardResult(decision) {
                    if (seq !== navSeq) return;
                    if (decision === false) {
                        if (source === 'browser') cancelBrowserNav(opts.restoreMemoryIndex);
                        return;
                    }
                    if (typeof decision === 'string' && decision !== '') {
                        const nextLoc = parseLocation(decision);
                        return navigate(nextLoc.fullPath, {
                            source: 'redirect',
                            replace: source === 'go' ? replace : true,
                            redirects: redirects + 1,
                            seq: seq
                        });
                    }
                    return finishCommit(to, route, source, replace, seq);
                }

                if (before) {
                    const decision = before({ to: to, from: from });
                    if (isThenable(decision)) {
                        return decision.then(handleGuardResult);
                    }
                    return handleGuardResult(decision);
                }

                return finishCommit(to, route, source, replace, seq);
            }

            const api = {
                start: function() {
                    if (started) return api;
                    started = true;

                    if (win && (mode === 'hash' || mode === 'history')) {
                        onWindowEvent = function() {
                            const nextPath = readBrowserLocation();
                            if (currentState && parseLocation(nextPath).fullPath === currentState.fullPath) {
                                return;
                            }
                            navigate(nextPath, { source: 'browser', replace: false });
                        };
                        win.addEventListener(mode === 'hash' ? 'hashchange' : 'popstate', onWindowEvent);
                    }

                    if (doc && interceptLinks && mode === 'history') {
                        onLinkClick = function(e) {
                            if (!e || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
                                return;
                            }
                            const el = e.target && typeof e.target.closest === 'function' ? e.target.closest('a[href]') : null;
                            if (!el) return;
                            const tgt = el.getAttribute('target');
                            if (tgt && tgt !== '_self') return;
                            if (el.hasAttribute('download') || el.hasAttribute('data-mw-native')) return;
                            if ((el.getAttribute('rel') || '').toLowerCase() === 'external') return;

                            const rawHref = el.getAttribute('href');
                            if (!rawHref || rawHref.charAt(0) === '#' || !win || !win.location) return;
                            let parsed;
                            try {
                                parsed = new URL(rawHref, win.location.href);
                            } catch (_) {
                                return;
                            }
                            if (parsed.origin !== win.location.origin) return;
                            if (base && parsed.pathname !== base && parsed.pathname.indexOf(base + '/') !== 0) return;
                            e.preventDefault();
                            api.go({ path: stripBase(parsed.pathname) + parsed.search });
                        };
                        doc.addEventListener('click', onLinkClick);
                    }

                    navigate(readBrowserLocation(), { source: 'start', replace: true });
                    return api;
                },

                stop: function() {
                    if (!started) return;
                    started = false;
                    navSeq++;
                    if (win && onWindowEvent) {
                        win.removeEventListener(mode === 'hash' ? 'hashchange' : 'popstate', onWindowEvent);
                        onWindowEvent = null;
                    }
                    if (doc && onLinkClick) {
                        doc.removeEventListener('click', onLinkClick);
                        onLinkClick = null;
                    }
                },

                go: function(opt) {
                    if (!isPlainObject(opt) || typeof opt.path !== 'string' || opt.path === '') {
                        throw new Error('mw.router.go requires an object with a non-empty "path"');
                    }
                    const loc = parseLocation(opt.path, opt.query);
                    return navigate(loc.fullPath, { source: 'go', replace: Boolean(opt.replace) });
                },

                back: function() {
                    if (mode === 'memory') {
                        if (memoryIndex <= 0) return;
                        const prevIdx = memoryIndex;
                        memoryIndex--;
                        return navigate(memoryEntries[memoryIndex], { source: 'browser', replace: false, restoreMemoryIndex: prevIdx });
                    }
                    if (win && win.history && typeof win.history.back === 'function') win.history.back();
                },

                forward: function() {
                    if (mode === 'memory') {
                        if (memoryIndex >= memoryEntries.length - 1) return;
                        const prevIdx = memoryIndex;
                        memoryIndex++;
                        return navigate(memoryEntries[memoryIndex], { source: 'browser', replace: false, restoreMemoryIndex: prevIdx });
                    }
                    if (win && win.history && typeof win.history.forward === 'function') win.history.forward();
                },

                current: function() {
                    return currentState;
                },

                href: function(opt) {
                    if (!isPlainObject(opt) || typeof opt.path !== 'string' || opt.path === '') {
                        throw new Error('mw.router.href requires an object with a non-empty "path"');
                    }
                    const loc = parseLocation(opt.path, opt.query);
                    return formatHref(loc.fullPath);
                },

                on: function(opt) {
                    return mw.event.on({
                        name: 'router:change',
                        handler: opt && opt.handler,
                        owner: opt && opt.owner
                    });
                }
            };

            return api;
        }

        mw.router = createRouter;
    }

    if (isCommonJS) {
        module.exports = routerPlugin;
    } else {
        global.mwRouter = routerPlugin;
        if (global.mw && typeof global.mw.use === 'function') {
            global.mw.use({ plugin: routerPlugin });
        }
    }
})(typeof globalThis !== 'undefined' ? globalThis : window);

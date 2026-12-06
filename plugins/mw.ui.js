/**
 * mw.ui.js v1.4.2 — Optional zero-dependency UI primitives plugin for micro-web
 * 5 core widgets: modal, confirm, toast, tabs, dropdown + configure()
 * Auto-injects minimal CSS-variable styles (opt-out with injectStyles: false).
 * Browser: load after mw.js / mw.min.js to auto-register mw.ui
 * ESM/CJS: mw.use({ plugin: ui, options: { injectStyles: true } })
 */

(function(global) {
    'use strict';

    const isCommonJS = typeof module !== 'undefined' && module.exports;
    const STYLE_ID = 'mw-ui-styles';

    const BASE_CSS = [
        ':root{',
        '--mw-ui-bg:#f8fafc;--mw-ui-surface:#ffffff;--mw-ui-ink:#0f172a;--mw-ui-muted:#64748b;',
        '--mw-ui-border:#e2e8f0;--mw-ui-accent:#3b5bdb;--mw-ui-accent-ink:#ffffff;',
        '--mw-ui-success:#0ca678;--mw-ui-warn:#e67700;--mw-ui-danger:#e03131;',
        '--mw-ui-toast-bg:#1e293b;--mw-ui-toast-ink:#f8fafc;',
        '--mw-ui-radius:10px;--mw-ui-shadow:0 12px 32px rgba(15,23,42,.16);--mw-ui-z:1000;',
        '}',
        '.mw-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;font:inherit;font-size:13px;font-weight:600;padding:8px 14px;border-radius:8px;border:1px solid var(--mw-ui-border);background:var(--mw-ui-surface);color:var(--mw-ui-ink);cursor:pointer;line-height:1.2;transition:background .15s,border-color .15s;}',
        '.mw-btn:hover:not(:disabled){background:var(--mw-ui-bg);}',
        '.mw-btn:disabled{opacity:.5;cursor:not-allowed;}',
        '.mw-btn-primary{background:var(--mw-ui-accent);border-color:var(--mw-ui-accent);color:var(--mw-ui-accent-ink);}',
        '.mw-btn-primary:hover:not(:disabled){filter:brightness(.94);background:var(--mw-ui-accent);}',
        '.mw-btn-danger{background:var(--mw-ui-danger);border-color:var(--mw-ui-danger);color:#fff;}',
        '.mw-btn-danger:hover:not(:disabled){filter:brightness(.94);background:var(--mw-ui-danger);}',
        '.mw-modal-backdrop{position:fixed;inset:0;z-index:var(--mw-ui-z);background:rgba(15,23,42,.48);display:flex;align-items:center;justify-content:center;padding:16px;}',
        '.mw-modal{width:100%;max-width:460px;max-height:calc(100vh - 32px);display:flex;flex-direction:column;background:var(--mw-ui-surface);color:var(--mw-ui-ink);border:1px solid var(--mw-ui-border);border-radius:var(--mw-ui-radius);box-shadow:var(--mw-ui-shadow);outline:none;overflow:hidden;}',
        '.mw-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid var(--mw-ui-border);}',
        '.mw-modal-title{margin:0;font-size:16px;font-weight:700;}',
        '.mw-modal-close{background:none;border:0;color:var(--mw-ui-muted);font-size:20px;line-height:1;padding:4px 8px;border-radius:6px;cursor:pointer;}',
        '.mw-modal-close:hover{background:var(--mw-ui-bg);color:var(--mw-ui-ink);}',
        '.mw-modal-body{padding:18px 20px;overflow-y:auto;font-size:14px;line-height:1.5;}',
        '.mw-modal-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:12px 20px;border-top:1px solid var(--mw-ui-border);background:var(--mw-ui-bg);}',
        '.mw-toast-host{position:fixed;z-index:calc(var(--mw-ui-z) + 10);display:flex;flex-direction:column;gap:8px;max-width:360px;width:calc(100% - 32px);pointer-events:none;}',
        '.mw-toast-host[data-pos="top-right"]{top:16px;right:16px;}',
        '.mw-toast-host[data-pos="top-left"]{top:16px;left:16px;}',
        '.mw-toast-host[data-pos="top-center"]{top:16px;left:50%;transform:translateX(-50%);}',
        '.mw-toast-host[data-pos="bottom-right"]{bottom:16px;right:16px;}',
        '.mw-toast-host[data-pos="bottom-left"]{bottom:16px;left:16px;}',
        '.mw-toast-host[data-pos="bottom-center"]{bottom:16px;left:50%;transform:translateX(-50%);}',
        '.mw-toast{pointer-events:auto;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;border-radius:var(--mw-ui-radius);background:var(--mw-ui-toast-bg);color:var(--mw-ui-toast-ink);font-size:13px;line-height:1.4;box-shadow:var(--mw-ui-shadow);border:1px solid rgba(148,163,184,.22);border-left:4px solid var(--mw-ui-accent);}',
        '.mw-toast[data-type="success"]{border-left-color:var(--mw-ui-success);}',
        '.mw-toast[data-type="warn"]{border-left-color:var(--mw-ui-warn);}',
        '.mw-toast[data-type="error"]{border-left-color:var(--mw-ui-danger);}',
        '.mw-toast-actions{display:inline-flex;align-items:center;gap:6px;flex-shrink:0;}',
        '.mw-toast-act{background:rgba(255,255,255,.16);border:0;color:var(--mw-ui-toast-ink);font:inherit;font-size:12px;font-weight:600;padding:4px 8px;border-radius:6px;cursor:pointer;}',
        '.mw-toast-act:hover{background:rgba(255,255,255,.26);}',
        '.mw-toast-close{background:none;border:0;color:var(--mw-ui-toast-ink);opacity:.75;font-size:16px;line-height:1;padding:2px 6px;cursor:pointer;}',
        '.mw-toast-close:hover{opacity:1;}',
        '.mw-tabs{display:flex;flex-direction:column;}',
        '.mw-tablist{display:flex;gap:4px;border-bottom:1px solid var(--mw-ui-border);flex-wrap:wrap;}',
        '.mw-tab{font:inherit;font-size:13px;font-weight:600;padding:9px 14px;background:none;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;color:var(--mw-ui-muted);cursor:pointer;transition:color .15s,border-color .15s;}',
        '.mw-tab:hover:not(:disabled){color:var(--mw-ui-ink);}',
        '.mw-tab[aria-selected="true"]{color:var(--mw-ui-accent);border-bottom-color:var(--mw-ui-accent);}',
        '.mw-tab:disabled{opacity:.45;cursor:not-allowed;}',
        '.mw-tabpanel{padding:16px 0;}',
        '.mw-dropdown{position:relative;display:inline-block;}',
        '.mw-menu{position:absolute;top:calc(100% + 6px);left:0;min-width:170px;max-height:min(65vh,420px);overflow-y:auto;z-index:calc(var(--mw-ui-z) - 10);background:var(--mw-ui-surface);border:1px solid var(--mw-ui-border);border-radius:var(--mw-ui-radius);box-shadow:var(--mw-ui-shadow);padding:5px;display:flex;flex-direction:column;gap:2px;}',
        '.mw-menu[data-align="right"]{left:auto;right:0;}',
        '.mw-menu[data-placement="top"]{top:auto;bottom:calc(100% + 6px);}',
        '.mw-menu[hidden]{display:none;}',
        '.mw-menu-item{width:100%;text-align:left;font:inherit;font-size:13px;padding:7px 10px;border:0;border-radius:6px;background:none;color:var(--mw-ui-ink);cursor:pointer;}',
        '.mw-menu-item:hover:not(:disabled),.mw-menu-item:focus:not(:disabled){background:var(--mw-ui-bg);outline:none;}',
        '.mw-menu-item[data-danger="true"]{color:var(--mw-ui-danger);}',
        '.mw-menu-item:disabled{opacity:.45;cursor:not-allowed;}',
        '.mw-menu-divider{height:1px;margin:4px 0;background:var(--mw-ui-border);border:0;}'
    ].join('');

    function isPlainObject(val) {
        return val !== null && typeof val === 'object' && !Array.isArray(val);
    }

    function isDomNode(val) {
        return typeof Node !== 'undefined' && val instanceof Node;
    }

    const FOCUSABLE_SELECTOR = 'a[href], button, input, select, textarea, [tabindex]';

    function safeFocus(el) {
        if (el && typeof el.focus === 'function') {
            try { el.focus(); } catch (_) {}
        }
    }

    function getFocusable(container) {
        if (!container || typeof container.querySelectorAll !== 'function') return [];
        const nodes = container.querySelectorAll(FOCUSABLE_SELECTOR);
        const out = [];
        for (let i = 0; i < nodes.length; i++) {
            const el = nodes[i];
            if (!el) continue;
            if (el.disabled || (el.hasAttribute && (el.hasAttribute('disabled') || el.hasAttribute('hidden')))) continue;
            if (el.tagName === 'INPUT' && el.type === 'hidden') continue;
            const ti = el.getAttribute ? el.getAttribute('tabindex') : null;
            if (ti !== null && Number(ti) < 0) continue;
            if (typeof getComputedStyle === 'function') {
                try {
                    const cs = getComputedStyle(el);
                    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) continue;
                } catch (_) {}
            }
            out.push(el);
        }
        return out;
    }

    function uiPlugin(ctx) {
        const mw = ctx && ctx.mw;
        const pluginOptions = ctx && ctx.options;
        if (!mw) {
            throw new Error('mw.ui plugin requires a "mw" instance');
        }

        const h = mw.element.h;
        const render = mw.component.render;
        const destroy = mw.component.destroy;
        const onDestroy = mw.component.onDestroy;

        let config = {
            injectStyles: pluginOptions && pluginOptions.injectStyles !== undefined ? Boolean(pluginOptions.injectStyles) : true,
            toastPosition: (pluginOptions && pluginOptions.toastPosition) || 'bottom-right',
            toastDuration: (pluginOptions && typeof pluginOptions.toastDuration === 'number') ? pluginOptions.toastDuration : 3200
        };

        let idSeq = 0;
        const modalStack = [];
        const toastHosts = new Map();
        const openDropdowns = new Set();
        let savedBodyOverflow = null;

        function nextId(prefix) {
            return prefix + '-' + (++idSeq);
        }

        function ensureStyles() {
            if (!config.injectStyles) return;
            if (typeof document === 'undefined' || !document.head) return;
            if (typeof document.getElementById === 'function' && document.getElementById(STYLE_ID)) return;
            const styleEl = h({ tag: 'style', id: STYLE_ID, text: BASE_CSS });
            document.head.appendChild(styleEl);
        }

        function lockBodyScroll() {
            if (typeof document === 'undefined' || !document.body || !document.body.style) return;
            if (modalStack.length === 1) {
                savedBodyOverflow = document.body.style.overflow || '';
                document.body.style.overflow = 'hidden';
            }
        }

        function unlockBodyScroll() {
            if (typeof document === 'undefined' || !document.body || !document.body.style) return;
            if (modalStack.length === 0 && savedBodyOverflow !== null) {
                document.body.style.overflow = savedBodyOverflow;
                savedBodyOverflow = null;
            }
        }

        function getToastHost(pos) {
            if (toastHosts.has(pos)) {
                const existing = toastHosts.get(pos);
                if (existing.parentNode) return existing;
                toastHosts.delete(pos);
            }
            const host = h({
                tag: 'div',
                class: 'mw-toast-host',
                'data-pos': pos,
                role: 'region',
                'aria-live': 'polite',
                'aria-label': 'Notifications'
            });
            document.body.appendChild(host);
            toastHosts.set(pos, host);
            return host;
        }

        const ui = {
            configure: function(opt) {
                if (!isPlainObject(opt)) return;
                if (opt.injectStyles !== undefined) config.injectStyles = Boolean(opt.injectStyles);
                if (typeof opt.toastPosition === 'string' && opt.toastPosition) config.toastPosition = opt.toastPosition;
                if (typeof opt.toastDuration === 'number' && opt.toastDuration >= 0) config.toastDuration = opt.toastDuration;
            },

            toast: function(opt) {
                if (!isPlainObject(opt) || typeof opt.message !== 'string' || opt.message === '') {
                    throw new Error('mw.ui.toast requires an object with a non-empty "message"');
                }
                ensureStyles();

                const type = opt.type || 'info';
                const pos = opt.position || config.toastPosition;
                const duration = typeof opt.duration === 'number' ? opt.duration : config.toastDuration;
                const host = getToastHost(pos);

                let closed = false;
                let timer = null;

                function close() {
                    if (closed) return;
                    closed = true;
                    if (timer !== null) {
                        clearTimeout(timer);
                        timer = null;
                    }
                    destroy({ target: toastEl });
                    if (host.childNodes && host.childNodes.length === 0) {
                        destroy({ target: host });
                        toastHosts.delete(pos);
                    }
                    if (typeof opt.onClose === 'function') opt.onClose();
                }

                const actions = [];
                if (isPlainObject(opt.action) && typeof opt.action.label === 'string') {
                    actions.push(h({
                        tag: 'button',
                        type: 'button',
                        class: 'mw-toast-act',
                        text: opt.action.label,
                        onClick: function() {
                            if (typeof opt.action.onClick === 'function') opt.action.onClick();
                            close();
                        }
                    }));
                }
                actions.push(h({
                    tag: 'button',
                    type: 'button',
                    class: 'mw-toast-close',
                    'aria-label': 'Dismiss notification',
                    text: '\u00d7',
                    onClick: close
                }));

                const toastEl = h({
                    tag: 'div',
                    class: 'mw-toast',
                    'data-type': type,
                    role: type === 'error' ? 'alert' : 'status',
                    children: [
                        h({ tag: 'span', class: 'mw-toast-msg', text: opt.message }),
                        h({ tag: 'div', class: 'mw-toast-actions', children: actions })
                    ]
                });

                onDestroy({ target: toastEl, handler: close });
                host.appendChild(toastEl);
                if (duration > 0) {
                    timer = setTimeout(close, duration);
                }

                return { el: toastEl, close: close };
            },

            modal: function(opt) {
                if (!isPlainObject(opt)) {
                    throw new Error('mw.ui.modal requires an options object');
                }
                ensureStyles();

                const closable = opt.closable !== false;
                const closeOnBackdrop = opt.closeOnBackdrop !== false;
                const closeOnEsc = opt.closeOnEsc !== false;
                const titleId = opt.title ? nextId('mw-modal-title') : null;
                const prevActive = typeof document !== 'undefined' ? document.activeElement : null;

                let closed = false;
                const stackEntry = { close: null };

                function onKeyDown(e) {
                    if (!e || modalStack[modalStack.length - 1] !== stackEntry) return;
                    if (e.key === 'Escape') {
                        if (!closeOnEsc) return;
                        e.preventDefault();
                        close();
                        return;
                    }
                    if (e.key === 'Tab') {
                        const list = getFocusable(dialogEl);
                        if (list.length === 0) {
                            e.preventDefault();
                            safeFocus(dialogEl);
                            return;
                        }
                        const first = list[0];
                        const last = list[list.length - 1];
                        const active = typeof document !== 'undefined' ? document.activeElement : null;
                        const inside = Boolean(active && dialogEl.contains(active));
                        if (e.shiftKey) {
                            if (!inside || active === first || active === dialogEl) {
                                e.preventDefault();
                                safeFocus(last);
                            }
                        } else if (!inside || active === last) {
                            e.preventDefault();
                            safeFocus(first);
                        }
                    }
                }

                function close() {
                    if (closed) return;
                    closed = true;
                    const idx = modalStack.indexOf(stackEntry);
                    if (idx !== -1) modalStack.splice(idx, 1);
                    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
                        document.removeEventListener('keydown', onKeyDown);
                    }
                    destroy({ target: backdrop });
                    unlockBodyScroll();
                    safeFocus(prevActive);
                    if (typeof opt.onClose === 'function') opt.onClose();
                }

                stackEntry.close = close;

                const parts = [];
                if (opt.title || closable) {
                    const headChildren = [];
                    if (opt.title) {
                        headChildren.push(h({ tag: 'h2', id: titleId, class: 'mw-modal-title', text: opt.title }));
                    } else {
                        headChildren.push(h({ tag: 'span' }));
                    }
                    if (closable) {
                        headChildren.push(h({
                            tag: 'button',
                            type: 'button',
                            class: 'mw-modal-close',
                            'aria-label': 'Close modal',
                            text: '\u00d7',
                            onClick: close
                        }));
                    }
                    parts.push(h({ tag: 'div', class: 'mw-modal-head', children: headChildren }));
                }

                if (opt.body !== undefined && opt.body !== null) {
                    parts.push(h({ tag: 'div', class: 'mw-modal-body', children: opt.body }));
                }

                if (opt.footer !== undefined && opt.footer !== null) {
                    parts.push(h({ tag: 'div', class: 'mw-modal-foot', children: opt.footer }));
                }

                const dialogProps = {
                    tag: 'div',
                    class: 'mw-modal',
                    role: 'dialog',
                    'aria-modal': 'true',
                    tabindex: '-1',
                    children: parts
                };
                if (titleId) dialogProps['aria-labelledby'] = titleId;
                if (typeof opt.width === 'string' && opt.width) {
                    dialogProps.style = { maxWidth: opt.width };
                }

                const dialogEl = h(dialogProps);
                const backdrop = h({
                    tag: 'div',
                    class: 'mw-modal-backdrop',
                    onClick: function(e) {
                        if (closeOnBackdrop && e && e.target === backdrop) {
                            close();
                        }
                    },
                    children: dialogEl
                });

                onDestroy({ target: backdrop, handler: close });
                modalStack.push(stackEntry);
                lockBodyScroll();
                document.body.appendChild(backdrop);

                if (typeof document.addEventListener === 'function') {
                    document.addEventListener('keydown', onKeyDown);
                }
                safeFocus(dialogEl);

                return { el: backdrop, dialogEl: dialogEl, close: close };
            },

            confirm: function(opt) {
                if (!isPlainObject(opt) || (opt.message === undefined || opt.message === null)) {
                    throw new Error('mw.ui.confirm requires an object with "message"');
                }
                return new Promise(function(resolve) {
                    let settled = false;
                    let handle = null;

                    function finish(result) {
                        if (settled) return;
                        settled = true;
                        if (handle) handle.close();
                        resolve(result);
                    }

                    const cancelBtn = h({
                        tag: 'button',
                        type: 'button',
                        class: 'mw-btn',
                        text: opt.cancelText || 'Cancel',
                        onClick: function() { finish(false); }
                    });
                    const okBtn = h({
                        tag: 'button',
                        type: 'button',
                        class: ['mw-btn', opt.danger ? 'mw-btn-danger' : 'mw-btn-primary'],
                        text: opt.confirmText || 'Confirm',
                        onClick: function() { finish(true); }
                    });

                    handle = ui.modal({
                        title: opt.title !== undefined ? opt.title : 'Confirm',
                        body: opt.message,
                        footer: [cancelBtn, okBtn],
                        closable: opt.closable,
                        closeOnBackdrop: opt.closeOnBackdrop,
                        closeOnEsc: opt.closeOnEsc,
                        onClose: function() { finish(false); }
                    });
                    safeFocus(okBtn);
                });
            },

            tabs: function(opt) {
                if (!isPlainObject(opt) || !Array.isArray(opt.items) || opt.items.length === 0) {
                    throw new Error('mw.ui.tabs requires an object with a non-empty "items" array');
                }
                ensureStyles();

                const groupId = nextId('mw-tabs');
                const items = opt.items;
                const tabBtns = [];
                const itemMap = new Map();

                let activeId = null;

                function findFirstEnabled() {
                    for (let i = 0; i < items.length; i++) {
                        if (!items[i].disabled) return items[i].id;
                    }
                    return items[0].id;
                }

                const panelId = groupId + '-panel';
                const panelEl = h({
                    tag: 'div',
                    id: panelId,
                    class: 'mw-tabpanel',
                    role: 'tabpanel'
                });

                function moveFocus(currentIdx, step) {
                    const len = items.length;
                    for (let offset = 1; offset <= len; offset++) {
                        const idx = (currentIdx + step * offset + len * 2) % len;
                        if (!items[idx].disabled) {
                            select({ id: items[idx].id });
                            safeFocus(tabBtns[idx]);
                            return;
                        }
                    }
                }

                for (let i = 0; i < items.length; i++) {
                    const item = items[i];
                    if (!isPlainObject(item) || typeof item.id !== 'string' || item.id === '') {
                        throw new Error('mw.ui.tabs: each item requires a non-empty string "id"');
                    }
                    const btnId = groupId + '-tab-' + i;
                    const idx = i;
                    const btn = h({
                        tag: 'button',
                        type: 'button',
                        id: btnId,
                        class: 'mw-tab',
                        role: 'tab',
                        'aria-selected': 'false',
                        'aria-controls': panelId,
                        tabindex: '-1',
                        disabled: Boolean(item.disabled),
                        text: item.label || item.id,
                        onClick: function() {
                            if (!item.disabled) select({ id: item.id });
                        },
                        onKeyDown: function(e) {
                            if (!e) return;
                            if (e.key === 'ArrowRight') { e.preventDefault(); moveFocus(idx, 1); }
                            else if (e.key === 'ArrowLeft') { e.preventDefault(); moveFocus(idx, -1); }
                            else if (e.key === 'Home') { e.preventDefault(); moveFocus(items.length - 1, 1); }
                            else if (e.key === 'End') { e.preventDefault(); moveFocus(0, -1); }
                        }
                    });
                    tabBtns.push(btn);
                    itemMap.set(item.id, { item: item, btn: btn, btnId: btnId });
                }

                const listEl = h({
                    tag: 'div',
                    class: 'mw-tablist',
                    role: 'tablist',
                    children: tabBtns
                });

                const rootEl = h({
                    tag: 'div',
                    class: 'mw-tabs',
                    children: [listEl, panelEl]
                });

                function select(spec) {
                    const id = spec && spec.id;
                    const entry = itemMap.get(id);
                    if (!entry || entry.item.disabled) return;
                    if (activeId === id) return;
                    const prevId = activeId;
                    activeId = id;

                    itemMap.forEach(function(info, key) {
                        const selected = key === id;
                        render({
                            target: info.btn,
                            'aria-selected': selected ? 'true' : 'false',
                            tabindex: selected ? '0' : '-1'
                        });
                    });

                    const rawContent = typeof entry.item.content === 'function'
                        ? entry.item.content()
                        : entry.item.content;

                    render({
                        target: panelEl,
                        'aria-labelledby': entry.btnId,
                        children: rawContent !== undefined ? rawContent : null
                    });

                    if (prevId !== null && typeof opt.onChange === 'function') {
                        opt.onChange({ id: id, prevId: prevId });
                    }
                }

                const initialId = (typeof opt.active === 'string' && itemMap.has(opt.active) && !itemMap.get(opt.active).item.disabled)
                    ? opt.active
                    : findFirstEnabled();
                select({ id: initialId });

                if (opt.target) {
                    render({ target: opt.target, children: rootEl });
                }

                return {
                    el: rootEl,
                    select: select,
                    current: function() { return activeId; },
                    destroy: function() { destroy({ target: rootEl }); }
                };
            },

            dropdown: function(opt) {
                if (!isPlainObject(opt) || !opt.trigger || !Array.isArray(opt.items)) {
                    throw new Error('mw.ui.dropdown requires an object with "trigger" and "items"');
                }
                ensureStyles();

                const menuId = nextId('mw-menu');
                const align = opt.align === 'right' ? 'right' : 'left';
                let opened = false;
                const menuItemEls = [];

                const triggerEl = isDomNode(opt.trigger)
                    ? opt.trigger
                    : h({ tag: 'button', type: 'button', class: 'mw-btn mw-dropdown-trigger', text: String(opt.trigger) });

                const menuChildren = [];
                for (let i = 0; i < opt.items.length; i++) {
                    const item = opt.items[i];
                    if (!isPlainObject(item)) continue;
                    if (item.divider) {
                        menuChildren.push(h({ tag: 'hr', class: 'mw-menu-divider', role: 'separator' }));
                        continue;
                    }
                    const btn = h({
                        tag: 'button',
                        type: 'button',
                        class: 'mw-menu-item',
                        role: 'menuitem',
                        disabled: Boolean(item.disabled),
                        'data-danger': item.danger ? 'true' : null,
                        text: item.label || item.id || '',
                        onClick: function() {
                            if (item.disabled) return;
                            close();
                            if (typeof item.onClick === 'function') item.onClick({ item: item });
                            if (typeof opt.onSelect === 'function') opt.onSelect({ item: item, id: item.id });
                        }
                    });
                    menuItemEls.push(btn);
                    menuChildren.push(btn);
                }

                const menuEl = h({
                    tag: 'div',
                    id: menuId,
                    class: 'mw-menu',
                    role: 'menu',
                    'data-align': align,
                    hidden: true,
                    children: menuChildren
                });

                const rootEl = h({
                    tag: 'div',
                    class: 'mw-dropdown',
                    children: [triggerEl, menuEl]
                });

                function enabledItems() {
                    const out = [];
                    for (let i = 0; i < menuItemEls.length; i++) {
                        if (!menuItemEls[i].hasAttribute('disabled')) out.push(menuItemEls[i]);
                    }
                    return out;
                }

                function onDocClick(e) {
                    if (!opened) return;
                    if (e && e.target && rootEl.contains(e.target)) return;
                    close();
                }

                function onDocKeyDown(e) {
                    if (!opened || !e) return;
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        close();
                        safeFocus(triggerEl);
                        return;
                    }
                    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                        const list = enabledItems();
                        if (list.length === 0) return;
                        e.preventDefault();
                        const cur = typeof document !== 'undefined' ? list.indexOf(document.activeElement) : -1;
                        const next = e.key === 'ArrowDown'
                            ? (cur + 1) % list.length
                            : (cur <= 0 ? list.length - 1 : cur - 1);
                        safeFocus(list[next]);
                    }
                }

                const handle = {
                    el: rootEl,
                    open: open,
                    close: close,
                    toggle: toggle,
                    isOpen: function() { return opened; },
                    destroy: function() {
                        close();
                        destroy({ target: rootEl });
                    }
                };

                function updateMenuPlacement() {
                    if (typeof triggerEl.getBoundingClientRect !== 'function'
                        || typeof menuEl.getBoundingClientRect !== 'function'
                        || typeof window === 'undefined'
                        || typeof window.innerHeight !== 'number') {
                        return;
                    }
                    const tr = triggerEl.getBoundingClientRect();
                    const mr = menuEl.getBoundingClientRect();
                    const spaceBelow = window.innerHeight - tr.bottom;
                    const spaceAbove = tr.top;
                    const flipTop = spaceBelow < (mr.height || 0) + 12 && spaceAbove > spaceBelow;
                    render({ target: menuEl, 'data-placement': flipTop ? 'top' : 'bottom' });
                }

                function open() {
                    if (opened) return;
                    openDropdowns.forEach(function(other) {
                        if (other !== handle) other.close();
                    });
                    opened = true;
                    openDropdowns.add(handle);
                    render({ target: triggerEl, 'aria-expanded': 'true' });
                    render({ target: menuEl, hidden: false, 'data-placement': 'bottom' });
                    updateMenuPlacement();
                    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
                        document.addEventListener('click', onDocClick);
                        document.addEventListener('keydown', onDocKeyDown);
                    }
                }

                function close() {
                    if (!opened) return;
                    opened = false;
                    openDropdowns.delete(handle);
                    render({ target: triggerEl, 'aria-expanded': 'false' });
                    render({ target: menuEl, hidden: true });
                    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
                        document.removeEventListener('click', onDocClick);
                        document.removeEventListener('keydown', onDocKeyDown);
                    }
                }

                function toggle() {
                    if (opened) close();
                    else open();
                }

                function onTriggerClick(e) {
                    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                    toggle();
                }

                render({
                    target: triggerEl,
                    'aria-haspopup': 'menu',
                    'aria-expanded': 'false',
                    'aria-controls': menuId
                });
                triggerEl.addEventListener('click', onTriggerClick);
                onDestroy({
                    target: rootEl,
                    handler: function() {
                        close();
                        triggerEl.removeEventListener('click', onTriggerClick);
                    }
                });

                if (opt.target) {
                    render({ target: opt.target, children: rootEl });
                }

                return handle;
            }
        };

        mw.ui = ui;
    }

    if (isCommonJS) {
        module.exports = uiPlugin;
    } else {
        global.mwUi = uiPlugin;
        if (global.mw && typeof global.mw.use === 'function') {
            global.mw.use({ plugin: uiPlugin });
        }
    }
})(typeof globalThis !== 'undefined' ? globalThis : window);

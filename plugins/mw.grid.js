/**
 * mw.grid.js v1.4.1 — Optional zero-dependency data grid plugin for micro-web
 * Declarative columns, natural sorting, search/filter, keyed row reuse,
 * indeterminate multi-selection, pagination, CSV export, and CSS-variable theming.
 * Browser: load after mw.js / mw.min.js to auto-register mw.grid
 * ESM/CJS: mw.use({ plugin: grid, options: { injectStyles: true } })
 */

(function(global) {
    'use strict';

    const isCommonJS = typeof module !== 'undefined' && module.exports;
    const hasOwn = Object.prototype.hasOwnProperty;
    const STYLE_ID = 'mw-grid-styles';
    const numericCollator = (typeof Intl !== 'undefined' && typeof Intl.Collator === 'function')
        ? new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
        : null;

    const BASE_CSS = [
        '.mw-grid{background:var(--mw-ui-surface,#fff);color:var(--mw-ui-ink,#0f172a);border:1px solid var(--mw-ui-border,#e2e8f0);border-radius:var(--mw-ui-radius,10px);overflow:hidden;}',
        '.mw-grid-scroll{width:100%;overflow-x:auto;}',
        '.mw-grid-table{width:100%;border-collapse:collapse;font-size:13px;line-height:1.45;}',
        '.mw-grid-th{padding:10px 12px;text-align:left;font-weight:700;font-size:12px;color:var(--mw-ui-muted,#64748b);background:var(--mw-ui-bg,#f8fafc);border-bottom:1px solid var(--mw-ui-border,#e2e8f0);white-space:nowrap;user-select:none;}',
        '.mw-grid-th.is-sortable{cursor:pointer;}',
        '.mw-grid-th.is-sortable:hover{color:var(--mw-ui-ink,#0f172a);}',
        '.mw-grid-th.is-sorted{color:var(--mw-ui-accent,#3b5bdb);}',
        '.mw-grid-sort-icon{display:inline-block;margin-left:5px;font-size:10px;opacity:.65;}',
        '.mw-grid-th.is-sorted .mw-grid-sort-icon{opacity:1;}',
        '.mw-grid-td{padding:10px 12px;border-bottom:1px solid var(--mw-ui-border,#e2e8f0);vertical-align:middle;}',
        '.mw-grid-row:last-child .mw-grid-td{border-bottom:0;}',
        '.mw-grid-row.is-clickable{cursor:pointer;}',
        '.mw-grid-row:hover .mw-grid-td{background:var(--mw-ui-bg,#f8fafc);}',
        '.mw-grid-row.is-selected .mw-grid-td{background:rgba(59,91,219,.08);}',
        '.mw-grid-check-col{width:38px;text-align:center;}',
        '.mw-grid-empty{padding:36px 16px;text-align:center;color:var(--mw-ui-muted,#64748b);}',
        '.mw-grid-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 14px;border-top:1px solid var(--mw-ui-border,#e2e8f0);background:var(--mw-ui-bg,#f8fafc);font-size:12px;color:var(--mw-ui-muted,#64748b);}',
        '.mw-grid-pager{display:inline-flex;align-items:center;gap:6px;}',
        '.mw-grid-pbtn{font:inherit;font-size:12px;font-weight:600;padding:5px 10px;border-radius:7px;border:1px solid var(--mw-ui-border,#e2e8f0);background:var(--mw-ui-surface,#fff);color:var(--mw-ui-ink,#0f172a);cursor:pointer;}',
        '.mw-grid-pbtn:hover:not(:disabled){background:var(--mw-ui-bg,#f8fafc);}',
        '.mw-grid-pbtn:disabled{opacity:.45;cursor:not-allowed;}'
    ].join('');

    function isPlainObject(val) {
        return val !== null && typeof val === 'object' && !Array.isArray(val);
    }

    function isDomNode(val) {
        return typeof Node !== 'undefined' && val instanceof Node;
    }

    function compareValues(a, b) {
        const an = a === undefined || a === null || a === '' || (typeof a === 'number' && Number.isNaN(a));
        const bn = b === undefined || b === null || b === '' || (typeof b === 'number' && Number.isNaN(b));
        if (an || bn) return an && bn ? 0 : (an ? 1 : -1);
        if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : (a > b ? 1 : 0);
        if (typeof a === 'boolean' && typeof b === 'boolean') return (a ? 1 : 0) - (b ? 1 : 0);
        const sa = String(a);
        const sb = String(b);
        return numericCollator ? numericCollator.compare(sa, sb) : sa.localeCompare(sb, undefined, { numeric: true });
    }

    function csvEscape(val, delim) {
        const str = (val === undefined || val === null) ? '' : String(val);
        if (str.indexOf('"') !== -1 || str.indexOf(delim) !== -1 || str.indexOf('\n') !== -1 || str.indexOf('\r') !== -1) {
            return '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
    }

    function gridPlugin(ctx) {
        const mw = ctx && ctx.mw;
        const pluginOptions = ctx && ctx.options;
        if (!mw) {
            throw new Error('mw.grid plugin requires a "mw" instance');
        }

        const h = mw.element.h;
        const render = mw.component.render;
        const destroy = mw.component.destroy;

        let config = {
            injectStyles: pluginOptions && pluginOptions.injectStyles !== undefined ? Boolean(pluginOptions.injectStyles) : true
        };

        function ensureStyles() {
            if (!config.injectStyles) return;
            if (typeof document === 'undefined' || !document.head) return;
            if (typeof document.getElementById === 'function' && document.getElementById(STYLE_ID)) return;
            document.head.appendChild(h({ tag: 'style', id: STYLE_ID, text: BASE_CSS }));
        }

        function createGrid(spec) {
            if (!isPlainObject(spec)) {
                throw new Error('mw.grid requires an options object');
            }
            if (!Array.isArray(spec.columns) || spec.columns.length === 0) {
                throw new Error('mw.grid requires a non-empty "columns" array');
            }
            ensureStyles();

            const columns = spec.columns.map(function(col) {
                if (!isPlainObject(col) || typeof col.name !== 'string' || col.name === '') {
                    throw new Error('mw.grid: each column requires a non-empty string "name"');
                }
                return {
                    name: col.name,
                    label: col.label !== undefined ? String(col.label) : col.name,
                    sortable: Boolean(col.sortable),
                    align: col.align || 'left',
                    width: typeof col.width === 'string' && col.width ? col.width : null,
                    searchable: col.searchable !== false,
                    render: typeof col.render === 'function' ? col.render : null
                };
            });

            const selectable = Boolean(spec.selectable);
            const pageSize = typeof spec.pageSize === 'number' ? Math.max(0, Math.floor(spec.pageSize)) : 20;
            const onRowClick = typeof spec.onRowClick === 'function' ? spec.onRowClick : null;
            const onSelect = typeof spec.onSelect === 'function' ? spec.onSelect : null;
            const onSort = typeof spec.onSort === 'function' ? spec.onSort : null;
            const onPage = typeof spec.onPage === 'function' ? spec.onPage : null;

            let rawRows = Array.isArray(spec.rows) ? spec.rows.slice() : [];
            let searchQuery = typeof spec.search === 'string' ? spec.search : '';
            let filterFn = typeof spec.filter === 'function' ? spec.filter : null;
            let sortState = (isPlainObject(spec.sort) && typeof spec.sort.by === 'string' && spec.sort.by)
                ? { by: spec.sort.by, dir: spec.sort.dir === 'desc' ? 'desc' : 'asc' }
                : null;
            let currentPage = typeof spec.page === 'number' && spec.page >= 1 ? Math.floor(spec.page) : 1;

            const rowIdMap = new WeakMap();
            let rowIdSeq = 0;
            const selectedIds = new Set();
            let processedRows = [];
            let pageRows = [];
            let totalPages = 1;

            function getRowId(row, fallbackIdx) {
                if (row !== null && typeof row === 'object') {
                    let id = rowIdMap.get(row);
                    if (!id) {
                        id = 'r' + (++rowIdSeq);
                        rowIdMap.set(row, id);
                    }
                    return id;
                }
                return 'p' + fallbackIdx;
            }

            function emitSelection() {
                if (!onSelect) return;
                onSelect({
                    rows: getSelectedRows()
                });
            }

            function getSelectedRows() {
                if (selectedIds.size === 0) return [];
                const out = [];
                for (let i = 0; i < rawRows.length; i++) {
                    if (selectedIds.has(getRowId(rawRows[i], i))) {
                        out.push(rawRows[i]);
                    }
                }
                return out;
            }

            function pruneSelection() {
                if (selectedIds.size === 0) return false;
                const valid = new Set();
                for (let i = 0; i < rawRows.length; i++) {
                    valid.add(getRowId(rawRows[i], i));
                }
                let removed = false;
                selectedIds.forEach(function(id) {
                    if (!valid.has(id)) {
                        selectedIds.delete(id);
                        removed = true;
                    }
                });
                return removed;
            }

            // Header elements
            const headerRefs = new Map();
            let selectAllChk = null;

            function updateHeaderUI() {
                headerRefs.forEach(function(ref, colName) {
                    const active = Boolean(sortState && sortState.by === colName);
                    const dir = active ? sortState.dir : null;
                    render({
                        target: ref.th,
                        classToggle: { 'is-sorted': active },
                        'aria-sort': active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'
                    });
                    render({
                        target: ref.icon,
                        text: active ? (dir === 'asc' ? '\u25b2' : '\u25bc') : '\u21c5'
                    });
                });

                if (selectAllChk) {
                    let selectedOnPage = 0;
                    for (let i = 0; i < pageRows.length; i++) {
                        if (selectedIds.has(pageRows[i].__mwId)) selectedOnPage++;
                    }
                    const allChecked = pageRows.length > 0 && selectedOnPage === pageRows.length;
                    const someChecked = selectedOnPage > 0 && selectedOnPage < pageRows.length;
                    render({
                        target: selectAllChk,
                        checked: allChecked,
                        indeterminate: someChecked,
                        disabled: pageRows.length === 0
                    });
                }
            }

            const thEls = [];
            if (selectable) {
                selectAllChk = h({
                    tag: 'input',
                    type: 'checkbox',
                    'aria-label': 'Select all visible rows',
                    onChange: function() {
                        const checked = Boolean(selectAllChk.checked);
                        for (let i = 0; i < pageRows.length; i++) {
                            if (checked) selectedIds.add(pageRows[i].__mwId);
                            else selectedIds.delete(pageRows[i].__mwId);
                        }
                        renderRowsOnly();
                        updateHeaderUI();
                        updateFooterUI();
                        emitSelection();
                    }
                });
                thEls.push(h({
                    tag: 'th',
                    class: 'mw-grid-th mw-grid-check-col',
                    children: selectAllChk
                }));
            }

            for (let i = 0; i < columns.length; i++) {
                const col = columns[i];
                const icon = col.sortable ? h({ tag: 'span', class: 'mw-grid-sort-icon', 'aria-hidden': 'true', text: '\u21c5' }) : null;
                const thStyle = {};
                if (col.align !== 'left') thStyle.textAlign = col.align;
                if (col.width) thStyle.width = col.width;

                const thProps = {
                    tag: 'th',
                    class: ['mw-grid-th', { 'is-sortable': col.sortable }],
                    style: thStyle,
                    children: icon ? [col.label, icon] : col.label
                };
                if (col.sortable) {
                    thProps['aria-sort'] = 'none';
                    thProps.onClick = function() {
                        const nextDir = (sortState && sortState.by === col.name && sortState.dir === 'asc') ? 'desc' : 'asc';
                        setSort({ by: col.name, dir: nextDir });
                    };
                }
                const th = h(thProps);
                if (col.sortable) headerRefs.set(col.name, { th: th, icon: icon });
                thEls.push(th);
            }

            const tbody = h({ tag: 'tbody' });
            const table = h({
                tag: 'table',
                class: 'mw-grid-table',
                children: [
                    h({ tag: 'thead', children: h({ tag: 'tr', children: thEls }) }),
                    tbody
                ]
            });

            // Footer / pagination elements
            const infoEl = h({ tag: 'span', class: 'mw-grid-info' });
            const pageLabel = h({ tag: 'span', class: 'mw-grid-page-label' });
            const prevBtn = h({
                tag: 'button',
                type: 'button',
                class: 'mw-grid-pbtn',
                text: 'Prev',
                onClick: function() {
                    if (currentPage > 1) setPage({ page: currentPage - 1 });
                }
            });
            const nextBtn = h({
                tag: 'button',
                type: 'button',
                class: 'mw-grid-pbtn',
                text: 'Next',
                onClick: function() {
                    if (currentPage < totalPages) setPage({ page: currentPage + 1 });
                }
            });
            const pagerEl = h({
                tag: 'div',
                class: 'mw-grid-pager',
                children: [prevBtn, pageLabel, nextBtn]
            });
            const footEl = h({
                tag: 'div',
                class: 'mw-grid-foot',
                children: [infoEl, pagerEl]
            });

            const rootEl = h({
                tag: 'div',
                class: 'mw-grid',
                children: [
                    h({ tag: 'div', class: 'mw-grid-scroll', children: table }),
                    footEl
                ]
            });

            function applyCellContent(td, col, row, idx) {
                const value = row && hasOwn.call(row, col.name) ? row[col.name] : undefined;
                if (col.render) {
                    const out = col.render({ value: value, row: row, index: idx });
                    if (out === null || out === undefined || out === false) {
                        render({ target: td, children: null });
                    } else if (isDomNode(out) || Array.isArray(out)) {
                        render({ target: td, children: out });
                    } else {
                        render({ target: td, text: String(out) });
                    }
                } else {
                    render({ target: td, text: (value === undefined || value === null) ? '' : String(value) });
                }
            }

            function createRowEl(entry) {
                let currentEntry = entry;
                const cells = [];
                let rowChk = null;
                let checkTd = null;

                if (selectable) {
                    rowChk = h({
                        tag: 'input',
                        type: 'checkbox',
                        'aria-label': 'Select row',
                        onClick: function(e) {
                            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                        },
                        onChange: function() {
                            if (rowChk.checked) selectedIds.add(currentEntry.__mwId);
                            else selectedIds.delete(currentEntry.__mwId);
                            render({ target: tr, classToggle: { 'is-selected': selectedIds.has(currentEntry.__mwId) } });
                            updateHeaderUI();
                            updateFooterUI();
                            emitSelection();
                        }
                    });
                    checkTd = h({
                        tag: 'td',
                        class: 'mw-grid-td mw-grid-check-col',
                        children: rowChk
                    });
                    cells.push(checkTd);
                }

                const colTds = [];
                for (let i = 0; i < columns.length; i++) {
                    const col = columns[i];
                    const tdStyle = col.align !== 'left' ? { textAlign: col.align } : undefined;
                    const td = h({ tag: 'td', class: 'mw-grid-td', style: tdStyle });
                    colTds.push(td);
                    cells.push(td);
                }

                const tr = h({
                    tag: 'tr',
                    class: ['mw-grid-row', { 'is-clickable': Boolean(onRowClick) }],
                    onClick: onRowClick ? function(e) {
                        if (checkTd && e && e.target && checkTd.contains(e.target)) return;
                        onRowClick({ row: currentEntry.row, index: currentEntry.index, event: e });
                    } : null,
                    children: cells
                });

                function update(nextEntry) {
                    currentEntry = nextEntry;
                    const isSel = selectable && selectedIds.has(nextEntry.__mwId);
                    render({ target: tr, classToggle: { 'is-selected': isSel } });
                    if (rowChk) {
                        render({ target: rowChk, checked: isSel });
                    }
                    for (let i = 0; i < columns.length; i++) {
                        applyCellContent(colTds[i], columns[i], nextEntry.row, nextEntry.index);
                    }
                }

                update(entry);
                return { el: tr, update: update };
            }

            function renderEmptyRow() {
                let content = 'No data available.';
                if (spec.empty !== undefined && spec.empty !== null) {
                    content = typeof spec.empty === 'function' ? spec.empty() : spec.empty;
                }
                const colSpan = columns.length + (selectable ? 1 : 0);
                return h({
                    tag: 'tr',
                    class: 'mw-grid-empty-row',
                    children: h({
                        tag: 'td',
                        class: 'mw-grid-empty',
                        colspan: colSpan,
                        children: content
                    })
                });
            }

            function renderRowsOnly() {
                render({
                    target: tbody,
                    items: pageRows,
                    key: '__mwId',
                    create: createRowEl,
                    empty: renderEmptyRow
                });
            }

            function updateFooterUI() {
                const filteredTotal = processedRows.length;
                const startNum = filteredTotal === 0 ? 0 : (pageSize > 0 ? (currentPage - 1) * pageSize + 1 : 1);
                const endNum = filteredTotal === 0 ? 0 : (startNum + pageRows.length - 1);
                let infoText = filteredTotal === 0
                    ? '0 rows'
                    : ('Showing ' + startNum + '\u2013' + endNum + ' of ' + filteredTotal);
                if (filteredTotal !== rawRows.length) {
                    infoText += ' (filtered from ' + rawRows.length + ')';
                }
                if (selectable && selectedIds.size > 0) {
                    infoText += ' \u00b7 ' + selectedIds.size + ' selected';
                }
                render({ target: infoEl, text: infoText });

                if (pageSize > 0 && totalPages > 1) {
                    render({ target: pagerEl, style: { display: '' } });
                    render({ target: pageLabel, text: currentPage + ' / ' + totalPages });
                    render({ target: prevBtn, disabled: currentPage <= 1 });
                    render({ target: nextBtn, disabled: currentPage >= totalPages });
                } else {
                    render({ target: pagerEl, style: { display: 'none' } });
                }
            }

            function recomputeAndRender() {
                const q = searchQuery.trim().toLowerCase();
                const searchableCols = q ? columns.filter(function(c) { return c.searchable; }) : null;

                const wrapped = [];
                for (let i = 0; i < rawRows.length; i++) {
                    const row = rawRows[i];
                    if (filterFn && !filterFn(row)) continue;
                    if (q) {
                        let matched = false;
                        for (let j = 0; j < searchableCols.length; j++) {
                            const colName = searchableCols[j].name;
                            const v = row && hasOwn.call(row, colName) ? row[colName] : undefined;
                            if (v !== undefined && v !== null && String(v).toLowerCase().indexOf(q) !== -1) {
                                matched = true;
                                break;
                            }
                        }
                        if (!matched) continue;
                    }
                    wrapped.push({ row: row, __mwId: getRowId(row, i), index: 0 });
                }

                if (sortState) {
                    const sb = sortState.by;
                    const sign = sortState.dir === 'desc' ? -1 : 1;
                    wrapped.sort(function(a, b) {
                        const va = a.row && hasOwn.call(a.row, sb) ? a.row[sb] : undefined;
                        const vb = b.row && hasOwn.call(b.row, sb) ? b.row[sb] : undefined;
                        return sign * compareValues(va, vb);
                    });
                }

                for (let i = 0; i < wrapped.length; i++) {
                    wrapped[i].index = i;
                }
                processedRows = wrapped;

                const filteredTotal = processedRows.length;
                if (pageSize > 0) {
                    totalPages = Math.max(1, Math.ceil(filteredTotal / pageSize));
                    if (currentPage > totalPages) currentPage = totalPages;
                    if (currentPage < 1) currentPage = 1;
                    const start = (currentPage - 1) * pageSize;
                    pageRows = processedRows.slice(start, start + pageSize);
                } else {
                    totalPages = 1;
                    currentPage = 1;
                    pageRows = processedRows;
                }

                renderRowsOnly();
                updateHeaderUI();
                updateFooterUI();
            }

            function setSort(opt) {
                const by = opt && opt.by;
                if (!by) {
                    sortState = null;
                } else {
                    sortState = { by: String(by), dir: (opt && opt.dir === 'desc') ? 'desc' : 'asc' };
                }
                currentPage = 1;
                recomputeAndRender();
                if (onSort) onSort(sortState ? { by: sortState.by, dir: sortState.dir } : { by: null, dir: null });
            }

            function setPage(opt) {
                const next = opt && typeof opt.page === 'number' ? Math.floor(opt.page) : 1;
                currentPage = Math.min(totalPages, Math.max(1, next));
                recomputeAndRender();
                if (onPage) {
                    onPage({ page: currentPage, pageSize: pageSize, total: processedRows.length, totalPages: totalPages });
                }
            }

            recomputeAndRender();

            if (spec.target) {
                render({ target: spec.target, children: rootEl });
            }

            return {
                el: rootEl,

                setRows: function(opt) {
                    rawRows = (opt && Array.isArray(opt.rows)) ? opt.rows.slice() : [];
                    const pruned = pruneSelection();
                    recomputeAndRender();
                    if (pruned) emitSelection();
                },

                setSearch: function(opt) {
                    searchQuery = (opt && typeof opt.search === 'string') ? opt.search : '';
                    currentPage = 1;
                    recomputeAndRender();
                },

                setFilter: function(opt) {
                    filterFn = (opt && typeof opt.filter === 'function') ? opt.filter : null;
                    currentPage = 1;
                    recomputeAndRender();
                },

                setSort: setSort,
                setPage: setPage,

                getSelected: function() {
                    return getSelectedRows();
                },

                setSelected: function(opt) {
                    selectedIds.clear();
                    const rows = opt && Array.isArray(opt.rows) ? opt.rows : [];
                    for (let i = 0; i < rows.length; i++) {
                        if (rows[i] !== null && typeof rows[i] === 'object') {
                            const id = rowIdMap.get(rows[i]);
                            if (id) selectedIds.add(id);
                        }
                    }
                    pruneSelection();
                    renderRowsOnly();
                    updateHeaderUI();
                    updateFooterUI();
                    emitSelection();
                },

                clearSelection: function() {
                    if (selectedIds.size === 0) return;
                    selectedIds.clear();
                    renderRowsOnly();
                    updateHeaderUI();
                    updateFooterUI();
                    emitSelection();
                },

                getState: function() {
                    return {
                        total: rawRows.length,
                        filtered: processedRows.length,
                        page: currentPage,
                        pageSize: pageSize,
                        totalPages: totalPages,
                        sort: sortState ? { by: sortState.by, dir: sortState.dir } : null,
                        search: searchQuery,
                        selectedCount: selectedIds.size
                    };
                },

                toCsv: function(opt) {
                    const delim = (opt && typeof opt.delimiter === 'string' && opt.delimiter) ? opt.delimiter : ',';
                    const selectedOnly = Boolean(opt && opt.selectedOnly);
                    const source = selectedOnly
                        ? processedRows.filter(function(e) { return selectedIds.has(e.__mwId); })
                        : processedRows;

                    const lines = [];
                    lines.push(columns.map(function(c) { return csvEscape(c.label, delim); }).join(delim));
                    for (let i = 0; i < source.length; i++) {
                        const row = source[i].row;
                        lines.push(columns.map(function(c) {
                            const v = row && hasOwn.call(row, c.name) ? row[c.name] : '';
                            return csvEscape(v, delim);
                        }).join(delim));
                    }
                    return lines.join('\r\n');
                },

                destroy: function() {
                    destroy({ target: rootEl });
                }
            };
        }

        createGrid.configure = function(opt) {
            if (!isPlainObject(opt)) return;
            if (opt.injectStyles !== undefined) config.injectStyles = Boolean(opt.injectStyles);
        };

        mw.grid = createGrid;
    }

    if (isCommonJS) {
        module.exports = gridPlugin;
    } else {
        global.mwGrid = gridPlugin;
        if (global.mw && typeof global.mw.use === 'function') {
            global.mw.use({ plugin: gridPlugin });
        }
    }
})(typeof globalThis !== 'undefined' ? globalThis : window);

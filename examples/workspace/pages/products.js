(function(global) {
  'use strict';

  const App = global.MicroDesk = global.MicroDesk || {};
  const Pages = App.pages = App.pages || {};
  const { h } = mw.element;

  const STATUS_BADGE = {
    active: 'badge-success',
    paused: 'badge-warning',
    archived: 'badge-neutral'
  };

  App.openProductDrawer = function(existingRow) {
    const t = App.t;
    const ui = App.ui;
    const db = App.db;
    const isEdit = Boolean(existingRow);

    const form = h('form', {
      className: 'form-grid',
      onSubmit: async (e) => {
        e.preventDefault();
        const vals = mw.data.bind.get(form, { coerce: true });
        const name = String(vals.name || '').trim();
        if (!name) {
          ui.toast('Product name is required', 'warning');
          return;
        }
        const n = await db.products.count();
        const payload = {
          sku: String(vals.sku || '').trim() || `MD-${String(n + 1).padStart(4, '0')}`,
          name: name,
          category: vals.category || 'Cloud',
          price: Math.max(0, Number(vals.price) || 0),
          stock: Math.max(0, Number(vals.stock) || 0),
          status: vals.status || 'active',
          tags: Array.isArray(vals.tags) ? vals.tags : []
        };
        if (isEdit) {
          await db.products.update(existingRow.id, payload);
          ui.toast(`Updated ${payload.sku}`, 'success');
        } else {
          await db.products.insert(payload);
          ui.toast(`Created ${payload.sku}`, 'success');
        }
        ui.closeOverlay();
      }
    },
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, t('colSku')),
        h('input', { className: 'input', name: 'sku', type: 'text', placeholder: 'Auto (MD-0001)' })
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, t('colCategory')),
        h('select', { className: 'select', name: 'category' },
          App.CATEGORIES.map((c) => h('option', { value: c }, c))
        )
      ),
      h('div', { className: 'form-field full' },
        h('label', { className: 'form-label' }, t('colName') + ' *'),
        h('input', { className: 'input', name: 'name', type: 'text', required: true, placeholder: 'e.g. Quantum Gateway Pro' })
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, t('colPrice') + ' ($)'),
        h('input', { className: 'input', name: 'price', type: 'number', min: 0, step: 1 })
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, t('colStock')),
        h('input', { className: 'input', name: 'stock', type: 'number', min: 0, step: 1 })
      ),
      h('div', { className: 'form-field full' },
        h('label', { className: 'form-label' }, t('colStatus')),
        h('select', { className: 'select', name: 'status' },
          ['active', 'paused', 'archived'].map((s) => h('option', { value: s }, s))
        )
      ),
      h('div', { className: 'form-field full' },
        h('label', { className: 'form-label' }, t('colTags') + ' (multi-checkbox mw.data.bind)'),
        h('div', { className: 'checkbox-group' },
          App.PROD_TAGS.map((tag) =>
            h('label', { className: 'checkbox-pill' },
              h('input', { type: 'checkbox', name: 'tags', value: tag }),
              h('span', tag)
            )
          )
        )
      )
    );

    if (isEdit) {
      mw.data.bind.set(form, Object.assign({ tags: [] }, existingRow.data));
    } else {
      mw.data.bind.set(form, { category: 'Cloud', price: 99, stock: 25, status: 'active', tags: ['new'] });
    }

    const footer = [
      isEdit ? h('button', {
        className: 'btn btn-danger',
        style: { marginRight: 'auto' },
        onClick: async () => {
          await db.products.delete(existingRow.id);
          ui.toast(`Deleted ${existingRow.data.sku}`, 'warning');
          ui.closeOverlay();
        }
      }, ui.icon('trash', 15), t('delete')) : null,
      h('button', { className: 'btn btn-secondary', onClick: ui.closeOverlay }, t('cancel')),
      h('button', { className: 'btn btn-primary', onClick: () => form.requestSubmit() }, t('save'))
    ];

    ui.openDrawer({
      title: isEdit ? `${t('editProduct')} · ${existingRow.data.sku}` : t('addProduct'),
      body: form,
      footer: footer
    });
  };

  Pages.products = function() {
    const t = App.t;
    const ui = App.ui;
    const db = App.db;

    const query = mw.state({ search: '', category: 'all', status: 'all', sortField: 'id', sortDir: 'desc', page: 1, pageSize: 12 });
    const selectedIds = mw.state(new Set());
    const pageRows = mw.state([]);
    const editing = mw.state(null); // { id, field }

    const selectAllState = mw.state.computed([selectedIds, pageRows], (ids, rows) => {
      const hit = rows.filter((r) => ids.has(r.id)).length;
      return {
        checked: rows.length > 0 && hit === rows.length,
        indeterminate: hit > 0 && hit < rows.length
      };
    });

    const COLUMNS = [
      { field: 'sku', label: t('colSku'), sortable: true },
      { field: 'name', label: t('colName'), sortable: true },
      { field: 'category', label: t('colCategory'), sortable: true },
      { field: 'price', label: t('colPrice'), sortable: true, numeric: true, editable: 'number' },
      { field: 'stock', label: t('colStock'), sortable: true, numeric: true, editable: 'number' },
      { field: 'status', label: t('colStatus'), sortable: true, editable: 'select', options: ['active', 'paused', 'archived'] },
      { field: 'tags', label: t('colTags'), sortable: false }
    ];

    function buildInlineEditor(row, col) {
      const curVal = row.data[col.field];
      let done = false;
      const commit = async (raw) => {
        if (done) return;
        done = true;
        editing.set(null);
        const nextVal = col.editable === 'number' ? Math.max(0, Number(raw) || 0) : String(raw);
        if (nextVal !== curVal) {
          await db.products.update(row.id, { [col.field]: nextVal });
          ui.toast(`Updated ${row.data.sku} ${col.field}`, 'success');
        } else {
          refresh();
        }
      };
      const cancel = () => { if (!done) { done = true; editing.set(null); refresh(); } };

      if (col.editable === 'select') {
        return h('select', {
          className: 'select',
          style: { height: 28, padding: '0 6px' },
          value: curVal,
          onChange: (e) => commit(e.target.value),
          onBlur: cancel,
          onKeyDown: (e) => { if (e.key === 'Escape') cancel(); },
          ref: (el) => queueMicrotask(() => el.focus())
        }, col.options.map((o) => h('option', { value: o }, o)));
      }

      return h('input', {
        className: 'input',
        type: 'number',
        style: { height: 28, width: 84, padding: '0 6px' },
        value: curVal,
        onBlur: (e) => commit(e.target.value),
        onKeyDown: (e) => {
          if (e.key === 'Enter') { e.preventDefault(); commit(e.target.value); }
          else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
        },
        ref: (el) => queueMicrotask(() => { el.focus(); if (el.select) el.select(); })
      });
    }

    function renderCells(tr, item) {
      const ed = editing.get();
      const sel = selectedIds.get().has(item.id);
      const d = item.data;

      mw.element.patch(tr, {
        className: [sel && 'selected'],
        dataset: { rowId: item.id },
        children: [
          h('td', h('input', { type: 'checkbox', checked: sel, dataset: { rowCheck: item.id } })),
          ...COLUMNS.map((col) => {
            const isEd = ed && ed.id === item.id && ed.field === col.field;
            let content;
            if (isEd) {
              content = buildInlineEditor(item, col);
            } else if (col.field === 'sku') {
              content = h('span', { className: 'mono', style: { fontWeight: 600 } }, d.sku);
            } else if (col.field === 'price') {
              content = ui.formatMoney(d.price);
            } else if (col.field === 'stock') {
              content = h('span', {
                style: { fontWeight: 700, color: Number(d.stock) < 15 ? 'var(--danger)' : 'inherit' }
              }, String(d.stock));
            } else if (col.field === 'status') {
              content = h('span', { className: ['badge', STATUS_BADGE[d.status] || 'badge-neutral'] }, d.status);
            } else if (col.field === 'tags') {
              const tags = Array.isArray(d.tags) ? d.tags : [];
              content = h('div', { className: 'tag-row' }, tags.map((tg) => h('span', { className: 'tag-chip' }, tg)));
            } else {
              content = String(d[col.field] ?? '');
            }
            return h('td', {
              className: [col.numeric && 'num', col.editable && !isEd && 'editable'],
              dataset: col.editable && !isEd ? { editField: col.field, editId: item.id } : undefined,
              title: col.editable && !isEd ? 'Double-click to edit' : undefined
            }, content);
          }),
          h('td',
            h('div', { className: 'actions-row', style: { gap: 4 } },
              h('button', { className: 'btn btn-sm btn-secondary', dataset: { openId: item.id } }, t('edit')),
              h('button', { className: 'btn btn-sm btn-ghost', style: { color: 'var(--danger)' }, dataset: { delId: item.id } }, t('delete'))
            )
          )
        ]
      });
    }

    const ProductRow = {
      name: 'product-row',
      create: ({ item }) => {
        const tr = h('tr');
        renderCells(tr, item);
        return tr;
      },
      update: (tr, { item }) => renderCells(tr, item)
    };

    const selectAll = h('input', {
      type: 'checkbox',
      onChange: (e) => {
        const next = new Set(selectedIds.get());
        for (const r of pageRows.get()) {
          if (e.target.checked) next.add(r.id);
          else next.delete(r.id);
        }
        selectedIds.set(next);
        refresh();
      }
    });

    const bulkBar = h('div', { className: 'bulk-bar hidden' });
    const theadRow = h('tr');
    const tbody = h('tbody', {
      delegate: {
        'change input[data-row-check]': (_e, input) => {
          const id = Number(input.getAttribute('data-row-check'));
          const next = new Set(selectedIds.get());
          if (input.checked) next.add(id);
          else next.delete(id);
          selectedIds.set(next);
          const tr = input.closest('tr');
          if (tr) mw.element.patch(tr, { classToggle: { selected: input.checked } });
        },
        'dblclick td[data-edit-field]': (_e, td) => {
          editing.set({ id: Number(td.getAttribute('data-edit-id')), field: td.getAttribute('data-edit-field') });
          refresh();
        },
        'click button[data-open-id]': async (_e, btn) => {
          const id = Number(btn.getAttribute('data-open-id'));
          const row = await db.products.select(id);
          if (row) App.openProductDrawer(row);
        },
        'click button[data-del-id]': async (_e, btn) => {
          const id = Number(btn.getAttribute('data-del-id'));
          const next = new Set(selectedIds.get());
          next.delete(id);
          selectedIds.set(next);
          await db.products.delete(id);
          ui.toast(`Deleted product #${id}`, 'warning');
        }
      }
    });

    const totalEl = h('span');
    const pageEl = h('span');
    const prevBtn = h('button', { className: 'btn btn-sm btn-secondary', onClick: () => query.update((q) => ({ ...q, page: q.page - 1 })) }, t('prev'));
    const nextBtn = h('button', { className: 'btn btn-sm btn-secondary', onClick: () => query.update((q) => ({ ...q, page: q.page + 1 })) }, t('next'));

    function renderBulkBar(ids) {
      if (ids.size === 0) {
        mw.element.patch(bulkBar, { className: 'bulk-bar hidden', children: [] });
        return;
      }
      mw.element.patch(bulkBar, {
        className: 'bulk-bar',
        children: [
          h('span', t('selectedCount', { n: ids.size })),
          h('button', {
            className: 'btn btn-sm btn-secondary',
            onClick: async () => {
              const items = Array.from(ids).map((id) => ({ id, data: { status: 'active' } }));
              await db.products.updateMany(items);
              selectedIds.set(new Set());
              ui.toast(`Activated ${items.length} products`, 'success');
            }
          }, t('bulkActivate')),
          h('button', {
            className: 'btn btn-sm btn-secondary',
            onClick: async () => {
              const items = Array.from(ids).map((id) => ({ id, data: { status: 'paused' } }));
              await db.products.updateMany(items);
              selectedIds.set(new Set());
              ui.toast(`Paused ${items.length} products`, 'info');
            }
          }, t('bulkPause')),
          h('button', {
            className: 'btn btn-sm btn-danger',
            onClick: async () => {
              const arr = Array.from(ids);
              selectedIds.set(new Set());
              await db.products.deleteMany(arr);
              ui.toast(`Deleted ${arr.length} products`, 'warning');
            }
          }, t('bulkDelete'))
        ]
      });
    }

    function renderHeader(q) {
      mw.component.replaceChildren(theadRow, [
        h('th', { style: { width: 38 } }, selectAll),
        ...COLUMNS.map((col) => {
          const active = q.sortField === col.field;
          const arrow = active ? (q.sortDir === 'asc' ? ' ▲' : ' ▼') : '';
          return h('th', {
            className: [col.sortable && 'sortable', col.numeric && 'num'],
            onClick: col.sortable ? () => query.update((cur) => ({
              ...cur,
              sortField: col.field,
              sortDir: cur.sortField === col.field && cur.sortDir === 'asc' ? 'desc' : 'asc'
            })) : undefined
          }, col.label + arrow);
        }),
        h('th', { style: { width: 120 } }, t('colAction'))
      ]);
    }

    async function exportCsv() {
      const rows = await db.products.select({ sort: 'id' });
      const header = 'id,sku,name,category,price,stock,status,tags';
      const lines = rows.map((r) => {
        const d = r.data;
        const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        return [r.id, esc(d.sku), esc(d.name), esc(d.category), d.price, d.stock, esc(d.status), esc((d.tags || []).join('|'))].join(',');
      });
      ui.downloadFile('microdesk-products.csv', [header].concat(lines).join('\n'), 'text/csv;charset=utf-8');
      ui.toast(`Exported ${rows.length} rows to CSV`, 'success');
    }

    async function refresh() {
      const q = query.get();
      renderHeader(q);
      const where = (q.search || q.category !== 'all' || q.status !== 'all')
        ? (row) => {
            if (q.category !== 'all' && row.data.category !== q.category) return false;
            if (q.status !== 'all' && row.data.status !== q.status) return false;
            if (q.search) {
              const hay = `${row.data.sku} ${row.data.name} ${row.data.category} ${(row.data.tags || []).join(' ')}`.toLowerCase();
              if (!hay.includes(q.search)) return false;
            }
            return true;
          }
        : undefined;

      const res = await db.products.paginate({
        where,
        sort: { field: q.sortField, dir: q.sortDir },
        page: q.page,
        pageSize: q.pageSize
      });
      pageRows.set(res.rows);

      mw.component.render(tbody, res.rows, ProductRow, {
        key: 'id',
        empty: () => h('tr', h('td', { colspan: COLUMNS.length + 2, className: 'empty-state' }, t('noProducts')))
      });

      mw.element.patch(totalEl, { text: t('totalRows', { total: res.total.toLocaleString() }) });
      mw.element.patch(pageEl, { text: t('pageOf', { page: res.page, totalPages: res.totalPages }) });
      mw.element.patch(prevBtn, { disabled: res.page <= 1 });
      mw.element.patch(nextBtn, { disabled: res.page >= res.totalPages });
    }

    const root = h('div',
      h('div', { className: 'page-header' },
        h('div',
          h('h1', { className: 'page-title' }, t('prodTitle')),
          h('p', { className: 'page-subtitle' }, t('prodSub'))
        ),
        h('div', { className: 'actions-row' },
          h('button', {
            className: 'btn btn-secondary',
            onClick: async () => {
              const t0 = performance.now();
              await App.seedProducts(500);
              ui.toast(`insertMany(500) in ${(performance.now() - t0).toFixed(1)}ms`, 'success');
            }
          }, ui.icon('zap', 15), t('seed500')),
          h('button', { className: 'btn btn-secondary', onClick: exportCsv }, ui.icon('download', 15), t('exportCsv')),
          h('button', { className: 'btn btn-primary', onClick: () => App.openProductDrawer(null) }, ui.icon('plus', 15), t('addProduct'))
        )
      ),
      h('div', { className: 'card' },
        h('div', { className: 'toolbar' },
          h('input', {
            className: 'input',
            type: 'search',
            placeholder: t('searchProducts'),
            style: { flex: 1, minWidth: 200 },
            onInput: (e) => query.update((q) => ({ ...q, search: e.target.value.trim().toLowerCase(), page: 1 }))
          }),
          h('select', {
            className: 'select',
            onChange: (e) => query.update((q) => ({ ...q, category: e.target.value, page: 1 }))
          }, h('option', { value: 'all' }, t('allCategories')), App.CATEGORIES.map((c) => h('option', { value: c }, c))),
          h('select', {
            className: 'select',
            onChange: (e) => query.update((q) => ({ ...q, status: e.target.value, page: 1 }))
          }, h('option', { value: 'all' }, t('allStatuses')), ['active', 'paused', 'archived'].map((s) => h('option', { value: s }, s))),
          h('select', {
            className: 'select',
            value: '12',
            onChange: (e) => query.update((q) => ({ ...q, pageSize: Number(e.target.value), page: 1 }))
          }, [12, 25, 50].map((n) => h('option', { value: String(n) }, `${n} / page`)))
        ),
        bulkBar,
        h('div', { className: 'table-scroll' },
          h('table', { className: 'data-table' }, h('thead', theadRow), tbody)
        ),
        h('div', { className: 'table-footer' },
          totalEl,
          h('div', { className: 'actions-row' }, prevBtn, pageEl, nextBtn)
        )
      )
    );

    selectedIds.bind(bulkBar, renderBulkBar);
    selectAllState.bind(selectAll, (st, el) => mw.element.patch(el, st));
    query.subscribe(refresh, root);
    db.products.onChange(refresh, root);
    refresh();
    return root;
  };
})(window);

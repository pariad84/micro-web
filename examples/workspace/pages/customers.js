(function(global) {
  'use strict';

  const App = global.MicroDesk = global.MicroDesk || {};
  const Pages = App.pages = App.pages || {};
  const { h } = mw.element;

  const TIER_BADGE = {
    enterprise: 'badge-purple',
    pro: 'badge-info',
    starter: 'badge-neutral'
  };

  const STATUS_BADGE = {
    active: 'badge-success',
    trial: 'badge-warning',
    churned: 'badge-danger'
  };

  App.openCustomerDrawer = function(existingRow) {
    const t = App.t;
    const ui = App.ui;
    const db = App.db;
    const isEdit = Boolean(existingRow);

    const form = h('form', {
      className: 'form-grid',
      onSubmit: async (e) => {
        e.preventDefault();
        const vals = mw.data.bind.get(form, { coerce: true });
        const company = String(vals.company || '').trim();
        if (!company) {
          ui.toast('Company name is required', 'warning');
          return;
        }
        const payload = {
          company: company,
          contact: String(vals.contact || '').trim() || 'Unknown',
          email: String(vals.email || '').trim(),
          tier: vals.tier || 'starter',
          status: vals.status || 'active',
          ltv: Math.max(0, Number(vals.ltv) || 0),
          features: Array.isArray(vals.features) ? vals.features : [],
          notes: String(vals.notes || '').trim()
        };
        if (isEdit) {
          await db.customers.update(existingRow.id, payload);
          ui.toast(`Updated ${payload.company}`, 'success');
        } else {
          await db.customers.insert(payload);
          ui.toast(`Added ${payload.company}`, 'success');
        }
        ui.closeOverlay();
      }
    },
      h('div', { className: 'form-field full' },
        h('label', { className: 'form-label' }, 'Company *'),
        h('input', { className: 'input', name: 'company', type: 'text', required: true, placeholder: 'Acme Corp' })
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, 'Contact Name'),
        h('input', { className: 'input', name: 'contact', type: 'text', placeholder: 'Jane Doe' })
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, 'Email'),
        h('input', { className: 'input', name: 'email', type: 'email', placeholder: 'jane@acme.io' })
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, 'Tier'),
        h('select', { className: 'select', name: 'tier' },
          ['enterprise', 'pro', 'starter'].map((tier) => h('option', { value: tier }, tier.toUpperCase()))
        )
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, 'Status'),
        h('select', { className: 'select', name: 'status' },
          ['active', 'trial', 'churned'].map((s) => h('option', { value: s }, s))
        )
      ),
      h('div', { className: 'form-field full' },
        h('label', { className: 'form-label' }, 'Annual LTV ($)'),
        h('input', { className: 'input', name: 'ltv', type: 'number', min: 0, step: 100 })
      ),
      h('div', { className: 'form-field full' },
        h('label', { className: 'form-label' }, 'Enabled Features (multi-checkbox bind)'),
        h('div', { className: 'checkbox-group' },
          App.CUST_FEATURES.map((f) =>
            h('label', { className: 'checkbox-pill' },
              h('input', { type: 'checkbox', name: 'features', value: f }),
              h('span', f)
            )
          )
        )
      ),
      h('div', { className: 'form-field full' },
        h('label', { className: 'form-label' }, 'Account Notes'),
        h('textarea', { className: 'textarea', name: 'notes', rows: 3 })
      )
    );

    if (isEdit) {
      mw.data.bind.set(form, Object.assign({ features: [] }, existingRow.data));
    } else {
      mw.data.bind.set(form, { tier: 'pro', status: 'active', ltv: 12000, features: ['api-access'] });
    }

    const footer = [
      isEdit ? h('button', {
        className: 'btn btn-danger',
        style: { marginRight: 'auto' },
        onClick: async () => {
          await db.customers.delete(existingRow.id);
          ui.toast(`Removed ${existingRow.data.company}`, 'warning');
          ui.closeOverlay();
        }
      }, ui.icon('trash', 15), t('delete')) : null,
      h('button', { className: 'btn btn-secondary', onClick: ui.closeOverlay }, t('cancel')),
      h('button', { className: 'btn btn-primary', onClick: () => form.requestSubmit() }, t('save'))
    ];

    ui.openDrawer({
      title: isEdit ? existingRow.data.company : t('addCustomer'),
      body: form,
      footer: footer
    });
  };

  Pages.customers = function() {
    const t = App.t;
    const ui = App.ui;
    const db = App.db;

    const filter = mw.state({ search: '', tier: 'all', sort: '-ltv' });
    const viewMode = mw.state('cards'); // 'cards' | 'table'
    const bodyHost = h('div');
    const toggleHost = h('div', { className: 'actions-row', style: { gap: 4 } });

    function renderViewToggle(mode) {
      mw.element.patch(toggleHost, {
        children: [
          h('button', {
            className: ['btn', 'btn-sm', mode === 'cards' ? 'btn-primary' : 'btn-secondary'],
            onClick: () => viewMode.set('cards')
          }, t('viewCards')),
          h('button', {
            className: ['btn', 'btn-sm', mode === 'table' ? 'btn-primary' : 'btn-secondary'],
            onClick: () => viewMode.set('table')
          }, t('viewTable'))
        ]
      });
    }

    async function refresh() {
      const f = filter.get();
      const mode = viewMode.get();
      renderViewToggle(mode);

      const rows = await db.customers.select({
        where: (r) => {
          const d = r.data;
          if (f.tier !== 'all' && d.tier !== f.tier) return false;
          if (f.search) {
            const hay = `${d.company} ${d.contact} ${d.email} ${(d.features || []).join(' ')}`.toLowerCase();
            if (!hay.includes(f.search)) return false;
          }
          return true;
        },
        sort: f.sort
      });

      if (rows.length === 0) {
        mw.element.patch(bodyHost, {
          children: [h('div', { className: 'empty-state' }, t('noCustomers'))]
        });
        return;
      }

      if (mode === 'cards') {
        mw.element.patch(bodyHost, {
          children: [
            h('div', { className: 'customer-grid' },
              rows.map((r) => {
                const d = r.data;
                const initials = String(d.company || '?').slice(0, 2).toUpperCase();
                return h('div', {
                  className: 'customer-card',
                  onClick: () => App.openCustomerDrawer(r)
                },
                  h('div', { style: { display: 'flex', alignItems: 'center', gap: 11 } },
                    h('div', { className: 'avatar' }, initials),
                    h('div', { style: { minWidth: 0, flex: 1 } },
                      h('div', { style: { fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, d.company),
                      h('div', { style: { fontSize: 12, color: 'var(--text-muted)' } }, `${d.contact} · ${d.email}`)
                    )
                  ),
                  h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
                    h('div', { className: 'actions-row', style: { gap: 6 } },
                      h('span', { className: ['badge', TIER_BADGE[d.tier] || 'badge-neutral'] }, d.tier.toUpperCase()),
                      h('span', { className: ['badge', STATUS_BADGE[d.status] || 'badge-neutral'] }, d.status)
                    ),
                    h('strong', { className: 'mono', style: { fontSize: 14 } }, ui.formatMoney(d.ltv))
                  ),
                  h('div', { className: 'tag-row' },
                    (d.features || []).map((feat) => h('span', { className: 'tag-chip' }, feat))
                  )
                );
              })
            )
          ]
        });
      } else {
        mw.element.patch(bodyHost, {
          children: [
            h('div', { className: 'table-scroll' },
              h('table', { className: 'data-table' },
                h('thead',
                  h('tr',
                    h('th', 'Company'),
                    h('th', 'Contact'),
                    h('th', 'Tier'),
                    h('th', 'Status'),
                    h('th', { className: 'num' }, 'LTV'),
                    h('th', 'Features')
                  )
                ),
                h('tbody',
                  rows.map((r) => {
                    const d = r.data;
                    return h('tr', {
                      style: { cursor: 'pointer' },
                      onClick: () => App.openCustomerDrawer(r)
                    },
                      h('td', h('strong', d.company)),
                      h('td', `${d.contact} `, h('span', { style: { color: 'var(--text-muted)', fontSize: 12 } }, `(${d.email})`)),
                      h('td', h('span', { className: ['badge', TIER_BADGE[d.tier] || 'badge-neutral'] }, d.tier.toUpperCase())),
                      h('td', h('span', { className: ['badge', STATUS_BADGE[d.status] || 'badge-neutral'] }, d.status)),
                      h('td', { className: 'num mono' }, ui.formatMoney(d.ltv)),
                      h('td', h('div', { className: 'tag-row' }, (d.features || []).map((f) => h('span', { className: 'tag-chip' }, f))))
                    );
                  })
                )
              )
            )
          ]
        });
      }
    }

    const root = h('div',
      h('div', { className: 'page-header' },
        h('div',
          h('h1', { className: 'page-title' }, t('custTitle')),
          h('p', { className: 'page-subtitle' }, t('custSub'))
        ),
        h('div', { className: 'actions-row' },
          toggleHost,
          h('button', { className: 'btn btn-primary', onClick: () => App.openCustomerDrawer(null) }, ui.icon('plus', 15), t('addCustomer'))
        )
      ),
      h('div', { className: 'card' },
        h('div', { className: 'toolbar' },
          h('input', {
            className: 'input',
            type: 'search',
            placeholder: t('searchCustomers'),
            style: { flex: 1, minWidth: 200 },
            onInput: (e) => filter.update((f) => ({ ...f, search: e.target.value.trim().toLowerCase() }))
          }),
          h('select', {
            className: 'select',
            onChange: (e) => filter.update((f) => ({ ...f, tier: e.target.value }))
          }, h('option', { value: 'all' }, t('allTiers')), ['enterprise', 'pro', 'starter'].map((tier) => h('option', { value: tier }, tier.toUpperCase()))),
          h('select', {
            className: 'select',
            value: '-ltv',
            onChange: (e) => filter.update((f) => ({ ...f, sort: e.target.value }))
          },
            h('option', { value: '-ltv' }, 'LTV: High → Low'),
            h('option', { value: 'ltv' }, 'LTV: Low → High'),
            h('option', { value: 'company' }, 'Company: A → Z')
          )
        ),
        bodyHost
      )
    );

    filter.subscribe(refresh, root);
    viewMode.subscribe(refresh, root);
    db.customers.onChange(refresh, root);
    refresh();
    return root;
  };
})(window);

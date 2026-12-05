(function(global) {
  'use strict';

  const App = global.MicroDesk = global.MicroDesk || {};
  const Pages = App.pages = App.pages || {};
  const { h } = mw.element;

  const ACTION_BADGE = {
    insert: 'badge-success',
    insertMany: 'badge-success',
    update: 'badge-info',
    updateMany: 'badge-info',
    delete: 'badge-danger',
    deleteMany: 'badge-danger',
    clear: 'badge-warning'
  };

  Pages.activity = function() {
    const t = App.t;
    const ui = App.ui;
    const db = App.db;

    const filter = mw.state({ action: 'all', collection: 'all' });
    const tableBody = h('tbody');
    const storageCard = h('div', { className: 'card-body' });

    function renderStorage() {
      const stats = App.getStorageStats();
      mw.element.patch(storageCard, {
        children: [
          h('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13 } },
            h('strong', t('storageUsage')),
            h('span', { className: 'mono' }, `${stats.usedKB} KB / 5,120 KB (${stats.pct}%) · ${stats.keys} keys`)
          ),
          h('div', { className: 'meter-bar' },
            h('div', { className: 'meter-fill', style: { width: `${Math.max(2, stats.pct)}%` } })
          )
        ]
      });
    }

    async function refresh() {
      renderStorage();
      const f = filter.get();
      const rows = await db.activities.select({
        where: (r) => {
          if (f.action !== 'all' && r.data.action !== f.action) return false;
          if (f.collection !== 'all' && r.data.collection !== f.collection) return false;
          return true;
        },
        sort: '-at',
        limit: 120
      });

      if (rows.length === 0) {
        mw.element.patch(tableBody, {
          children: [h('tr', h('td', { colspan: 6, className: 'empty-state' }, t('noActivity')))]
        });
        return;
      }

      mw.element.patch(tableBody, {
        children: rows.map((r) => {
          const d = r.data;
          return h('tr',
            h('td', h('span', { className: ['badge', 'mono', ACTION_BADGE[d.action] || 'badge-neutral'] }, d.action)),
            h('td', h('span', { className: 'badge badge-neutral mono' }, d.collection)),
            h('td', d.summary),
            h('td', d.actor || 'System'),
            h('td', { className: 'num mono' }, `${d.ms}ms`),
            h('td', { style: { color: 'var(--text-muted)' } }, ui.timeAgo(d.at))
          );
        })
      });
    }

    const debugCheck = h('input', {
      type: 'checkbox',
      checked: Boolean(mw.event.debug),
      onChange: (e) => {
        mw.event.debug = e.target.checked;
        ui.toast(`mw.event.debug = ${mw.event.debug}`, 'info');
      }
    });

    const root = h('div',
      h('div', { className: 'page-header' },
        h('div',
          h('h1', { className: 'page-title' }, t('actTitle')),
          h('p', { className: 'page-subtitle' }, t('actSub'))
        ),
        h('div', { className: 'actions-row' },
          h('label', { className: 'checkbox-pill' }, debugCheck, h('span', t('eventDebug'))),
          h('button', {
            className: 'btn btn-secondary',
            onClick: async () => {
              await db.activities.clear();
              ui.toast('Cleared audit logs', 'info');
            }
          }, t('clearLogs'))
        )
      ),
      h('div', { className: 'card', style: { marginBottom: 16 } }, storageCard),
      h('div', { className: 'card' },
        h('div', { className: 'toolbar' },
          h('select', {
            className: 'select',
            onChange: (e) => filter.update((f) => ({ ...f, action: e.target.value }))
          },
            h('option', { value: 'all' }, t('allActions')),
            ['insert', 'insertMany', 'update', 'updateMany', 'delete', 'deleteMany', 'clear'].map((a) => h('option', { value: a }, a))
          ),
          h('select', {
            className: 'select',
            onChange: (e) => filter.update((f) => ({ ...f, collection: e.target.value }))
          },
            h('option', { value: 'all' }, t('allCollections')),
            ['products', 'tasks', 'customers'].map((c) => h('option', { value: c }, c))
          )
        ),
        h('div', { className: 'table-scroll' },
          h('table', { className: 'data-table' },
            h('thead',
              h('tr',
                h('th', 'Action'),
                h('th', 'Collection'),
                h('th', 'Summary'),
                h('th', 'Actor'),
                h('th', { className: 'num' }, 'Latency'),
                h('th', 'Time')
              )
            ),
            tableBody
          )
        )
      )
    );

    filter.subscribe(refresh, root);
    db.activities.onChange(refresh, root);
    refresh();
    return root;
  };
})(window);

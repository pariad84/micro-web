(function(global) {
  'use strict';

  const App = global.MicroDesk = global.MicroDesk || {};
  const Pages = App.pages = App.pages || {};
  const { h } = mw.element;

  const CAT_COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899'];

  const TREND_SERIES = {
    '7d': {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      values: [14200, 18900, 16400, 22800, 27100, 24600, 31400]
    },
    '14d': {
      labels: ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'D14'],
      values: [11200, 13400, 12800, 15900, 17300, 16100, 19800, 21400, 20200, 24500, 26100, 23900, 28700, 31400]
    },
    '30d': {
      labels: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8'],
      values: [48000, 56200, 52900, 64100, 71800, 68400, 79500, 88200]
    }
  };

  Pages.dashboard = function() {
    const t = App.t;
    const ui = App.ui;
    const db = App.db;

    const range = mw.state('7d');
    const kpiHost = h('div', { className: 'kpi-grid' });
    const trendHost = h('div', { className: 'card-body' });
    const donutHost = h('div', { className: 'card-body' });
    const lowStockHost = h('div', { className: 'feed-list' });
    const activityHost = h('div', { className: 'feed-list' });

    const rangeBtns = h('div', { className: 'actions-row' });

    function renderRangeControls(active) {
      mw.element.patch(rangeBtns, {
        children: ['7d', '14d', '30d'].map((r) =>
          h('button', {
            className: ['btn', 'btn-sm', active === r ? 'btn-primary' : 'btn-secondary'],
            onClick: () => range.set(r)
          }, r.toUpperCase())
        )
      });
    }

    function renderTrend(active) {
      renderRangeControls(active);
      const series = TREND_SERIES[active] || TREND_SERIES['7d'];
      mw.element.patch(trendHost, {
        children: [ui.areaChart({ labels: series.labels, values: series.values, unit: '$' })]
      });
    }

    async function refresh() {
      const [products, tasks, customers, activities] = await Promise.all([
        db.products.select(),
        db.tasks.select(),
        db.customers.select(),
        db.activities.select({ sort: '-at', limit: 7 })
      ]);

      const invValue = products.reduce((sum, r) => sum + (Number(r.data.price) || 0) * (Number(r.data.stock) || 0), 0);
      const activeProds = products.filter((r) => r.data.status === 'active').length;
      const openTasks = tasks.filter((r) => r.data.status !== 'done').length;
      const doneTasks = tasks.length - openTasks;
      const totalLtv = customers.reduce((sum, r) => sum + (Number(r.data.ltv) || 0), 0);
      const vipCount = customers.filter((r) => r.data.tier === 'enterprise').length;

      const kpis = [
        { label: t('kpiRevenue'), value: ui.formatMoney(invValue), meta: `${products.length} SKUs`, icon: 'dollar', bg: 'var(--accent-soft)', color: 'var(--accent)' },
        { label: t('kpiProducts'), value: activeProds.toLocaleString(), meta: t('kpiActiveOf', { total: products.length }), icon: 'box', bg: 'var(--success-soft)', color: 'var(--success)' },
        { label: t('kpiTasks'), value: String(openTasks), meta: t('kpiDoneTasks', { done: doneTasks }), icon: 'kanban', bg: 'var(--purple-soft)', color: 'var(--purple)' },
        { label: t('kpiCustomers'), value: ui.formatMoney(totalLtv), meta: t('kpiVipCount', { vip: vipCount }), icon: 'users', bg: 'var(--warning-soft)', color: 'var(--warning)' }
      ];

      mw.element.patch(kpiHost, {
        children: kpis.map((k) =>
          h('div', { className: 'kpi-card' },
            h('div', { className: 'kpi-top' },
              h('span', { className: 'kpi-label' }, k.label),
              h('span', { className: 'kpi-icon', style: { background: k.bg, color: k.color } }, ui.icon(k.icon, 18))
            ),
            h('div', { className: 'kpi-value' }, k.value),
            h('div', { className: 'kpi-meta' }, k.meta)
          )
        )
      });

      // Category donut aggregation
      const catCounts = Object.create(null);
      for (const r of products) {
        const c = r.data.category || 'Other';
        catCounts[c] = (catCounts[c] || 0) + 1;
      }
      const slices = Object.keys(catCounts).map((cat, idx) => ({
        label: cat,
        value: catCounts[cat],
        color: CAT_COLORS[idx % CAT_COLORS.length]
      }));
      mw.element.patch(donutHost, {
        children: [ui.donutChart({ slices, totalLabel: 'SKUs' })]
      });

      // Low stock alerts
      const lowStock = products
        .filter((r) => Number(r.data.stock) < 15)
        .sort((a, b) => (a.data.stock || 0) - (b.data.stock || 0))
        .slice(0, 6);

      if (lowStock.length === 0) {
        mw.element.patch(lowStockHost, {
          children: [h('div', { className: 'empty-state' }, t('allStockOk'))]
        });
      } else {
        mw.element.patch(lowStockHost, {
          children: lowStock.map((r) =>
            h('div', { className: 'feed-item' },
              h('span', { className: 'feed-dot', style: { background: r.data.stock < 6 ? 'var(--danger)' : 'var(--warning)' } }),
              h('div', { className: 'feed-main' },
                h('div', { className: 'feed-title' }, `${r.data.name} `, h('span', { className: 'mono', style: { color: 'var(--text-muted)' } }, r.data.sku)),
                h('div', { className: 'feed-sub' }, `${r.data.category} · Stock: ${r.data.stock} · ${ui.formatMoney(r.data.price)}`)
              ),
              h('button', {
                className: 'btn btn-sm btn-secondary',
                onClick: async () => {
                  await db.products.update(r.id, { stock: (Number(r.data.stock) || 0) + 25 });
                  ui.toast(`Restocked ${r.data.sku} (+25)`, 'success');
                }
              }, t('restock'))
            )
          )
        });
      }

      // Recent activity feed
      if (activities.length === 0) {
        mw.element.patch(activityHost, {
          children: [h('div', { className: 'empty-state' }, t('noActivity'))]
        });
      } else {
        mw.element.patch(activityHost, {
          children: activities.map((r) => {
            const d = r.data;
            const tone = d.action.indexOf('delete') === 0 || d.action === 'clear'
              ? 'var(--danger)'
              : (d.action.indexOf('insert') === 0 ? 'var(--success)' : 'var(--accent)');
            return h('div', { className: 'feed-item' },
              h('span', { className: 'feed-dot', style: { background: tone } }),
              h('div', { className: 'feed-main' },
                h('div', { className: 'feed-title' },
                  h('span', { className: 'badge badge-neutral mono', style: { marginRight: 6 } }, `${d.action}:${d.collection}`),
                  d.summary
                ),
                h('div', { className: 'feed-sub' }, `${d.actor || 'User'} · ${d.ms}ms · ${ui.timeAgo(d.at)}`)
              )
            );
          })
        });
      }
    }

    const root = h('div',
      h('div', { className: 'page-header' },
        h('div',
          h('h1', { className: 'page-title' }, t('dashTitle')),
          h('p', { className: 'page-subtitle' }, t('dashSub'))
        ),
        h('div', { className: 'actions-row' },
          h('button', { className: 'btn btn-secondary', onClick: () => App.navigate('products') }, ui.icon('box', 15), t('navProducts')),
          h('button', { className: 'btn btn-primary', onClick: () => App.navigate('kanban') }, ui.icon('kanban', 15), t('navKanban'))
        )
      ),
      kpiHost,
      h('div', { className: 'dash-grid-2' },
        h('div', { className: 'card' },
          h('div', { className: 'card-header' },
            h('div',
              h('h2', { className: 'card-title' }, t('chartTrendTitle')),
              h('div', { className: 'card-subtitle' }, t('chartTrendSub'))
            ),
            rangeBtns
          ),
          trendHost
        ),
        h('div', { className: 'card' },
          h('div', { className: 'card-header' },
            h('div',
              h('h2', { className: 'card-title' }, t('chartCatTitle')),
              h('div', { className: 'card-subtitle' }, t('chartCatSub'))
            )
          ),
          donutHost
        )
      ),
      h('div', { className: 'dash-grid-equal' },
        h('div', { className: 'card' },
          h('div', { className: 'card-header' },
            h('div',
              h('h2', { className: 'card-title' }, t('lowStockTitle')),
              h('div', { className: 'card-subtitle' }, t('lowStockSub'))
            )
          ),
          lowStockHost
        ),
        h('div', { className: 'card' },
          h('div', { className: 'card-header' },
            h('div',
              h('h2', { className: 'card-title' }, t('recentActivityTitle')),
              h('div', { className: 'card-subtitle' }, t('recentActivitySub'))
            ),
            h('button', { className: 'btn btn-sm btn-ghost', onClick: () => App.navigate('activity') }, t('viewAll'))
          ),
          activityHost
        )
      )
    );

    range.bind(root, (r) => renderTrend(r));
    mw.event.on('data:*', () => refresh(), root);
    refresh();
    return root;
  };
})(window);

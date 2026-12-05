(function(global) {
  'use strict';

  const App = global.MicroDesk = global.MicroDesk || {};
  const { h } = mw.element;
  const ui = App.ui = {};

  // ---------- Pure SVG Icon Library (tests mw.element SVG namespace inheritance) ----------

  const ICONS = {
    dashboard: [
      ['rect', { x: 3, y: 3, width: 7, height: 9, rx: 1.5 }],
      ['rect', { x: 14, y: 3, width: 7, height: 5, rx: 1.5 }],
      ['rect', { x: 14, y: 12, width: 7, height: 9, rx: 1.5 }],
      ['rect', { x: 3, y: 16, width: 7, height: 5, rx: 1.5 }]
    ],
    box: [
      ['path', { d: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z' }],
      ['path', { d: 'M12 12l8-4.5' }],
      ['path', { d: 'M12 12v9' }],
      ['path', { d: 'M12 12L4 7.5' }]
    ],
    kanban: [
      ['rect', { x: 3, y: 4, width: 5, height: 15, rx: 1 }],
      ['rect', { x: 10, y: 4, width: 5, height: 10, rx: 1 }],
      ['rect', { x: 17, y: 4, width: 4, height: 13, rx: 1 }]
    ],
    users: [
      ['path', { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' }],
      ['circle', { cx: 9, cy: 7, r: 4 }],
      ['path', { d: 'M22 21v-2a4 4 0 0 0-3-3.87' }],
      ['path', { d: 'M16 3.13a4 4 0 0 1 0 7.75' }]
    ],
    activity: [
      ['polyline', { points: '22 12 18 12 15 21 9 3 6 12 2 12' }]
    ],
    settings: [
      ['circle', { cx: 12, cy: 12, r: 3 }],
      ['path', { d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z' }]
    ],
    search: [
      ['circle', { cx: 11, cy: 11, r: 7 }],
      ['line', { x1: 21, y1: 21, x2: 16.65, y2: 16.65 }]
    ],
    bell: [
      ['path', { d: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9' }],
      ['path', { d: 'M13.73 21a2 2 0 0 1-3.46 0' }]
    ],
    sun: [
      ['circle', { cx: 12, cy: 12, r: 4 }],
      ['path', { d: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41' }]
    ],
    moon: [
      ['path', { d: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z' }]
    ],
    plus: [
      ['line', { x1: 12, y1: 5, x2: 12, y2: 19 }],
      ['line', { x1: 5, y1: 12, x2: 19, y2: 12 }]
    ],
    x: [
      ['line', { x1: 18, y1: 6, x2: 6, y2: 18 }],
      ['line', { x1: 6, y1: 6, x2: 18, y2: 18 }]
    ],
    menu: [
      ['line', { x1: 3, y1: 6, x2: 21, y2: 6 }],
      ['line', { x1: 3, y1: 12, x2: 21, y2: 12 }],
      ['line', { x1: 3, y1: 18, x2: 21, y2: 18 }]
    ],
    download: [
      ['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }],
      ['polyline', { points: '7 10 12 15 17 10' }],
      ['line', { x1: 12, y1: 15, x2: 12, y2: 3 }]
    ],
    upload: [
      ['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }],
      ['polyline', { points: '17 8 12 3 7 8' }],
      ['line', { x1: 12, y1: 3, x2: 12, y2: 15 }]
    ],
    zap: [
      ['polygon', { points: '13 2 3 14 12 14 11 22 21 10 12 10 13 2' }]
    ],
    alert: [
      ['path', { d: 'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z' }],
      ['line', { x1: 12, y1: 9, x2: 12, y2: 13 }],
      ['line', { x1: 12, y1: 17, x2: 12.01, y2: 17 }]
    ],
    trash: [
      ['polyline', { points: '3 6 5 6 21 6' }],
      ['path', { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' }],
      ['path', { d: 'M10 11v6M14 11v6' }]
    ],
    dollar: [
      ['line', { x1: 12, y1: 1, x2: 12, y2: 23 }],
      ['path', { d: 'M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' }]
    ]
  };

  ui.icon = function(name, size) {
    const px = size || 18;
    const shapes = ICONS[name] || ICONS.zap;
    return h('svg', {
      attrs: {
        width: px,
        height: px,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 2,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'aria-hidden': true
      }
    }, shapes.map(([tag, attrs]) => ({ tagName: tag, attrs })));
  };

  // ---------- Formatters & Helpers ----------

  ui.formatMoney = function(num) {
    return '$' + Math.round(Number(num) || 0).toLocaleString();
  };

  ui.timeAgo = function(ts) {
    const diff = Math.max(0, Math.floor((Date.now() - Number(ts || 0)) / 1000));
    const isKo = App.lang.get() === 'ko';
    if (diff < 60) return isKo ? `${diff}초 전` : `${diff}s ago`;
    if (diff < 3600) return isKo ? `${Math.floor(diff / 60)}분 전` : `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return isKo ? `${Math.floor(diff / 3600)}시간 전` : `${Math.floor(diff / 3600)}h ago`;
    return isKo ? `${Math.floor(diff / 86400)}일 전` : `${Math.floor(diff / 86400)}d ago`;
  };

  ui.downloadFile = function(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // ---------- Toast Stack ----------

  ui.toastHost = h('div', { className: 'toast-stack' });
  const TONE_COLORS = {
    info: '#3b82f6',
    success: '#10b981',
    warning: '#f59e0b',
    danger: '#ef4444'
  };

  ui.toast = function(message, tone) {
    const color = TONE_COLORS[tone] || TONE_COLORS.info;
    const node = h('div', { className: 'toast' },
      h('span', { className: 'toast-dot', style: { background: color } }),
      h('span', message)
    );
    mw.component.mount(node, ui.toastHost);
    const timer = setTimeout(() => mw.component.destroy(node), 2600);
    mw.component.onDestroy(node, () => clearTimeout(timer));
  };

  // ---------- Slide-Over Drawer ----------

  ui.overlayHost = h('div');

  ui.closeOverlay = function() {
    mw.component.clear(ui.overlayHost);
  };

  ui.openDrawer = function({ title, body, footer }) {
    const onKey = (e) => {
      if (e.key === 'Escape') ui.closeOverlay();
    };
    const overlay = h('div', {
      className: 'overlay',
      onClick: (e) => { if (e.target === overlay) ui.closeOverlay(); }
    },
      h('div', { className: 'drawer', role: 'dialog' },
        h('div', { className: 'drawer-header' },
          h('h3', { className: 'drawer-title' }, title),
          h('button', { className: 'icon-btn', onClick: ui.closeOverlay, title: 'Close' }, ui.icon('x', 16))
        ),
        h('div', { className: 'drawer-body' }, body),
        footer ? h('div', { className: 'drawer-footer' }, footer) : null
      )
    );

    mw.component.onMount(overlay, () => window.addEventListener('keydown', onKey));
    mw.component.onDestroy(overlay, () => window.removeEventListener('keydown', onKey));
    mw.component.replaceChildren(ui.overlayHost, [overlay]);
  };

  // ---------- Command Palette (Ctrl+K / Cmd+K) ----------

  ui.openCommandPalette = async function() {
    const t = App.t;
    const [products, tasks, customers] = await Promise.all([
      App.db.products.select({ limit: 80 }),
      App.db.tasks.select(),
      App.db.customers.select()
    ]);

    const baseItems = [
      { kind: 'page', icon: 'dashboard', label: t('navDashboard'), sub: '#dashboard', run: () => App.navigate('dashboard') },
      { kind: 'page', icon: 'box', label: t('navProducts'), sub: '#products', run: () => App.navigate('products') },
      { kind: 'page', icon: 'kanban', label: t('navKanban'), sub: '#kanban', run: () => App.navigate('kanban') },
      { kind: 'page', icon: 'users', label: t('navCustomers'), sub: '#customers', run: () => App.navigate('customers') },
      { kind: 'page', icon: 'activity', label: t('navActivity'), sub: '#activity', run: () => App.navigate('activity') },
      { kind: 'page', icon: 'settings', label: t('navSettings'), sub: '#settings', run: () => App.navigate('settings') },
      { kind: 'action', icon: 'sun', label: t('actToggleTheme'), sub: 'Action', run: () => App.prefs.update((p) => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' })) },
      { kind: 'action', icon: 'zap', label: t('actToggleLang'), sub: 'Action', run: () => App.lang.update((l) => (l === 'ko' ? 'en' : 'ko')) },
      { kind: 'action', icon: 'plus', label: t('actNewProduct'), sub: 'Products', run: () => { App.navigate('products'); setTimeout(() => App.openProductDrawer && App.openProductDrawer(null), 50); } },
      { kind: 'action', icon: 'plus', label: t('actNewTask'), sub: 'Kanban', run: () => { App.navigate('kanban'); setTimeout(() => App.openTaskDrawer && App.openTaskDrawer(null), 50); } },
      { kind: 'action', icon: 'plus', label: t('actNewCustomer'), sub: 'CRM', run: () => { App.navigate('customers'); setTimeout(() => App.openCustomerDrawer && App.openCustomerDrawer(null), 50); } }
    ];

    const recordItems = [
      ...products.map((r) => ({
        kind: 'product',
        icon: 'box',
        label: `${r.data.sku} · ${r.data.name}`,
        sub: `${r.data.category} · $${r.data.price}`,
        run: () => { App.navigate('products'); setTimeout(() => App.openProductDrawer && App.openProductDrawer(r), 50); }
      })),
      ...tasks.map((r) => ({
        kind: 'task',
        icon: 'kanban',
        label: r.data.title,
        sub: `${r.data.status} · ${r.data.assignee}`,
        run: () => { App.navigate('kanban'); setTimeout(() => App.openTaskDrawer && App.openTaskDrawer(r), 50); }
      })),
      ...customers.map((r) => ({
        kind: 'customer',
        icon: 'users',
        label: `${r.data.company} (${r.data.contact})`,
        sub: `${r.data.tier.toUpperCase()} · ${ui.formatMoney(r.data.ltv)}`,
        run: () => { App.navigate('customers'); setTimeout(() => App.openCustomerDrawer && App.openCustomerDrawer(r), 50); }
      }))
    ];

    const allItems = baseItems.concat(recordItems);
    const queryState = mw.state('');
    const activeIdx = mw.state(0);
    const listEl = h('div', { className: 'cmd-results' });

    function filteredItems() {
      const q = queryState.get().trim().toLowerCase();
      if (!q) return baseItems;
      return allItems.filter((it) => (it.label + ' ' + it.sub).toLowerCase().includes(q)).slice(0, 14);
    }

    function execute(item) {
      ui.closeOverlay();
      if (item && item.run) item.run();
    }

    function renderResults() {
      const items = filteredItems();
      const idx = Math.min(activeIdx.get(), Math.max(0, items.length - 1));
      if (items.length === 0) {
        mw.element.patch(listEl, { children: [h('div', { className: 'empty-state' }, t('cmdEmpty'))] });
        return;
      }
      mw.element.patch(listEl, {
        children: items.map((it, i) =>
          h('button', {
            className: ['cmd-item', i === idx && 'active'],
            onMouseEnter: () => activeIdx.set(i),
            onClick: () => execute(it)
          },
            ui.icon(it.icon, 16),
            h('span', it.label),
            h('span', { className: 'cmd-item-sub' }, it.sub)
          )
        )
      });
    }

    const inputEl = h('input', {
      type: 'text',
      className: 'cmd-input',
      placeholder: t('searchPlaceholder'),
      onInput: (e) => {
        mw.state.batch(() => {
          queryState.set(e.target.value);
          activeIdx.set(0);
        });
      },
      onKeyDown: (e) => {
        const items = filteredItems();
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          activeIdx.set((activeIdx.get() + 1) % Math.max(1, items.length));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          activeIdx.set((activeIdx.get() - 1 + Math.max(1, items.length)) % Math.max(1, items.length));
        } else if (e.key === 'Enter') {
          e.preventDefault();
          execute(items[activeIdx.get()]);
        } else if (e.key === 'Escape') {
          ui.closeOverlay();
        }
      },
      ref: (el) => queueMicrotask(() => el.focus())
    });

    const overlay = h('div', {
      className: 'overlay overlay-center',
      onClick: (e) => { if (e.target === overlay) ui.closeOverlay(); }
    },
      h('div', { className: 'cmd-modal', role: 'dialog' },
        h('div', { className: 'cmd-input-row' },
          ui.icon('search', 18),
          inputEl,
          h('span', { className: 'cmd-kbd' }, 'ESC')
        ),
        listEl
      )
    );

    queryState.subscribe(renderResults, overlay);
    activeIdx.subscribe(renderResults, overlay);
    renderResults();
    mw.component.replaceChildren(ui.overlayHost, [overlay]);
  };

  // ---------- Pure-SVG Area Line Chart ----------

  ui.areaChart = function({ labels, values, unit }) {
    const W = 620;
    const H = 220;
    const padL = 44;
    const padR = 18;
    const padT = 18;
    const padB = 30;
    const chartW = W - padL - padR;
    const chartH = H - padT - padB;
    const maxVal = Math.max(10, ...values) * 1.12;
    const stepX = values.length > 1 ? chartW / (values.length - 1) : chartW;

    const coords = values.map((v, i) => ({
      x: padL + i * stepX,
      y: padT + chartH - (v / maxVal) * chartH,
      v,
      label: labels[i]
    }));

    const linePath = coords.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(padT + chartH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + chartH).toFixed(1)} Z`;

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
      const y = padT + chartH * (1 - ratio);
      const tickVal = Math.round(maxVal * ratio);
      return [
        { tagName: 'line', attrs: { x1: padL, y1: y, x2: W - padR, y2: y, stroke: 'var(--border)', 'stroke-dasharray': ratio === 0 ? undefined : '3 4' } },
        { tagName: 'text', attrs: { x: padL - 8, y: y + 4, 'text-anchor': 'end', fill: 'var(--text-muted)', 'font-size': 10.5 }, text: `${unit || ''}${tickVal}` }
      ];
    });

    const hoverLabel = h('div', {
      className: 'mono',
      style: { fontSize: 12, color: 'var(--text-muted)', minHeight: 18, marginBottom: 6, textAlign: 'right' }
    }, `${labels[labels.length - 1]}: ${unit || ''}${values[values.length - 1].toLocaleString()}`);

    const svg = h('svg', {
      className: 'chart-svg',
      attrs: { viewBox: `0 0 ${W} ${H}` }
    },
      {
        tagName: 'defs',
        children: [{
          tagName: 'linearGradient',
          attrs: { id: 'mdAreaGrad', x1: '0', y1: '0', x2: '0', y2: '1' },
          children: [
            { tagName: 'stop', attrs: { offset: '0%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.32' } },
            { tagName: 'stop', attrs: { offset: '100%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.02' } }
          ]
        }]
      },
      gridLines,
      { tagName: 'path', attrs: { d: areaPath, fill: 'url(#mdAreaGrad)' } },
      { tagName: 'path', attrs: { d: linePath, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' } },
      coords.map((p, i) => {
        const showTick = values.length <= 8 || i % Math.ceil(values.length / 7) === 0 || i === values.length - 1;
        return [
          showTick ? { tagName: 'text', attrs: { x: p.x, y: H - 8, 'text-anchor': 'middle', fill: 'var(--text-muted)', 'font-size': 10.5 }, text: p.label } : null,
          {
            tagName: 'circle',
            attrs: { cx: p.x, cy: p.y, r: 4.5, fill: 'var(--surface)', stroke: 'var(--accent)', 'stroke-width': 2.2 },
            style: { cursor: 'pointer' },
            onMouseEnter: () => mw.element.patch(hoverLabel, { text: `${p.label}: ${unit || ''}${p.v.toLocaleString()}` })
          }
        ];
      })
    );

    return h('div', { className: 'chart-wrap' }, hoverLabel, svg);
  };

  // ---------- Pure-SVG Donut Chart ----------

  ui.donutChart = function({ slices, totalLabel }) {
    const total = slices.reduce((sum, s) => sum + s.value, 0) || 1;
    const R = 58;
    const C = 2 * Math.PI * R;
    let offset = 0;

    const rings = slices.map((s) => {
      const len = (s.value / total) * C;
      const seg = {
        tagName: 'circle',
        attrs: {
          cx: 76,
          cy: 76,
          r: R,
          fill: 'none',
          stroke: s.color,
          'stroke-width': 20,
          'stroke-dasharray': `${len.toFixed(2)} ${(C - len).toFixed(2)}`,
          'stroke-dashoffset': (-offset).toFixed(2),
          transform: 'rotate(-90 76 76)'
        }
      };
      offset += len;
      return seg;
    });

    const svg = h('svg', {
      attrs: { width: 152, height: 152, viewBox: '0 0 152 152' },
      style: { flexShrink: 0 }
    },
      { tagName: 'circle', attrs: { cx: 76, cy: 76, r: R, fill: 'none', stroke: 'var(--bg-subtle)', 'stroke-width': 20 } },
      rings,
      { tagName: 'text', attrs: { x: 76, y: 73, 'text-anchor': 'middle', fill: 'var(--text)', 'font-size': 20, 'font-weight': 800 }, text: String(total) },
      { tagName: 'text', attrs: { x: 76, y: 92, 'text-anchor': 'middle', fill: 'var(--text-muted)', 'font-size': 11 }, text: totalLabel || 'Total' }
    );

    const legend = h('div', { className: 'donut-legend' },
      slices.map((s) =>
        h('div', { className: 'legend-row' },
          h('span', { className: 'legend-dot', style: { background: s.color } }),
          h('span', s.label),
          h('span', { className: 'legend-val' }, `${s.value} (${Math.round((s.value / total) * 100)}%)`)
        )
      )
    );

    return h('div', { className: 'donut-layout' }, svg, legend);
  };
})(window);

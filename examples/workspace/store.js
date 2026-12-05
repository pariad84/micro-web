(function(global) {
  'use strict';

  const App = global.MicroDesk = global.MicroDesk || {};

  mw.data.configure({ storagePrefix: 'microdesk:' });

  const db = App.db = {
    products: mw.data.collection('products'),
    tasks: mw.data.collection('tasks'),
    customers: mw.data.collection('customers'),
    activities: mw.data.collection('activities')
  };

  // ---------- Workspace Preferences & Theme Application ----------

  const DEFAULT_PREFS = {
    theme: 'light',
    density: 'comfortable',
    accent: '#3b82f6',
    workspaceName: 'MicroDesk HQ',
    userName: 'Alex Kim',
    userRole: 'Operations Lead'
  };

  const ACCENT_PALETTES = {
    '#3b82f6': { hover: '#2563eb', soft: 'rgba(59, 130, 246, 0.13)', ring: 'rgba(59, 130, 246, 0.28)' },
    '#8b5cf6': { hover: '#7c3aed', soft: 'rgba(139, 92, 246, 0.14)', ring: 'rgba(139, 92, 246, 0.28)' },
    '#10b981': { hover: '#059669', soft: 'rgba(16, 185, 129, 0.14)', ring: 'rgba(16, 185, 129, 0.28)' },
    '#f59e0b': { hover: '#d97706', soft: 'rgba(245, 158, 11, 0.15)', ring: 'rgba(245, 158, 11, 0.28)' },
    '#ec4899': { hover: '#db2777', soft: 'rgba(236, 72, 153, 0.14)', ring: 'rgba(236, 72, 153, 0.28)' },
    '#06b6d4': { hover: '#0891b2', soft: 'rgba(6, 182, 212, 0.14)', ring: 'rgba(6, 182, 212, 0.28)' }
  };

  App.ACCENT_PALETTES = ACCENT_PALETTES;

  function loadPrefs() {
    try {
      const raw = localStorage.getItem('microdesk:prefs');
      if (raw) return Object.assign({}, DEFAULT_PREFS, JSON.parse(raw));
    } catch (_) {}
    return Object.assign({}, DEFAULT_PREFS);
  }

  function applyPrefsToDom(p) {
    const root = document.documentElement;
    root.setAttribute('data-theme', p.theme === 'dark' ? 'dark' : 'light');
    root.setAttribute('data-density', p.density === 'compact' ? 'compact' : 'comfortable');
    const pal = ACCENT_PALETTES[p.accent] || ACCENT_PALETTES['#3b82f6'];
    root.style.setProperty('--accent', p.accent || '#3b82f6');
    root.style.setProperty('--accent-hover', pal.hover);
    root.style.setProperty('--accent-soft', pal.soft);
    root.style.setProperty('--accent-ring', pal.ring);
  }

  App.prefs = mw.state(loadPrefs());
  applyPrefsToDom(App.prefs.get());
  App.prefs.subscribe((next) => {
    applyPrefsToDom(next);
    try { localStorage.setItem('microdesk:prefs', JSON.stringify(next)); } catch (_) {}
  });

  // ---------- Notifications & Live Telemetry ----------

  App.notifications = mw.state([
    { id: 1, title: 'Welcome to MicroDesk', detail: 'Built 100% with micro-web (~10 KB gzip) and zero dependencies.', route: 'dashboard', time: Date.now() - 120000, read: false },
    { id: 2, title: 'Low-stock items detected', detail: 'Several SKUs dropped below 15 units — check Dashboard alerts.', route: 'products', time: Date.now() - 60000, read: false },
    { id: 3, title: 'Sprint Q4 Kanban ready', detail: 'Drag & drop cards across columns or press Ctrl+K to jump anywhere.', route: 'kanban', time: Date.now() - 30000, read: false }
  ]);

  App.unreadCount = mw.state.computed(App.notifications, (list) => list.filter((n) => !n.read).length);
  App.lastOp = mw.state('Ready');
  App.counts = mw.state({ products: 0, openTasks: 0, customers: 0, activities: 0 });

  let notifSeq = 100;
  App.pushNotification = function(title, detail, route) {
    const entry = {
      id: ++notifSeq,
      title: title,
      detail: detail || '',
      route: route || 'activity',
      time: Date.now(),
      read: false
    };
    App.notifications.update((list) => [entry].concat(list).slice(0, 30));
  };

  // ---------- Global Audit Interceptor ----------

  const MUTATION_ACTIONS = new Set([
    'insert', 'insertMany', 'update', 'updateMany', 'delete', 'deleteMany', 'clear'
  ]);
  let auditMuted = false;

  function summarizeAction(ctx, res) {
    const action = ctx.action;
    if (action === 'insertMany' || action === 'updateMany' || action === 'deleteMany') {
      const n = Array.isArray(res) ? res.length : 0;
      return `${action} (${n} rows)`;
    }
    if (action === 'clear') return `Cleared collection "${ctx.key}"`;
    const idPart = res && res.id != null ? `#${res.id}` : (ctx.opt.id != null ? `#${ctx.opt.id}` : '');
    const label = res && res.data && (res.data.name || res.data.title || res.data.company || res.data.sku) || '';
    return [idPart, label].filter(Boolean).join(' · ') || action;
  }

  mw.data.intercept(async (ctx, next) => {
    const t0 = performance.now();
    const res = await next();
    const ms = Number((performance.now() - t0).toFixed(2));
    App.lastOp.set(`${ctx.action}:${ctx.key} · ${ms}ms`);

    if (!auditMuted && ctx.key !== 'activities' && MUTATION_ACTIONS.has(ctx.action)) {
      const isEmpty = res === null || (Array.isArray(res) && res.length === 0);
      if (!isEmpty) {
        auditMuted = true;
        try {
          await db.activities.insert({
            action: ctx.action,
            collection: ctx.key,
            summary: summarizeAction(ctx, res),
            ms: ms,
            actor: App.prefs.get().userName,
            at: Date.now()
          });
        } finally {
          auditMuted = false;
        }
      }
    }
    return res;
  });

  // ---------- Badge Count Sync ----------

  let countTimer = null;
  App.refreshCounts = async function() {
    const [products, openTasks, customers, activities] = await Promise.all([
      db.products.count(),
      db.tasks.count({ where: (r) => r.data.status !== 'done' }),
      db.customers.count(),
      db.activities.count()
    ]);
    App.counts.set({ products, openTasks, customers, activities });
  };

  mw.event.on('data:*', () => {
    if (countTimer) return;
    countTimer = setTimeout(() => {
      countTimer = null;
      App.refreshCounts();
    }, 30);
  });

  // ---------- Realistic Seed Generators ----------

  const CATEGORIES = ['Cloud', 'Analytics', 'Security', 'DevTools', 'Design'];
  const PROD_STATUSES = ['active', 'active', 'active', 'paused', 'archived'];
  const PROD_TAGS = ['featured', 'bestseller', 'new', 'enterprise'];
  const PROD_ADJS = ['Quantum', 'Pulse', 'Nova', 'Apex', 'Orbit', 'Vector', 'Prism', 'Helios', 'Flux', 'Vertex'];
  const PROD_NOUNS = ['Gateway', 'Engine', 'Shield', 'Studio', 'Console', 'Mesh', 'Pipeline', 'Vault', 'Monitor', 'Kit'];

  App.CATEGORIES = CATEGORIES;
  App.PROD_TAGS = PROD_TAGS;
  App.TASK_LABELS = ['frontend', 'backend', 'ux', 'perf', 'security', 'docs'];
  App.ASSIGNEES = ['Alex Kim', 'Mina Park', 'Joon Lee', 'Sara Chen', 'Devon Brooks'];
  App.CUST_FEATURES = ['sso', 'audit-log', 'priority-sla', 'custom-domain', 'api-access'];

  App.seedProducts = async function(count, silentAudit) {
    const base = await db.products.count();
    const batch = Array.from({ length: count }, (_, i) => {
      const idx = base + i + 1;
      const tags = [];
      if (idx % 3 === 0) tags.push('featured');
      if (idx % 4 === 0) tags.push('bestseller');
      if (idx % 5 === 0) tags.push('enterprise');
      if (idx % 7 === 0) tags.push('new');
      return {
        sku: `MD-${String(idx).padStart(4, '0')}`,
        name: `${PROD_ADJS[idx % PROD_ADJS.length]} ${PROD_NOUNS[(idx * 3) % PROD_NOUNS.length]} ${idx}`,
        category: CATEGORIES[idx % CATEGORIES.length],
        price: ((idx * 29) % 480) + 19,
        stock: idx % 9 === 0 ? (idx % 12) + 2 : ((idx * 17) % 140) + 16,
        status: PROD_STATUSES[idx % PROD_STATUSES.length],
        tags: tags
      };
    });
    const prevMute = auditMuted;
    if (silentAudit) auditMuted = true;
    try {
      return await db.products.insertMany(batch);
    } finally {
      auditMuted = prevMute;
    }
  };

  App.seedInitialData = async function(force) {
    if (!force) {
      const existing = await db.products.count();
      if (existing > 0) {
        await App.refreshCounts();
        return false;
      }
    }

    auditMuted = true;
    try {
      if (force) {
        await Promise.all([
          db.products.clear({ silent: true }),
          db.tasks.clear({ silent: true }),
          db.customers.clear({ silent: true }),
          db.activities.clear({ silent: true })
        ]);
      }

      await App.seedProducts(48, true);

      const taskSeeds = [
        { title: 'Zero-dependency SVG chart tooltips', status: 'done', priority: 'high', assignee: 'Alex Kim', points: 5, labels: ['frontend', 'ux'], desc: 'Build interactive area and donut charts using mw.element SVG namespace inheritance.' },
        { title: 'Keyed table reconciliation benchmark (10k rows)', status: 'done', priority: 'high', assignee: 'Mina Park', points: 8, labels: ['perf', 'frontend'], desc: 'Verify O(N) keyed render moves and inline input focus retention.' },
        { title: 'Implement Ctrl+K global command palette', status: 'in_progress', priority: 'high', assignee: 'Alex Kim', points: 5, labels: ['frontend', 'ux'], desc: 'Instant cross-collection search and quick actions with keyboard navigation.' },
        { title: 'Audit interceptor latency telemetry', status: 'in_progress', priority: 'medium', assignee: 'Joon Lee', points: 3, labels: ['backend', 'perf'], desc: 'Capture action, collection key, actor, and execution time in ms.' },
        { title: 'Multi-checkbox form binding for feature flags', status: 'review', priority: 'medium', assignee: 'Sara Chen', points: 3, labels: ['frontend', 'ux'], desc: 'Bind customer entitlements and product tags cleanly via mw.data.bind.' },
        { title: 'Dark theme contrast accessibility pass', status: 'review', priority: 'low', assignee: 'Mina Park', points: 2, labels: ['ux'], desc: 'Ensure WCAG AA contrast ratios across badges, charts, and table borders.' },
        { title: 'REST adapter retry & AbortSignal support', status: 'backlog', priority: 'high', assignee: 'Joon Lee', points: 8, labels: ['backend', 'perf'], desc: 'Design optional HTTP adapter with race-condition cancellation.' },
        { title: 'IndexedDB storage adapter prototype', status: 'backlog', priority: 'medium', assignee: 'Devon Brooks', points: 8, labels: ['backend', 'perf'], desc: 'Support >50MB offline datasets beyond localStorage 5MB limit.' },
        { title: 'XSS URL scheme fuzzing test suite', status: 'done', priority: 'high', assignee: 'Sara Chen', points: 5, labels: ['security'], desc: 'Verify control-char stripping on javascript:, vbscript:, and data:text/html.' },
        { title: 'Customer CSV & JSON backup export', status: 'in_progress', priority: 'medium', assignee: 'Devon Brooks', points: 3, labels: ['frontend', 'docs'], desc: 'Enable full workspace portability with single-click download.' },
        { title: 'Keyboard shortcut cheatsheet modal', status: 'backlog', priority: 'low', assignee: 'Mina Park', points: 2, labels: ['ux', 'docs'], desc: 'Document Ctrl+K, Escape drawer close, and inline editing shortcuts.' },
        { title: 'Enterprise SSO onboarding guide', status: 'review', priority: 'medium', assignee: 'Alex Kim', points: 3, labels: ['security', 'docs'], desc: 'Prepare SAML/OIDC setup checklist for Enterprise tier accounts.' },
        { title: 'Compact density mode for large grids', status: 'done', priority: 'low', assignee: 'Mina Park', points: 2, labels: ['ux', 'frontend'], desc: 'Toggle table cell padding via data-density attribute.' },
        { title: 'Batch status transitions on selected SKUs', status: 'in_progress', priority: 'high', assignee: 'Sara Chen', points: 5, labels: ['frontend', 'perf'], desc: 'Use mw.data.updateMany to activate or pause dozens of products in one write.' },
        { title: 'Automated weekly low-stock digest', status: 'backlog', priority: 'medium', assignee: 'Devon Brooks', points: 5, labels: ['backend'], desc: 'Alert operations team whenever active SKU inventory drops below threshold.' },
        { title: 'Korean / English live i18n dictionary', status: 'done', priority: 'medium', assignee: 'Alex Kim', points: 3, labels: ['frontend', 'ux'], desc: 'Instant zero-reload locale toggle powered by mw.state.' }
      ];
      await db.tasks.insertMany(taskSeeds);

      const companies = [
        ['Hyperion Labs', 'Grace Yun', 'grace@hyperion.io', 'enterprise', 84200, 'active', ['sso', 'audit-log', 'priority-sla', 'api-access']],
        ['Kestrel Cloud', 'Daniel Cho', 'dcho@kestrel.dev', 'enterprise', 62500, 'active', ['sso', 'audit-log', 'custom-domain']],
        ['Solstice AI', 'Hannah Seo', 'hannah@solstice.ai', 'enterprise', 95400, 'active', ['sso', 'priority-sla', 'api-access']],
        ['Nordic FinTech', 'Erik Lindqvist', 'erik@nordicfin.se', 'pro', 24800, 'active', ['audit-log', 'api-access']],
        ['Bluewave Commerce', 'Minji Kang', 'minji@bluewave.kr', 'pro', 19600, 'active', ['custom-domain', 'api-access']],
        ['Redwood Logistics', 'Carlos Diaz', 'cdiaz@redwoodlog.com', 'enterprise', 54000, 'active', ['sso', 'priority-sla']],
        ['PixelCraft Studio', 'Yuna Han', 'yuna@pixelcraft.co', 'starter', 4800, 'active', ['custom-domain']],
        ['Aurora Health', 'Dr. Kevin Oh', 'koh@aurorahealth.org', 'enterprise', 71300, 'trial', ['sso', 'audit-log']],
        ['Stratos Robotics', 'Liam Patel', 'liam@stratosbot.io', 'pro', 31200, 'active', ['api-access']],
        ['Velvet Media', 'Chloe Park', 'chloe@velvetmedia.kr', 'starter', 6200, 'churned', []],
        ['Cobalt Security', 'Noah Jung', 'noah@cobaltsec.io', 'enterprise', 88900, 'active', ['sso', 'audit-log', 'priority-sla', 'api-access']],
        ['Lumina EdTech', 'Sophia Lim', 'sophia@lumina.edu', 'pro', 15400, 'trial', ['custom-domain']],
        ['Summit Energy', 'David Shin', 'dshin@summitenergy.co', 'enterprise', 49500, 'active', ['sso', 'audit-log']],
        ['Breeze Retail', 'Jiwon Bae', 'jiwon@breezeretail.kr', 'starter', 3900, 'active', []],
        ['Nexus Bio', 'Rachel Moon', 'rmoon@nexusbio.com', 'pro', 27600, 'active', ['audit-log', 'api-access']],
        ['Atlas Freight', 'Tomás Silva', 'tomas@atlasfreight.net', 'pro', 22100, 'active', ['priority-sla']]
      ];
      await db.customers.insertMany(companies.map((c) => ({
        company: c[0],
        contact: c[1],
        email: c[2],
        tier: c[3],
        ltv: c[4],
        status: c[5],
        features: c[6],
        notes: `${c[0]} primary account managed by ${c[1]}.`
      })));

      const now = Date.now();
      await db.activities.insertMany([
        { action: 'insertMany', collection: 'products', summary: 'Seeded 48 catalog SKUs', ms: 1.42, actor: 'System', at: now - 3600000 },
        { action: 'insertMany', collection: 'tasks', summary: 'Initialized Q4 Sprint board (16 tasks)', ms: 0.85, actor: 'System', at: now - 3500000 },
        { action: 'insertMany', collection: 'customers', summary: 'Imported 16 CRM accounts', ms: 0.78, actor: 'System', at: now - 3400000 },
        { action: 'update', collection: 'tasks', summary: '#1 · Zero-dependency SVG chart tooltips', ms: 0.41, actor: 'Alex Kim', at: now - 900000 },
        { action: 'update', collection: 'products', summary: '#9 · Low-stock threshold flagged', ms: 0.36, actor: 'Mina Park', at: now - 300000 }
      ]);
    } finally {
      auditMuted = false;
    }

    await App.refreshCounts();
    return true;
  };

  // ---------- Backup / Restore / Telemetry ----------

  App.exportAllJson = async function() {
    const [products, tasks, customers, activities] = await Promise.all([
      db.products.select(),
      db.tasks.select(),
      db.customers.select(),
      db.activities.select()
    ]);
    return JSON.stringify({
      version: mw.version,
      exportedAt: new Date().toISOString(),
      prefs: App.prefs.get(),
      data: {
        products: products.map((r) => r.data),
        tasks: tasks.map((r) => r.data),
        customers: customers.map((r) => r.data),
        activities: activities.map((r) => r.data)
      }
    }, null, 2);
  };

  App.importAllJson = async function(rawText) {
    const parsed = JSON.parse(rawText);
    if (!parsed || !parsed.data || typeof parsed.data !== 'object') {
      throw new Error('Invalid MicroDesk backup JSON');
    }
    auditMuted = true;
    try {
      const keys = ['products', 'tasks', 'customers', 'activities'];
      for (const k of keys) {
        if (Array.isArray(parsed.data[k])) {
          await db[k].clear({ silent: true });
          if (parsed.data[k].length > 0) {
            await db[k].insertMany(parsed.data[k]);
          }
        }
      }
      if (parsed.prefs && typeof parsed.prefs === 'object') {
        App.prefs.set(Object.assign({}, DEFAULT_PREFS, parsed.prefs));
      }
    } finally {
      auditMuted = false;
    }
    await App.refreshCounts();
  };

  App.factoryReset = async function() {
    auditMuted = true;
    try {
      await Promise.all([
        db.products.clear(),
        db.tasks.clear(),
        db.customers.clear(),
        db.activities.clear()
      ]);
      App.prefs.set(Object.assign({}, DEFAULT_PREFS));
    } finally {
      auditMuted = false;
    }
    await App.refreshCounts();
  };

  App.getStorageStats = function() {
    let usedBytes = 0;
    let keys = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf('microdesk:') === 0) {
          keys++;
          usedBytes += (k.length + (localStorage.getItem(k) || '').length) * 2;
        }
      }
    } catch (_) {}
    const limitBytes = 5 * 1024 * 1024;
    return {
      keys: keys,
      usedKB: (usedBytes / 1024).toFixed(1),
      pct: Math.min(100, Number(((usedBytes / limitBytes) * 100).toFixed(2)))
    };
  };
})(window);

(function(global) {
  'use strict';

  const App = global.MicroDesk = global.MicroDesk || {};
  const { h } = mw.element;

  const NAV_ITEMS = [
    { id: 'dashboard', icon: 'dashboard', labelKey: 'navDashboard', section: 'main' },
    { id: 'products', icon: 'box', labelKey: 'navProducts', section: 'main', badgeKey: 'products' },
    { id: 'kanban', icon: 'kanban', labelKey: 'navKanban', section: 'main', badgeKey: 'openTasks' },
    { id: 'customers', icon: 'users', labelKey: 'navCustomers', section: 'main', badgeKey: 'customers' },
    { id: 'activity', icon: 'activity', labelKey: 'navActivity', section: 'system', badgeKey: 'activities' },
    { id: 'settings', icon: 'settings', labelKey: 'navSettings', section: 'system' }
  ];

  const VALID_ROUTES = new Set(NAV_ITEMS.map((n) => n.id));

  function readHashRoute() {
    const raw = (window.location.hash || '').replace(/^#\/?/, '').trim();
    return VALID_ROUTES.has(raw) ? raw : 'dashboard';
  }

  App.route = mw.state(readHashRoute());
  App.sidebarCollapsed = mw.state(false);
  App.mobileNavOpen = mw.state(false);
  const notifOpen = mw.state(false);

  App.navigate = function(routeId) {
    const next = VALID_ROUTES.has(routeId) ? routeId : 'dashboard';
    App.mobileNavOpen.set(false);
    if (window.location.hash !== '#' + next) {
      window.location.hash = '#' + next;
    }
    App.route.set(next);
  };

  window.addEventListener('hashchange', () => {
    App.route.set(readHashRoute());
  });

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      App.ui.openCommandPalette();
    }
  });

  function mountShell() {
    const t = App.t;
    const ui = App.ui;

    const brandNameEl = h('span', { className: 'brand-name' });
    const brandSubEl = h('span', { className: 'brand-sub' });
    const userAvatarEl = h('div', { className: 'avatar' });
    const userNameEl = h('div', { className: 'sidebar-footer-name' });
    const userRoleEl = h('div', { className: 'sidebar-footer-role' });
    const navHost = h('nav', { className: 'sidebar-nav' });
    const headingEl = h('h2', { className: 'page-heading' });
    const opPillEl = h('span', { className: 'badge badge-neutral mono op-pill' });
    const cmdTextEl = h('span', { className: 'cmd-trigger-text' });
    const themeBtn = h('button', {
      className: 'icon-btn',
      title: 'Toggle Theme',
      onClick: () => App.prefs.update((p) => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' }))
    });
    const langBtn = h('button', {
      className: 'lang-btn',
      title: 'Switch Language',
      onClick: () => App.lang.update((l) => (l === 'ko' ? 'en' : 'ko'))
    });
    const notifDot = h('span', { className: 'icon-btn-dot hidden' });
    const notifPopoverHost = h('div');
    const contentHost = h('main', { className: 'content-wrap' });

    function renderSidebar() {
      const activeRoute = App.route.get();
      const counts = App.counts.get();
      const mainItems = NAV_ITEMS.filter((n) => n.section === 'main');
      const sysItems = NAV_ITEMS.filter((n) => n.section === 'system');

      const buildItem = (item) => {
        const badgeVal = item.badgeKey ? counts[item.badgeKey] : null;
        return h('button', {
          className: ['nav-item', activeRoute === item.id && 'active'],
          title: t(item.labelKey),
          onClick: () => App.navigate(item.id)
        },
          ui.icon(item.icon, 18),
          h('span', { className: 'nav-label' }, t(item.labelKey)),
          badgeVal != null ? h('span', { className: 'nav-badge' }, String(badgeVal)) : null
        );
      };

      mw.element.patch(navHost, {
        children: [
          h('div', { className: 'sidebar-section-label' }, t('secMain')),
          ...mainItems.map(buildItem),
          h('div', { className: 'sidebar-section-label', style: { marginTop: 10 } }, t('secSystem')),
          ...sysItems.map(buildItem)
        ]
      });

      const activeMeta = NAV_ITEMS.find((n) => n.id === activeRoute) || NAV_ITEMS[0];
      mw.element.patch(headingEl, { text: t(activeMeta.labelKey) });
      mw.element.patch(brandSubEl, { text: t('brandSub') });
      mw.element.patch(cmdTextEl, { text: t('searchPlaceholder') });
      mw.element.patch(langBtn, { text: App.lang.get() === 'ko' ? 'EN' : '한국어' });
    }

    function renderNotifPopover() {
      if (!notifOpen.get()) {
        mw.element.patch(notifPopoverHost, { children: [] });
        return;
      }
      const list = App.notifications.get();
      mw.element.patch(notifPopoverHost, {
        children: [
          h('div', { className: 'popover' },
            h('div', { className: 'card-header', style: { padding: '12px 14px' } },
              h('strong', { style: { fontSize: 13.5 } }, t('notifications')),
              h('div', { className: 'actions-row', style: { gap: 4 } },
                h('button', {
                  className: 'btn btn-sm btn-ghost',
                  onClick: () => App.notifications.update((l) => l.map((n) => ({ ...n, read: true })))
                }, t('markAllRead')),
                h('button', {
                  className: 'btn btn-sm btn-ghost',
                  onClick: () => App.notifications.set([])
                }, t('clearAll'))
              )
            ),
            h('div', { className: 'popover-body' },
              list.length === 0
                ? h('div', { className: 'empty-state', style: { padding: 24 } }, t('noNotifications'))
                : list.map((n) =>
                    h('div', {
                      className: 'feed-item',
                      style: { cursor: 'pointer', background: n.read ? 'transparent' : 'var(--accent-soft)' },
                      onClick: () => {
                        App.notifications.update((l) => l.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
                        notifOpen.set(false);
                        if (n.route) App.navigate(n.route);
                      }
                    },
                      h('span', { className: 'feed-dot', style: { background: n.read ? 'var(--border-strong)' : 'var(--accent)' } }),
                      h('div', { className: 'feed-main' },
                        h('div', { className: 'feed-title' }, n.title),
                        h('div', { className: 'feed-sub' }, `${n.detail} · ${ui.timeAgo(n.time)}`)
                      )
                    )
                  )
            )
          )
        ]
      });
    }

    function renderActivePage() {
      const routeId = App.route.get();
      const pageFn = App.pages[routeId] || App.pages.dashboard;
      const pageEl = pageFn();
      // replaceChildren destroys the previous page subtree & auto-unsubscribes all owner-bound listeners!
      mw.component.replaceChildren(contentHost, [pageEl]);
      renderSidebar();
    }

    const shell = h('div', { className: 'app-shell' },
      h('aside', { className: 'sidebar' },
        h('div', { className: 'sidebar-brand' },
          h('div', { className: 'brand-mark' }, 'M'),
          h('div', { className: 'brand-text' }, brandNameEl, brandSubEl)
        ),
        navHost,
        h('div', { className: 'sidebar-footer' },
          userAvatarEl,
          h('div', { className: 'sidebar-footer-info' }, userNameEl, userRoleEl)
        )
      ),
      h('div', { className: 'main-area' },
        h('header', { className: 'topbar' },
          h('div', { className: 'topbar-left' },
            h('button', {
              className: 'icon-btn',
              title: 'Toggle Sidebar',
              onClick: () => {
                if (window.innerWidth <= 780) {
                  App.mobileNavOpen.update((v) => !v);
                } else {
                  App.sidebarCollapsed.update((v) => !v);
                }
              }
            }, ui.icon('menu', 18)),
            headingEl
          ),
          h('div', { className: 'topbar-right' },
            h('button', {
              className: 'cmd-trigger',
              onClick: ui.openCommandPalette
            },
              ui.icon('search', 15),
              cmdTextEl,
              h('span', { className: 'cmd-kbd' }, 'Ctrl K')
            ),
            opPillEl,
            h('div', { className: 'popover-anchor' },
              h('button', {
                className: 'icon-btn',
                title: t('notifications'),
                onClick: (e) => {
                  e.stopPropagation();
                  notifOpen.update((v) => !v);
                }
              }, ui.icon('bell', 17), notifDot),
              notifPopoverHost
            ),
            themeBtn,
            langBtn
          )
        ),
        contentHost
      ),
      ui.overlayHost,
      ui.toastHost
    );

    // Close notification popover on outside click
    document.addEventListener('click', (e) => {
      if (notifOpen.get() && !e.target.closest('.popover-anchor')) {
        notifOpen.set(false);
      }
    });

    // Bind reactive shell states
    const shellClassState = mw.state.computed([App.sidebarCollapsed, App.mobileNavOpen], (col, mob) =>
      ['app-shell', col && 'sidebar-collapsed', mob && 'mobile-nav-open']
    );
    shellClassState.bind(shell, (cls, el) => mw.element.patch(el, { className: cls }));

    App.prefs.bind(shell, (p) => {
      mw.element.patch(brandNameEl, { text: p.workspaceName });
      mw.element.patch(userNameEl, { text: p.userName });
      mw.element.patch(userRoleEl, { text: p.userRole });
      mw.element.patch(userAvatarEl, { text: String(p.userName || 'A').split(' ').map((s) => s[0]).join('').slice(0, 2).toUpperCase() });
      mw.element.patch(themeBtn, { children: [ui.icon(p.theme === 'dark' ? 'sun' : 'moon', 17)] });
    });

    App.lastOp.bind(opPillEl, (txt, el) => mw.element.patch(el, { text: txt }));
    App.unreadCount.bind(notifDot, (n, el) => mw.element.patch(el, { className: ['icon-btn-dot', n === 0 && 'hidden'] }));
    notifOpen.subscribe(renderNotifPopover, shell);
    App.notifications.subscribe(renderNotifPopover, shell);
    App.counts.subscribe(renderSidebar, shell);
    App.route.subscribe(renderActivePage, shell);
    App.lang.subscribe(() => {
      renderNotifPopover();
      renderActivePage();
    }, shell);

    const mountPoint = document.getElementById('app');
    mw.component.mount(shell, mountPoint);
    renderActivePage();
  }

  (async function boot() {
    await App.seedInitialData(false);
    mountShell();
  })();
})(window);

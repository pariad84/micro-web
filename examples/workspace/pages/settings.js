(function(global) {
  'use strict';

  const App = global.MicroDesk = global.MicroDesk || {};
  const Pages = App.pages = App.pages || {};
  const { h } = mw.element;

  Pages.settings = function() {
    const t = App.t;
    const ui = App.ui;

    const swatchRow = h('div', { className: 'swatch-row' });
    const themeBtns = h('div', { className: 'actions-row' });
    const langBtns = h('div', { className: 'actions-row' });
    const densityBtns = h('div', { className: 'actions-row' });

    function renderAppearanceControls() {
      const p = App.prefs.get();
      const lang = App.lang.get();

      mw.element.patch(themeBtns, {
        children: [
          h('button', {
            className: ['btn', 'btn-sm', p.theme === 'light' ? 'btn-primary' : 'btn-secondary'],
            onClick: () => App.prefs.update((cur) => ({ ...cur, theme: 'light' }))
          }, ui.icon('sun', 14), t('themeLight')),
          h('button', {
            className: ['btn', 'btn-sm', p.theme === 'dark' ? 'btn-primary' : 'btn-secondary'],
            onClick: () => App.prefs.update((cur) => ({ ...cur, theme: 'dark' }))
          }, ui.icon('moon', 14), t('themeDark'))
        ]
      });

      mw.element.patch(langBtns, {
        children: [
          h('button', {
            className: ['btn', 'btn-sm', lang === 'ko' ? 'btn-primary' : 'btn-secondary'],
            onClick: () => App.lang.set('ko')
          }, '한국어'),
          h('button', {
            className: ['btn', 'btn-sm', lang === 'en' ? 'btn-primary' : 'btn-secondary'],
            onClick: () => App.lang.set('en')
          }, 'English')
        ]
      });

      mw.element.patch(densityBtns, {
        children: [
          h('button', {
            className: ['btn', 'btn-sm', p.density === 'comfortable' ? 'btn-primary' : 'btn-secondary'],
            onClick: () => App.prefs.update((cur) => ({ ...cur, density: 'comfortable' }))
          }, t('densityComfort')),
          h('button', {
            className: ['btn', 'btn-sm', p.density === 'compact' ? 'btn-primary' : 'btn-secondary'],
            onClick: () => App.prefs.update((cur) => ({ ...cur, density: 'compact' }))
          }, t('densityCompact'))
        ]
      });

      mw.element.patch(swatchRow, {
        children: Object.keys(App.ACCENT_PALETTES).map((hex) =>
          h('button', {
            className: ['swatch', p.accent === hex && 'active'],
            style: { background: hex },
            title: hex,
            onClick: () => App.prefs.update((cur) => ({ ...cur, accent: hex }))
          })
        )
      });
    }

    const profileForm = h('form', {
      className: 'form-grid',
      onSubmit: (e) => {
        e.preventDefault();
        const vals = mw.data.bind.get(profileForm);
        App.prefs.update((cur) => ({
          ...cur,
          workspaceName: String(vals.workspaceName || '').trim() || 'MicroDesk HQ',
          userName: String(vals.userName || '').trim() || 'Alex Kim',
          userRole: String(vals.userRole || '').trim() || 'Operations Lead'
        }));
        ui.toast('Workspace profile saved', 'success');
      }
    },
      h('div', { className: 'form-field full' },
        h('label', { className: 'form-label' }, t('wsNameLabel')),
        h('input', { className: 'input', name: 'workspaceName', type: 'text' })
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, t('userNameLabel')),
        h('input', { className: 'input', name: 'userName', type: 'text' })
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, t('userRoleLabel')),
        h('input', { className: 'input', name: 'userRole', type: 'text' })
      ),
      h('div', { className: 'form-field full', style: { flexDirection: 'row', justifyContent: 'flex-end' } },
        h('button', { className: 'btn btn-primary', type: 'submit' }, t('saveSettings'))
      )
    );
    mw.data.bind.set(profileForm, App.prefs.get());

    const importInput = h('input', {
      type: 'file',
      accept: '.json,application/json',
      className: 'hidden',
      onChange: async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          const text = await file.text();
          await App.importAllJson(text);
          mw.data.bind.set(profileForm, App.prefs.get());
          ui.toast('Backup restored successfully!', 'success');
        } catch (err) {
          ui.toast(`Import failed: ${err.message}`, 'danger');
        } finally {
          importInput.value = '';
        }
      }
    });

    const root = h('div',
      h('div', { className: 'page-header' },
        h('div',
          h('h1', { className: 'page-title' }, t('setTitle')),
          h('p', { className: 'page-subtitle' }, t('setSub'))
        )
      ),
      h('div', { className: 'settings-grid' },
        h('div', { className: 'card' },
          h('div', { className: 'card-header' }, h('h2', { className: 'card-title' }, t('setAppearance'))),
          h('div', { className: 'card-body', style: { display: 'flex', flexDirection: 'column', gap: 18 } },
            h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, t('themeLabel')), themeBtns),
            h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, t('langLabel')), langBtns),
            h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, t('densityLabel')), densityBtns),
            h('div', { className: 'form-field' }, h('label', { className: 'form-label' }, t('accentLabel')), swatchRow)
          )
        ),
        h('div', { className: 'card' },
          h('div', { className: 'card-header' }, h('h2', { className: 'card-title' }, t('setWorkspace'))),
          h('div', { className: 'card-body' }, profileForm)
        ),
        h('div', { className: 'card', style: { gridColumn: '1 / -1' } },
          h('div', { className: 'card-header' },
            h('div',
              h('h2', { className: 'card-title' }, t('setDataMgmt')),
              h('div', { className: 'card-subtitle' }, `micro-web v${mw.version} · localStorage prefix "microdesk:"`)
            )
          ),
          h('div', { className: 'card-body actions-row' },
            importInput,
            h('button', {
              className: 'btn btn-secondary',
              onClick: async () => {
                const json = await App.exportAllJson();
                ui.downloadFile('microdesk-backup.json', json, 'application/json');
                ui.toast('Downloaded JSON backup', 'success');
              }
            }, ui.icon('download', 15), t('exportJson')),
            h('button', {
              className: 'btn btn-secondary',
              onClick: () => importInput.click()
            }, ui.icon('upload', 15), t('importJson')),
            h('button', {
              className: 'btn btn-secondary',
              onClick: async () => {
                await App.seedInitialData(true);
                ui.toast('Demo dataset restored', 'info');
              }
            }, ui.icon('zap', 15), t('reseedDemo')),
            h('button', {
              className: 'btn btn-danger',
              onClick: async () => {
                await App.factoryReset();
                mw.data.bind.set(profileForm, App.prefs.get());
                ui.toast('Workspace cleared', 'warning');
              }
            }, ui.icon('trash', 15), t('factoryReset'))
          )
        )
      )
    );

    App.prefs.subscribe(renderAppearanceControls, root);
    renderAppearanceControls();
    return root;
  };
})(window);

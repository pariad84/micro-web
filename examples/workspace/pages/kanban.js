(function(global) {
  'use strict';

  const App = global.MicroDesk = global.MicroDesk || {};
  const Pages = App.pages = App.pages || {};
  const { h } = mw.element;

  const COLUMNS = [
    { key: 'backlog', labelKey: 'colBacklog', color: '#64748b' },
    { key: 'in_progress', labelKey: 'colInProgress', color: '#3b82f6' },
    { key: 'review', labelKey: 'colReview', color: '#f59e0b' },
    { key: 'done', labelKey: 'colDone', color: '#10b981' }
  ];

  const NEXT_STATUS = {
    backlog: 'in_progress',
    in_progress: 'review',
    review: 'done',
    done: 'backlog'
  };

  const PRIORITY_BADGE = {
    high: 'badge-danger',
    medium: 'badge-warning',
    low: 'badge-info'
  };

  App.openTaskDrawer = function(existingRow, defaultStatus) {
    const t = App.t;
    const ui = App.ui;
    const db = App.db;
    const isEdit = Boolean(existingRow);

    const form = h('form', {
      className: 'form-grid',
      onSubmit: async (e) => {
        e.preventDefault();
        const vals = mw.data.bind.get(form, { coerce: true });
        const title = String(vals.title || '').trim();
        if (!title) {
          ui.toast('Task title is required', 'warning');
          return;
        }
        const payload = {
          title: title,
          status: vals.status || defaultStatus || 'backlog',
          priority: vals.priority || 'medium',
          assignee: vals.assignee || App.ASSIGNEES[0],
          points: Math.max(1, Number(vals.points) || 3),
          labels: Array.isArray(vals.labels) ? vals.labels : [],
          desc: String(vals.desc || '').trim()
        };
        if (isEdit) {
          await db.tasks.update(existingRow.id, payload);
          ui.toast(`Updated task #${existingRow.id}`, 'success');
        } else {
          await db.tasks.insert(payload);
          ui.toast(`Created "${payload.title}"`, 'success');
        }
        ui.closeOverlay();
      }
    },
      h('div', { className: 'form-field full' },
        h('label', { className: 'form-label' }, 'Title *'),
        h('input', { className: 'input', name: 'title', type: 'text', required: true, placeholder: 'Describe the task...' })
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, 'Status'),
        h('select', { className: 'select', name: 'status' },
          COLUMNS.map((c) => h('option', { value: c.key }, t(c.labelKey)))
        )
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, 'Priority'),
        h('select', { className: 'select', name: 'priority' },
          ['high', 'medium', 'low'].map((p) => h('option', { value: p }, p))
        )
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, 'Assignee'),
        h('select', { className: 'select', name: 'assignee' },
          App.ASSIGNEES.map((a) => h('option', { value: a }, a))
        )
      ),
      h('div', { className: 'form-field' },
        h('label', { className: 'form-label' }, 'Story Points'),
        h('input', { className: 'input', name: 'points', type: 'number', min: 1, max: 21 })
      ),
      h('div', { className: 'form-field full' },
        h('label', { className: 'form-label' }, 'Labels'),
        h('div', { className: 'checkbox-group' },
          App.TASK_LABELS.map((lb) =>
            h('label', { className: 'checkbox-pill' },
              h('input', { type: 'checkbox', name: 'labels', value: lb }),
              h('span', lb)
            )
          )
        )
      ),
      h('div', { className: 'form-field full' },
        h('label', { className: 'form-label' }, 'Description'),
        h('textarea', { className: 'textarea', name: 'desc', rows: 4, placeholder: 'Acceptance criteria & notes...' })
      )
    );

    if (isEdit) {
      mw.data.bind.set(form, Object.assign({ labels: [] }, existingRow.data));
    } else {
      mw.data.bind.set(form, {
        status: defaultStatus || 'backlog',
        priority: 'medium',
        assignee: App.ASSIGNEES[0],
        points: 3,
        labels: ['frontend']
      });
    }

    const footer = [
      isEdit ? h('button', {
        className: 'btn btn-danger',
        style: { marginRight: 'auto' },
        onClick: async () => {
          await db.tasks.delete(existingRow.id);
          ui.toast(`Deleted task #${existingRow.id}`, 'warning');
          ui.closeOverlay();
        }
      }, ui.icon('trash', 15), t('delete')) : null,
      h('button', { className: 'btn btn-secondary', onClick: ui.closeOverlay }, t('cancel')),
      h('button', { className: 'btn btn-primary', onClick: () => form.requestSubmit() }, t('save'))
    ];

    ui.openDrawer({
      title: isEdit ? `${t('editTask')} #${existingRow.id}` : t('addTask'),
      body: form,
      footer: footer
    });
  };

  Pages.kanban = function() {
    const t = App.t;
    const ui = App.ui;
    const db = App.db;

    const filter = mw.state({ search: '', priority: 'all', assignee: 'all' });
    const draggingId = mw.state(null);

    const colLists = Object.create(null);
    const colBadges = Object.create(null);

    function patchTaskCard(card, item) {
      const d = item.data;
      mw.element.patch(card, {
        dataset: { taskId: item.id },
        onDragStart: (e) => {
          draggingId.set(item.id);
          e.currentTarget.classList.add('dragging');
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(item.id));
          }
        },
        onDragEnd: (e) => {
          draggingId.set(null);
          e.currentTarget.classList.remove('dragging');
        },
        onClick: (e) => {
          if (e.target.closest('button')) return;
          App.openTaskDrawer(item);
        },
        children: [
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
            h('span', { className: ['badge', PRIORITY_BADGE[d.priority] || 'badge-neutral'] }, d.priority),
            h('span', { className: 'mono', style: { color: 'var(--text-muted)' } }, `#${item.id} · ${t('points', { n: d.points || 1 })}`)
          ),
          h('div', { className: 'task-card-title' }, d.title),
          h('div', { className: 'tag-row' },
            (d.labels || []).map((lb) => h('span', { className: 'tag-chip' }, lb))
          ),
          h('div', { className: 'task-card-meta' },
            h('span', d.assignee || 'Unassigned'),
            h('button', {
              className: 'btn btn-sm btn-ghost',
              style: { height: 24, padding: '0 6px', fontSize: 11 },
              onClick: async (e) => {
                e.stopPropagation();
                const next = NEXT_STATUS[d.status] || 'done';
                await db.tasks.update(item.id, { status: next });
              }
            }, t('moveNext'))
          )
        ]
      });
    }

    const TaskCard = {
      name: 'task-card',
      create: ({ item }) => {
        const card = h('div', { className: 'task-card', draggable: true });
        patchTaskCard(card, item);
        return card;
      },
      update: (card, { item }) => patchTaskCard(card, item)
    };

    const board = h('div', { className: 'kanban-board' },
      COLUMNS.map((col) => {
        const countBadge = h('span', { className: 'nav-badge' }, '0');
        const listEl = h('div', { className: 'kanban-list' });
        colBadges[col.key] = countBadge;
        colLists[col.key] = listEl;

        const colEl = h('div', {
          className: 'kanban-col',
          dataset: { col: col.key },
          onDragOver: (e) => {
            e.preventDefault();
            colEl.classList.add('drag-over');
          },
          onDragLeave: () => colEl.classList.remove('drag-over'),
          onDrop: async (e) => {
            e.preventDefault();
            colEl.classList.remove('drag-over');
            const raw = (e.dataTransfer && e.dataTransfer.getData('text/plain')) || draggingId.get();
            const id = Number(raw);
            if (!id) return;
            await db.tasks.update(id, { status: col.key });
            ui.toast(`Moved #${id} → ${t(col.labelKey)}`, 'info');
          }
        },
          h('div', { className: 'kanban-col-header' },
            h('div', { className: 'kanban-col-title' },
              h('span', { className: 'col-dot', style: { background: col.color } }),
              h('span', t(col.labelKey)),
              countBadge
            ),
            h('button', {
              className: 'btn btn-sm btn-ghost',
              style: { width: 28, padding: 0 },
              title: t('addTask'),
              onClick: () => App.openTaskDrawer(null, col.key)
            }, ui.icon('plus', 15))
          ),
          listEl
        );
        return colEl;
      })
    );

    async function refresh() {
      const f = filter.get();
      const rows = await db.tasks.select({ sort: '-id' });
      const filtered = rows.filter((r) => {
        const d = r.data;
        if (f.priority !== 'all' && d.priority !== f.priority) return false;
        if (f.assignee !== 'all' && d.assignee !== f.assignee) return false;
        if (f.search) {
          const hay = `${d.title} ${d.assignee} ${(d.labels || []).join(' ')}`.toLowerCase();
          if (!hay.includes(f.search)) return false;
        }
        return true;
      });

      for (const col of COLUMNS) {
        const colItems = filtered.filter((r) => r.data.status === col.key);
        mw.element.patch(colBadges[col.key], { text: String(colItems.length) });
        mw.component.render(colLists[col.key], colItems, TaskCard, {
          key: 'id',
          empty: () => h('div', { className: 'empty-state', style: { padding: '24px 10px', fontSize: 12 } }, t('noTasksCol'))
        });
      }
    }

    const root = h('div',
      h('div', { className: 'page-header' },
        h('div',
          h('h1', { className: 'page-title' }, t('kanbanTitle')),
          h('p', { className: 'page-subtitle' }, t('kanbanSub'))
        ),
        h('div', { className: 'actions-row' },
          h('button', { className: 'btn btn-primary', onClick: () => App.openTaskDrawer(null, 'backlog') }, ui.icon('plus', 15), t('addTask'))
        )
      ),
      h('div', { className: 'card', style: { marginBottom: 16 } },
        h('div', { className: 'toolbar', style: { borderBottom: 'none' } },
          h('input', {
            className: 'input',
            type: 'search',
            placeholder: t('searchTasks'),
            style: { flex: 1, minWidth: 200 },
            onInput: (e) => filter.update((f) => ({ ...f, search: e.target.value.trim().toLowerCase() }))
          }),
          h('select', {
            className: 'select',
            onChange: (e) => filter.update((f) => ({ ...f, priority: e.target.value }))
          }, h('option', { value: 'all' }, t('allPriorities')), ['high', 'medium', 'low'].map((p) => h('option', { value: p }, p))),
          h('select', {
            className: 'select',
            onChange: (e) => filter.update((f) => ({ ...f, assignee: e.target.value }))
          }, h('option', { value: 'all' }, 'All Assignees'), App.ASSIGNEES.map((a) => h('option', { value: a }, a)))
        )
      ),
      board
    );

    filter.subscribe(refresh, root);
    db.tasks.onChange(refresh, root);
    refresh();
    return root;
  };
})(window);

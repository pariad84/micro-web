import mw, { h, svg, component, event, data, use, createInstance, version } from '../mw';
import store, { MwStoreModule } from '../plugins/mw.store';
import router, { MwRouterModule } from '../plugins/mw.router';
import ui, { MwUiModule } from '../plugins/mw.ui';
import grid, { MwGridModule } from '../plugins/mw.grid';
import form, { MwFormModule } from '../plugins/mw.form';

// Core: mw.element, mw.component (incl. onDestroy & delegate: null), mw.event, mw.data, mw.use
const _ver: string = version;
const box = h({
    tag: 'div',
    class: ['card', { active: true }],
    style: { width: '320px', opacity: 0.9 },
    delegate: { 'click button.del': (_e, matched) => { matched.getAttribute('id'); } },
    children: [
        svg({ tag: 'circle', cx: 10, cy: 10, r: 5 }),
        h({ tag: 'button', type: 'button', text: 'OK' })
    ]
});

component.render({ target: box, delegate: null, classToggle: { open: true } });
const detachDestroy = component.onDestroy({ target: box, handler: (el) => { void el; } });
detachDestroy();

const offEv = event.on<{ count: number }>({ name: 'demo:*', handler: (payload) => { const _n: number = payload.count; void _n; }, owner: box });
event.emit({ name: 'demo:ping', payload: { count: 1 } });
offEv();

const formEl = h({ tag: 'form' });
const _formData = data.get<{ title: string }>({ target: formEl, coerce: true });
data.set({ target: formEl, values: _formData });
data.reset({ target: formEl });

// Plugin registration & isolated instance
use({ plugin: store, options: { prefix: 'app:' } });
use({ plugin: router, options: { mode: 'hash' } });
use({ plugin: ui, options: { injectStyles: true } });
use({ plugin: grid, options: { injectStyles: true } });
use({ plugin: form, options: { injectStyles: true } });
const app = createInstance()
    .use({ plugin: store })
    .use({ plugin: router })
    .use({ plugin: ui })
    .use({ plugin: grid })
    .use({ plugin: form });

// 1. mw.store (unified sort: { by, dir })
const mwStore = app.store as MwStoreModule;
interface Todo extends Record<string, unknown> { title: string; done: boolean; rank: number; }
const todos = mwStore<Todo>({ key: 'todos' });
void todos.add({ item: { title: 'Test', done: false, rank: 1 } });
void todos.get({ where: { done: false }, sort: { by: 'rank', dir: 'desc' }, page: 1, pageSize: 10 });
void todos.set({ id: 1, patch: { done: true } });
void todos.remove({ ids: [1] });

// 2. mw.router
const mwRouter = app.router as MwRouterModule;
const r = mwRouter({
    target: box,
    mode: 'memory',
    before: ({ to, from }) => (to.path === '/secret' && from ? '/login' : true),
    routes: [
        { path: '/', redirect: '/home' },
        { path: '/home', render: ({ params, query }) => h({ tag: 'p', text: String(params.id || query.q || '') }) }
    ],
    notFound: ({ path }) => h({ tag: 'p', text: path })
}).start();
void r.go({ path: '/home', query: { tab: 'a' }, replace: true });
const _href: string = r.href({ path: '/home' });
r.stop();

// 3. mw.ui (unified dropdown onClick({ item }))
const mwUi = app.ui as MwUiModule;
mwUi.configure({ toastPosition: 'top-right', toastDuration: 2500 });
const t = mwUi.toast({ message: 'Saved', type: 'success', action: { label: 'Undo', onClick: () => {} } });
t.close();
const m = mwUi.modal({ title: 'Edit', body: box, width: '480px' });
m.close();
void mwUi.confirm({ title: 'Delete?', message: 'Sure?', danger: true });
const tabs = mwUi.tabs({ items: [{ id: 'a', label: 'A', content: () => 'Pane A' }] });
tabs.select({ id: 'a' });
const dd = mwUi.dropdown({
    trigger: 'Actions',
    items: [{ id: 'del', label: 'Delete', danger: true, onClick: ({ item }) => { void item.id; } }],
    onSelect: ({ item, id }) => { void item; void id; }
});
dd.close();

// 4. mw.grid (unified columns: [{ name, label }], sort: { by, dir }, WeakMap row tracking)
const mwGrid = app.grid as MwGridModule;
interface Employee extends Record<string, unknown> { code: string; name: string; salary: number; }
const g = mwGrid<Employee>({
    target: box,
    rows: [{ code: 'E1', name: 'Alice', salary: 100 }],
    selectable: true,
    sort: { by: 'salary', dir: 'desc' },
    columns: [
        { name: 'code', label: 'Code', sortable: true },
        { name: 'name', label: 'Name', sortable: true },
        { name: 'salary', label: 'Salary', sortable: true, align: 'right', render: ({ value }) => String(value) }
    ],
    onSelect: ({ rows }) => { const _len: number = rows.length; void _len; },
    onSort: ({ by, dir }) => { void by; void dir; }
});
g.setSearch({ search: 'Alice' });
g.setFilter({ filter: (row) => row.salary > 50 });
g.setSort({ by: 'name', dir: 'asc' });
g.setSelected({ rows: g.getSelected() });
const _cnt: number = g.getState().selectedCount;
const _csv: string = g.toCsv({ selectedOnly: true });

// 5. mw.form (unified fields: [{ name, label }], lazy set(), onReset)
const mwForm = app.form as MwFormModule;
interface UserForm extends Record<string, unknown> { name: string; email: string; active: boolean; }
const f = mwForm<UserForm>({
    target: box,
    cols: 2,
    submitText: 'Save',
    resetText: 'Reset',
    fields: [
        { name: 'name', label: 'Name', type: 'text', required: true },
        { name: 'email', label: 'Email', type: 'email', required: 'Required' },
        { name: 'volume', label: 'Volume', type: 'range', min: 0, max: 100, step: 5 },
        { name: 'accent', label: 'Accent', type: 'color' },
        { name: 'doc', label: 'Doc', type: 'file', accept: '.pdf', multiple: true },
        { name: 'active', label: 'Active', type: 'checkbox', checkLabel: 'Enabled', colspan: 2 }
    ],
    onSubmit: ({ values }) => { const _e: string = values.email; void _e; },
    onReset: ({ values }) => { void values; }
});
f.set({ values: { name: 'Alice', email: 'a@b.com', active: true } });
const _v = f.validate();
void [_ver, _href, _cnt, _csv, _v, mw];

# micro-web (`mw.js`)

[![CI](https://github.com/pariad84/micro-web/actions/workflows/ci.yml/badge.svg)](https://github.com/pariad84/micro-web/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/pariad84/micro-web)](https://github.com/pariad84/micro-web/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Size](https://img.shields.io/badge/min%2Bgzip-~10.6%20KB-brightgreen.svg)](#)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#)

빌드 도구나 런타임 의존성 없이 바로 쓰는 **초경량 Vanilla JS UI & CRUD 라이브러리** (`~10.6 KB min+gzip` / `9.5 KB brotli`)입니다. React/Vue는 과하고, 순수 DOM 코드만으로는 금방 복잡해지는 프로젝트에 딱 맞습니다.

**[MicroDesk 워크스페이스 데모](https://pariad84.github.io/micro-web/examples/workspace/index.html)** · **[웹그리드 데모](https://pariad84.github.io/micro-web/examples/grid.html)** · **[Todo 데모](https://pariad84.github.io/micro-web/examples/todo.html)** · [English Documentation (README.md)](./README.md) · [변경 이력 (CHANGELOG.md)](./CHANGELOG.md)

| 번들 | 용량 |
|---|---:|
| `mw.js` (원본 + JSDoc) | 94.9 KB |
| `mw.min.js` (minify) | 32.3 KB |
| `mw.min.js` (**gzip**) | **10.6 KB** |
| `mw.min.js` (**brotli**) | **9.5 KB** |

## 핵심 모듈 5가지

단일 파일 안에 실무 웹 앱에 자주 필요한 5가지 기능을 담았습니다.

- **`mw.element`** — HTML/SVG 요소 생성·갱신 (`create`, `h`, `patch`), `dataset` 단축 옵션, 이벤트 위임(`delegate`), 기본 XSS 차단 내장
- **`mw.event`** — 컴포넌트 간 이벤트 버스 (`on`, `once`, `off`, `emit`). `data:*` 와일드카드 및 DOM 삭제 시 자동 구독 해제
- **`mw.component`** — 재사용 컴포넌트(이름 등록 또는 함수·객체 직접 전달), `onMount`/`onDestroy` 생명주기, Keyed 리스트 재사용(`render`)
- **`mw.state`** — 마법 없는 명시적 상태 (`get`, `set`, `update`, `bind`), 파생 `computed`, `batch` 일괄 갱신. DOM `destroy` 시 자동 정리
- **`mw.data`** — 통일된 비동기 CRUD (`select`, `count`, `paginate`, `insert`/`insertMany`, `update`/`updateMany`, `delete`/`deleteMany`, `clear`), 키 고정 `collection(key)`, 저장소 교체(`use`), 요청 훅(`intercept`), 폼 바인딩(`data.bind`)

---

## 빠른 시작

### 동작 흐름 (3단계)

1. 내장 저장소의 모든 레코드는 **`{ id, data }` 형태**로 저장·반환됩니다. (예: `{ id: 1, data: { title: '장보기' } }`)
2. `insert`, `update`, `delete`, `clear`를 호출하면 자동으로 **`data:<key>`** 이벤트(예: `'data:todos'`)가 발행됩니다.
3. 이 이벤트를 `mw.event.on`으로 구독해 화면 목록을 갱신하면 됩니다.

### 브라우저 (`<script>` CDN 바로 사용)

```html
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v0.5.0/mw.min.js"></script>
<script>
  const { h } = mw.element;

  // 1. 재사용할 목록 항목 컴포넌트 정의 (item은 { id, data } 구조)
  mw.component.define('todo-item', ({ item }) =>
    h('li', { className: ['todo', item.data.done && 'done'] },
      h('span', item.data.title),
      h('button', {
        onClick: () => mw.data.delete({ key: 'todos', id: item.id })
      }, '삭제')
    )
  );

  // 2. 컨테이너 마운트
  const list = h('ul');
  mw.component.mount(list, document.body);

  // 3. 'todos' 데이터가 바뀔 때마다 목록 갱신
  async function refresh() {
    const rows = await mw.data.select({ key: 'todos', query: { sort: '-id' } });
    mw.component.render(list, rows, 'todo-item', {
      empty: () => h('li', '아직 할 일이 없습니다!')
    });
  }

  mw.event.on({ name: 'data:todos', handler: refresh, owner: list });
  mw.data.insert({ key: 'todos', data: { title: 'micro-web 시작하기' } });
</script>
```

### ESM / TypeScript

```js
import mw, { h, svg, component, state, data, event, createInstance } from 'micro-web';

// 전역 상태를 공유하지 않는 독립 인스턴스가 필요할 때
const app = createInstance();
```

**[MicroDesk 워크스페이스 데모](https://pariad84.github.io/micro-web/examples/workspace/index.html)**(6개 페이지 SaaS 어드민: 순수 SVG 차트·데이터그리드·칸반·고객 CRM·감사 로그·`Ctrl+K` 커맨드 팔레트·다크 모드·한/영 전환), **[웹그리드 데모](https://pariad84.github.io/micro-web/examples/grid.html)**, **[Todo 데모](https://pariad84.github.io/micro-web/examples/todo.html)**를 브라우저에서 바로 체험해 보세요.

---

## 자주 쓰는 패턴

### 폼 값 읽고·채우고·초기화하기 (`mw.data.bind`)

단일 체크박스(`boolean`)와 같은 `name`의 멀티 체크박스 그룹(`string[]`), `radio`, `select`, `file`, `[data-mw-bind]` 요소를 한 번에 처리하며, 중첩된 자식 컴포넌트 내부 입력창은 건드리지 않습니다.

```js
const form = h('form',
  h('input', { name: 'title', type: 'text' }),
  h('input', { name: 'done', type: 'checkbox' }),
  h('input', { name: 'tags', type: 'checkbox', value: 'ui' }),
  h('input', { name: 'tags', type: 'checkbox', value: 'crud' })
);

mw.data.bind.set(form, { title: '문서 작성', done: true, tags: ['ui'] });
const values = mw.data.bind.get(form); // { title: '문서 작성', done: true, tags: ['ui'] }
mw.data.bind.reset(form);              // 입력값 초기화
```

### 명시적 상태·파생 상태·배치 갱신 (`mw.state`)

Virtual DOM이나 Proxy 마법 없이 UI 상태와 파생(`computed`) 상태를 여러 DOM 요소에 동기화하며, DOM이 `destroy()`되면 구독이 자동 해제됩니다.

```js
const selected = mw.state(new Set());
const pageRows = mw.state([]);
const summary = mw.state.computed([selected, pageRows], (ids, rows) => `${ids.size} / ${rows.length} 선택`);

summary.bind(badge, (text, el) => mw.element.patch(el, { text }));

mw.state.batch(() => {
  selected.set(new Set([1, 2]));
  pageRows.set([{ id: 1 }, { id: 2 }, { id: 3 }]);
}); // summary 구독자에게 "2 / 3 선택"으로 1회만 알림
```

### 키 고정 컬렉션 핸들 (`mw.data.collection`)

리소스 키를 한 번만 지정해 CRUD와 변경 구독을 간결하게 작성할 수 있습니다.

```js
const todos = mw.data.collection('todos');

todos.onChange(refresh, list);
await todos.insert({ title: '문서 정리', done: false });
const page = await todos.paginate({ where: { done: false }, sort: '-id', page: 1, pageSize: 10 });
```

### 저장소 교체(`use`) vs 요청 전/후 훅(`intercept`)

- **`mw.data.use()`** — 데이터를 *어디에 저장할지* 바꿉니다(예: `'users'`만 `localStorage` 대신 REST API 사용). 구현하지 않은 메서드는 기본 저장소 동작이 유지됩니다.
- **`mw.data.intercept()`** — 모든 CRUD 요청의 *전/후*를 가로채 공통 작업(로깅, 인증 헤더, 검증, 캐싱)을 수행합니다.

```js
// 모든 CRUD 요청 전/후에 공통 로깅 적용
const stopLogging = mw.data.intercept(async (ctx, next) => {
  const start = Date.now();
  const result = await next();
  console.log(`[${ctx.action}] ${ctx.key} (${Date.now() - start}ms)`);
  return result;
});

// 'users' 키만 REST API 어댑터로 교체
mw.data.use('users', {
  async select({ id }) {
    const res = await fetch(id != null ? `/api/users/${id}` : '/api/users');
    return res.json();
  }
});
```

---

## API 요약

### 1. `mw.element`
- `element.create(opt)` — 옵션 객체로 HTML/SVG 요소 생성
- `element.h(tagName, [opt], ...children)` — 중첩 요소를 짧게 작성하는 단축 헬퍼
- `element.svg(tagName, [opt], ...children)` — 항상 SVG 네임스페이스로 요소를 생성하는 단축 헬퍼 (`svg('circle', ...)`처럼 독립 SVG 자식 생성에 유용)
- `element.patch(el, opt)` — 기존 요소의 속성·스타일·텍스트·자식·이벤트를 갱신(새 `children`에 재사용된 기존 노드의 리스너와 상태는 유지하고, 빠진 노드만 자동 정리). `classToggle: { active: true, hidden: false }`로 기존 클래스를 유지하면서 특정 클래스만 토글할 수 있으며, 단축 `on*` 이벤트는 해당 이벤트 타입만 부분 갱신·제거(`null`/`false`/`undefined`), 명시적 `event` 객체 전달 시 옵션으로 붙은 모든 리스너를 교체합니다.

> **팁 (단축 옵션 vs `attrs`/`props`)**: 자주 쓰는 속성(`id`, `name`, `type`, `placeholder`, `href`, `disabled`, `required`, `tabindex`, `maxlength`, `pattern`, `autofocus`, `colspan`, `rowspan` 등), `dataset`(`{ delId: 1 }` → `data-del-id="1"`), 프로퍼티(`checked`, `multiple`, `indeterminate`), 조건부 `className`(문자열·배열·`{ active: true }` 객체), `on*` 이벤트(`onClick`, `onInput`, `onSubmit`), 이벤트 위임(`delegate: { 'click button.del': (e, target) => ... }`)을 옵션 최상위에 바로 적을 수 있습니다. 커스텀 속성이나 명시적 덮어쓰기에는 `attrs` / `props` / `event`를 사용하세요.

### 2. `mw.event`
- `event.on(name, handler, owner?)` / `event.on({ name, handler, owner? })` / `event.once(...)` — 이벤트 구독(`'data:*'`, `'*'` 와일드카드 지원). `owner`에 DOM 노드를 넘기면 해당 노드가 제거될 때 자동 구독 해제
- `event.off(name, handler?)` / `event.off({ name, handler? })` — 특정 핸들러 해제(`handler` 생략 시 해당 이벤트의 모든 리스너 해제)
- `event.emit(name, payload?)` — 등록 순서대로 리스너 호출(한 리스너에서 오류가 나도 나머지는 계속 실행)
- `event.reset()` — 전체 구독 초기화. `event.debug = true`로 콘솔 로깅 활성화

### 3. `mw.component`
- `component.define(name, factory | { create, update })` / `get(name)` / `undefine(name)` / `reset()`
- `component.create({ name, parent?, ...props })` / `component.create(factoryOrDef, props?)`
- `component.onMount(el, fn)` / `onDestroy(el, fn)`
- `component.mount(target, parent)` / `destroy(target)` / `swap(oldEl, newEl)`
- `component.clear(parent)` / `replaceChildren(parent, nodes)`
- `component.render(...)` — 3가지 형태를 모두 지원하는 통합 렌더링 진입점:
  - `component.render(el, opt)` — 단일 요소의 속성·`classToggle`·스타일·텍스트·이벤트 갱신
  - `component.render(parent, content)` — 단일 `Node`·디스크립터·혼합 배열·텍스트로 자식을 `DocumentFragment` 1회 배치 교체(`null`/`false` 시 비우기)
  - `component.render(parent, items, nameOrDef, extra?)` — 등록 이름 또는 함수·`{ name?, create, update }` 정의 객체로 리스트 렌더링·재사용(`{ key, update, empty }`)

> **주의**: 관리되는 DOM 노드는 네이티브 `el.remove()` 대신 `mw.component.destroy()`, `clear()`, `swap()`, `replaceChildren()`, `render()`, 또는 `mw.element.patch()`로 제거해야 `onDestroy` 훅과 `owner` 구독이 누수 없이 정리됩니다.

### 4. `mw.state`
- `const box = mw.state(initialValue)` — `{ get, set, update, notify, reset, subscribe(fn, owner?), bind(el, fn, opt?) }` 반환. `Object.is` 중복 제거 및 `owner`/`el` 파괴 시 자동 해제.
- `mw.state.computed(dep | deps, fn, owner?)` — 글리치 없는 읽기 전용 파생 상태(`get`, `subscribe`, `bind`, `dispose`). `owner` 파괴 시 의존성 구독 자동 정리.
- `mw.state.batch(fn)` — 여러 상태 변경을 묶어 블록 종료 시 구독자에게 1회만 알림.

### 5. `mw.data`
- `data.configure({ storagePrefix })` / `getConfig()` — `localStorage` 키 접두사 설정(기본 `'mw:'`)
- `data.use(adapter)` / `data.use(key, adapter)` — 전역 또는 특정 키의 데이터 어댑터 교체
- `data.intercept(async (ctx, next) => ...)` / `clearInterceptors()` — CRUD 요청 전/후 훅 등록·초기화
- `data.collection(key)` — 키 고정 CRUD 핸들(`select`, `count`, `paginate`, `insert`, `insertMany`, `update`, `updateMany`, `delete`, `deleteMany`, `clear`, `use`, `onChange`)
- `data.select / count / paginate / insert / insertMany / update / updateMany / delete / deleteMany / clear` — 비동기 CRUD. `paginate`는 1회 조회로 `{ rows, total, page, pageSize, totalPages }`를 반환하고, 배치 메서드는 1회 저장·1회 이벤트 발행으로 처리합니다.
- `data.bind.get(root, { coerce? })` / `set(root, values)` / `reset(root)` / `use(binder)` — 폼 및 `[data-mw-bind]` 바인딩(`{ coerce: true }`로 숫자 입력값 변환, 동일 `name` 멀티 체크박스 그룹 배열 바인딩 지원)

---

## 기본 보안 기능

- 텍스트 출력은 기본적으로 `textContent`를 사용해 HTML 인젝션을 방지합니다.
- `attrs` 및 `props`에서 위험한 URL 스킴(`javascript:`, `vbscript:`, `data:text/html`, `data:application/xhtml+xml`)과 `on*` 인라인 이벤트 속성, `srcdoc`을 자동 차단합니다.
- 부분 `update` 병합 시 `__proto__`, `constructor`, `prototype` 키를 제거해 프로토타입 오염을 방지합니다.
- **저장소 주의**: 기본 `localStorage` 저장소는 브라우저 평문 저장이므로 비밀번호·인증 토큰 같은 민감 정보는 서버 어댑터(`mw.data.use()`)를 통해 저장하세요.

---

## 빌드 및 테스트

런타임 의존성은 **0개**이며, 배포용 `mw.min.js` 생성에만 `esbuild`를 개발 의존성으로 사용합니다(Node >= 18).

```bash
npm run build   # mw.min.js 생성 및 raw/min/gzip/brotli 용량 출력
npm test        # Node 내장 테스트 러너 실행
```

## 라이선스

[MIT](./LICENSE)

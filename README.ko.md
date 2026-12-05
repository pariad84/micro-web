# micro-web (`mw.js`)

[![CI](https://github.com/pariad84/micro-web/actions/workflows/ci.yml/badge.svg)](https://github.com/pariad84/micro-web/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/pariad84/micro-web)](https://github.com/pariad84/micro-web/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Size](https://img.shields.io/badge/min%2Bgzip-~6.6%20KB-brightgreen.svg)](#)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#)

빌드 도구나 런타임 의존성 없이 바로 쓰는 **초경량 Vanilla JS UI & CRUD 라이브러리** (`~6.6 KB min+gzip` / `5.9 KB brotli`)입니다. React/Vue는 과하고, 순수 DOM 코드만으로는 금방 복잡해지는 프로젝트에 딱 맞습니다.

**[라이브 데모 바로 실행 (Todo CRUD)](https://pariad84.github.io/micro-web/examples/todo.html)** · [English Documentation (README.md)](./README.md) · [변경 이력 (CHANGELOG.md)](./CHANGELOG.md)

| 번들 | 용량 |
|---|---:|
| `mw.js` (원본 + JSDoc) | 57.3 KB |
| `mw.min.js` (minify) | 19.5 KB |
| `mw.min.js` (**gzip**) | **6.6 KB** |
| `mw.min.js` (**brotli**) | **5.9 KB** |

## 핵심 모듈 4가지

단일 파일 안에 실무 웹 앱에 자주 필요한 4가지 기능을 담았습니다.

- **`mw.element`** — HTML/SVG 요소 생성·갱신 (`create`, `h`, `patch`) 및 기본 XSS 차단 내장
- **`mw.event`** — 컴포넌트 간 이벤트 버스 (`on`, `once`, `off`, `emit`). `data:*` 같은 와일드카드와 DOM 삭제 시 자동 구독 해제 지원
- **`mw.component`** — 재사용 컴포넌트 등록, `onMount` / `onDestroy` 생명주기, 배열 데이터를 한 번에 그리는 `render()`
- **`mw.data`** — 통일된 비동기 CRUD (`select`, `insert`, `update`, `delete`, `clear`). 기본 `localStorage`(+ 자동 메모리 폴백), 키별 저장소 교체(`use`), 요청 전/후 훅(`intercept`), 폼 일괄 바인딩(`data.bind`) 제공

---

## 빠른 시작

### 동작 흐름 (3단계)

1. 내장 저장소의 모든 레코드는 **`{ id, data }` 형태**로 저장·반환됩니다. (예: `{ id: 1, data: { title: '장보기' } }`)
2. `insert`, `update`, `delete`, `clear`를 호출하면 자동으로 **`data:<key>`** 이벤트(예: `'data:todos'`)가 발행됩니다.
3. 이 이벤트를 `mw.event.on`으로 구독해 화면 목록을 갱신하면 됩니다.

### 브라우저 (`<script>` CDN 바로 사용)

```html
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v0.3.0/mw.min.js"></script>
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
import mw, { h, component, data, event, createInstance } from 'micro-web';

// 전역 상태를 공유하지 않는 독립 인스턴스가 필요할 때
const app = createInstance();
```

**[라이브 데모 페이지](https://pariad84.github.io/micro-web/examples/todo.html)**에서 바로 실행해 보거나, [`examples/todo.html`](./examples/todo.html)을 브라우저로 직접 열 수 있습니다.

---

## 자주 쓰는 패턴

### 폼 값 읽고·채우고·초기화하기 (`mw.data.bind`)

`checkbox`, `radio`, `select`, `file`, `[data-mw-bind]` 요소를 한 번에 처리하며, 중첩된 자식 컴포넌트 내부 입력창은 건드리지 않습니다.

```js
const form = h('form',
  h('input', { name: 'title', type: 'text' }),
  h('input', { name: 'done', type: 'checkbox' })
);

mw.data.bind.set(form, { title: '문서 작성', done: true });
const values = mw.data.bind.get(form); // { title: '문서 작성', done: true }
mw.data.bind.reset(form);              // 입력값 초기화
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
- `element.patch(el, opt)` — 기존 요소의 속성·스타일·텍스트·자식·이벤트를 갱신(새 `children`에 재사용된 기존 노드의 리스너와 상태는 유지하고, 빠진 노드만 자동 정리)

> **팁 (단축 옵션 vs `attrs`/`props`)**: 자주 쓰는 속성(`id`, `name`, `type`, `placeholder`, `href`, `disabled`, `required`), 프로퍼티(`checked`, `multiple`), 조건부 `className`(문자열·배열·`{ active: true }` 객체), `on*` 이벤트(`onClick`, `onInput`, `onSubmit`)는 옵션 최상위에 바로 적을 수 있습니다. 커스텀 속성이나 명시적 덮어쓰기에는 `attrs` / `props` / `event`를 사용하세요.

### 2. `mw.event`
- `event.on({ name, handler, owner? })` / `event.once(...)` — 이벤트 구독(`'data:*'`, `'*'` 와일드카드 지원). `owner`에 DOM 노드를 넘기면 해당 노드가 제거될 때 자동 구독 해제
- `event.off({ name, handler? })` — 특정 핸들러 해제(`handler` 생략 시 해당 이벤트의 모든 리스너 해제)
- `event.emit(name, payload?)` — 등록 순서대로 리스너 호출(한 리스너에서 오류가 나도 나머지는 계속 실행)
- `event.reset()` — 전체 구독 초기화. `event.debug = true`로 콘솔 로깅 활성화

### 3. `mw.component`
- `component.define(name, factory)` / `get(name)` / `undefine(name)` / `reset()`
- `component.create({ name, parent?, ...props })`
- `component.onMount(el, fn)` / `onDestroy(el, fn)`
- `component.mount(target, parent)` / `destroy(target)` / `swap(oldEl, newEl)`
- `component.clear(parent)` / `replaceChildren(parent, nodes)` / `render(parent, items, name, extra?)` *(목록이 비었을 때 보여줄 `{ empty }` 옵션 지원)*

> **주의**: 관리되는 DOM 노드는 네이티브 `el.remove()` 대신 `mw.component.destroy()`, `clear()`, `swap()`, `replaceChildren()`, `render()`, 또는 `mw.element.patch()`로 제거해야 `onDestroy` 훅과 `owner` 이벤트가 누수 없이 정리됩니다.

### 4. `mw.data`
- `data.configure({ storagePrefix })` / `getConfig()` — `localStorage` 키 접두사 설정(기본 `'mw:'`)
- `data.use(adapter)` / `data.use(key, adapter)` — 전역 또는 특정 키의 데이터 어댑터 교체
- `data.intercept(async (ctx, next) => ...)` / `clearInterceptors()` — CRUD 요청 전/후 훅 등록·초기화
- `data.select / count / insert / update / delete / clear` — 비동기 CRUD. `select`는 `{ id }` 단건 조회 또는 `{ query: { where, sort, offset, limit } }` 조건 조회 지원. `count`는 페이지네이션용 전체 건수(`query.where` 반영)를 반환합니다. `silent: true`면 `data:<key>` 이벤트 생략, 실패 시 `'error:data'` 발행
- `data.bind.get(root)` / `set(root, values)` / `reset(root)` / `use(binder)` — 폼 및 `[data-mw-bind]` 일괄 바인딩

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

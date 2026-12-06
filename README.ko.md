# micro-web (`mw.js` v1.4.2)

[![CI](https://github.com/pariad84/micro-web/actions/workflows/ci.yml/badge.svg)](https://github.com/pariad84/micro-web/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/pariad84/micro-web)](https://github.com/pariad84/micro-web/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Core Size](https://img.shields.io/badge/core-4.85%20KB%20gzip-brightgreen)](#)

빌드 도구도, 의존성도, 복잡한 규칙도 없는 **초심플 Vanilla JS UI 코어** (**4.9 KB min+gzip** / **4.4 KB brotli**)와 **선택형 플러그인**(`mw.store` **2.4 KB**, `mw.router` **3.2 KB**, `mw.ui` **5.2 KB**, `mw.grid` **4.3 KB**, `mw.form` **4.8 KB**)입니다.  
**모든 메소드가 100% 단일 오브젝트 인자**를 받아 인자 순서를 외울 필요가 없습니다.

**[라이브 인터랙티브 데모](https://pariad84.github.io/micro-web/)** · [English Documentation (README.md)](./README.md) · [변경 이력 (CHANGELOG.md)](./CHANGELOG.md) · [예제](#예제)

| 번들 | 역할 | Raw | Min | **gzip** | **brotli** |
|---|---|---:|---:|---:|---:|
| `mw.min.js` | 코어 (`element`, `component`, `event`, `data`, `use`) | 35.1 KB | 13.2 KB | **4.9 KB** | **4.4 KB** |
| `plugins/mw.store.min.js` | 선택 플러그인 (`mw.store` CRUD) | 14.3 KB | 5.9 KB | **2.4 KB** | **2.1 KB** |
| `plugins/mw.router.min.js` | 선택 플러그인 (`mw.router` SPA 라우터) | 23.2 KB | 8.6 KB | **3.2 KB** | **2.9 KB** |
| `plugins/mw.ui.min.js` | 선택 플러그인 (`mw.ui` 5종 위젯 + CSS 변수) | 34.3 KB | 16.4 KB | **5.2 KB** | **4.6 KB** |
| `plugins/mw.grid.min.js` | 선택 플러그인 (`mw.grid` 데이터 그리드 + CSV) | 27.7 KB | 11.2 KB | **4.3 KB** | **3.8 KB** |
| `plugins/mw.form.min.js` | 선택 플러그인 (`mw.form` 테이블 폼 + 검증) | 32.6 KB | 15.0 KB | **4.8 KB** | **4.2 KB** |

## 설계 원칙

- **100% 단일 오브젝트 인자**: 모든 메소드가 `{ tag, ... }`, `{ target, ... }`, `{ name, handler }`처럼 하나의 옵션 객체만 받습니다. 인자 순서를 외울 필요가 없습니다.
- **`h()` ↔ `render()` 완전 대칭**: 요소를 만들 때(`h({ tag, text, children, class, ... })`)와 수정할 때(`render({ target, text, children, class, ... })`)의 키 구조가 100% 같습니다.
- **코어 + 선택 확장팩**: 4.8 KB 코어는 순수 UI/DOM(`element`, `component`, `event`, `data`)에 집중하고, 저장소(`mw.store`)나 커스텀 기능은 필요할 때만 `mw.use()`로 연결합니다.
- **기본 내장 안전장치**: `textContent` 기본 사용, 위험한 URL·인라인 `on*`·`srcdoc` 자동 차단, `clear`/`destroy`/`owner`를 통한 리스너·구독 자동 정리.

---

## 빠른 시작 (CDN 또는 로컬)

설치나 번들러 없이 **jsDelivr CDN** `<script>` 한 줄로 바로 시작할 수 있습니다:

```html
<!-- 코어 (4.85 KB gzip) -->
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v1.4.2/mw.min.js"></script>

<!-- 선택 플러그인 (필요한 것만 추가 — window.mw에 자동 등록) -->
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v1.4.2/plugins/mw.store.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v1.4.2/plugins/mw.router.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v1.4.2/plugins/mw.ui.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v1.4.2/plugins/mw.grid.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/pariad84/micro-web@v1.4.2/plugins/mw.form.min.js"></script>
```

코어 단독 최소 예제:

```html
<div id="app"></div>
<script src="./mw.min.js"></script>
<script>
  const { h } = mw.element;
  const { render } = mw.component;
  const { on, emit } = mw.event;
  const { get, set, reset } = mw.data;

  let items = [{ id: 1, title: 'micro-web 시작하기', done: false }];
  let nextId = 2;

  const form = h({
    tag: 'form',
    onSubmit: (e) => {
      e.preventDefault();
      const { title } = get({ target: form });
      if (!title.trim()) return;
      items = [...items, { id: nextId++, title: title.trim(), done: false }];
      reset({ target: form });
      emit({ name: 'todo:change', payload: items });
    },
    children: [
      h({ tag: 'input', name: 'title', placeholder: '새 할 일 입력...' }),
      h({ tag: 'button', type: 'submit', text: '추가' })
    ]
  });

  const list = h({ tag: 'ul' });

  // 키 기반 리스트: create()가 { el, update }를 반환해 querySelector 없이 직접 갱신
  const TodoRow = (item) => {
    const label = h({ tag: 'span' });
    const chk = h({
      tag: 'input',
      type: 'checkbox',
      onChange: (e) => {
        items = items.map((it) => it.id === item.id ? { ...it, done: e.target.checked } : it);
        emit({ name: 'todo:change', payload: items });
      }
    });
    const el = h({ tag: 'li', children: [chk, label] });
    const update = (next) => {
      render({ target: chk, checked: next.done });
      render({ target: label, text: next.title, style: { textDecoration: next.done ? 'line-through' : '' } });
    };
    update(item);
    return { el, update };
  };

  on({
    name: 'todo:change',
    owner: list,
    handler: (rows) => render({
      target: list,
      items: rows,
      key: 'id',
      create: TodoRow,
      empty: () => h({ tag: 'li', text: '아직 할 일이 없습니다.' })
    })
  });

  render({ target: document.getElementById('app'), children: [form, list] });
  emit({ name: 'todo:change', payload: items });
</script>
```

### 선택 플러그인: `mw.store`, `mw.router`, `mw.ui`, `mw.grid`, `mw.form`

브라우저에서는 `mw.min.js` 뒤에 원하는 `plugins/*.min.js`를 추가하면 `mw`에 자동 등록되며, ESM/CJS에서는 `mw.use()`로 연결합니다:

```js
import mw, { h, component, use, createInstance } from 'micro-web';
import store from 'micro-web/store';
import router from 'micro-web/router';
import ui from 'micro-web/ui';
import grid from 'micro-web/grid';
import form from 'micro-web/form';

use({ plugin: store, options: { prefix: 'app:' } });
use({ plugin: router, options: { mode: 'hash' } });
use({ plugin: ui, options: { injectStyles: true } }); // 헤드리스 사용 시 false
use({ plugin: grid, options: { injectStyles: true } });
use({ plugin: form, options: { injectStyles: true } });

const todos = mw.store({ key: 'todos' });
await todos.add({ item: { title: '장보기', done: false } });
const open = await todos.get({ where: { done: false }, sort: '-id', page: 1, pageSize: 20 });

const appRouter = mw.router({
  target: document.getElementById('outlet'),
  routes: [
    { path: '/', redirect: '/notes' },
    { path: '/notes', render: ({ query }) => h({ tag: 'h1', text: `노트 (${query.q || '전체'})` }) },
    { path: '/notes/:id', render: async ({ params }) => h({ tag: 'p', text: `노트 #${params.id}` }) }
  ],
  notFound: ({ path }) => h({ tag: 'p', text: `404: ${path}` })
}).start();

if (await mw.ui.confirm({ title: '삭제할까요?', message: '되돌릴 수 없습니다.', danger: true })) {
  mw.ui.toast({ message: '삭제되었습니다.', type: 'success' });
}

const table = mw.grid({
  target: document.getElementById('grid'),
  rows: [{ id: 1, name: '김민준', salary: 95000 }],
  selectable: true,
  pageSize: 20,
  columns: [
    { name: 'name', label: '이름', sortable: true },
    { name: 'salary', label: '연봉', sortable: true, align: 'right', render: ({ value }) => `$${value.toLocaleString()}` }
  ]
});

const editor = mw.form({
  target: document.getElementById('form'),
  cols: 2,
  fields: [
    { name: 'name', label: '이름', type: 'text', required: true },
    { name: 'email', label: '이메일', type: 'email', required: true },
    { name: 'memo', label: '비고', type: 'textarea', colspan: 2 }
  ],
  submitText: '저장',
  onSubmit: ({ values }) => console.log(values)
});
editor.set({ values: { name: '김민준', email: 'minjun@example.com' } });

// 독립 인스턴스 (마이크로 프론트엔드·테스트 격리)
const app = createInstance().use({ plugin: store }).use({ plugin: router }).use({ plugin: ui }).use({ plugin: grid }).use({ plugin: form });
```

### 커스텀 플러그인 작성 (`mw.use`)

```js
const loggerPlugin = ({ mw, options }) => {
  mw.event.on({
    name: '*',
    handler: (payload, name) => console.log(options?.tag || '[mw]', name, payload)
  });
};

mw.use({ plugin: loggerPlugin, options: { tag: '[app]' } });
```

---

## 한눈에 보는 API 치트시트

### 코어 — `mw.js` (14개)

| 모듈 | 메소드 | 목적 |
| --- | --- | --- |
| `mw.element` | `h({ tag, ...props })` | HTML(및 `<svg>`) 요소 생성 (평탄 속성·이벤트·기본 XSS 차단) |
| | `svg({ tag, ...props })` | SVG 네임스페이스 요소 생성 (`circle`, `path`, `rect`, `g` 등) |
| `mw.component` | `render({ target, ...props })` | 요소 속성·클래스·스타일·텍스트·이벤트 수정 또는 `children` 일괄 교체 (`children: null` 시 비우기) |
| | `render({ target, items, create, key?, empty? })` | 배열 렌더링 (`key` 지정 시 `create(item, i)`는 반드시 `{ el, update(item, i) }` 반환 권장 — 정적 `Node`는 `key` 생략) |
| | `clear({ target })` | 자식 DOM 제거 + 연결된 리스너·위임·`owner` 구독 자동 해제 |
| | `destroy({ target })` | `target`과 하위 트리 리스너 정리 후 부모 DOM에서 제거 |
| | `onDestroy({ target, handler })` | `target`(또는 조상)이 `clear`/`destroy`될 때 실행될 커스텀 정리 훅 등록 (`off()` 반환) |
| `mw.event` | `on({ name, handler, owner? })` | 이벤트 구독 (`'store:*'`, `'*'` 와일드카드, `owner` 파괴 시 자동 해제, `off()` 반환) |
| | `off({ name, handler? })` | 특정 핸들러 또는 해당 이름의 전체 리스너 해제 |
| | `emit({ name, payload? })` | 일치하는 리스너들을 등록 순서대로 실행 |
| `mw.data` | `get({ target, coerce? })` | 폼 및 `[data-mw-bind]` 요소 값 추출 (`coerce: true` 시 number/range 숫자 변환) |
| | `set({ target, values })` | 매칭되는 폼 컨트롤과 `[data-mw-bind]` 요소에 값 채우기 |
| | `reset({ target })` | 컨트롤 및 바인딩 텍스트 초기화 |
| 최상위 | `use({ plugin, options? })` | 현재 인스턴스에 확장 플러그인 등록 |
| | `createInstance()` | 완전히 격리된 독립 `mw` 인스턴스 생성 |

### 선택 플러그인 — `plugins/mw.store.js` (8개)

| 메소드 | 목적 |
| --- | --- |
| `mw.store({ key })` | 평탄 레코드 컬렉션 열기 (`localStorage` + 불가 시 메모리 자동 폴백) |
| `mw.store.configure({ prefix })` | 저장소 키 접두사 변경 (기본 `'mw:'`) |
| `store.get({ id \| where, sort, offset, limit, page, pageSize }?)` | 전체 조회, `id` 단건 조회, 필터·정렬·슬라이스, 또는 페이지네이션 결과 반환 |
| `store.add({ item } \| { items })` | 단건/배치 추가 (`{ id, ... }`) + `store:<key>` 이벤트 발행 |
| `store.set({ id, patch } \| { items })` | 단건/배치 부분 수정 (`__proto__`/`constructor`/`prototype` 차단) |
| `store.remove({ id } \| { ids })` | 단건/배치 삭제 |
| `store.clear()` | 컬렉션 전체 삭제 |
| `store.on({ handler, owner? })` | `store:<key>` 변경 이벤트 구독 (`owner` 자동 해제) |

### 선택 플러그인 — `plugins/mw.router.js` (9개)

| 메소드 | 목적 |
| --- | --- |
| `mw.router({ target?, routes, mode?, base?, initialPath?, notFound?, before?, interceptLinks? })` | 라우터 생성 (`'hash'` \| `'history'` \| `'memory'`; `:param`, `*`, 쿼리 파싱, `redirect`, 동기/비동기 `before` 가드·`render`, `mw.component.render` 기반 이전 화면 자동 정리) |
| `router.start()` | 브라우저 리스너 연결 및 초기 라우트 렌더링 (체이닝 반환) |
| `router.stop()` | 리스너 해제 및 진행 중인 비동기 네비게이션 취소 |
| `router.go({ path, query?, replace? })` | 경로 이동 (`query` 병합·`replace: true` 히스토리 교체 지원) |
| `router.back()` / `router.forward()` | 브라우저 또는 메모리 히스토리 뒤로가기 / 앞으로가기 |
| `router.current()` | 현재 라우트 상태 반환 (`{ path, fullPath, pattern, params, query, meta, matched }`) |
| `router.href({ path, query? })` | 모드에 맞는 `<a href>` URL 생성 (`hash` 모드 `#/path`, `history` 모드 `<base>/path`) |
| `router.on({ handler, owner? })` | `router:change` (`{ to, from }`) 구독 (`owner` 자동 해제 지원) |

### 선택 플러그인 — `plugins/mw.ui.js` (6개)

최소 `--mw-ui-*` CSS 변수 스타일을 `<head>`에 1회 자동 주입합니다(변수 재정의로 테마 전환 가능, `injectStyles: false`로 완전 무스타일 전환). `toast`·`modal`·`dropdown`은 내부적으로 `mw.component.onDestroy`가 연결되어 있어 부모 컨테이너가 `render()`/`clear()`/`mw.router`로 교체될 때 타이머와 전역 리스너가 자동 정리됩니다(수동 `handle.destroy()` 불필요):

| 메소드 | 목적 |
| --- | --- |
| `mw.ui.configure({ injectStyles?, toastPosition?, toastDuration? })` | 스타일 자동 주입 여부 및 기본 토스트 위치/시간 설정 |
| `mw.ui.toast({ message, type?, duration?, position?, action?, onClose? })` | 알림 토스트 표시 (`info` \| `success` \| `warn` \| `error`, 실행 취소 버튼 지원), `{ el, close() }` 반환 |
| `mw.ui.modal({ title?, body?, footer?, width?, closable?, closeOnBackdrop?, closeOnEsc?, onClose? })` | 접근성 모달 열기 (`role="dialog"`, `Tab`/`Shift+Tab` 포커스 트랩, 중첩 ESC 닫기, 스크롤 잠금, 포커스 복원), `{ el, dialogEl, close() }` 반환 |
| `mw.ui.confirm({ title?, message, confirmText?, cancelText?, danger?, ... })` | `Promise<boolean>`을 반환하는 확인창 모달 |
| `mw.ui.tabs({ target?, items, active?, onChange? })` | ARIA 탭 (`ArrowLeft`/`ArrowRight`/`Home`/`End`, 지연 렌더링, `owner` 자동 정리), `{ el, select({ id }), current(), destroy() }` 반환 |
| `mw.ui.dropdown({ target?, trigger, items, align?, onSelect? })` | ARIA 드롭다운 메뉴 (긴 메뉴 스크롤, 화면 하단 자동 위로 열림 Flip, 단일 열림, 바깥 클릭·ESC 닫기, 방향키 탐색), `{ el, open(), close(), toggle(), isOpen(), destroy() }` 반환 |

### 선택 플러그인 — `plugins/mw.grid.js` (12개)

`mw.ui`와 동일한 `--mw-ui-*` CSS 변수를 공유합니다(`<style id="mw-grid-styles">` 자동 주입, `injectStyles: false`로 해제 가능). `mw.component.render`의 키 기반 `<tr>` 재사용으로 빠르게 갱신됩니다:

| 메소드 | 목적 |
| --- | --- |
| `mw.grid({ target?, columns, rows?, pageSize?, page?, sort?, search?, filter?, selectable?, empty?, onRowClick?, onSelect?, onSort?, onPage? })` | 데이터 그리드 생성 (`columns: [{ name, label, ... }]`, 내부 `WeakMap` 행 추적), `{ el, ... }` 반환 |
| `mw.grid.configure({ injectStyles? })` | 스타일 자동 주입 여부 설정 |
| `grid.setRows({ rows })` / `setSearch({ search })` / `setFilter({ filter })` | 데이터·텍스트 검색·커스텀 필터 갱신 (삭제된 행 선택 자동 정리) |
| `grid.setSort({ by, dir? })` / `setPage({ page })` | 자연어·숫자 정렬 (`{ by, dir }`, `mw.store`와 동일 형태) 및 1기반 페이지 이동 |
| `grid.getSelected()` / `setSelected({ rows })` / `clearSelection()` | 다중 행 선택 관리 (헤더 `indeterminate` 자동 동기화) |
| `grid.getState()` | `{ total, filtered, page, pageSize, totalPages, sort, search, selectedCount }` 반환 |
| `grid.toCsv({ delimiter?, selectedOnly? }?)` | 필터·정렬된(또는 선택된) 행을 RFC 4180 CSV 문자열로 변환 |
| `grid.destroy()` | 리스너 정리 및 DOM 제거 |

### 선택 플러그인 — `plugins/mw.form.js` (11개)

`mw.ui`·`mw.grid`와 동일한 `--mw-ui-*` CSS 변수를 공유하는 선언적 `<th>`/`<td>` 테이블 폼입니다(`<style id="mw-form-styles">` 자동 주입, `injectStyles: false`로 해제 가능):

| 메소드 | 목적 |
| --- | --- |
| `mw.form({ target?, cols?, fields, values?, submitText?, resetText?, onSubmit?, onReset?, onChange? })` | 테이블 폼 생성 (`text`, `email`, `number`, `range`, `color`, `file`, `date`, `select`, `radio`, 단일/다중 `checkbox`, `textarea`, `display`, `custom`), `{ el, ... }` 반환 |
| `mw.form.configure({ injectStyles? })` | 스타일 자동 주입 여부 설정 |
| `form.get()` / `form.set({ values })` | 현재 값 추출, 또는 생성 후 값 주입 및 변경 기준점 갱신 |
| `form.reset()` / `form.clear()` | 마지막 기준점으로 되돌리기(`reset`) 또는 전체 빈 기본값 초기화(`clear`) |
| `form.validate()` | 유효성 검사 (`required`, `email`, `min`/`max`, `minLength`/`maxLength`, `pattern`, 커스텀 `validate`), `{ valid, errors, values }` 반환 |
| `form.setErrors({ errors })` / `clearErrors()` | 서버/외부 필드 에러 주입 또는 에러 일괄 해제 |
| `form.isDirty()` / `setDisabled({ disabled })` / `destroy()` | 변경 여부 확인, 저장 중 입력 잠금/해제, DOM 정리 |

---

## 모듈 상세

### `mw.element` 옵션 및 `render()` 패치 의미론
모든 속성·DOM 프로퍼티·자식·이벤트를 최상위에 바로 적습니다 (`mw.component.render`와 공유):
- **부분 패치 의미론**: `render({ target, ... })`는 전달한 키만 갱신합니다(기존 `style` 속성이나 HTML 속성은 `null`로 명시해야 제거됨. `class`는 전체 교체, `classToggle`은 개별 토큰 병합).
- `tag` *(`h`/`svg` 전용)*: 태그 이름 (필수)
- `class`: 문자열, 조건부 배열 `['btn', active && 'on']`, `{ active: true }` 객체
- `classToggle`: `{ hidden: isHidden }` (기존 클래스 유지하며 토글)
- `style`: `{ width: '120px', 'font-size': '14px', opacity: 0.8, '--accent': 'blue' }` (임의 단위 변환 없이 CSS 값 그대로 적용)
- `text` / `children`: `textContent` 문자열 또는 단일/배열 자식 노드
- `onClick`, `onInput`, `onKeyDown` 등 이벤트 핸들러 (표준 DOM 이벤트에 맞춰 소문자 변환, 예: `onKeyDown` → `keydown`. `{ handler, options }` 지원, `render` 시 `null`로 개별 해제. 대소문자 구분 커스텀 이벤트는 `delegate`나 `addEventListener` 사용)
- `delegate`: `{ 'click button.del': (e, matched) => ... }` (`render` 시 `null`로 해제)
- DOM 프로퍼티 (`checked`, `selected`, `multiple`, `indeterminate`, `value`) 및 `ref: (el) => ...`
- 그 외 모든 키(`id`, `name`, `type`, `data-*`, `aria-*`, `disabled` 등)는 HTML/SVG 속성으로 직접 적용

### `mw.data` 지원 컨트롤
`[data-mw-bind], input[name], select[name], textarea[name]`을 자동 인식합니다 (`disabled`·`hidden` 입력도 포함되며, CRUD 수정→신규 전환 시 잔존 ID 방지를 위해 `reset()` 시 함께 초기화됩니다):
- 단일 체크박스 → `boolean` / 같은 `name`의 멀티 체크박스 → `string[]`
- 라디오 → 선택된 `value` (미선택 시 `null`) / `<select multiple>` → `string[]` / `<input type="file">` → `FileList`
- `coerce: true` 시 `input[type="number" | "range"]`를 유한 숫자로 변환 (빈 값은 `null`)
- `data-mw-bind`가 붙은 일반 요소는 `textContent`로 입출력

---

## 예제

**[GitHub Pages 라이브 데모](https://pariad84.github.io/micro-web/)**에서 바로 체험하거나, 로컬 브라우저에서 빌드 없이 열 수 있습니다:

- **[examples/quote.html](./examples/quote.html)** ([라이브](https://pariad84.github.io/micro-web/examples/quote.html)) *(코어 단독)* — 견적서 계산기 (`mw.element`, `mw.component`, `mw.event`, `mw.data` 숫자 `coerce`, SVG 아이콘, `delegate` 위임, 키 기반 `{ el, update }` 행)
- **[examples/dashboard.html](./examples/dashboard.html)** ([라이브](https://pariad84.github.io/micro-web/examples/dashboard.html)) *(코어 단독)* — 500행 인력 그리드 & 실시간 SVG 대시보드 (실시간 SVG 막대/도넛 차트, 500행 키 기반 정렬 ~14 ms, 테이블 ↔ 카드 뷰 전환과 `owner` 자동 해제, `indeterminate` 일괄 선택, 전 컨트롤 편집 모달, `grid:*` 와일드카드 모니터)
- **[examples/issues.html](./examples/issues.html)** ([라이브](https://pariad84.github.io/micro-web/examples/issues.html)) *(코어 + `mw.store`)* — `localStorage` 영속 미니 이슈 트래커 (칸반 ↔ 페이지네이션 테이블 뷰 전환, 단건·배치 CRUD, `mw.store` 내장 필터·정렬·페이징, `store:*` 와일드카드 모니터)
- **[examples/spa.html](./examples/spa.html)** ([라이브](https://pariad84.github.io/micro-web/examples/spa.html)) *(코어 + `mw.store` + `mw.router`)* — 멀티페이지 노트 SPA (해시 라우팅, URL 쿼리 동기화 필터, 비동기 `:id` 상세·수정 뷰, `before()` 관리자 가드 리다이렉트, 404 폴백, 브라우저 뒤로/앞으로가기)
- **[examples/ui.html](./examples/ui.html)** ([라이브](https://pariad84.github.io/micro-web/examples/ui.html)) *(코어 + `mw.ui`)* — 5종 UI 프리미티브 쇼케이스 (`toast`, `modal`, 중첩 `confirm`, `dropdown`, `tabs`) 및 `--mw-ui-*` CSS 변수 기반 라이트/다크 테마 전환
- **[examples/grid.html](./examples/grid.html)** ([라이브](https://pariad84.github.io/micro-web/examples/grid.html)) *(코어 + `mw.grid` + `mw.ui`)* — 120행 직원 디렉터리 데이터 그리드 (컬럼 클릭 정렬, 검색·부서 필터, `indeterminate` 다중 선택, CSV 미리보기, 일괄 삭제 확인, 행 상세 모달, 페이징, 다크/라이트 테마)
- **[examples/form.html](./examples/form.html)** ([라이브](https://pariad84.github.io/micro-web/examples/form.html)) *(코어 + `mw.form` + `mw.grid` + `mw.ui`)* — 테이블형 등록·수정 폼 (`cols: 2` / `colspan: 2` 배치, 그리드 행 클릭 시 `form.set({ values })` 지연 주입, `isDirty()` 상태 배지, 유효성·서버 에러 주입, 다크/라이트 테마)

---

## 기본 보안

- 텍스트는 기본적으로 `textContent`만 사용합니다.
- 위험한 URL 스킴(`javascript:`, `vbscript:`, `data:text/html`, `data:application/xhtml+xml`), 인라인 `on*` 문자열 속성, `srcdoc`을 자동 차단합니다.
- `mw.store`와 `mw.router`는 저장소 쓰기 및 라우트 `params`/`query`에서 `__proto__`, `constructor`, `prototype` 키를 차단하며, `mw.store`는 손상된 JSON 백업(`<prefix><key>:corrupt`) 및 메모리 자동 폴백을 지원합니다.

## 빌드 및 테스트

```bash
npm run build       # mw.min.js 및 plugins/*.min.js 생성 + 번들 크기 출력
npm run typecheck   # tsc로 mw.d.ts, plugins/*.d.ts, tests/types.test.ts 타입 검증
npm test            # Node 내장 테스트 실행 (Node >= 18)
```

## 라이선스

[MIT](./LICENSE)

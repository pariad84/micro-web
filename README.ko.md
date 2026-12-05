# micro-web (`mw.js` v1.0.0)

빌드 도구도, 의존성도, 복잡한 규칙도 없는 **초심플 Vanilla JS UI 코어** (**4.9 KB min+gzip** / **4.4 KB brotli**)와 **선택형 localStorage 스토어 확장팩** (**2.4 KB min+gzip**)입니다.  
**모든 메소드가 100% 단일 오브젝트 인자**를 받아 인자 순서를 외울 필요가 없습니다.

[English Documentation (README.md)](./README.md) · [변경 이력 (CHANGELOG.md)](./CHANGELOG.md)

| 번들 | 역할 | Raw | Min | **gzip** | **brotli** |
|---|---|---:|---:|---:|---:|
| `mw.min.js` | 코어 (`element`, `component`, `event`, `data`, `use`) | 34.4 KB | 13.0 KB | **4.9 KB** | **4.4 KB** |
| `mw.store.min.js` | 선택 확장팩 (`mw.store` CRUD) | 14.4 KB | 5.9 KB | **2.4 KB** | **2.1 KB** |

## 코어 4모듈 + 선택 확장팩 (100% 단일 오브젝트 인자)

- **`mw.element`** — HTML/SVG 생성 (`h`, `svg`). 하나의 객체에 `tag`·속성·자식·이벤트를 바로 작성 + 기본 XSS 차단
- **`mw.component`** — 화면 반영은 **`render()` 딱 하나** + 자동 정리 (`clear`, `destroy`)
- **`mw.event`** — 경량 이벤트 버스 (`on`, `off`, `emit`). `store:*` 와일드카드 + DOM `owner` 자동 해제
- **`mw.data`** — 순수 DOM ↔ 데이터 바인딩 (`get`, `set`, `reset`). 폼 및 `[data-mw-bind]` 요소 입출력
- **`mw.use`** — 확장팩 연결 훅 (`mw.use({ plugin, options? })`)
- **`mw.store`** *(선택 확장팩: `mw.store.js`)* — 평탄 객체(`{ id, ... }`) CRUD (`get`, `add`, `set`, `remove`, `clear`, `on`) + `localStorage`/메모리 폴백

---

## 빠른 시작

```html
<script src="./mw.min.js"></script>
<!-- 선택: localStorage CRUD 스토어가 필요할 때만 추가 -->
<script src="./mw.store.min.js"></script>
<script>
  const { h } = mw.element;
  const { render } = mw.component;
  const todos = mw.store({ key: 'todos' });

  const createTodoRow = (item) =>
    h({
      tag: 'li',
      class: ['todo', item.done && 'done'],
      children: [
        h({
          tag: 'input',
          type: 'checkbox',
          checked: Boolean(item.done),
          onChange: (e) => todos.set({ id: item.id, patch: { done: e.target.checked } })
        }),
        h({ tag: 'span', text: item.title }),
        h({ tag: 'button', text: '삭제', onClick: () => todos.remove({ id: item.id }) })
      ]
    });

  const list = h({ tag: 'ul' });
  render({ target: document.body, children: list });

  async function refresh() {
    render({
      target: list,
      items: await todos.get({ sort: '-id' }),
      create: createTodoRow,
      empty: () => h({ tag: 'li', text: '아직 할 일이 없습니다!' })
    });
  }

  todos.on({ handler: refresh, owner: list });
  todos.add({ item: { title: 'micro-web v1 시작하기', done: false } });
</script>
```

### ESM / TypeScript

```js
import mw, { h, svg, component, event, data, use, createInstance } from 'micro-web';
import store from 'micro-web/store';

// 기본 인스턴스 또는 독립 인스턴스에 확장팩 연결
use({ plugin: store, options: { prefix: 'app:' } });

const app = createInstance().use({ plugin: store });
```

---

## API 요약

### 1. `mw.element`
- `h({ tag, ...props })` — HTML(및 `<svg>`) 요소 생성
- `svg({ tag, ...props })` — SVG 네임스페이스 요소 생성 (`svg({ tag: 'circle', cx: 10, cy: 10, r: 5 })`)

하나의 객체 최상위에 바로 적습니다:
- `tag`: 태그 이름 (필수)
- `class`: 문자열, 조건부 배열 `['btn', active && 'on']`, `{ active: true }` 객체
- `classToggle`: `{ hidden: isHidden }` (기존 클래스 유지하며 토글)
- `style`: `{ width: 120, opacity: 0.8, '--accent': 'blue' }`
- `text` / `children`: 텍스트 또는 단일/배열 자식 노드
- `onClick`, `onInput`, `onSubmit` 등 이벤트 핸들러 (`render` 시 해당 이벤트만 개별 갱신/제거)
- `delegate`: `{ 'click button.del': (e, target) => ... }`
- 그 외 모든 속성(`id`, `name`, `type`, `data-*`, `aria-*`, `disabled`, `checked`, `value`, `ref` 등) 최상위 직접 작성

### 2. `mw.component`
- `render({ target, ...props })` — `h()`와 완전히 동일한 평탄 키(`text`, `children`, `class`, `classToggle`, `style`, `on*`, `delegate`, 속성)로 요소 수정 및 자식 일괄 교체 (`children: null` 시 비우기)
- `render({ target, items, create, key?, empty? })` — `create(item, index) => Node`로 배열 렌더링 (`key` 사용 시 `{ el, update(item, index) }`를 반환해 `querySelector` 없이 키 기반 DOM 재사용, `empty` 빈 상태 지원)
- `clear({ target })` / `destroy({ target })` — DOM 제거 + 연결된 리스너·구독 자동 정리

### 3. `mw.event`
- `on({ name, handler, owner? })` — 이벤트 구독 (`'store:*'`, `'*'` 와일드카드 + `owner` 파괴 시 자동 해제, `off()` 반환)
- `off({ name, handler? })` — 특정 핸들러 또는 해당 이름의 전체 리스너 해제
- `emit({ name, payload? })` — 등록 순서대로 리스너 호출

### 4. `mw.data` (코어 DOM ↔ 데이터 바인딩)
- `get({ target, coerce? })` — 폼 및 `[data-mw-bind]` 요소에서 데이터 추출 (단일 체크박스 boolean, 멀티 체크박스 `string[]`, radio, select, file, `coerce: true` 숫자 변환)
- `set({ target, values })` — 매칭되는 컨트롤과 `[data-mw-bind]` 요소에 데이터 채우기
- `reset({ target })` — 컨트롤 및 바인딩된 텍스트 초기화

### 5. `mw.use`
- `use({ plugin, options? })` — 현재 인스턴스에 확장 플러그인(`({ mw, options }) => void`) 등록

### 6. `mw.store` *(선택 확장팩: `mw.store.js`)*
모든 레코드는 **평탄 객체**입니다: `{ id: 1, title: '장보기', done: false }`.

- `const todos = mw.store({ key })`
  - `await todos.get()` / `todos.get({ id })` / `todos.get({ where, sort, offset, limit, page, pageSize })`
  - `await todos.add({ item })` / `todos.add({ items })` — 단건 또는 배치 추가
  - `await todos.set({ id, patch })` / `todos.set({ items })` — 단건 또는 배치 부분 수정
  - `await todos.remove({ id })` / `todos.remove({ ids })` — 단건 또는 배치 삭제
  - `await todos.clear()` — 컬렉션 비우기
  - `todos.on({ handler, owner? })` — 컬렉션 변경 구독 (`store:<key>`)
- `mw.store.configure({ prefix })` — `localStorage` 키 접두사 설정 (기본 `'mw:'`)

---

## 기본 보안

- 텍스트는 기본적으로 `textContent`만 사용합니다.
- 위험한 URL 스킴(`javascript:`, `vbscript:`, `data:text/html`, `data:application/xhtml+xml`), 인라인 `on*` 문자열 속성, `srcdoc`을 자동 차단합니다.
- `mw.store`는 `add`/`set` 시 `__proto__`, `constructor`, `prototype` 키를 제거하고, 손상된 JSON은 `<prefix><key>:corrupt`로 백업하며, `localStorage` 불가 환경에서는 자동으로 메모리 저장소로 폴백합니다.

## 빌드 및 테스트

```bash
npm run build   # mw.min.js 및 mw.store.min.js 생성 + 번들 크기 출력
npm test        # Node 내장 테스트 실행 (Node >= 18)
```

## 라이선스

[MIT](./LICENSE)

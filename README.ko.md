# micro-web (`mw.js` v1.0.0)

빌드 도구도, 의존성도, 복잡한 규칙도 없는 **초심플 Vanilla JS UI & CRUD 라이브러리** (**6.7 KB min+gzip** / **6.0 KB brotli**)입니다.  
**모든 메소드가 100% 단일 오브젝트 인자**를 받아 인자 순서를 외울 필요가 없습니다.

[English Documentation (README.md)](./README.md) · [변경 이력 (CHANGELOG.md)](./CHANGELOG.md)

| 번들 | 용량 |
|---|---:|
| `mw.js` | 48.4 KB |
| `mw.min.js` | 18.8 KB |
| `mw.min.js` (**gzip**) | **6.7 KB** |
| `mw.min.js` (**brotli**) | **6.0 KB** |

## 핵심 4모듈 (100% 단일 오브젝트 인자)

- **`mw.element`** — HTML/SVG 생성 (`h`, `svg`). 하나의 객체에 `tag`·속성·자식·이벤트를 바로 작성 + 기본 XSS 차단
- **`mw.component`** — 화면 반영은 **`render()` 딱 하나** + 자동 정리 (`clear`, `destroy`)
- **`mw.event`** — 경량 이벤트 버스 (`on`, `off`, `emit`). `data:*` 와일드카드 + DOM `owner` 자동 해제
- **`mw.data`** — 평탄 객체(`{ id, ... }`) CRUD (`get`, `add`, `set`, `remove`, `clear`, `on`) + 폼 바인딩 (`mw.data.form`)

---

## 빠른 시작

```html
<script src="./mw.min.js"></script>
<script>
  const { h } = mw.element;
  const { render } = mw.component;
  const todos = mw.data({ key: 'todos' });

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
  render({ target: document.body, content: list });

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
import mw, { h, svg, component, event, data, createInstance } from 'micro-web';

const app = createInstance(); // 독립 인스턴스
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
- `render({ target, props })` — 단일 요소의 속성·클래스·스타일·텍스트·이벤트·자식 수정
- `render({ target, content })` — 단일 `Node`·배열·텍스트로 자식을 `DocumentFragment` 1회 배치 교체 (`null`/`false` 시 비우기)
- `render({ target, items, create, update?, key?, empty? })` — `create(item, index) => Node`로 배열 렌더링 (`key` + `update` 시 키 기반 DOM 재사용, `empty` 빈 상태 지원)
- `clear({ target })` / `destroy({ target })` — DOM 제거 + 연결된 리스너·구독 자동 정리

### 3. `mw.event`
- `on({ name, handler, owner? })` — 이벤트 구독 (`'data:*'`, `'*'` 와일드카드 + `owner` 파괴 시 자동 해제, `off()` 반환)
- `off({ name, handler? })` — 특정 핸들러 또는 해당 이름의 전체 리스너 해제
- `emit({ name, payload? })` — 등록 순서대로 리스너 호출

### 4. `mw.data`
모든 레코드는 **평탄 객체**입니다: `{ id: 1, title: '장보기', done: false }`.

- `const store = mw.data({ key })`
  - `await store.get()` / `store.get({ id })` / `store.get({ where, sort, offset, limit, page, pageSize })`
  - `await store.add({ item })` / `store.add({ items })` — 단건 또는 배치 추가
  - `await store.set({ id, patch })` / `store.set({ items })` — 단건 또는 배치 부분 수정
  - `await store.remove({ id })` / `store.remove({ ids })` — 단건 또는 배치 삭제
  - `await store.clear()` — 컬렉션 비우기
  - `store.on({ handler, owner? })` — 컬렉션 변경 구독 (`data:<key>`)
- `mw.data.configure({ prefix })` — `localStorage` 키 접두사 설정 (기본 `'mw:'`)
- `mw.data.form`:
  - `get({ target, coerce? })` — 폼 값 읽기 (단일 체크박스 boolean, 멀티 체크박스 `string[]`, radio, select, file, `coerce: true` 숫자 변환)
  - `set({ target, values })` / `reset({ target })` — 폼 값 채우기 및 초기화

---

## 기본 보안

- 텍스트는 기본적으로 `textContent`만 사용합니다.
- 위험한 URL 스킴(`javascript:`, `vbscript:`, `data:text/html`, `data:application/xhtml+xml`), 인라인 `on*` 문자열 속성, `srcdoc`을 자동 차단합니다.
- `add`/`set` 시 `__proto__`, `constructor`, `prototype` 키를 제거해 프로토타입 오염을 방지합니다.
- 손상된 JSON은 `<prefix><key>:corrupt`로 백업하며, `localStorage` 불가 환경에서는 자동으로 메모리 저장소로 폴백합니다.

## 빌드 및 테스트

```bash
npm run build   # mw.min.js 생성 및 번들 크기 출력
npm test        # Node 내장 테스트 실행 (Node >= 18)
```

## 라이선스

[MIT](./LICENSE)

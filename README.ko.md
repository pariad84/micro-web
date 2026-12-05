# micro-web (`mw.js` v1.0.0)

빌드 도구도, 의존성도, 복잡한 규칙도 없는 **초심플 Vanilla JS UI & CRUD 라이브러리** (**7.0 KB min+gzip** / **6.2 KB brotli**)입니다.

[English Documentation (README.md)](./README.md) · [변경 이력 (CHANGELOG.md)](./CHANGELOG.md)

| 번들 | 용량 |
|---|---:|
| `mw.js` | 51.8 KB |
| `mw.min.js` | 19.6 KB |
| `mw.min.js` (**gzip**) | **7.0 KB** |
| `mw.min.js` (**brotli**) | **6.2 KB** |

## 핵심 5모듈 (2분 만에 전체 파악)

- **`mw.element`** — HTML/SVG 생성 (`h`, `svg`). 옵션 최상위에 속성과 이벤트를 바로 작성 + 기본 XSS 차단
- **`mw.component`** — 화면 반영은 **`render()` 딱 하나** + 자동 정리 (`clear`, `destroy`)
- **`mw.event`** — 경량 이벤트 버스 (`on`, `off`, `emit`). `data:*` 와일드카드 + DOM `owner` 자동 해제
- **`mw.state`** — 반응형 상태 (`get`, `set`, `on`, `bind`). DOM 제거 시 자동 해제
- **`mw.data`** — 평탄 객체(`{ id, ... }`) CRUD (`get`, `add`, `set`, `remove`, `clear`, `on`) + 폼 바인딩 (`mw.data.form`)

---

## 빠른 시작

```html
<script src="./mw.min.js"></script>
<script>
  const { h } = mw.element;
  const { render } = mw.component;
  const todos = mw.data('todos');

  const TodoRow = (item) =>
    h('li', { class: ['todo', item.done && 'done'] },
      h('input', {
        type: 'checkbox',
        checked: Boolean(item.done),
        onChange: (e) => todos.set(item.id, { done: e.target.checked })
      }),
      h('span', item.title),
      h('button', { onClick: () => todos.remove(item.id) }, '삭제')
    );

  const list = h('ul');
  render(document.body, list);

  async function refresh() {
    render(list, await todos.get({ sort: '-id' }), TodoRow, {
      empty: () => h('li', '아직 할 일이 없습니다!')
    });
  }

  todos.on(refresh, list);
  todos.add({ title: 'micro-web v1 시작하기', done: false });
</script>
```

### ESM / TypeScript

```js
import mw, { h, svg, component, event, state, data, createInstance } from 'micro-web';

const app = createInstance(); // 독립 인스턴스
```

---

## API 요약

### 1. `mw.element`
- `h(tag, [props], ...children)` — HTML(및 `<svg>`) 요소 생성
- `svg(tag, [props], ...children)` — SVG 네임스페이스 요소 생성 (`svg('circle', { cx: 10, cy: 10, r: 5 })`)

`attrs`/`props`/`dataset` 래핑 없이 최상위에 바로 적습니다:
- `class`: 문자열, 조건부 배열 `['btn', active && 'on']`, `{ active: true }` 객체
- `classToggle`: `{ hidden: isHidden }` (기존 클래스 유지하며 토글)
- `style`: `{ width: 120, opacity: 0.8, '--accent': 'blue' }`
- `onClick`, `onInput`, `onSubmit` 등 이벤트 핸들러 (`render` 시 해당 이벤트만 개별 갱신/제거)
- `delegate`: `{ 'click button.del': (e, target) => ... }`
- 그 외 모든 속성(`id`, `name`, `type`, `data-*`, `aria-*`, `disabled`, `checked`, `value`, `ref` 등) 최상위 직접 작성

### 2. `mw.component`
- `render(el, props)` — 단일 요소의 속성·클래스·스타일·텍스트·이벤트·자식 수정
- `render(parent, content)` — 단일 `Node`·배열·텍스트로 자식을 `DocumentFragment` 1회 배치 교체 (`null`/`false` 시 비우기)
- `render(parent, items, rowFn, opt?)` — `(item, index) => Node` 또는 `{ create, update }`로 배열 렌더링 (`{ key: 'id', empty }` 지원)
- `clear(parent)` / `destroy(el)` — DOM 제거 + 연결된 리스너·구독 자동 정리

### 3. `mw.event`
- `on(name, fn, owner?)` — 이벤트 구독 (`'data:*'`, `'*'` 와일드카드 + `owner` 파괴 시 자동 해제, `off()` 반환)
- `off(name, fn?)` — 특정 핸들러 또는 해당 이름의 전체 리스너 해제
- `emit(name, payload?)` — 등록 순서대로 리스너 호출

### 4. `mw.state`
- `const box = mw.state(initial)`
  - `box.get()` — 현재 값 읽기
  - `box.set(next | (cur) => next)` — 값 또는 업데이터 함수로 변경 (`Object.is` 중복 제거)
  - `box.on(fn, owner?)` — 변경 구독 (`owner` 제거 시 자동 해제)
  - `box.bind(el, fn)` — 즉시 1회 + 변경 시마다 실행 (`el` 제거 시 자동 해제)

### 5. `mw.data`
모든 레코드는 **평탄 객체**입니다: `{ id: 1, title: '장보기', done: false }`.

- `const store = mw.data(key)`
  - `await store.get()` / `store.get(id)` / `store.get({ where, sort, offset, limit, page, pageSize })`
  - `await store.add(item | items[])` — 단건 또는 배치 추가
  - `await store.set(id, patch)` / `store.set([{ id, ...patch }])` — 단건 또는 배치 부분 수정
  - `await store.remove(id | ids[])` — 단건 또는 배치 삭제
  - `await store.clear()` — 컬렉션 비우기
  - `store.on(fn, owner?)` — 컬렉션 변경 구독 (`data:<key>`)
- `mw.data.configure({ prefix })` — `localStorage` 키 접두사 설정 (기본 `'mw:'`)
- `mw.data.form`:
  - `get(form, { coerce? })` — 폼 값 읽기 (단일 체크박스 boolean, 멀티 체크박스 `string[]`, radio, select, file, `{ coerce: true }` 숫자 변환)
  - `set(form, values)` / `reset(form)` — 폼 값 채우기 및 초기화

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

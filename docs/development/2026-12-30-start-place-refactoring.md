# 2026년 12월 30일 출발지 검색과 목적 선택 리팩터링 기록

커밋 `eef4446`의 기능 코드 변경을 정리했다. 변경 범위는 출발지 검색 컴포넌트와 검색 요청 함수다.

## 수정한 내용

| 항목 | 변경 내용 |
| --- | --- |
| 검색 이벤트 | 기존 `search`를 `onSearch`로 변경했다. 검색 버튼과 Enter는 같은 폼 제출 이벤트를 사용한다. `preventDefault()`로 페이지 이동을 막고 검색어를 검사한다. |
| Axios 요청 분리 | `GET /api/searchPlace` 호출을 `features/plan/api/fetchStartPlaces.ts`로 옮겼다. 검색어는 `params.purpose`, 취소 신호는 `signal`로 넘긴다. |
| 응답과 예외 처리 | `fetchStartPlaces`가 API 성공·빈 결과·실패를 처리하고 결과 목록, 상태 메시지, 로딩 여부를 콜백으로 전달한다. 취소된 요청의 후속 결과는 화면에 반영하지 않는다. |
| 상태 갱신 함수 | 컴포넌트에 `onPlacesReceived`, `onStatusChange`, `onLoadingChange`, `onPreviewChange`, `onSelectionChange`를 선언했다. 각 함수가 인자로 받은 값을 React의 setter에 전달한다. 앞의 세 함수는 API 콜백으로 전달하고, 화면 입력과 초기화에도 필요한 함수를 재사용한다. |
| 이전 검색 초기화 | 새 검색을 제출하거나 검색어를 편집하면 진행 중인 요청을 취소하고 이전 결과, 미리보기, 확정 출발지를 비운다. 화면을 떠날 때도 진행 중인 요청을 취소한다. |
| 미리보기와 목적 선택 | `위치찾기`는 `onPreviewChange`를, `선택`은 `onSelectionChange`를 호출하도록 연결했다. 확정한 출발지가 있을 때 `PurposeGrid`를 표시한다는 조건을 한 줄로 정리했다. 목적 추가·해제, 대중교통 선택, 시간 선택 로직은 기존 방식이다. |

[출발지 검색 컴포넌트](../../apps/web/src/features/plan/components/StartPlaceSearch.tsx) · [Axios 요청 함수](../../apps/web/src/features/plan/api/fetchStartPlaces.ts) · [목적 선택 로직](../../apps/web/src/features/ui/PurposeCard/PurposeCard.logic.ts)

## 이벤트 흐름

1. 검색 버튼 또는 Enter → `onSearch()` → 이전 요청 취소 및 화면 초기화 → `fetchStartPlaces()` → 콜백으로 결과와 상태 반영.
2. 위치찾기 → `onPreviewChange(place)` → 지도 미리보기 갱신.
3. 선택 → `onSelectionChange(place)` → 출발지 확정 → 목적과 시간 선택 표시.
4. 장소 찾기 → `RouteSearchControls`의 링크 → `/route`에 목적, 시간, 확정 출발지 좌표 전달.

[경로 검색 링크](../../apps/web/src/features/plan/components/RouteSearchControls.tsx)

## 검증 범위

- 수정 과정에서 장소 검색 API 테스트 2개, 웹 타입 검사, 변경 파일 공백 검사를 통과했다. 브라우저에서 폼 제출부터 경로 화면까지의 전체 흐름은 수동 검증하지 않았다.
- `on`, `handle`, `update` 접두사 사용을 논의했다. 이 시점의 코드는 위에 기록한 `on` 이름을 사용한다.

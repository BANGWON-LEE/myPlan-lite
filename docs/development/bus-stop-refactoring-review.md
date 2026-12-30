# 버스정류장 개발 이력과 코드 리뷰 목록

2026년 12월 29일 저녁 작업을 이전 버스정류장 개발 건과 합쳤다. [이전 구현 기록](bus-stop-arrivals-and-direction.md)과 [오늘 저녁 작업 기록](2026-12-29-evening-bus-stop-work.md)은 당시 변경을 확인할 때 참고한다. 아래 표는 현재 코드 기준이다.

## 기능 개발 목록

| 기능 | 이전 작업 | 오늘 저녁 변경 | 먼저 볼 코드 |
| --- | --- | --- | --- |
| 주변 정류장 검색 | 현재 GPS 또는 사용자가 고른 출발지에서 TAGO 근접 정류소 조회, TMAP 후보를 TAGO에서 확인해 보완 | TAGO 첫 페이지에서 옵션별 10·20·30개 요청. TMAP 보완 요청은 14·18·24개, 최종 반환 상한은 6·10·16개. 같은 좌표라도 이름 끝의 숫자·영문자가 다르면 구분 | [searchLoc.ts](../../apps/web/src/pages/api/searchLoc.ts#L22), [tago.ts](../../apps/web/src/util/bus/tago.ts#L105), [supplementTagoStops.ts](../../apps/web/src/util/bus/supplementTagoStops.ts#L18) |
| 정류장 카드와 도착정보 | 이름이 같은 정류장을 한 카드로 묶고 번호로 구분. 선택한 TAGO 정류소의 실시간 도착정보 표시 및 재선택 시 갱신 | 방향 표시 검토 과정에서 도착 조회와 방향 조회가 연결된 지점 확인 | [RoutePlace.tsx](../../apps/web/src/features/route/components/RoutePlace.tsx#L17), [RoutePlaceList.tsx](../../apps/web/src/features/route/components/RoutePlaceList.tsx#L31), [busArrivals.ts](../../apps/web/src/pages/api/busArrivals.ts) |
| 다음 정류장 조회 | TAGO 경유 노선과 정차 순서에서 다음 정류장 추출. 조건을 충족하면 GBIS 예비 조회 | 다음 정류장 조회 전체에 3초 제한을 적용하고 초과 시 HTTP 504 반환 | [busStopNext.ts](../../apps/web/src/pages/api/busStopNext.ts#L22), [nextBusStop.ts](../../apps/web/src/util/bus/nextBusStop.ts#L22) |
| 화살표 방향 결정 | TAGO 다음 정류장 좌표와 TMAP 자동차 경로의 출발 구간을 활용 | 다음 정류장 TMAP 매칭 → 맞은편 후보의 방위각을 180° 회전 → 주변 편의점·카페·식당·병원 중 첫 결과 순으로 처리 | [api.ts](../../apps/web/src/features/route/api/api.ts#L147), [busStopTmapMatch.ts](../../apps/web/src/pages/api/busStopTmapMatch.ts), [busStopNearbyPlace.ts](../../apps/web/src/pages/api/busStopNearbyPlace.ts#L20) |
| 대중교통 경로 연동 | 자동차 경로의 시작 좌표로 방위각 계산 | TMAP 대중교통 경로를 우선 조회하고 출발 좌표 35m 이내에서 탑승하는 BUS 구간의 좌표를 최대 4개 사용. 결과가 없으면 자동차 경로, 자동차 조회 실패 시 직선 방위각 사용 | [busStopPath.ts](../../apps/web/src/pages/api/busStopPath.ts#L21), [drawRouteContainer.ts](../../apps/web/src/features/route/containers/drawRouteContainer.ts#L145) |
| 지도 마커 | 정류장 순번과 예상 진행 방향 표시 | 방향 조회 중 화살표 크기의 원 안에 회전하는 로딩 링 표시 | [RouteMap.tsx](../../apps/web/src/features/route/components/RouteMap.tsx#L131), [RouteMarker.tsx](../../apps/web/src/features/route/components/RouteMarker.tsx#L6) |

## 코드 리뷰와 리팩터링 순서

| 순서 | 코드 리뷰에서 확인할 내용 | 리팩터링 방향 |
| --- | --- | --- |
| 1 | **도착정보가 늦거나 실패하면 방향 조회도 영향을 받는다.** 카드가 도착정보 응답을 받은 뒤에만 방향 조회에 필요한 정류소를 넘긴다. 이미 TAGO ID가 있는 카드에서도 방향 조회가 도착정보를 기다린다. [RoutePlaceList.tsx](../../apps/web/src/features/route/components/RoutePlaceList.tsx#L37) · [RouteCombined.tsx](../../apps/web/src/features/route/components/RouteCombined.tsx#L127) | 정류소 ID가 확정되면 도착정보와 방향 조회를 별도로 시작한다. ID가 없는 카드만 좌표 매칭을 기다리게 하고, 빠른 재선택 시 이전 결과가 붙지 않는지 확인한다. |
| 2 | **TMAP에서 다른 노선이나 맞은편 정류장의 경로를 선택할 수 있다.** 대중교통 구간을 35m 거리만으로 비교하며, TAGO에서 찾은 노선·방면과 동일한지는 검사하지 않는다. 맞은편 후보도 같은 이름과 거리로 선택한다. 실제 TMAP 연동은 DNS 조회 실패로 확인하지 못했다. [busStopPath.ts](../../apps/web/src/pages/api/busStopPath.ts#L30) · [api.ts](../../apps/web/src/features/route/api/api.ts#L182) | 실제 응답에서 탑승 정류장과 노선을 어떻게 대조할지 먼저 확인한다. 방향이 갈리는 노선, 같은 이름의 중앙차로 정류장, 정류장 ID가 반복되는 순환 노선을 회귀 사례로 삼는다. 현재 TAGO는 번호순 첫 유효 노선을 사용하므로 노선 선택 기능을 추가할 때 이 경계를 함께 정리한다. |
| 3 | **다음 정류장 3초 제한은 화살표 전체 제한이 아니다.** 맞은편 후보와 주변 장소가 순차 실행되고, 경로 조회마다 대중교통을 먼저 시도한다. 실패 원인이 여러 단계에서 사라져 어느 요청이 오래 걸렸는지 확인하기 어렵다. [api.ts](../../apps/web/src/features/route/api/api.ts#L97) · [busStopPath.ts](../../apps/web/src/pages/api/busStopPath.ts#L74) · [nextBusStop.ts](../../apps/web/src/util/bus/nextBusStop.ts#L22) | 정류소 매칭·다음 정류장·경로별 소요 시간과 결과 종류를 기록한다. 측정 결과를 보고 전체 시간 제한, 노선별 정차 목록 캐시, 독립 요청의 병렬화 여부를 결정한다. |
| 4 | **동일 좌표의 중복 제거 결과가 먼저 들어온 이름에 좌우된다.** 첫 후보의 이름 본문이 기준이다. 무관한 이름이 먼저 남으면 같은 좌표의 별도 숫자·영문 정류장이 통째로 빠질 수 있다. 화면 카드는 별도로 이름으로 묶는다. [searchLoc.ts](../../apps/web/src/pages/api/searchLoc.ts#L40) · [RoutePlace.tsx](../../apps/web/src/features/route/components/RoutePlace.tsx#L17) | 대표 정류장 선택 기준을 정하고 같은 좌표에서 입력 순서가 달라도 필요한 정류장이 남는지 검증한다. 강남역 23494 사례는 TAGO 원본, 앱 응답, 카드 개수를 각각 확인한다. |
| 5 | **도착정보 UI에서 삼항 연산자 4개가 이어진다.** 미선택, 로딩, 오류, 목록, 빈 결과의 표시 우선순위와 타임아웃 상태를 한 번에 읽기 어렵다. [RoutePlaceList.tsx](../../apps/web/src/features/route/components/RoutePlaceList.tsx#L90) | 상태를 표시하는 컴포넌트나 함수에서 각 상태를 순서대로 반환한다. 빈 결과와 조회 시간 초과가 현재 어떻게 화면에 표시되는지도 함께 확인한다. |
| 6 | **화살표 조회 상태가 바뀌면 지도 그리기 효과도 다시 실행된다.** 로딩 링과 방위각 갱신 때 기존 마커와 경로를 다시 만드는지 확인할 필요가 있다. [RouteMap.tsx](../../apps/web/src/features/route/components/RouteMap.tsx#L173) | 지도 경로 변경과 마커 아이콘 변경을 분리할 수 있는지 확인한다. 도보 경로 조회 실패 시 마커를 계속 보여줄지도 검증한다. |
| 7 | **정류장 데이터가 TMAP 장소 타입에 맞춰져 있다.** TAGO 정류소에 비어 있는 TMAP 필드를 채우고, 초기 실험용 POI 상세 API도 남아 있다. [tago.ts](../../apps/web/src/util/bus/tago.ts#L143) · [placeType.ts](../../apps/web/src/types/placeType.ts) · [busStopByPkey.ts](../../apps/web/src/pages/api/busStopByPkey.ts) | 정류소 ID·번호·좌표의 필수 필드를 먼저 확인하고 변환 경계를 정리한다. 초기 API는 웹·토스·배포 구버전에서 호출하는지 확인한 후 제거 여부를 판단한다. |

## 리뷰를 마칠 때 확인할 사례

- 10·20·30분에서 각각 TAGO 첫 페이지에 10·20·30개를 요청하는지 확인한다. 동일 좌표의 완전 중복, 숫자·영문 접미사, 서로 다른 후보 순서를 함께 확인한다.
- 도착정보가 늦거나 실패해도 방향 조회를 어떻게 시작할지 확인한다. 빠르게 다른 정류장을 눌렀을 때 이전 링이나 방향이 남는지도 확인한다.
- 선택한 정류장 탑승 구간, 맞은편이나 다른 노선 탑승 구간, 가까운 목적지로 경로가 없는 경우, 3초 시간 초과를 확인한다.
- 실제 TMAP 키로 대중교통 경로를 한 번 조회하고, 자동차와 직선 예비 경로가 각각 언제 사용되는지 확인한다.

현재 회귀 테스트는 [검색](../../apps/web/src/util/bus/searchLoc.test.ts), [TAGO 캐시](../../apps/web/src/util/bus/tago.test.ts), [경로 API](../../apps/web/src/util/bus/busStopPath.test.ts), [방향 우선순위](../../apps/web/src/util/bus/busStopDirection.test.ts), [각도·마커](../../apps/web/src/features/route/containers/drawRouteContainer.test.ts)에 있다.

```bash
pnpm --filter @my-plan/web test src/util/bus src/features/route/containers/drawRouteContainer.test.ts
pnpm --filter @my-plan/web typecheck
```

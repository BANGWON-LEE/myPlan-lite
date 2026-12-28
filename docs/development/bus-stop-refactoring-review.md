# 버스 정류장 코드 확인과 리팩토링 후보

현재 기능과 SNS 문안은 [버스 정류장 구현 문서](bus-stop-arrivals-and-direction.md)에 정리했습니다. 아래 항목은 다음 코드 리뷰에서 확인할 후보입니다.

## 먼저 확인할 경로

| 확인할 내용 | 파일과 진입점 |
| --- | --- |
| 현재 위치와 선택 출발지 중 어떤 좌표를 보내는지 | [RouteCombined.tsx](../../apps/web/src/features/route/components/RouteCombined.tsx)의 `readFixedStart`, [RouteMainContainer.ts](../../apps/web/src/features/route/containers/RouteMainContainer.ts)의 `getMyRouteList` |
| TAGO 목록, 동일 좌표 중복 제거와 거리별 개수 제한 | [searchLoc.ts](../../apps/web/src/pages/api/searchLoc.ts)의 `getSearchLoc` |
| TAGO 응답 파싱, 정류장 목록 캐시와 정류소 매칭 | [tago.ts](../../apps/web/src/util/bus/tago.ts)의 `getTagoPage`, `getNearbyTagoPlaces`, `resolveTagoStop` |
| 같은 이름의 정류장 카드와 선택한 정류소의 도착 정보 | [RoutePlace.tsx](../../apps/web/src/features/route/components/RoutePlace.tsx)의 `groupRoutePlaces`, [RoutePlaceList.tsx](../../apps/web/src/features/route/components/RoutePlaceList.tsx), [busStop.ts](../../apps/web/src/pages/api/busStop.ts), [busArrivals.ts](../../apps/web/src/pages/api/busArrivals.ts) |
| 다음 정류소와 노선 선택 | [busStopNext.ts](../../apps/web/src/pages/api/busStopNext.ts), [nextBusStop.ts](../../apps/web/src/util/bus/nextBusStop.ts)의 `findNextBusStop`, [gbis.ts](../../apps/web/src/util/bus/gbis.ts)의 `getNextGbisStop` |
| TMAP 정류소 매칭과 주변 장소 대체 검색 | [busStopTmapMatch.ts](../../apps/web/src/pages/api/busStopTmapMatch.ts), [busStopNearbyPlace.ts](../../apps/web/src/pages/api/busStopNearbyPlace.ts) |
| 도로의 첫 좌표 추출과 진행 방면 보정 | [busStopPath.ts](../../apps/web/src/pages/api/busStopPath.ts), [api.ts](../../apps/web/src/features/route/api/api.ts)의 `useBusStopBearings`, [drawRouteContainer.ts](../../apps/web/src/features/route/containers/drawRouteContainer.ts)의 `getBusStopBearing` |
| 숫자 마커와 화살표 렌더링 | [RouteMap.tsx](../../apps/web/src/features/route/components/RouteMap.tsx), [RouteMarker.tsx](../../apps/web/src/features/route/components/RouteMarker.tsx) |

## 리팩토링 후보

1. **노선 선택을 명시적으로 연결합니다.** 현재 화살표는 번호순 첫 유효 노선을 기준으로 합니다. 같은 정류소에서 여러 노선의 다음 정류장 방향이 갈리는지 확인하고, 노선 선택 UI를 추가한다면 선택한 `routeId`를 다음 정류소 요청에 전달합니다. 순환 노선에서 같은 `nodeid`가 반복되는 경우는 정차 순번도 함께 확인합니다. [nextBusStop.ts](../../apps/web/src/util/bus/nextBusStop.ts) · [RoutePlaceList.tsx](../../apps/web/src/features/route/components/RoutePlaceList.tsx)
2. **정류장 응답 타입을 분리합니다.** TAGO 결과를 기존 `TmapPoiItem`으로 맞추면서 빈 `pkey`, `navSeq` 등이 들어갑니다. 정류소 번호와 좌표, 제공처 식별자, 입구 정보를 표현하는 타입을 정의하고 API 응답을 변환하는 경계를 한곳에 둡니다. 검색 병합, 방향 조회, 카드 렌더링이 각각 어떤 필드를 쓰는지 먼저 확인합니다. [placeType.ts](../../apps/web/src/types/placeType.ts) · [routeType.ts](../../apps/web/src/types/routeType.ts) · [tago.ts](../../apps/web/src/util/bus/tago.ts)
3. **정류장 이름·좌표 매칭 정책을 정리합니다.** 검색 결과는 동일 위경도를 기준으로 중복 제거하고, TAGO ID가 없는 항목의 다음 정류소 조회는 반경 500m의 TAGO 결과 중 가장 가까운 정류소를 사용합니다. 목적이 다른 기준이므로 설정과 검증 사례를 함께 관리합니다. 같은 이름의 중앙차로 정류소, 좌표가 어긋난 중복, 정류소 번호가 다른 맞은편 쌍을 회귀 사례로 삼습니다. [searchLoc.ts](../../apps/web/src/pages/api/searchLoc.ts) · [nextBusStop.ts](../../apps/web/src/util/bus/nextBusStop.ts) · [drawRouteContainer.ts](../../apps/web/src/features/route/containers/drawRouteContainer.ts)
4. **방향 조회 지연을 측정합니다.** 정류소를 고르면 경유 노선·정차 목록 조회 후 자동차 경로를 조회합니다. 초기 호출과 캐시 재조회 시간부터 측정하고, 여러 정류소가 같은 노선을 이용하는 경우 노선 ID 단위 캐시를 재사용할 수 있는지 확인합니다. [api.ts](../../apps/web/src/features/route/api/api.ts) · [nextBusStop.ts](../../apps/web/src/util/bus/nextBusStop.ts)
5. **지도 경로와 마커 갱신을 분리할 수 있는지 확인합니다.** 현재 버스 방향 조회 결과가 바뀌면 지도 그리기 효과가 다시 실행됩니다. 화살표 각도만 새로 받은 경우 기존 마커의 아이콘만 갱신할 수 있는지 보고, 도보 경로 조회가 실패했을 때 정류장 마커도 사라지는지 확인합니다. [RouteMap.tsx](../../apps/web/src/features/route/components/RouteMap.tsx) · [RouteMarker.tsx](../../apps/web/src/features/route/components/RouteMarker.tsx)
6. **초기 실험과 호환 경로의 호출자를 확인합니다.** 현재 화살표 흐름은 `busStopByPkey`를 사용하지 않습니다. `busStopPath`는 확정된 출발·도착 좌표만 받습니다. 웹·토스·배포된 구버전에서 POI 상세 조회를 사용하는지 확인한 뒤 초기 실험용 API를 걷어냅니다. [busStopByPkey.ts](../../apps/web/src/pages/api/busStopByPkey.ts) · [tmapStop.ts](../../apps/web/src/util/bus/tmapStop.ts) · [busStopPath.ts](../../apps/web/src/pages/api/busStopPath.ts)

## 회귀 확인에 사용할 테스트

- [검색 API 테스트](../../apps/web/src/util/bus/searchLoc.test.ts)에서 동일 좌표 정류소의 중복 제거, 14·18·24개 조회 및 6·10·16개 표시 제한을 확인합니다.
- [TAGO 캐시 테스트](../../apps/web/src/util/bus/tago.test.ts)에서 같은 좌표의 동시 요청이 하나로 합쳐지는지 확인합니다.
- [다음 정류소·경로 API 테스트](../../apps/web/src/util/bus/busStopPath.test.ts)에서 정차 순서, 실제 API 요청 형식, 첫 도로 좌표 반환을 확인합니다.
- [방향 계산 테스트](../../apps/web/src/features/route/containers/drawRouteContainer.test.ts)에서 도로 시작 방향과 실제 다음 정류소 방면 비교을 확인합니다.

```bash
pnpm --filter @my-plan/web test src/util/bus src/features/route/containers/drawRouteContainer.test.ts
pnpm --filter @my-plan/web typecheck
```

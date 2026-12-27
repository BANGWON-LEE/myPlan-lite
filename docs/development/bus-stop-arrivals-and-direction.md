# 버스 정류장 검색, 도착 정보, 진행 방향

현재 위치 또는 사용자가 선택한 출발지를 기준으로 주변 버스 정류장을 찾아요. 이름이 같은 양방향 정류장은 카드 하나에 표시하고, 정류소별 도착 정보와 버스가 출발하는 방향을 확인할 수 있게 했습니다.

## 추가하거나 변경한 API

| 앱 API | 변경 내용 | 외부 API |
| --- | --- | --- |
| `GET /api/searchLoc` | 버스 정류장 검색에서 TAGO와 TMAP을 병렬로 조회하고 결과를 합칩니다. | TAGO `getCrdntPrxmtSttnList`, TMAP `/tmap/pois/search/around` |
| `GET /api/busStop` | TAGO 정류소 ID가 없는 카드에서 좌표로 정류소를 매칭합니다. | TAGO `getCrdntPrxmtSttnList` |
| `GET /api/busArrivals` | `cityCode`와 `nodeid`로 도착 예정 버스를 조회하고 예상 시간이 짧은 순서로 정렬합니다. | TAGO `getSttnAcctoArvlPrearngeInfoList` |
| `POST /api/busStopNext` | 선택한 정류소의 출발 좌표와 실제 다음 정류소의 이름·좌표를 반환합니다. | TAGO `getSttnThrghRouteList`, `getRouteAcctoThrghSttnList` |
| `POST /api/busStopPath` | 출발·도착 좌표로 자동차 경로를 조회하고 시작부 도로 좌표를 최대 3개 반환합니다. | TMAP `/tmap/routes` |
| `GET /api/busStopByPkey` | 초기 방향 실험에서 추가한 TMAP POI 상세 조회입니다. 현재 지도 화살표 흐름에서는 호출하지 않습니다. | TMAP `/tmap/pois/{poiInfo}` |

[공공데이터포털 TAGO 버스노선정보 명세](https://www.data.go.kr/data/15098529/openapi.do) · [TMAP 자동차 경로안내 명세](https://tmap-skopenapi.readme.io/reference/%EC%9E%90%EB%8F%99%EC%B0%A8-%EA%B2%BD%EB%A1%9C%EC%95%88%EB%82%B4)

## 1. 주변 버스 정류장 검색

- 현재 위치 모드는 기기 GPS 좌표를 사용합니다. 출발 장소 선택 모드는 URL의 `startLat`, `startLng`를 사용합니다. 두 경우 모두 동일한 검색 API에 중심 좌표를 보냅니다.
- TAGO는 중심 좌표로 반경 500m 내 정류소를 조회합니다. 서버는 같은 좌표의 결과를 5분간 재사용하고, 동시 요청도 합칩니다. TMAP은 선택한 검색 반경으로 정류장 카테고리를 조회합니다. 한 제공처가 실패하면 성공한 쪽의 목록을 사용합니다.
- 위경도가 정확히 같은 항목을 합칩니다. 좌표가 조금 다른 경우에는 이름이 같고 15m 이내인 TAGO·TMAP 항목을 한 쌍씩 합칩니다. 합쳐진 항목에는 TAGO 정류소 ID와 TMAP `pkey`를 보존합니다.
- 중복을 제거한 뒤 거리순으로 정렬합니다. 10분·20분·30분 옵션에 각각 최대 8·12·18개를 반환합니다. 이 숫자는 개별 정류소 수이며, 같은 이름의 정류소는 화면에서 카드 하나로 묶습니다.

[출발 좌표 분기](../../apps/web/src/features/route/components/RouteCombined.tsx) · [검색·중복 제거](../../apps/web/src/pages/api/searchLoc.ts) · [TAGO 요청·캐시](../../apps/web/src/util/bus/tago.ts) · [카드 그룹화](../../apps/web/src/features/route/components/RoutePlace.tsx)

## 2. 정류장 카드와 도착 정보

같은 이름의 정류장은 하나의 카드 안에서 정류소 번호와 거리로 구분합니다. 카드를 누르면 해당 항목의 원래 목록 인덱스로 지도 경로를 선택하고, 해당 정류소의 도착 정보만 요청합니다. TAGO 검색 결과에 식별자가 있으면 바로 사용하고, TMAP에서만 검색된 항목은 좌표로 TAGO 정류소를 매칭합니다.

도착 정보에는 노선 번호와 예상 시간을 표시합니다. 1분 미만은 ‘곧 도착’으로 표기하고 같은 정류소를 다시 누르면 데이터를 갱신합니다. 검색에서 빠지는 운영 정류소가 있을 수 있다는 안내도 버스 정류장 카드에 넣었습니다.

[정류장 항목과 도착 정보 UI](../../apps/web/src/features/route/components/RoutePlaceList.tsx) · [정류소 매칭 API](../../apps/web/src/pages/api/busStop.ts) · [도착 정보 API](../../apps/web/src/pages/api/busArrivals.ts)

## 3. 다음 정류소와 화살표 방향

1. `useBusStopBearings`가 선택한 정류소를 `/api/busStopNext`에 보냅니다. TAGO ID가 있으면 그대로 사용합니다. ID가 없는 TMAP 정류장은 이름과 좌표로 인근 TAGO 정류소에 매칭합니다.
2. TAGO에서 경유 노선과 노선별 정차 목록을 조회합니다. 현재 UI에는 버스 노선 선택이 없어서, 노선 번호순으로 조회해 실제 다음 정차 지점을 찾을 수 있는 첫 노선을 사용합니다. 정류소 순번인 `nodeord`로 정렬해 현재 정류소 뒤의 정차 지점을 찾습니다. TAGO 조회가 안 되고 GBIS 키와 정류소 번호가 있으면 경기버스정보의 경유 노선을 조회할 수 있습니다.
3. 프런트엔드는 반환받은 출발·도착 좌표를 그대로 `/api/busStopPath`에 보냅니다. 서버는 TMAP 자동차 경로의 `LineString`에서 직전 좌표와 2m 미만으로 붙어 있는 점을 건너뛰고, 첫 도로 좌표를 최대 3개 반환합니다. 최소 두 점이 필요합니다.
4. `getBusStopBearing`은 시작점에서 2m 이상 떨어진 첫 점을 고릅니다. 위도에 따른 경도 차이를 보정하고 `Math.atan2(east, north)`로 각도를 구합니다. 북쪽은 0°, 동쪽은 90°입니다. `RouteMarker`는 이 각도로 숫자 옆의 화살표를 회전시킵니다.
5. 첫 도로 구간이 해당 정류소의 실제 다음 정류소 방면과 90° 넘게 어긋나면 도로 축을 180° 반전합니다. 도로 구간이 없으면 API에서 확인한 두 정류소 사이의 방향을 사용합니다. 다음 정류소를 확인할 수 없으면 숫자만 표시합니다.

초기에는 TMAP `pkey` 홀짝과 같은 이름의 정류장 간 좌표 차이로 방향을 추정했습니다. 현재는 정차 순서를 TAGO에서 조회하고, 차량 경로의 첫 구간으로 각도를 계산합니다. 서정동주민센터 두 곳을 수동 등록했던 데이터 파일은 제거했습니다.

[다음 정류소 API](../../apps/web/src/pages/api/busStopNext.ts) · [노선 순서 조회](../../apps/web/src/util/bus/nextBusStop.ts) · [차량 경로 API](../../apps/web/src/pages/api/busStopPath.ts) · [조회 훅](../../apps/web/src/features/route/api/api.ts) · [각도와 방면 보정](../../apps/web/src/features/route/containers/drawRouteContainer.ts) · [마커 렌더링](../../apps/web/src/features/route/components/RouteMarker.tsx)

### 실제 응답으로 확인한 사례

광동제약.홈플러스는 같은 좌표의 TMAP 검색 결과에 없었고, TAGO는 양방향 정류소 15554·48358을 반환했습니다. 검색 소스를 합치는 계기가 된 사례입니다. 서정동주민센터 15475는 1502번 기준 복창육교 15478로 북쪽, 15473은 서정지하차도 15471로 남쪽을 향하는 출발 구간을 TMAP 응답에서 확인했습니다.

TAGO는 정류소정보와 버스노선정보의 활용 신청을 각각 확인해야 합니다. 버스노선정보 신청 전에는 앱 키로 노선별 정차 순서 조회가 `403`(세부 코드 `30`)을 반환했고, 신청 후에는 정상 응답을 확인했습니다.

## SNS 복사용 — 이번에 바뀐 내용

버스 정류장 검색과 지도 마커를 개선했습니다.

• TMAP 검색에서 빠지는 정류소도 표시할 수 있도록 TAGO 검색을 추가하고, 두 API에서 같은 위치로 들어온 결과는 하나로 합쳤습니다.

• 이름이 같은 양방향 정류장은 카드 하나에 묶었습니다. 정류소 번호로 구분하고, 선택한 쪽의 도착 예정 버스를 보여줍니다.

• 화살표는 TAGO 노선에서 실제 다음 정류소를 찾고, TMAP 자동차 경로의 시작 좌표를 최대 세 개 가져와 첫 도로 구간을 가리키도록 바꿨습니다. 자동차 경로 첫 구간이 실제 다음 정류소의 반대쪽으로 시작하면 화살표 방향을 보정합니다.

#개발일지 #TAGO #TMAP #버스정류장 #지도서비스

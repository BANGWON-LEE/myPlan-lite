# RoutePlace 앱인토스 미니앱

WebView에서 장소를 찾고, 도보 경로를 지도에 표시하고, 경로를 토스 공유 링크로 보냅니다. 공유받은 사용자는 위치 권한 없이 링크에 담긴 장소와 경로를 볼 수 있습니다.

## 환경 설정

1. 앱인토스 콘솔에 비게임 미니앱을 등록합니다.
2. `.env.example`을 `.env.local`로 복사합니다. `VITE_TOSS_APP_NAME`에 콘솔의 앱 ID, `VITE_ROUTE_API_ORIGIN`에 HTTPS Vercel 운영 주소, `VITE_NAVER_MAP_CLIENT_ID`에 네이버 지도 웹 클라이언트 ID를 넣습니다.
3. Vercel 웹 프로젝트의 환경 변수 `TOSS_WEBVIEW_ORIGINS`에 두 WebView origin을 쉼표로 구분해 설정하고, 현재 API 변경이 포함된 코드를 배포합니다.

   ```dotenv
   TOSS_WEBVIEW_ORIGINS=https://<appName>.apps.tossmini.com,https://<appName>.private-apps.tossmini.com
   ```

4. 네이버 지도 웹 서비스 URL에도 같은 두 origin을 등록합니다. 로컬 브라우저에서 지도를 확인할 경우 로컬 주소도 등록합니다.

## 빌드 및 확인

저장소 루트에서 `pnpm --filter @my-plan/toss build`를 실행합니다. 생성된 `apps/toss/<appName>.ait`를 앱인토스 콘솔에 올려 테스트 QR로 확인합니다. `my-plan`은 개발용 기본 앱 ID이며, 콘솔에 등록한 값으로 바꿔 빌드합니다.

- 토스 앱에서 위치 허용과 거부 후 재요청을 확인합니다.
- 약국과 공영주차장 등을 선택해 장소 검색, 지도, 도보 경로를 확인합니다.
- 경로를 공유하고 다른 기기에서 링크를 열어 출발점과 장소 순서, 경로선이 같은지 확인합니다.

로컬 웹을 사용할 때는 `pnpm dev:web`과 `pnpm --filter @my-plan/toss dev`를 실행합니다. 개발 환경에서 API 주소를 비워두면 Vite가 로컬 Next.js 서버의 `/api`로 요청을 전달합니다. 토스 공유 시트는 토스 실기기에서 확인합니다.

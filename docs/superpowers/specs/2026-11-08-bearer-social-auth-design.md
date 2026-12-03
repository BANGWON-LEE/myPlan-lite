# Bearer Social Authentication Design

## 웹 세션 구현 (2026-11-26)

웹은 access token을 메모리에 보관하고 Authorization Bearer 헤더에 사용한다.
Google 콜백은 교환 코드를 60초짜리 HttpOnly 쿠키로 전달한다. 웹의 `exchange`는
이 쿠키를 한 번만 소비하고, `refresh`와 `logout`은 HttpOnly refresh 쿠키를
사용한다. 세 엔드포인트는 설정된 웹 Origin을 검사한다. 이 절은 아래 기존 설계의
웹 토큰 전달 방식보다 우선한다.


## Intent

네이버, 카카오, 구글 소셜 로그인을 NestJS 서버가 전담하고, 웹과 향후 모바일 클라이언트가 공통으로 사용할 수 있는 Bearer 토큰 API를 제공한다. OAuth 제공자 토큰은 서버 밖으로 내보내지 않으며, 애플리케이션 access token과 refresh token만 클라이언트에 발급한다.

## Goals

- `NAVER`, `KAKAO`, `GOOGLE` OAuth 로그인을 동일한 서버 인터페이스로 지원한다.
- OAuth 성공 후 15분 유효 JWT access token과 30일 유효 rotating refresh token을 JSON으로 발급한다.
- access token은 `Authorization: Bearer <token>`으로 인증한다.
- refresh token은 한 번만 사용할 수 있고, 재사용이 감지되면 같은 세션 family 전체를 폐기한다.
- 제공자 access/refresh token과 raw profile payload를 응답, URL, 로그, 데이터베이스에 저장하지 않는다.
- 동일 이메일을 반환한 서로 다른 제공자 계정을 자동 병합하지 않는다.

## Non-goals

- 이번 우선 구현에는 프로필 공개 범위, 계정 연결/해제, 계정 삭제 UI를 포함하지 않는다.
- 브라우저 localStorage 같은 클라이언트 저장 방식을 서버가 강제하거나 구현하지 않는다.
- OAuth 제공자 토큰을 애플리케이션 API 호출용 토큰으로 사용하지 않는다.
- 장소, 방문, 랭킹, 게시물 기능은 변경하지 않는다.

## Security Anti-goals

- OAuth 콜백 URL의 query 또는 fragment에 애플리케이션 토큰을 싣지 않는다.
- refresh token 원문을 데이터베이스나 로그에 남기지 않는다.
- 이메일 일치만으로 기존 사용자를 찾거나 계정을 병합하지 않는다.
- 서명, issuer, audience, expiry 검증 없이 JWT payload를 신뢰하지 않는다.

## Constraints

- NestJS 11 모듈형 모놀리스 구조를 유지한다.
- PostgreSQL과 Prisma를 인증 데이터의 source of truth로 사용한다.
- API 비밀값과 OAuth client secret은 서버 환경 변수에만 둔다.
- OAuth `state`는 10분 이내 만료되고 한 번만 소비되며 브라우저 흐름에 결합한다.
- access token에는 내부 사용자 ID, 세션 ID, 토큰 ID와 최소 권한 정보만 넣고 이메일·닉네임·provider token을 넣지 않는다.
- refresh 요청과 로그아웃은 허용된 Origin을 검증하고 rate limit 적용이 가능한 경계를 제공한다.

## Approaches Considered

### Selected: JSON access and refresh tokens with one-time callback exchange

서버 OAuth 콜백은 짧게 만료되는 일회성 authorization exchange code만 프론트엔드 URL로 전달한다. 프론트엔드는 이 코드를 `POST /api/auth/exchange`에 제출하고 `{ accessToken, refreshToken, tokenType, expiresIn, refreshExpiresIn, user }`를 받는다. 토큰이 브라우저 기록과 리퍼러에 노출되지 않으며 웹과 모바일이 동일한 토큰 API를 사용할 수 있다.

### Rejected: Bearer access token with cookie refresh token

브라우저에서는 refresh token 탈취 위험을 줄이지만 모바일과 웹의 인증 계약이 달라진다. 사용자가 선택한 공통 Bearer 토큰 API 요구와 맞지 않는다.

### Rejected: tokens in OAuth callback URL

구현은 간단하지만 토큰이 기록, 분석 도구, 프록시 로그, 리퍼러에 노출될 수 있어 허용하지 않는다.

## Server Components

### Provider adapters

각 제공자 adapter가 authorization URL 생성, authorization code 교환, 안정적인 provider user ID와 최소 프로필 매핑을 담당한다. controller와 login service는 제공자별 응답 형식을 알지 않는다.

### OAuth state and exchange code

로그인 시작 시 서버는 암호학적으로 안전한 state를 발급하고 해시만 저장한다. callback은 state를 원자적으로 소비한 다음 provider code를 교환하고 사용자/소셜 계정을 찾거나 만든다. 성공하면 60초 유효한 일회성 exchange code를 발급하며, 프론트 redirect에는 이 코드와 성공 여부만 포함한다.

### Access tokens

JWT는 JOSE로 서명하고 15분 후 만료한다. 고정 issuer와 audience, 허용 algorithm, `sub`, `sid`, `jti`, `iat`, `exp`를 검증한다. 보호 API는 Bearer guard를 통해서만 claims를 받는다.

### Refresh sessions

refresh token은 최소 256비트 난수로 생성한다. 서버는 token lookup용 식별자와 검증용 Argon2id hash만 저장한다. 정상 refresh 시 기존 token을 폐기하고 동일 family의 새 token을 발급한다. 이미 교체된 token이 다시 제시되면 family 전체를 폐기한다.

### Persistence

`User`, `SocialAccount`, `RefreshSession`, `OAuthState`, `AuthExchangeCode` 모델을 둔다. `(provider, providerUserId)`는 유일하며 이메일은 유일 키가 아니다. exchange code와 state는 원문 대신 hash를 저장하고 만료·소비 시각을 기록한다.

## HTTP API

- `GET /api/auth/:provider/start?returnTo=...` → provider authorization URL로 redirect
- `GET /api/auth/:provider/callback?code=...&state=...` → 검증 후 프론트의 callback URL로 일회성 exchange code를 붙여 redirect
- `POST /api/auth/exchange` with `{ code }` → access/refresh token JSON과 현재 사용자 반환
- `POST /api/auth/refresh` with `{ refreshToken }` → 회전된 access/refresh token JSON 반환
- `POST /api/auth/logout` with `{ refreshToken }` → 해당 세션 family 폐기, `204`
- `GET /api/users/me` with Bearer access token → 현재 사용자 반환

토큰 응답은 `Cache-Control: no-store`와 `Pragma: no-cache`를 사용한다. 인증 실패는 provider 원문이나 token 검증 세부사항을 노출하지 않는 안정적인 오류 코드로 응답한다.

## Error Handling

- 알 수 없는 provider, 위조·만료·재사용된 state, 잘못된 exchange code는 인증 정보를 만들지 않고 거부한다.
- provider timeout, rate limit, malformed response는 provider-neutral 오류로 매핑한다.
- 비활성 또는 삭제된 사용자는 새 access/refresh token을 받을 수 없다.
- 만료되거나 폐기된 refresh token은 새 토큰을 발급하지 않는다.
- refresh token 재사용 감지는 해당 family를 폐기하고 일반적인 재인증 필요 응답을 반환한다.

## Testing

- 모든 provider HTTP 호출은 unit test에서 mock하고 authorization parameter와 profile mapping을 검증한다.
- state와 exchange code의 만료, 위조, binding mismatch, replay를 테스트한다.
- JWT issuer/audience/algorithm/expiry와 최소 claims를 테스트한다.
- refresh rotation, 동시 요청, replay family revocation을 repository/service 수준에서 테스트한다.
- Supertest로 start, callback, exchange, refresh, logout, `/users/me` 전체 흐름을 검증한다.
- 실제 provider credential을 테스트에 사용하지 않는다.

## Delivery Order

1. 미완료된 Prisma/PostgreSQL 기반을 인증에 필요한 최소 범위까지 완성한다.
2. 인증 계약과 환경 변수 검증을 추가한다.
3. 사용자·소셜 계정·세션·state·exchange code persistence를 추가한다.
4. JWT와 rotating refresh session을 구현한다.
5. OAuth state, provider adapters, callback exchange를 구현한다.
6. Bearer guard와 로그인/refresh/logout/current-user API를 연결한다.
7. 전체 test, lint, typecheck, build와 secret/output 검사를 수행한다.

## Builder Decisions

- 기존 소셜 인증 계획의 보안 원칙은 유지하되 쿠키 관련 요구는 Bearer JSON 응답과 일회성 exchange code로 대체한다.
- 첫 납품은 로그인과 세션 API를 완결하는 데 집중하고, provider 연결/해제·공개 프로필·계정 삭제는 후속 단계로 남긴다.
- 웹 클라이언트가 refresh token을 어디에 저장할지는 별도 프론트엔드 보안 설계에서 결정한다. 서버 문서에는 localStorage 사용을 권장하지 않고 XSS 위험을 명시한다.

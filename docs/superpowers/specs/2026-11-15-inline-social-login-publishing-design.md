# Inline Social Login Publishing Design

## Intent

메인 페이지에서 로그인 진입점을 눈에 보이게 제공하고, 사용자가 로그인 버튼을 누르면 Google, Kakao, Naver SNS 로그인 선택지를 같은 페이지 안에서 확인할 수 있게 한다.

## Scope

- 메인 페이지 상단에 `로그인` 토글 버튼을 둔다.
- 버튼을 누르면 기존 루트 추천 영역 위에 세 SNS 버튼을 세로로 펼친다.
- 다시 누르면 SNS 버튼 영역을 접는다.
- Google, Kakao, Naver는 텍스트와 브랜드를 구분하는 색상으로 표현한다.
- 모바일 중심의 기존 `max-w-md` 레이아웃과 루트 추천 기능을 유지한다.

## Non-goals

- OAuth redirect, API 호출, 토큰 발급·저장, 로그인 상태 관리는 구현하지 않는다.
- 별도 로그인 페이지나 모달을 만들지 않는다.
- 공식 브랜드 이미지나 신규 UI 라이브러리를 추가하지 않는다.

## Approaches

- 선택: 메인 콘텐츠 안에서 인라인으로 펼치기. 현재 모바일 단일 컬럼 구조와 가장 잘 맞고 실제 인증 연결 시 버튼별 handler만 추가하면 된다.
- 검토: 중앙 모달. 집중도는 높지만 이번 단순 퍼블리싱 범위에 비해 상태·접근성 처리가 커진다.
- 검토: 별도 로그인 페이지. 확장성은 좋지만 현재 요구보다 이동 흐름과 파일 구성이 과하다.

## Interaction and Accessibility

로그인 토글은 실제 `button` 요소를 사용하고 `aria-expanded`와 `aria-controls`로 펼침 상태를 알린다. SNS 버튼도 실제 `button` 요소로 렌더링하되 이번 단계에서는 클릭 시 인증 동작을 수행하지 않는다.

## Builder Decisions

- 로그인 UI는 별도 client component로 분리해 서버 컴포넌트인 메인 페이지의 metadata 구성을 유지한다.
- 새 패키지를 설치하지 않고 현재 Tailwind CSS와 React만 사용한다.

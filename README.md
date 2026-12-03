🌟 myPlan
==============

**목적 기반 자동 루트 추천 서비스**

현재 위치를 기준으로 **병원 / 공중화장실 / 약국 / 편의점**  등 목적을 선택하면  
근처의 목적지를 **안내**해주는 가벼운 라이트 서비스입니다.

* * *

🎯 기획 이유
--------

일상 속에서 자주 겪는 고민들:

*   “지금 갈 수 있는 공중화장실이 어디있지?”
*   “가까운 약국이나 편의점은 어디있지?”

기존 지도 앱들은 장소 정보 제공 위주이기 때문에  
**상황 기반 루트 추천**이 부족하다는 문제가 있습니다.

그래서 **myPlan**는 사용자가 목적만 선택하면  
생각할 필요 없이 **바로 이동할 수 있는 단 추천 루트**를 제공합니다.

> 많은 옵션보다, 지금 당장 움직일 수 있는 단 하나의 루트가 더 중요하다.

* * *

🛠 프로젝트 목표
----------

*   사용자의 현재 위치 기반으로 목적에 맞는 **최적 루트 1개 생성**
*   복잡한 검색이나 필터링 없이 **초간단 UX 제공**
*   지도 기반으로 경로와 장소를 직관적으로 시각화
*   모바일에서도 사용하기 좋은 반응형 UI 구성
*   짧은 시간에 **빠르고 명확한 경험** 제공

* * *

🧩 기술 스택
--------

### Frontend

*   Next.js 16
*   React 19
*   TypeScript
*   TailwindCSS
*   tanstack query
*   zustand

### Map & API

*   Naver Maps API
*   T Map API

## Workspace 개발 환경

이 저장소는 pnpm workspace 기반 모노레포입니다. 웹 애플리케이션은
`apps/web`, NestJS API는 `apps/api`, 공용 API 계약은 `packages/contracts`에
있습니다.

```text
my-plan/
├── apps/
│   ├── web/
│   └── api/
├── packages/contracts/
├── pnpm-workspace.yaml
└── pnpm-lock.yaml
```

Node.js 20과 Corepack을 사용합니다.

```bash
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env
cp apps/api/.env.example apps/api/.env
pnpm db:up
pnpm db:generate
pnpm db:migrate
pnpm dev
```

웹 환경변수는 `apps/web/.env.local`, 로컬 DB 설정은 루트 `.env`, API 설정은
`apps/api/.env`에 둡니다. 실제 값은 Git에 커밋하지 않습니다.

주요 명령은 다음과 같습니다.

```bash
pnpm dev:web
pnpm dev:api
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

자세한 설정과 DB/health 확인 절차는
[`docs/development/local-development.md`](docs/development/local-development.md)를
참고하세요.

pnpm을 선택한 이유는 workspace 필터 실행, 하나의 lockfile, 콘텐츠 주소 기반
저장소를 통한 중복 설치 감소, 선언하지 않은 의존성 접근을 줄이는 엄격한
격리, 재현 가능한 CI 구성이 현재의 프런트·백엔드 통합 구조에 적합하기
때문입니다.


### UI / 디자인

*   lucide-react
*   TailwindCSS

* * *

🚀 주요 기능
--------

### ✔ 1. 목적 기반 루트 추천

*   병언, 공중화장실, 약국, 편의점 중 선택
*   목적에 따라 카테고리 기반 장소 자동 수집
*   거리 + 시간 조합으로 루트 추천

### ✔ 2. 시간 프리셋 기능

*   10분
*   20분
*   30분
*   선택한 시간에 맞게 장소 안내

### ✔ 3. 지도 기반 경로 및 장소 시각화

*   장소 핀 표시
*   이동 경로(Polyline) 표시
*   거리 및 예상 소요시간 안내

* * *

📱 화면 구성 요약
-----------

### 홈 화면

*   목적 선택
*   시간 선택
*   추천받기 버튼

### 로딩 화면

*   루트 생성 중 애니메이션

### 추천 루트 화면

*   지도
*   총 거리 / 총 시간
*   장소 목록

### 장소 상세 화면

*   이미지
*   장소 정보
*   리뷰
*   다시 추천받기 버튼

* * *

📦 디렉토리 구조 (예시)
---------------

    src/
     ├── app/
     │   ├── layout.tsx
     │   ├── page.tsx
     │   ├── globals.css
     │   ├── route/
     │   │   ├── page.tsx
     │   │   └── error.tsx
     │   └── test/
     │       └── page.tsx
     ├── data/
     │   └── constant.ts
     ├── features/
     │   ├── error/
     │   ├── loading/
     │   ├── plan/
     │   ├── platform/
     │   │   ├── map/
     │   │   └── pwa/
     │   ├── route/
     │   │   ├── components/
     │   │   └── containers/
     │   └── ui/
     │       ├── PurposeCard/
     │       ├── RoutePlaceBtn/
     │       └── TimeCard/
     ├── lib/
     │   ├── queryClient.ts
     │   └── queryKeys.ts
     ├── pages/
     │   └── api/
     │       ├── searchLoc.ts
     │       └── walking.ts
     ├── share/
     │   └── components/
     ├── stores/
     │   └── useRouteStore.ts
     ├── test/
     ├── types/
     ├── util/
     │   ├── common/
     │   ├── map/
     │   ├── route/
     │   └── storage/
     └── global.d.ts

* * *

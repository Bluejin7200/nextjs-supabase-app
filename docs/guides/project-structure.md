# 프로젝트 구조 가이드

이 문서는 이 프로젝트(Next.js 16 + Supabase)의 폴더 구조, 파일 조직 및 네이밍 컨벤션을 정의합니다.

## 🏗️ 전체 프로젝트 구조

`src/` 폴더 없이 루트에 바로 소스 코드를 둡니다.

```text
nextjs-supabase-app/
├── app/                  # 🚀 Next.js App Router
├── components/           # 🧩 React 컴포넌트
├── lib/                  # 🛠️ 유틸리티 및 Supabase 클라이언트
├── docs/guides/          # 📚 개발 가이드
├── proxy.ts              # 🔐 요청마다 Supabase 세션 갱신
├── .env.local            # 환경변수 (커밋 금지)
├── .env.example          # 환경변수 예시
├── .mcp.json             # MCP 서버 설정
├── AGENTS.md             # AI 에이전트 지침
├── components.json       # shadcn/ui 설정
├── next.config.ts        # Next.js 설정
├── tailwind.config.ts    # Tailwind CSS v3 설정
├── eslint.config.mjs     # ESLint 설정
├── package.json          # 의존성 및 스크립트
└── tsconfig.json         # TypeScript 설정
```

정적 파일이 필요하면 루트에 `public/` 폴더를 만듭니다. (현재 없음)

## 📁 세부 폴더 구조

### app/ - App Router 페이지

```text
app/
├── layout.tsx                  # 루트 레이아웃 (폰트, ThemeProvider)
├── page.tsx                    # 홈페이지 (/)
├── globals.css                 # 전역 CSS 및 색상 변수
├── favicon.ico
├── opengraph-image.png
├── twitter-image.png
├── auth/                       # 인증 페이지 (비로그인 접근 가능)
│   ├── login/page.tsx          # /auth/login
│   ├── sign-up/page.tsx        # /auth/sign-up
│   ├── sign-up-success/page.tsx
│   ├── forgot-password/page.tsx
│   ├── update-password/page.tsx
│   ├── error/page.tsx
│   └── confirm/route.ts        # 이메일 인증 처리
└── protected/                  # 로그인 필요 영역
    ├── layout.tsx
    └── page.tsx                # /protected
```

**🚀 App Router 규칙:**

- `page.tsx`: 해당 경로의 메인 페이지
- `layout.tsx`: 레이아웃 컴포넌트 (자식 페이지 감쌈)
- `route.ts`: Route Handler (API)
- `loading.tsx`, `error.tsx`, `not-found.tsx`: 필요시 추가

**🔐 접근 제어:** `/`와 `/auth/*`(그리고 `/login*`)를 제외한 모든 경로는 `proxy.ts`가 비로그인 사용자를 `/auth/login`으로 보냅니다. 공개 페이지를 새로 만들면 `lib/supabase/proxy.ts`의 조건도 함께 수정하세요.

### components/ - 컴포넌트 조직

```text
components/
├── ui/                         # shadcn/ui 기본 컴포넌트
│   ├── badge.tsx
│   ├── button.tsx
│   ├── card.tsx
│   ├── checkbox.tsx
│   ├── dropdown-menu.tsx
│   ├── input.tsx
│   └── label.tsx
├── tutorial/                   # 스타터 안내용 컴포넌트 (삭제 가능)
├── login-form.tsx              # 인증 폼
├── sign-up-form.tsx
├── forgot-password-form.tsx
├── update-password-form.tsx
├── auth-button.tsx             # 로그인 상태 표시 (Server Component)
├── logout-button.tsx
├── theme-switcher.tsx          # 테마 전환
├── hero.tsx
└── ...                         # 스타터 템플릿 컴포넌트
```

**🧩 컴포넌트 분류 규칙:**

지금은 `ui/`와 `tutorial/` 외의 컴포넌트가 `components/` 바로 아래에 있습니다. 파일이 늘어나면 다음 기준으로 폴더를 만듭니다.

1. **ui/**: shadcn/ui 기반의 재사용 가능한 기본 컴포넌트. 비즈니스 로직 없이 props로만 제어
2. **layout/**: 헤더, 푸터, 컨테이너 등 페이지 구조
3. **navigation/**: 메뉴, 브레드크럼, 사이드바
4. **sections/**: 랜딩 페이지 등의 섹션
5. **providers/**: React Context 프로바이더
6. **forms/**: 여러 폼이 생겼을 때의 폼 컴포넌트

### lib/ - 유틸리티 및 설정

```text
lib/
├── utils.ts                    # cn(), hasEnvVars
├── types/
│   └── database.ts             # Supabase 자동 생성 타입 (직접 수정 금지)
└── supabase/
    ├── client.ts               # 브라우저용 클라이언트
    ├── server.ts               # 서버용 클라이언트 (쿠키 세션)
    └── proxy.ts                # proxy.ts에서 사용하는 세션 갱신
```

**📚 확장할 때의 위치 (아직 없는 폴더):**

```text
app/actions/                    # Server Actions
hooks/                          # 커스텀 훅
stores/                         # Zustand 스토어
lib/
├── data/                       # 데이터 조회 함수
├── schemas/                    # Zod 스키마
└── types/                      # 그 외 공용 타입 추가 위치
```

Zod, React Hook Form, Zustand는 아직 설치되어 있지 않습니다. 처음 사용할 때 설치하세요.

## 🏷️ 파일 네이밍 컨벤션

### 파일명과 폴더명

```bash
# ✅ 올바른 이름: kebab-case
user-profile.tsx
user-settings/

# ❌ 잘못된 이름
UserProfile.tsx         # PascalCase
userProfile.tsx         # camelCase
user_profile.tsx        # snake_case
Components/             # 대문자 폴더
```

### 컴포넌트 네이밍

```typescript
// ✅ 올바른 컴포넌트 네이밍 (PascalCase)
export function UserProfile() {}
export function LoginForm() {}

// ❌ 잘못된 컴포넌트 네이밍
export function userProfile() {}
export function login_form() {}
```

## 🔗 경로 별칭 (Path Aliases)

`tsconfig.json`에는 별칭이 `@/*` → `./*` **하나만** 정의되어 있으며, 프로젝트 루트를 가리킵니다.

```typescript
// ✅ 경로 별칭 사용 (권장)
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";

// ❌ 깊은 상대 경로 사용 (금지)
import { Button } from "../../../components/ui/button";
```

`components.json`의 `aliases`는 shadcn CLI가 파일을 생성할 위치를 정하는 값입니다. `@/ui`나 `@/utils` 같은 축약 경로는 동작하지 않습니다.

## 📝 새 파일/폴더 추가 규칙

### 1. 새 UI 컴포넌트 추가

```bash
# shadcn/ui 컴포넌트 추가
npx shadcn@latest add dialog
```

추가할 때의 주의사항은 [스타일링 가이드](./styling-guide.md)를 참고하세요.

### 2. 새 페이지 추가

```bash
app/about/page.tsx              # 정적 페이지 (공개라면 proxy 예외 추가)
app/users/[id]/page.tsx         # 동적 페이지
app/protected/settings/page.tsx # 로그인 필요 페이지
```

### 3. 새 비즈니스 컴포넌트 추가

1. 특정 페이지에서만 사용 → 해당 페이지 폴더 안
2. 여러 페이지에서 사용 → `components/`
3. 서버 데이터 조회 → `lib/data/`, 변경 → `app/actions/`

## 🎯 코드 조직 베스트 프랙티스

### 1. 단일 책임 원칙

- 하나의 파일은 하나의 주요 기능만 담당
- 관련된 타입과 유틸리티는 같은 파일에 포함 가능

### 2. import 순서

```typescript
// 1. 외부 라이브러리
import { Suspense } from "react";
import Link from "next/link";

// 2. 내부 모듈 (@/ 경로)
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// 3. 상대 경로
import { LocalSection } from "./local-section";
```

### 3. Export 규칙

- 컴포넌트와 함수: named export
- `page.tsx`, `layout.tsx` 등 Next.js 규약 파일: default export
- 같은 컴포넌트를 두 방식으로 동시에 export하지 않기

### 4. 코드 포맷

기존 코드에 맞춰 **2칸 들여쓰기, 큰따옴표, 세미콜론**을 사용합니다. Prettier가 커밋할 때 자동으로 적용하며, `npm run format`으로 직접 실행할 수도 있습니다.

### 5. 파일 크기 관리

- 단일 파일 300줄 이하 권장, 초과 시 기능별로 분리

## 🚫 금지사항

```bash
# src 폴더 생성
src/app/page.tsx

# 깊은 중첩 구조 (4단계 이상)
components/pages/auth/forms/login/login-form.tsx

# 의미 없는 폴더명
components/misc/
components/common/

# middleware.ts 생성 (proxy.ts 사용)
middleware.ts
```

## ✅ 체크리스트

새 파일/폴더 추가 시 확인사항:

- [ ] `src/` 없이 루트의 적절한 폴더에 배치
- [ ] kebab-case 파일명, PascalCase 컴포넌트명
- [ ] `@/` 경로 별칭 사용
- [ ] 공개 페이지라면 `lib/supabase/proxy.ts`에 예외 추가
- [ ] 단일 책임 원칙 준수, 300줄 이하 유지
- [ ] `any` 타입 사용하지 않음

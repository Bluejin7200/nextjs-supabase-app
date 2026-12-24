# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## 명령어

```bash
npm run check      # 타입 + 린트 + 포맷 검사 (작업 완료 전 필수)
npm run build      # 캐싱 / Suspense 오류는 여기서만 드러남
npm run typecheck  # next typegen && tsc --noEmit
npm run lint
npm run format     # Prettier 자동 수정
npx eslint app/page.tsx   # 파일 하나만 린트
```

- 개발 서버(`npm run dev`)는 사용자가 직접 실행한다. 백그라운드로 띄우지 않는다.
- 테스트 프레임워크는 아직 없다.
- 커밋 시 Husky가 `lint-staged`와 전체 타입 검사를 실행한다.
- 필요한 환경변수는 `.env.example` 참고 (`.env.local`에 설정).

## 아키텍처

Next.js 16 App Router + Supabase Auth 구성이다. `src/` 없이 루트에 `app/`, `components/`, `lib/`를 두며, 경로 별칭은 `@/*` → `./*` 하나뿐이다.

### 인증 흐름

1. `proxy.ts`가 거의 모든 요청에서 `lib/supabase/proxy.ts`의 `updateSession()`을 호출해 쿠키 세션을 갱신한다. (`middleware.ts`는 사용하지 않음)
2. 비로그인 사용자는 `/`, `/auth/*`, `/login*`을 제외한 모든 경로에서 `/auth/login`으로 이동한다. `/api/*`도 포함되므로 **공개 경로를 추가하면 `updateSession()`의 조건도 수정**해야 한다.
3. 페이지, Server Action, Route Handler에서도 `supabase.auth.getClaims()`로 각각 인증을 확인한다.
4. `app/auth/confirm/route.ts`는 `token_hash` 방식의 메일 링크를 `verifyOtp`로 처리한다. Supabase 메일 템플릿의 링크가 이 경로를 가리켜야 동작하며, 폼에서 넘기는 리다이렉트 주소는 `/protected`(가입)와 `/auth/update-password`(비밀번호 재설정)이다.

Supabase 클라이언트는 실행 위치에 따라 구분한다.

- 서버: `@/lib/supabase/server`의 `await createClient()`. 요청마다 새로 만들고 전역에 저장하지 않는다.
- 브라우저: `@/lib/supabase/client`의 `createClient()`

`lib/utils.ts`의 `hasEnvVars`는 주석과 달리 `lib/supabase/proxy.ts`에서 사용하므로 제거하지 않는다.

### 데이터 조회와 캐싱

`next.config.ts`에 `cacheComponents: true`가 켜져 있다.

- `cookies()`, `params`, `searchParams`, 캐시하지 않은 조회는 `<Suspense>` 안쪽 컴포넌트에서 `await`한다. 그렇지 않으면 빌드가 실패한다.
- 서버용 Supabase 클라이언트는 쿠키를 읽으므로 `"use cache"` 안에서 쓸 수 없다.

### 데이터베이스

- `lib/types/database.ts`는 Supabase 자동 생성 파일이다. 직접 수정하지 말고, 스키마를 바꾼 뒤 Supabase MCP의 `generate_typescript_types`로 다시 생성한다. 파일 첫 줄의 안내 주석은 유지한다.
- 새 테이블에는 RLS 정책과 `GRANT`가 모두 필요하다. 정책만 있으면 `permission denied`가 발생한다.

### 스타일

- Tailwind CSS **v3**이다. v4 문법과 클래스를 사용하지 않는다.
- 색상은 `app/globals.css`의 CSS 변수와 `tailwind.config.ts`가 연결되어 있어, 추가할 때 두 파일을 모두 수정한다.
- shadcn 컴포넌트는 `npx shadcn@latest add <이름>`으로 추가하고 기존 파일은 덮어쓰지 않는다. `components.json`의 `tailwind.config` 값을 비우면 v4용 코드가 생성된다.

## 상세 가이드

해당 작업을 하기 전에 읽는다.

- `docs/guides/nextjs-16.md`: 라우팅, 캐싱, `proxy.ts`, 비동기 요청 API
- `docs/guides/project-structure.md`: 폴더 구조와 네이밍
- `docs/guides/component-patterns.md`: 서버/클라이언트 컴포넌트 패턴
- `docs/guides/forms-react-hook-form.md`: 폼과 Server Actions (React Hook Form, Zod는 아직 미설치)
- `docs/guides/styling-guide.md`: Tailwind v3, shadcn/ui, 다크모드

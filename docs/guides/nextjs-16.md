# Next.js 16 개발 지침

이 문서는 Claude Code에서 이 프로젝트(Next.js 16.5.3 + React 19 + Supabase)를 개발할 때 따라야 할 핵심 규칙과 가이드라인을 제공합니다.

> **API가 확실하지 않으면** 설치된 버전의 공식 문서인 `node_modules/next/dist/docs/`를 먼저 확인하세요. `next`와 `eslint-config-next`는 같은 버전으로 고정되어 있으므로 올릴 때도 함께 올리세요.

## 📌 이 프로젝트의 전제

| 항목          | 현재 설정                                     |
| ------------- | --------------------------------------------- |
| 라우터        | App Router (루트의 `app/`, `src/` 없음)       |
| 캐싱          | `cacheComponents: true` (`next.config.ts`)    |
| 번들러        | Turbopack (Next.js 16 기본값, 별도 설정 없음) |
| 요청 가로채기 | `proxy.ts` (`middleware.ts`는 deprecated)     |
| 인증          | Supabase Auth (`@supabase/ssr`, 쿠키 세션)    |
| Node.js       | 20.9 이상                                     |

## 🚀 필수 규칙 (엄격 준수)

### App Router 아키텍처

```text
✅ 올바른 방법: App Router 사용
app/
├── layout.tsx          # 루트 레이아웃
├── page.tsx            # 메인 페이지
├── loading.tsx         # 로딩 UI
├── error.tsx           # 에러 UI
├── not-found.tsx       # 404 페이지
└── protected/
    ├── layout.tsx      # 인증 영역 레이아웃
    └── page.tsx        # 인증 영역 페이지

❌ 금지: Pages Router 사용
pages/
├── index.tsx
└── dashboard.tsx
```

### Server Components 우선 설계

기본적으로 모든 컴포넌트는 Server Component입니다. 상태나 이벤트 핸들러가 필요한 부분만 별도 파일의 클라이언트 컴포넌트로 분리합니다.

```tsx
// app/protected/dashboard/page.tsx
import { Suspense } from "react";
import { InteractiveChart } from "@/components/interactive-chart";
import { getAnalytics } from "@/lib/data/analytics";

export default function DashboardPage() {
  return (
    <div>
      <h1>대시보드</h1>
      {/* 요청 시점 데이터는 Suspense 안에서 조회 */}
      <Suspense fallback={<p>불러오는 중...</p>}>
        <DashboardChart />
      </Suspense>
    </div>
  );
}

async function DashboardChart() {
  const analytics = await getAnalytics();
  return <InteractiveChart data={analytics} />;
}
```

```tsx
// components/interactive-chart.tsx
"use client";

import { useState } from "react";
import type { Analytics } from "@/lib/data/analytics";

export function InteractiveChart({ data }: { data: Analytics[] }) {
  const [range, setRange] = useState<"week" | "month">("week");
  // 상호작용 로직만 클라이언트에서 처리
  return (
    <button onClick={() => setRange(range === "week" ? "month" : "week")}>
      {range}: {data.length}건
    </button>
  );
}
```

### 비동기 요청 API

Next.js 16에서는 `params`, `searchParams`, `cookies()`, `headers()`의 **동기 접근이 완전히 제거**되었습니다. 또한 `cacheComponents`가 켜져 있으므로 이 값들은 `<Suspense>` 안에서 읽어야 합니다.

```tsx
// app/users/[id]/page.tsx
import { Suspense } from "react";
import { getUser } from "@/lib/data/users";

type PageParams = { params: Promise<{ id: string }> };

// ✅ Promise를 그대로 넘기고 Suspense 안에서 await
export default function Page({ params }: PageParams) {
  return (
    <Suspense fallback={<p>불러오는 중...</p>}>
      <UserProfile params={params} />
    </Suspense>
  );
}

async function UserProfile({ params }: PageParams) {
  const { id } = await params;
  const user = await getUser(id);
  return <h1>{user?.name ?? "사용자를 찾을 수 없습니다"}</h1>;
}
```

```tsx
// ❌ 금지: 동기식 접근 (Next.js 16에서 제거됨)
export default function Page({ params }: { params: { id: string } }) {
  return <p>{params.id}</p>;
}
```

`app/auth/error/page.tsx`가 `searchParams`에 같은 패턴을 쓰는 실제 예시입니다.

### 인증: Supabase 클라이언트 선택

| 위치                                           | 사용할 것                                           |
| ---------------------------------------------- | --------------------------------------------------- |
| Server Component, Server Action, Route Handler | `await createClient()` from `@/lib/supabase/server` |
| 클라이언트 컴포넌트 (`"use client"`)           | `createClient()` from `@/lib/supabase/client`       |
| `proxy.ts`                                     | `updateSession()` from `@/lib/supabase/proxy`       |

- 서버 클라이언트는 전역 변수에 저장하지 말고 **함수 안에서 매번 새로** 만듭니다.
- 서버에서 사용자를 확인할 때는 `supabase.auth.getClaims()`를 사용합니다. `getSession()`의 값은 검증되지 않으므로 서버의 권한 판단에 쓰지 않습니다.
- `proxy.ts`에만 의존하지 말고 **페이지, Server Action, Route Handler에서 각각 인증을 확인**합니다.

```tsx
// ✅ app/protected/page.tsx의 패턴 (Suspense로 감싸서 렌더링)
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function UserDetails() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) {
    redirect("/auth/login");
  }

  return <p>{data.claims.email}</p>;
}
```

## 🗂️ 캐싱 (Cache Components)

`cacheComponents: true`에서는 데이터 조회가 **기본적으로 캐시되지 않습니다.** 컴포넌트마다 아래 둘 중 하나를 선택합니다. 둘 다 하지 않으면 개발 중 blocking-route 경고가 뜨고 빌드가 실패합니다.

| 데이터 성격                                  | 처리 방법                                    |
| -------------------------------------------- | -------------------------------------------- |
| 사용자별 데이터, 항상 최신이어야 하는 데이터 | `<Suspense>`로 감싸서 스트리밍               |
| 모든 사용자에게 같은 공개 데이터             | `"use cache"` + `cacheLife()` + `cacheTag()` |

### Streaming과 Suspense

```tsx
import { Suspense } from "react";

export default function DashboardPage() {
  return (
    <div>
      {/* ✅ 정적 콘텐츠는 즉시 표시 */}
      <h1>대시보드</h1>

      {/* ✅ 느린 콘텐츠는 각각 Suspense로 감싸기 */}
      <Suspense fallback={<p>차트 로딩 중...</p>}>
        <SlowChart />
      </Suspense>
      <Suspense fallback={<p>표 로딩 중...</p>}>
        <SlowTable />
      </Suspense>
    </div>
  );
}
```

### `"use cache"`로 공개 데이터 캐싱

`@/lib/supabase/server`의 클라이언트는 내부에서 `cookies()`를 읽으므로 **`"use cache"` 안에서 사용할 수 없습니다.** 공개 데이터는 쿠키가 없는 클라이언트로 조회합니다. 이 클라이언트는 `anon` 역할로 동작하므로 테이블에 `anon`용 RLS 정책과 `GRANT`가 모두 필요합니다.

```typescript
// lib/data/products.ts
import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";

export async function getProducts() {
  "use cache";
  cacheLife("hours");
  cacheTag("products");

  // 쿠키를 읽지 않는 공개 데이터 전용 클라이언트
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
  const { data, error } = await supabase.from("products").select("id, name");

  if (error) throw error;
  return data;
}
```

### 캐시 무효화

```typescript
// app/actions/products.ts
"use server";

import { updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function renameProduct(id: string, name: string) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) throw new Error("로그인이 필요합니다");

  const { error } = await supabase
    .from("products")
    .update({ name })
    .eq("id", id);
  if (error) throw error;

  // ✅ 사용자가 변경 결과를 바로 봐야 할 때 (Server Action 전용)
  updateTag("products");
}
```

- `updateTag(tag)`: 즉시 만료. Server Action에서만 사용할 수 있습니다.
- `revalidateTag(tag, "max")`: 이전 값을 보여주면서 백그라운드로 갱신. **두 번째 인자가 필수**입니다.
- `refresh()`: 캐시하지 않은 데이터를 Server Action 이후 다시 그릴 때 사용합니다.

```typescript
// ❌ 금지: 인자가 하나인 형태 (TypeScript 에러)
revalidateTag("products");
```

### 사용할 수 없는 라우트 설정

`cacheComponents`에서는 `export const runtime`을 지원하지 않습니다. `dynamic`, `revalidate`, `fetchCache` 대신 `"use cache"`와 `<Suspense>`를 사용하세요.

## ✅ 권장 사항

### after()로 응답 후 작업 처리

```typescript
// app/api/orders/route.ts
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    return Response.json({ message: "로그인이 필요합니다" }, { status: 401 });
  }

  const body: unknown = await request.json(); // 사용 전에 스키마로 검증

  // 응답을 막지 않아도 되는 작업
  after(() => {
    console.log("주문 요청 기록", typeof body);
  });

  return Response.json({ success: true });
}
```

### next.config.ts 옵션

현재 설정은 `cacheComponents: true`뿐입니다. 아래는 **적용되어 있지 않은 선택 옵션**이며, 필요할 때만 추가합니다.

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,

  // Link 프리페치 방식. 값을 지정하지 않으면 경고가 출력됨
  partialPrefetching: true,

  // 존재하지 않는 경로로 가는 Link를 컴파일 에러로 처리
  typedRoutes: true,

  experimental: {
    // unauthorized() / forbidden() 사용 시 필요
    authInterrupts: true,
  },
};

export default nextConfig;
```

- Turbopack은 기본값이라 `--turbopack` 플래그가 필요 없습니다. 설정이 필요하면 최상위 `turbopack` 키를 사용합니다. (`experimental.turbo`는 사용하지 않음)
- `partialPrefetching`을 켜기 전에 `node_modules/next/dist/docs/app/guides/adopting-partial-prefetching.md`를 확인하세요.

## ⚠️ Next.js 16 / React 19 주요 패턴

### 폼과 Server Actions

클라이언트 컴포넌트와 Server Action은 **서로 다른 파일**에 둡니다.

```tsx
// components/submit-button.tsx
"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

export function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "제출 중..." : "제출"}
    </Button>
  );
}
```

검증과 에러 처리를 포함한 전체 패턴은 [폼 가이드](./forms-react-hook-form.md)를 참고하세요.

### 요청 가로채기: proxy.ts

`middleware.ts`를 만들지 마세요. 이 프로젝트는 `proxy.ts`가 모든 요청에서 Supabase 세션을 갱신합니다.

```typescript
// proxy.ts (현재 코드)
import { updateSession } from "@/lib/supabase/proxy";
import { type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}
```

- Node.js 런타임에서만 동작합니다. `config`에 `runtime`을 넣으면 에러가 발생합니다.
- 로그인하지 않은 사용자는 `/`, `/auth/*`, `/login*`을 제외한 **모든 경로에서 `/auth/login`으로 이동**합니다. `/api/*`도 포함됩니다.
- 새 공개 페이지를 추가할 때는 `lib/supabase/proxy.ts`의 경로 조건에도 예외를 추가하세요.
- `createServerClient()`와 `supabase.auth.getClaims()` 사이에 코드를 넣지 말고, `supabaseResponse`를 그대로 반환하세요. 어기면 사용자가 임의로 로그아웃될 수 있습니다.

### unauthorized / forbidden (실험적 기능)

`experimental.authInterrupts`를 켜야 하며, `next/server`가 아니라 **`next/navigation`**에서 가져옵니다. 현재는 꺼져 있으므로 `redirect("/auth/login")` 또는 401 응답을 사용합니다.

```typescript
import { forbidden, unauthorized } from "next/navigation";
```

## 🔄 라우팅 패턴

### Route Groups

폴더 이름의 괄호는 URL에 포함되지 않습니다.

```text
app/
├── (marketing)/
│   ├── layout.tsx      # 마케팅 레이아웃
│   └── about/page.tsx  # /about
└── (dashboard)/
    ├── layout.tsx      # 대시보드 레이아웃
    └── analytics/page.tsx  # /analytics
```

현재 인증 페이지는 Route Group이 아니라 실제 경로인 `app/auth/`에 있습니다. (`/auth/login`, `/auth/sign-up`)

### Parallel Routes

매칭되지 않을 수 있는 슬롯에는 `default.tsx`가 **필수**이며, 없으면 빌드가 실패합니다.

```text
app/dashboard/
├── layout.tsx
├── page.tsx
├── default.tsx
├── @analytics/
│   ├── page.tsx
│   └── default.tsx
└── @notifications/
    ├── page.tsx
    └── default.tsx
```

```tsx
// app/dashboard/layout.tsx
export default function DashboardLayout({
  children,
  analytics,
  notifications,
}: {
  children: React.ReactNode;
  analytics: React.ReactNode;
  notifications: React.ReactNode;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <main className="lg:col-span-2">{children}</main>
      <aside>{analytics}</aside>
      <section>{notifications}</section>
    </div>
  );
}
```

```tsx
// app/dashboard/@analytics/default.tsx
export default function Default() {
  return null;
}
```

### Intercepting Routes

```text
app/
├── layout.tsx              # children과 modal 슬롯을 함께 렌더링
├── gallery/
│   ├── page.tsx
│   └── [id]/page.tsx       # 전체 페이지 보기
└── @modal/
    ├── default.tsx         # 모달이 닫힌 상태 (null 반환)
    └── (.)gallery/
        └── [id]/page.tsx   # 모달 보기
```

모달 페이지의 `params`도 Promise이므로 위의 "비동기 요청 API" 패턴을 그대로 적용합니다.

## ❌ 금지 사항

- Pages Router (`pages/`, `_app.tsx`, `getServerSideProps`, `getStaticProps`)
- `middleware.ts` 신규 생성
- `"use cache"` 안에서 `cookies()`, `headers()` 또는 `@/lib/supabase/server` 사용
- 상태나 이벤트가 없는 컴포넌트에 `"use client"` 추가
- 클라이언트 컴포넌트에서 `@/lib/supabase/server` import
- `NEXT_PUBLIC_` 접두사가 붙은 환경변수에 비밀값 저장

```tsx
// ❌ 금지: 불필요한 'use client'
"use client";

export function SimpleTitle({ title }: { title: string }) {
  return <h1>{title}</h1>;
}
```

## 코드 품질 체크리스트

개발 완료 후 다음 명령어를 실행하세요. 커밋할 때는 Husky가 바뀐 파일의 린트와 포맷, 전체 타입 검사를 자동으로 실행합니다.

```bash
# 🚀 필수: 타입 + 린트 + 포맷 한 번에 검사
npm run check

# 포맷 자동 수정
npm run format

# 🚀 필수: 빌드 테스트 (캐싱 / Suspense 오류도 여기서 확인됨)
npm run build
```

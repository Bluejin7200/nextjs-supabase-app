# nextjs-supabase-app

Next.js 16과 Supabase로 만드는 웹 애플리케이션 실습 프로젝트입니다.

현재는 이메일 인증과 개발 환경 구성까지 마친 상태이며, 서비스 기능은 이 위에 추가할 예정입니다.

## 주요 기능

- 이메일 회원가입, 로그인, 로그아웃
- 비밀번호 재설정
- 로그인한 사용자만 볼 수 있는 페이지
- 라이트, 다크, 시스템 테마 전환

## 기술 스택

| 분류       | 기술                                       |
| ---------- | ------------------------------------------ |
| 프레임워크 | Next.js 16 (App Router), React 19          |
| 언어       | TypeScript 5                               |
| 백엔드     | Supabase (Auth, PostgreSQL)                |
| 스타일     | Tailwind CSS 3, shadcn/ui, next-themes     |
| 코드 품질  | ESLint 9, Prettier 3, Husky 9, lint-staged |

## 시작하기

### 준비물

- Node.js 22.22.1 이상
- [Supabase](https://supabase.com/dashboard) 프로젝트

### 1. 설치

```bash
git clone https://github.com/Bluejin7200/nextjs-supabase-app.git
cd nextjs-supabase-app
npm install
```

### 2. 환경변수 설정

```bash
cp .env.example .env.local
```

`.env.local`에 Supabase 프로젝트의 값을 입력합니다. 값은 Supabase 대시보드의 **Connect** 화면이나 API 설정에서 확인할 수 있습니다.

| 변수                                   | 설명                                 |
| -------------------------------------- | ------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`             | 프로젝트 URL                         |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable 키 (기존 anon 키도 가능) |

### 3. Supabase 인증 메일 설정

회원가입 확인과 비밀번호 재설정 메일의 링크는 `/auth/confirm`에서 처리합니다. Supabase 대시보드의 **Authentication** 메뉴에서 다음을 설정합니다.

1. **URL Configuration**의 Site URL을 `http://localhost:3000`으로 지정
2. **Email Templates**의 링크 주소를 다음과 같이 변경

**Confirm signup**

```text
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/protected
```

**Reset password**

```text
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/auth/update-password
```

### 4. 실행

```bash
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000)을 엽니다.

## 페이지

| 경로                    | 설명             | 로그인           |
| ----------------------- | ---------------- | ---------------- |
| `/`                     | 홈               | 불필요           |
| `/auth/sign-up`         | 회원가입         | 불필요           |
| `/auth/login`           | 로그인           | 불필요           |
| `/auth/forgot-password` | 재설정 메일 요청 | 불필요           |
| `/auth/update-password` | 새 비밀번호 입력 | 메일 링크로 접속 |
| `/protected`            | 내 페이지        | 필요             |

`proxy.ts`가 요청마다 로그인 상태를 확인하며, 로그인하지 않은 사용자가 `/`와 `/auth/*` 외의 페이지에 접근하면 로그인 페이지로 이동시킵니다.

## 폴더 구조

```text
├── app/                 # 페이지와 레이아웃
│   ├── auth/            # 회원가입, 로그인, 비밀번호 재설정
│   └── protected/       # 로그인이 필요한 페이지
├── components/          # 공통 컴포넌트와 인증 폼
│   └── ui/              # shadcn/ui 기본 컴포넌트
├── lib/
│   ├── supabase/        # 브라우저, 서버, 프록시용 Supabase 클라이언트
│   └── types/           # Supabase 자동 생성 타입
├── docs/guides/         # 개발 가이드
├── .claude/             # Claude Code 에이전트와 명령어
└── proxy.ts             # 세션 갱신과 접근 제어
```

## 명령어

| 명령어           | 설명                  |
| ---------------- | --------------------- |
| `npm run dev`    | 개발 서버 실행        |
| `npm run build`  | 프로덕션 빌드         |
| `npm run start`  | 빌드 결과 실행        |
| `npm run check`  | 타입, 린트, 포맷 검사 |
| `npm run format` | 코드 포맷 자동 수정   |

커밋할 때 Husky가 변경된 파일의 린트와 포맷, 프로젝트 전체의 타입을 자동으로 검사합니다.

## 개발 가이드

- [Next.js 16](docs/guides/nextjs-16.md)
- [프로젝트 구조](docs/guides/project-structure.md)
- [컴포넌트 패턴](docs/guides/component-patterns.md)
- [폼 처리](docs/guides/forms-react-hook-form.md)
- [스타일링](docs/guides/styling-guide.md)

## 참고

[Next.js + Supabase 스타터 템플릿](https://github.com/vercel/next.js/tree/canary/examples/with-supabase)을 바탕으로 만들었습니다.

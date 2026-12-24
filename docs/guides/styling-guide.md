# 스타일링 가이드

이 문서는 Tailwind CSS v3 + shadcn/ui를 활용한 스타일링 규칙과 모범 사례를 제공합니다.

## 🎨 기술 스택 개요

### 핵심 스타일링 도구

- **Tailwind CSS v3.4**: 유틸리티 기반 CSS 프레임워크 (`tailwind.config.ts`에서 설정)
- **shadcn/ui**: Radix UI 기반 컴포넌트 라이브러리 (new-york style)
- **next-themes**: 다크모드 지원 (`class` 방식)
- **tailwindcss-animate**: 애니메이션 플러그인
- **CSS Variables**: 동적 테마 시스템 (`app/globals.css`)

## 🚀 Tailwind CSS v3 사용 규칙

### v4 문법 사용 금지

검색 결과나 최신 예제에는 v4 문법이 많습니다. 이 프로젝트에서는 동작하지 않으므로 v3 방식으로 바꿔 사용하세요.

| ❌ v4 문법                 | ✅ 이 프로젝트 (v3)                                                |
| -------------------------- | ------------------------------------------------------------------ |
| `@import "tailwindcss"`    | `@tailwind base; @tailwind components; @tailwind utilities;`       |
| `@theme { ... }`           | `tailwind.config.ts`의 `theme.extend`                              |
| `@import "tw-animate-css"` | `tailwind.config.ts`의 `plugins: [tailwindcssAnimate]` |
| `shadow-xs`, `rounded-xs`  | `shadow-sm`, `rounded-sm`                                          |
| `outline-hidden`           | `outline-none`                                                     |
| `bg-(--my-color)`          | `bg-[var(--my-color)]`                                             |
| `field-sizing-content`     | 없음 (`min-h-*`로 대체)                                            |

### 기본 원칙

```tsx
// ✅ 올바른 Tailwind 클래스 사용
<div className="flex items-center justify-between rounded-lg bg-background p-4 shadow-md">
  <h2 className="text-lg font-semibold text-foreground">제목</h2>
  <Button variant="outline" size="sm">버튼</Button>
</div>

// ❌ 인라인 스타일 사용 금지
<div style={{ display: 'flex', padding: '16px' }}>
  <h2 style={{ fontSize: '18px' }}>제목</h2>
</div>
```

### 클래스 작성 순서

Prettier의 Tailwind 플러그인이 `className`, `cn()`, `cva()` 안의 순서를 자동으로 정렬합니다. `cn()`에서 여러 줄로 나눌 때는 다음 기준으로 묶으세요:

```tsx
<div className={cn(
  // 1. 레이아웃 (display, position)
  "flex absolute",

  // 2. 크기 (width, height, padding, margin)
  "w-full h-auto p-4 m-2",

  // 3. 타이포그래피 (font, text)
  "text-lg font-medium text-center",

  // 4. 배경 및 테두리
  "bg-background border border-border rounded-md",

  // 5. 효과 (shadow, opacity, transform)
  "shadow-lg opacity-90 hover:scale-105",

  // 6. 상호작용 (hover, focus, active)
  "hover:bg-accent focus:ring-2 active:scale-95",

  // 조건부 클래스
  isActive && "bg-primary text-primary-foreground",
  className
)}>
```

### 반응형 디자인

```tsx
// ✅ 모바일 우선 접근법
<div className={cn(
  // 기본 (모바일)
  "flex flex-col space-y-4 p-4",

  // 태블릿 (768px+)
  "md:flex-row md:space-y-0 md:space-x-6 md:p-6",

  // 데스크톱 (1024px+)
  "lg:max-w-6xl lg:mx-auto lg:p-8",

  // 대형 화면 (1280px+)
  "xl:max-w-7xl"
)}>

// ❌ 데스크톱 우선 접근법 지양
<div className="hidden lg:block md:hidden">
```

### 커스텀 클래스 최소화

```tsx
// ✅ Tailwind 유틸리티 클래스 우선 사용
<button className="rounded-md bg-primary px-4 py-2 text-primary-foreground hover:bg-primary/90">

// ❌ 커스텀 CSS 클래스 지양
<button className="custom-button">
```

## 🎭 shadcn/ui 컴포넌트 활용

### 기본 사용법

```tsx
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// ✅ shadcn/ui 컴포넌트 활용
export function UserCard({ user }: { user: { name: string } }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{user.name}</CardTitle>
      </CardHeader>
      <CardContent>
        <Button variant="outline">프로필 보기</Button>
      </CardContent>
    </Card>
  );
}
```

### 컴포넌트 변형 (Variants)

```tsx
// Button 컴포넌트 변형
<Button variant="default">기본 버튼</Button>
<Button variant="destructive">삭제 버튼</Button>
<Button variant="outline">아웃라인 버튼</Button>
<Button variant="secondary">보조 버튼</Button>
<Button variant="ghost">고스트 버튼</Button>
<Button variant="link">링크 버튼</Button>

// 크기 변형
<Button size="default">기본 크기</Button>
<Button size="sm">작은 크기</Button>
<Button size="lg">큰 크기</Button>
<Button size="icon">아이콘만</Button>
```

### 컴포넌트 커스터마이징

```tsx
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ✅ 기존 컴포넌트 확장
export function CustomButton({ className, ...props }: ButtonProps) {
  return (
    <Button
      className={cn(
        "transition-all duration-200",
        "hover:-translate-y-0.5 hover:shadow-lg",
        className,
      )}
      {...props}
    />
  );
}

// ❌ 처음부터 새로 만들기
export function MyButton(props: React.ComponentProps<"button">) {
  return (
    <button
      className="bg-blue-500... px-4 py-2" // 긴 클래스 나열
      {...props}
    />
  );
}
```

### 새 shadcn/ui 컴포넌트 추가

```bash
# 컴포넌트 추가
npx shadcn@latest add dialog
npx shadcn@latest add select textarea
```

- 이미 있는 컴포넌트: `badge`, `button`, `card`, `checkbox`, `dropdown-menu`, `input`, `label`
- 기존 파일을 덮어쓸지 물으면 `N`을 선택하세요. 직접 수정한 내용이 사라질 수 있습니다.

> ⚠️ **`components.json`의 `"config": "tailwind.config.ts"`를 비우지 마세요.** 비어 있으면 CLI가 Tailwind v4 프로젝트로 판단해 `shadow-xs`, `field-sizing-content` 같은 v4 전용 클래스를 생성하고, `cn`도 `@/lib/utils`가 아닌 별도 `cn` 패키지에서 가져옵니다.

## 🌓 다크모드 구현

### next-themes 활용

별도 프로바이더 파일 없이 `app/layout.tsx`에서 `ThemeProvider`를 직접 사용합니다.

```tsx
// app/layout.tsx (현재 코드 일부)
<html lang="ko" suppressHydrationWarning>
  <body className={`${geistSans.className} antialiased`}>
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  </body>
</html>
```

### 테마 전환 컴포넌트

이미 있는 `ThemeSwitcher`(라이트 / 다크 / 시스템)를 사용하세요. 새로 만들지 않습니다.

```tsx
import { ThemeSwitcher } from "@/components/theme-switcher";

export function Footer() {
  return (
    <footer className="flex items-center justify-center border-t py-8">
      <ThemeSwitcher />
    </footer>
  );
}
```

`useTheme()`의 값은 서버에서 알 수 없습니다. 직접 사용할 때는 `ThemeSwitcher`처럼 마운트된 뒤에 렌더링해야 hydration 오류가 나지 않습니다.

### 다크모드 대응 스타일링

```tsx
// ✅ 시맨틱 색상 변수 사용
<div className="bg-background text-foreground">
  <h1 className="text-primary">제목</h1>
  <p className="text-muted-foreground">설명</p>
</div>

// ❌ 하드코딩된 색상 사용
<div className="bg-white text-black dark:bg-black dark:text-white">
  <h1 className="text-blue-600 dark:text-blue-400">제목</h1>
</div>
```

## 🎨 색상 시스템

### CSS 변수 기반 색상

`app/globals.css`에 정의된 색상 변수입니다. (neutral 기반, 라이트 모드 기준)

```css
:root {
  --background: 0 0% 100%;
  --foreground: 0 0% 3.9%;
  --card: 0 0% 100%;
  --card-foreground: 0 0% 3.9%;
  --popover: 0 0% 100%;
  --popover-foreground: 0 0% 3.9%;
  --primary: 0 0% 9%;
  --primary-foreground: 0 0% 98%;
  --secondary: 0 0% 96.1%;
  --secondary-foreground: 0 0% 9%;
  --muted: 0 0% 96.1%;
  --muted-foreground: 0 0% 45.1%;
  --accent: 0 0% 96.1%;
  --accent-foreground: 0 0% 9%;
  --destructive: 0 84.2% 60.2%;
  --destructive-foreground: 0 0% 98%;
  --border: 0 0% 89.8%;
  --input: 0 0% 89.8%;
  --ring: 0 0% 3.9%;
  --chart-1: 12 76% 61%;
  --chart-2: 173 58% 39%;
  --chart-3: 197 37% 24%;
  --chart-4: 43 74% 66%;
  --chart-5: 27 87% 67%;
  --radius: 0.5rem;
}
```

- 값은 `hsl()` 없이 HSL 숫자만 적습니다. `tailwind.config.ts`에서 `hsl(var(--primary))` 형태로 감싸 클래스에 연결합니다.
- 색상을 추가할 때는 `:root`와 `.dark`에 변수를 넣고, `tailwind.config.ts`의 `colors`에도 등록해야 합니다.

### 색상 사용 예시

```tsx
// ✅ 시맨틱 색상 클래스 사용
<div className="bg-background border-border">
  <h1 className="text-foreground">메인 텍스트</h1>
  <p className="text-muted-foreground">보조 텍스트</p>
  <Button>버튼</Button>
</div>

// ❌ 직접 색상 지정
<div className="bg-white border-gray-200">
  <h1 className="text-gray-900">메인 텍스트</h1>
  <p className="text-gray-600">보조 텍스트</p>
</div>
```

## ✨ 애니메이션 가이드

### tailwindcss-animate 활용

`tailwind.config.ts`에 플러그인으로 등록되어 있어 import 없이 사용합니다.

```tsx
// ✅ 등장 애니메이션
<div className="animate-in fade-in duration-300">페이드 인</div>
<div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
  아래에서 올라오며 등장
</div>

// ✅ Tailwind 기본 애니메이션
<div className="animate-bounce">바운스</div>

// ✅ Tailwind transition 활용
<button className="transition-all duration-200 hover:scale-105 hover:shadow-lg">
  호버 효과
</button>

// ✅ 복합 애니메이션
<div className="transform transition-transform duration-300 hover:scale-110 hover:rotate-3">
  복합 효과
</div>
```

### 성능 고려사항

```tsx
// ✅ layout을 다시 계산하지 않는 transform / opacity 위주로 애니메이션
<div className="transition-transform hover:scale-105">

// ✅ will-change는 실제로 끊김이 있을 때만, 필요한 순간에만 적용
<div className="hover:will-change-transform transition-transform hover:scale-105">

// ✅ 움직임 줄이기 설정 존중
<div className="animate-bounce motion-reduce:animate-none">
```

## 📱 반응형 디자인 패턴

### 컨테이너 패턴

```tsx
// ✅ 반응형 컨테이너
<div className="container mx-auto px-4 sm:px-6 lg:px-8">
  <div className="max-w-7xl mx-auto">
    {/* 컨텐츠 */}
  </div>
</div>

// ✅ 그리드 레이아웃
<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
  {items.map(item => (
    <Card key={item.id}>...</Card>
  ))}
</div>
```

### 네비게이션 패턴

```tsx
// ✅ 반응형 네비게이션
<nav className="flex items-center justify-between p-4">
  <div className="flex items-center space-x-4">
    <Logo />
    <div className="hidden md:flex md:space-x-6">
      <NavLink href="/about">소개</NavLink>
      <NavLink href="/contact">연락처</NavLink>
    </div>
  </div>

  {/* 모바일 메뉴 */}
  <div className="md:hidden">
    <MobileMenu />
  </div>
</nav>
```

## 🛠️ 유틸리티 함수

### cn() 헬퍼 함수

```tsx
import { cn } from "@/lib/utils";

// ✅ cn() 함수로 클래스 조합
<div className={cn(
  "base-classes",
  condition && "conditional-classes",
  variant === 'primary' && "primary-classes",
  className // props에서 받은 추가 클래스
)}>

// ❌ 수동 문자열 조합
<div className={`base-classes ${condition ? 'conditional-classes' : ''} ${className || ''}`}>
```

### 조건부 스타일링

```tsx
// ✅ 조건부 클래스 적용
<Button
  className={cn(
    "base-button-styles",
    isLoading && "opacity-50 cursor-not-allowed",
    variant === 'destructive' && "bg-destructive text-destructive-foreground",
    size === 'sm' && "px-2 py-1 text-sm"
  )}
  disabled={isLoading}
>

// ❌ 복잡한 삼항 연산자
<Button
  className={
    isLoading
      ? "opacity-50 cursor-not-allowed"
      : variant === 'destructive'
        ? "bg-red-500 text-white"
        : "bg-blue-500 text-white"
  }
>
```

## 🚫 금지사항

### ❌ 피해야 할 패턴

```tsx
// 인라인 스타일 사용
<div style={{ backgroundColor: 'red' }}>

// 긴 클래스명 하드코딩
<div className="w-full h-screen flex items-center justify-center bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 text-white font-bold text-2xl shadow-2xl rounded-lg border-4 border-white">

// 중복된 스타일 정의
<div className="p-4 padding-4 pt-4 pb-4 pl-4 pr-4">

// !important 남용
<div className="!text-red-500 !bg-blue-500">

// Tailwind와 CSS 모듈 혼재
<div className={`${styles.customClass} flex items-center`}>
```

### ❌ 잘못된 색상 사용

```tsx
// 하드코딩된 색상
<div className="bg-gray-100 text-gray-900">

// 다크모드 미고려
<div className="bg-white text-black">

// 접근성 미고려
<button className="bg-red-200 text-red-300">저대비 버튼</button>
```

## ✅ 스타일링 체크리스트

새 컴포넌트 작성 시 확인사항:

### 기본 사항

- [ ] Tailwind CSS v3 유틸리티 클래스 우선 사용 (v4 문법 없음)
- [ ] cn() 함수로 클래스 조합
- [ ] 시맨틱 색상 변수 사용
- [ ] 반응형 디자인 적용

### 다크모드

- [ ] 다크모드 대응 색상 사용
- [ ] 하드코딩된 색상 없음
- [ ] 테마 전환 시 깨짐 없음

### 성능

- [ ] 불필요한 애니메이션 없음
- [ ] will-change 적절히 사용
- [ ] 인라인 스타일 없음

### 접근성

- [ ] 충분한 색상 대비
- [ ] 포커스 상태 스타일링
- [ ] 스크린 리더 고려

### 유지보수

- [ ] 일관된 클래스 순서
- [ ] 재사용 가능한 컴포넌트 활용
- [ ] 의미있는 클래스 조합

이 가이드를 따라 일관성 있고 아름다운 UI를 구현해보세요!

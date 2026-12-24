# 컴포넌트 패턴 가이드

이 문서는 이 프로젝트(Next.js 16 + React 19)에서 효율적이고 재사용 가능한 컴포넌트 작성 패턴을 제공합니다.

> 예제에 나오는 `Avatar`, `Spinner`, `getUsers()` 등은 설명용입니다. 현재 `components/ui/`에는 `badge`, `button`, `card`, `checkbox`, `dropdown-menu`, `input`, `label`만 있습니다. 필요한 shadcn 컴포넌트는 `npx shadcn@latest add avatar`처럼 추가하세요. ([주의사항](./styling-guide.md))

## 🧩 기본 설계 원칙

### 1. 단일 책임 원칙 (Single Responsibility)

```tsx
// ✅ 각 컴포넌트가 하나의 명확한 책임
const avatarSizes = { sm: "h-8 w-8", md: "h-10 w-10" };

interface UserAvatarProps {
  user: { name: string; avatar: string };
  size?: keyof typeof avatarSizes;
}

export function UserAvatar({ user, size = "md" }: UserAvatarProps) {
  return (
    <Avatar className={avatarSizes[size]}>
      <AvatarImage src={user.avatar} alt={user.name} />
      <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
    </Avatar>
  );
}

export function UserStatus({ isOnline }: { isOnline: boolean }) {
  return (
    <div
      className={cn(
        "h-3 w-3 rounded-full",
        isOnline ? "bg-green-500" : "bg-muted-foreground",
      )}
    />
  );
}

// ❌ 여러 책임이 섞인 컴포넌트
export function UserCard({ user }: { user: User }) {
  // 아바타 + 상태 + 프로필 + 액션 버튼 + 통계... (너무 많은 책임)
}
```

### 2. 컴포지션 우선 (Composition over Inheritance)

```tsx
// ✅ 컴포지션 패턴
// Card는 이미 components/ui/card.tsx에 있으므로 새로 만들지 않고 조합해서 사용
<Card>
  <CardHeader>
    <CardTitle>제목</CardTitle>
    <CardDescription>설명</CardDescription>
  </CardHeader>
  <CardContent>내용</CardContent>
</Card>;

// ❌ 상속 패턴 (리액트에는 부적합)
class BaseCard extends Component {}
class UserCard extends BaseCard {}
```

## 🔄 Server vs Client Components

### Server Components (기본값)

`cacheComponents: true`이므로 페이지 최상단에서 데이터를 `await`하지 않고, `<Suspense>` 안쪽 컴포넌트에서 조회합니다.

```tsx
// app/users/page.tsx
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

export default function UserListPage() {
  return (
    <div>
      {/* 정적 영역은 즉시 표시 */}
      <h1>사용자 목록</h1>
      <Suspense fallback={<p>불러오는 중...</p>}>
        <UserList />
      </Suspense>
    </div>
  );
}

// ✅ 데이터가 필요한 컴포넌트가 직접 조회
async function UserList() {
  const supabase = await createClient();
  const { data: users, error } = await supabase
    .from("profiles")
    .select("id, name");

  if (error) throw error;

  return (
    <ul className="grid gap-4">
      {users.map((user) => (
        <li key={user.id}>{user.name}</li>
      ))}
    </ul>
  );
}
```

캐싱이 필요한 공개 데이터는 [Next.js 가이드](./nextjs-16.md)의 `"use cache"` 패턴을 참고하세요.

### Client Components ('use client' 필요)

```tsx
// components/profile-form.tsx
"use client";

import { useActionState } from "react";
import { updateProfileAction } from "@/app/actions/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// ✅ React 19 useActionState 활용
export function ProfileForm() {
  const [state, formAction, isPending] = useActionState(updateProfileAction, {
    success: false,
    message: "",
  });

  return (
    <form action={formAction} className="space-y-4">
      <Input name="name" aria-label="이름" required />
      <Button type="submit" disabled={isPending}>
        {isPending ? "저장 중..." : "저장"}
      </Button>
      {state.message && <p>{state.message}</p>}
    </form>
  );
}
```

```typescript
// app/actions/profile.ts
"use server";

import { createClient } from "@/lib/supabase/server";

type ActionState = { success: boolean; message: string };

export async function updateProfileAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  // Server Action은 외부에서 직접 호출될 수 있으므로 항상 인증 확인
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    return { success: false, message: "로그인이 필요합니다" };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ name: String(formData.get("name") ?? "") })
    .eq("id", data.claims.sub);

  return error
    ? { success: false, message: "저장하지 못했습니다" }
    : { success: true, message: "저장되었습니다" };
}
```

### Server-Client 경계 설정

```tsx
// app/products/[id]/page.tsx
import { Suspense } from "react";
import { LikeButton } from "@/components/like-button";
import { getProduct } from "@/lib/data/products";

type PageParams = { params: Promise<{ id: string }> };

export default function ProductPage({ params }: PageParams) {
  return (
    <Suspense fallback={<p>불러오는 중...</p>}>
      <ProductDetail params={params} />
    </Suspense>
  );
}

async function ProductDetail({ params }: PageParams) {
  const { id } = await params; // params는 Promise
  const product = await getProduct(id);

  return (
    <div>
      {/* 서버 컴포넌트 영역 */}
      <h1>{product.name}</h1>

      {/* 클라이언트 컴포넌트 영역 */}
      <LikeButton productId={product.id} />
    </div>
  );
}
```

```tsx
// components/like-button.tsx (클라이언트 컴포넌트는 별도 파일로 분리)
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function LikeButton({ productId }: { productId: string }) {
  const [liked, setLiked] = useState(false);

  return (
    <Button
      variant="outline"
      data-product-id={productId}
      aria-pressed={liked}
      onClick={() => setLiked((prev) => !prev)}
    >
      {liked ? "좋아요 취소" : "좋아요"}
    </Button>
  );
}
```

## 🎯 Props 설계 패턴

`tsconfig.json`이 `strict`이므로 props에는 항상 타입을 지정합니다. `any`는 사용하지 않습니다.

### 1. Props Interface 정의

```tsx
// ✅ 명확한 Props 타입 정의
// components/ui/button.tsx의 Button을 확장 (원본 파일은 수정하지 않음)
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

interface LoadingButtonProps extends Omit<ButtonProps, "asChild"> {
  loading?: boolean;
}

export function LoadingButton({
  children,
  disabled,
  loading = false,
  ...props
}: LoadingButtonProps) {
  return (
    <Button disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}
```

### 2. Polymorphic Components

```tsx
import { cn } from "@/lib/utils";

// ✅ 다형성 컴포넌트 (as prop 패턴)
// shadcn Button은 as 대신 asChild를 사용: <Button asChild><Link href="/">홈</Link></Button>
const textVariants = {
  body: 'text-base',
  caption: 'text-sm text-muted-foreground',
  subtitle: 'text-xl font-semibold',
}

interface TextProps<T extends React.ElementType = 'p'> {
  as?: T
  children: React.ReactNode
  variant?: 'body' | 'caption' | 'subtitle'
  className?: string
}

export function Text<T extends React.ElementType = 'p'>({
  as,
  children,
  variant = 'body',
  className,
  ...props
}: TextProps<T> &
  Omit<React.ComponentPropsWithoutRef<T>, keyof TextProps<T>>) {
  const Component: React.ElementType = as ?? 'p'

  return (
    <Component
      className={cn(textVariants[variant], className)}
      {...props}
    >
      {children}
    </Component>
  )
}

// 사용법
<Text>기본 단락</Text>
<Text as="h1" variant="subtitle">제목</Text>
<Text as="span" variant="caption">캡션</Text>
```

### 3. Render Props 패턴

페이지의 데이터는 Server Component에서 조회하는 것이 기본입니다. 이 패턴은 클라이언트에서만 조회해야 할 때 사용하세요.

```tsx
"use client";

import { useEffect, useState } from "react";

// ✅ Render Props 패턴
interface DataFetcherProps<T> {
  url: string;
  children: (
    data: T | null,
    loading: boolean,
    error: Error | null,
  ) => React.ReactNode;
}

export function DataFetcher<T>({ url, children }: DataFetcherProps<T>) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error("데이터를 불러오지 못했습니다");
        return res.json() as Promise<T>;
      })
      .then(setData)
      .catch((err: Error) => setError(err))
      .finally(() => setLoading(false));
  }, [url]);

  return children(data, loading, error);
}

// 사용법
<DataFetcher<User[]> url="/api/users">
  {(users, loading, error) => {
    if (loading) return <Spinner />;
    if (error) return <ErrorMessage error={error} />;
    return <UserList users={users || []} />;
  }}
</DataFetcher>;
```

## 🔄 재사용성 패턴

### 1. 컴포넌트 변형 (Variants)

```tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// ✅ CVA로 변형 정의
const panelVariants = cva(
  "rounded-lg border bg-card text-card-foreground shadow-sm",
  {
    variants: {
      variant: {
        default: "border-border",
        outline: "border-2",
        ghost: "border-transparent shadow-none",
      },
      size: {
        sm: "p-4",
        md: "p-6",
        lg: "p-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  },
);

interface PanelProps
  extends
    React.ComponentPropsWithoutRef<"div">,
    VariantProps<typeof panelVariants> {}

export function Panel({
  variant,
  size,
  className,
  children,
  ...props
}: PanelProps) {
  return (
    <div className={cn(panelVariants({ variant, size }), className)} {...props}>
      {children}
    </div>
  );
}
```

### 2. 컴파운드 컴포넌트 패턴

```tsx
// 패턴 설명용 예제. 실제 아코디언은 npx shadcn@latest add accordion 사용
"use client";

import { createContext, useContext, useState } from "react";

// ✅ 컴파운드 컴포넌트 패턴
interface AccordionContextType {
  openItems: Set<string>;
  toggle: (value: string) => void;
}

const AccordionContext = createContext<AccordionContextType | null>(null);

function useAccordion() {
  const context = useContext(AccordionContext);
  if (!context) {
    throw new Error("Accordion 안에서 사용해야 합니다");
  }
  return context;
}

interface AccordionProps {
  children: React.ReactNode;
  type?: "single" | "multiple";
}

interface AccordionPartProps {
  children: React.ReactNode;
  value: string;
}

export function Accordion({ children, type = "single" }: AccordionProps) {
  const [openItems, setOpenItems] = useState<Set<string>>(new Set());

  const toggle = (value: string) => {
    setOpenItems((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(value)) {
        newSet.delete(value);
      } else {
        if (type === "single") {
          newSet.clear();
        }
        newSet.add(value);
      }
      return newSet;
    });
  };

  return (
    <AccordionContext.Provider value={{ openItems, toggle }}>
      <div className="accordion">{children}</div>
    </AccordionContext.Provider>
  );
}

export function AccordionItem({ value, children }: AccordionPartProps) {
  return <div data-value={value}>{children}</div>;
}

export function AccordionTrigger({ children, value }: AccordionPartProps) {
  const { toggle } = useAccordion();
  return (
    <button onClick={() => toggle(value)} className="accordion-trigger">
      {children}
    </button>
  );
}

export function AccordionContent({ children, value }: AccordionPartProps) {
  const { openItems } = useAccordion();
  const isOpen = openItems.has(value);

  return isOpen ? <div className="accordion-content">{children}</div> : null;
}

// 사용법
<Accordion type="multiple">
  <AccordionItem value="item-1">
    <AccordionTrigger value="item-1">질문 1</AccordionTrigger>
    <AccordionContent value="item-1">답변 1</AccordionContent>
  </AccordionItem>
</Accordion>;
```

## ⚡ 성능 최적화 패턴

### 1. 메모이제이션

React Compiler는 켜져 있지 않습니다. 메모이제이션은 자동으로 적용되지 않으며, 실제로 느린 부분에만 직접 사용합니다.

```tsx
import { memo, useMemo, useCallback } from "react";

// ✅ React.memo로 불필요한 리렌더링 방지
export const ExpensiveComponent = memo(function ExpensiveComponent({
  data,
  onUpdate,
}: {
  data: ComplexData[];
  onUpdate: (id: string) => void;
}) {
  // 복잡한 계산을 메모이제이션
  const processedData = useMemo(() => {
    return data.map((item) => ({
      ...item,
      calculated: expensiveCalculation(item),
    }));
  }, [data]);

  // 콜백 함수 메모이제이션
  const handleUpdate = useCallback(
    (id: string) => {
      onUpdate(id);
    },
    [onUpdate],
  );

  return (
    <div>
      {processedData.map((item) => (
        <ExpensiveItem key={item.id} item={item} onUpdate={handleUpdate} />
      ))}
    </div>
  );
});
```

### 2. 지연 로딩 (Lazy Loading)

```tsx
"use client";

import { lazy, Suspense } from "react";

// ✅ 동적 import로 코드 분할 (클라이언트 컴포넌트에서 사용, default export 필요)
const HeavyComponent = lazy(() => import("./heavy-component"));
const Chart = lazy(() => import("@/components/chart"));

export function Dashboard() {
  return (
    <div>
      <h1>대시보드</h1>

      <Suspense fallback={<div>차트 로딩 중...</div>}>
        <Chart />
      </Suspense>

      <Suspense fallback={<div>컴포넌트 로딩 중...</div>}>
        <HeavyComponent />
      </Suspense>
    </div>
  );
}
```

### 3. 가상화 (Virtualization)

`react-window`는 설치되어 있지 않습니다. 필요할 때 `npm install react-window`로 추가하며, 아래는 v2 API 기준입니다. (v1의 `FixedSizeList`는 제거됨)

```tsx
"use client";

import { List, type RowComponentProps } from "react-window";

type RowProps = { items: string[] };

function Row({ index, style, items }: RowComponentProps<RowProps>) {
  return <div style={style}>{items[index]}</div>;
}

// ✅ 큰 리스트 가상화
export function VirtualizedList({ items }: { items: string[] }) {
  return (
    <List
      className="h-96"
      rowComponent={Row}
      rowCount={items.length}
      rowHeight={40}
      rowProps={{ items }}
    />
  );
}
```

## 🛡️ 타입 안전성 패턴

### 1. 제네릭 컴포넌트

```tsx
// ✅ 타입 안전한 제네릭 컴포넌트
// 네이티브 select 기반이라 추가 설치가 필요 없음
interface SelectProps<T> {
  options: T[];
  value?: T;
  onChange: (value: T) => void;
  getLabel: (option: T) => string;
  getValue: (option: T) => string;
  className?: string;
}

export function Select<T>({
  options,
  value,
  onChange,
  getLabel,
  getValue,
  className,
}: SelectProps<T>) {
  return (
    <select
      value={value ? getValue(value) : ""}
      onChange={(e) => {
        const selectedValue = options.find(
          (option) => getValue(option) === e.target.value,
        );
        if (selectedValue) onChange(selectedValue);
      }}
      className={className}
    >
      {options.map((option) => (
        <option key={getValue(option)} value={getValue(option)}>
          {getLabel(option)}
        </option>
      ))}
    </select>
  );
}

// 사용법 (완전한 타입 추론)
<Select<User>
  options={users}
  value={selectedUser}
  onChange={setSelectedUser}
  getLabel={(user) => user.name}
  getValue={(user) => user.id}
/>;
```

### 2. 조건부 타입 (구별된 유니온)

```tsx
import Link from "next/link";
import { Button } from "@/components/ui/button";

// ✅ href와 onClick 중 정확히 하나만 받도록 강제
type ActionButtonProps = { children: React.ReactNode } & (
  { href: string; onClick?: never } | { href?: never; onClick: () => void }
);

export function ActionButton({ children, href, onClick }: ActionButtonProps) {
  if (href !== undefined) {
    return (
      <Button asChild>
        <Link href={href}>{children}</Link>
      </Button>
    );
  }

  return <Button onClick={onClick}>{children}</Button>;
}
```

## 🎨 고급 패턴

### 1. Hook 기반 상태 관리

커스텀 훅은 `hooks/` 폴더에 둡니다.

```tsx
"use client";

import { useCallback, useState } from "react";

export function useToggle(initialValue = false) {
  const [value, setValue] = useState(initialValue);

  const toggle = useCallback(() => setValue((prev) => !prev), []);
  const setTrue = useCallback(() => setValue(true), []);
  const setFalse = useCallback(() => setValue(false), []);

  return { value, toggle, setTrue, setFalse, setValue };
}

// 컴포넌트에서 사용
export function Collapsible({ children }: { children: React.ReactNode }) {
  const { value: isOpen, toggle } = useToggle();

  return (
    <div>
      <button onClick={toggle}>{isOpen ? "접기" : "펼치기"}</button>
      {isOpen && children}
    </div>
  );
}
```

### 2. Context + Reducer 패턴

여러 페이지가 공유하는 전역 상태는 Zustand 사용을 우선 검토하세요. (아직 설치되지 않음: `npm install zustand`) 아래 패턴은 특정 화면 안에서만 공유하는 상태에 적합합니다.

```tsx
"use client";

import { createContext, useContext, useReducer } from "react";

// ✅ 복잡한 상태 관리
interface CartItem {
  id: string;
  price: number;
  quantity: number;
}

function calculateTotal(items: CartItem[]) {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

interface CartState {
  items: CartItem[];
  total: number;
}

type CartAction =
  { type: "ADD_ITEM"; payload: CartItem } | { type: "CLEAR_CART" };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "ADD_ITEM":
      return {
        ...state,
        items: [...state.items, action.payload],
        total: calculateTotal([...state.items, action.payload]),
      };
    case "CLEAR_CART":
      return { items: [], total: 0 };
  }
}

const CartContext = createContext<{
  state: CartState;
  dispatch: React.Dispatch<CartAction>;
} | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { items: [], total: 0 });

  return (
    <CartContext.Provider value={{ state, dispatch }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within CartProvider");
  }
  return context;
}
```

## 🚫 안티패턴 및 금지사항

### ❌ 피해야 할 패턴

```tsx
// 너무 많은 props
function OverloadedComponent({
  prop1,
  prop2,
  prop3,
  prop4,
  prop5,
  prop6,
  prop7,
  prop8,
  prop9,
  prop10,
}: OverloadedProps) {
  // 너무 많은 책임
}

// 깊은 props drilling
function App() {
  const user = useUser();
  return <Level1 user={user} />;
}
function Level1({ user }: { user: User }) {
  return <Level2 user={user} />;
}
function Level2({ user }: { user: User }) {
  return <Level3 user={user} />;
}

// 거대한 컴포넌트
function GiantComponent() {
  // 500줄 이상의 JSX와 로직
  return <div>{/* 엄청난 양의 JSX */}</div>;
}

// 불필요한 래핑
function UnnecessaryWrapper({ children }: { children: React.ReactNode }) {
  return <div>{children}</div>; // 의미 없는 div
}

// 인라인 객체/함수 생성
function BadComponent() {
  return (
    <ExpensiveComponent
      config={{ option: "value" }} // 매 렌더링마다 새 객체
      onUpdate={() => {}} // 매 렌더링마다 새 함수
    />
  );
}
```

## ✅ 컴포넌트 작성 체크리스트

새 컴포넌트 작성 시 확인사항:

### 설계

- [ ] 단일 책임 원칙 준수
- [ ] 적절한 컴포지션 활용
- [ ] 재사용 가능성 고려

### 타입 안전성

- [ ] Props 인터페이스 정의 (`any` 금지)
- [ ] 제네릭 활용 (필요시)
- [ ] 조건부 타입 활용 (필요시)

### 성능

- [ ] 불필요한 리렌더링 방지
- [ ] 메모이제이션 적절히 활용
- [ ] 큰 리스트 가상화 고려

### Server/Client 분리

- [ ] Server Component 우선 고려
- [ ] 'use client' 최소화
- [ ] 적절한 경계 설정
- [ ] 요청 시점 데이터 조회를 `<Suspense>`로 감싸기

### 접근성

- [ ] 의미있는 HTML 태그 사용
- [ ] ARIA 속성 추가
- [ ] 키보드 네비게이션 지원

### 코드 품질

- [ ] `npm run lint`, `npx tsc --noEmit` 통과
- [ ] 300줄 이하 유지
- [ ] 명확한 네이밍

이 패턴들을 활용하여 유지보수하기 쉽고 확장 가능한 컴포넌트를 작성해보세요!

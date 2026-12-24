# React Hook Form + Zod + Server Actions 완전 가이드

이 문서는 이 프로젝트(Next.js 16 + Supabase)에서 React Hook Form + Zod + Server Actions로 폼을 처리하는 패턴을 제공합니다.

## 📌 현재 상태

- React Hook Form과 Zod는 **아직 설치되어 있지 않습니다.** 아래 설치 단계를 먼저 진행하세요.
- 기존 인증 폼(`components/login-form.tsx` 등)은 `useState`와 브라우저용 Supabase 클라이언트로 동작합니다. 새 폼부터 이 가이드를 적용하고, 기존 폼은 필요할 때 전환하세요.
- `components/ui/`에 `form`, `select`, `textarea`가 없으므로 추가해야 합니다.

## 🚀 기본 설정 및 셋업

### 패키지 설치

```bash
# 1. 필수 패키지
npm install react-hook-form @hookform/resolvers zod

# 2. shadcn/ui 폼 컴포넌트
#    button, label을 덮어쓸지 물으면 N 선택
npx shadcn@latest add form select textarea

# 3. 선택: 자동저장, 에러 바운더리 예제를 사용할 때만
npm install use-debounce react-error-boundary
```

예제는 Zod 4 기준입니다. `z.string().email()` 대신 `z.email()`, `error.flatten()` 대신 `z.flattenError(error)`를 사용합니다.

### 공통 타입

```typescript
// lib/types/forms.ts

// 서버 액션 반환 타입
export type ActionResult<T = unknown> = {
  success: boolean;
  message: string;
  data?: T;
  errors?: Record<string, string[] | undefined>;
};
```

## 🚀 필수 패턴: 기본 폼 아키텍처

### 스키마 정의 패턴

```typescript
// lib/schemas/auth.ts
import { z } from "zod";

// 🚀 재사용 가능한 기본 스키마 컴포넌트
export const emailSchema = z.email("올바른 이메일 형식이 아닙니다");

export const passwordSchema = z
  .string()
  .min(8, "비밀번호는 최소 8자 이상이어야 합니다")
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/,
    "비밀번호는 대문자, 소문자, 숫자, 특수문자를 포함해야 합니다",
  );

// 로그인 폼 스키마
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "비밀번호를 입력해주세요"),
});

// 회원가입 폼 스키마
export const registerSchema = z
  .object({
    name: z
      .string()
      .min(2, "이름은 최소 2자 이상이어야 합니다")
      .max(50, "이름은 최대 50자까지 입력 가능합니다"),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    terms: z.boolean().refine((val) => val === true, {
      message: "이용약관에 동의해주세요",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "비밀번호가 일치하지 않습니다",
    path: ["confirmPassword"],
  });

export type LoginFormData = z.infer<typeof loginSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;
```

### Server Actions 정의

인증은 Supabase Auth가 처리합니다. 비밀번호 해싱, 세션 생성, 중복 이메일 확인을 직접 구현하지 마세요.

```typescript
// app/actions/auth.ts
"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { loginSchema, registerSchema } from "@/lib/schemas/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types/forms";

// 🚀 로그인 액션
export async function loginAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  // 🚀 필수: 서버 사이드 스키마 검증
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "입력된 정보를 확인해주세요",
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    // 계정 존재 여부가 드러나지 않도록 동일한 메시지 사용
    return {
      success: false,
      message: "이메일 또는 비밀번호가 올바르지 않습니다",
    };
  }

  // redirect()는 예외를 던져 동작하므로 try/catch 안에서 호출하지 않음
  redirect("/protected");
}

// 🚀 회원가입 액션
export async function registerAction(
  _prevState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    terms: formData.get("terms") === "on",
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "입력된 정보를 확인해주세요",
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const { name, email, password } = parsed.data;
  const origin = (await headers()).get("origin");
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name },
      emailRedirectTo: `${origin}/protected`,
    },
  });

  if (error) {
    return { success: false, message: "회원가입을 완료하지 못했습니다" };
  }

  redirect("/auth/sign-up-success");
}
```

### 기본 폼 컴포넌트 패턴

기존 `components/login-form.tsx`를 전환할 때의 예시입니다.

```tsx
// components/login-form.tsx
"use client";

import { startTransition, useActionState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { loginAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { loginSchema, type LoginFormData } from "@/lib/schemas/auth";

export function LoginForm() {
  // 🔄 React 19: useActionState로 서버 액션 상태 관리
  const [state, formAction, isPending] = useActionState(loginAction, {
    success: false,
    message: "",
  });

  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  // 🚀 클라이언트 검증을 통과하면 서버 액션 호출
  const onSubmit = (data: LoginFormData) => {
    const formData = new FormData();
    formData.append("email", data.email);
    formData.append("password", data.password);

    // form의 action 속성이 아닌 곳에서 호출할 때는 startTransition 필요
    startTransition(() => formAction(formData));
  };

  // ✅ 서버 에러를 폼 필드 에러로 연동
  useEffect(() => {
    for (const field of ["email", "password"] as const) {
      const message = state.errors?.[field]?.[0];
      if (message) form.setError(field, { type: "server", message });
    }
  }, [state.errors, form]);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>이메일</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>비밀번호</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="current-password"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* 서버 메시지 표시 */}
        {state.message && (
          <p role="alert" className="text-sm text-destructive">
            {state.message}
          </p>
        )}

        <Button type="submit" disabled={isPending} className="w-full">
          {isPending && <Loader2 className="animate-spin" />}
          {isPending ? "로그인 중..." : "로그인"}
        </Button>
      </form>
    </Form>
  );
}
```

## ✅ 권장 사항: 고급 폼 패턴

### 다단계 폼 (Multi-step Form)

```tsx
// components/forms/multi-step-form.tsx
"use client";

import { useState } from "react";
import { useForm, useFormContext } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { submitProfileAction } from "@/app/actions/profile";

// 단계별 스키마 정의
const step1Schema = z.object({
  firstName: z.string().min(1, "이름을 입력해주세요"),
  lastName: z.string().min(1, "성을 입력해주세요"),
  email: z.email("올바른 이메일을 입력해주세요"),
});

const step2Schema = z.object({
  company: z.string().min(1, "회사명을 입력해주세요"),
  position: z.string().min(1, "직책을 입력해주세요"),
  experience: z.enum(["junior", "mid", "senior"]),
});

const step3Schema = z.object({
  skills: z.array(z.string()).min(1, "최소 1개의 스킬을 선택해주세요"),
  // 선택 입력: 빈 문자열 허용
  portfolio: z.union([z.literal(""), z.url("올바른 URL을 입력해주세요")]),
  bio: z.string().max(500, "최대 500자까지 입력 가능합니다"),
});

// 전체 스키마
const completeSchema = z.object({
  ...step1Schema.shape,
  ...step2Schema.shape,
  ...step3Schema.shape,
});
type CompleteFormData = z.infer<typeof completeSchema>;

// 단계별로 검증할 필드 목록
const steps: { title: string; fields: (keyof CompleteFormData)[] }[] = [
  { title: "기본 정보", fields: ["firstName", "lastName", "email"] },
  { title: "경력 정보", fields: ["company", "position", "experience"] },
  { title: "추가 정보", fields: ["skills", "portfolio", "bio"] },
];

export function MultiStepForm() {
  const [currentStep, setCurrentStep] = useState(0);
  const [message, setMessage] = useState("");

  // 폼은 하나만 만들고, 입력값은 단계가 바뀌어도 유지됨
  const form = useForm<CompleteFormData>({
    resolver: zodResolver(completeSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      company: "",
      position: "",
      experience: "junior",
      skills: [],
      portfolio: "",
      bio: "",
    },
  });

  // 🚀 현재 단계의 필드만 검증한 뒤 이동
  const nextStep = async () => {
    const isValid = await form.trigger(steps[currentStep].fields);
    if (isValid) setCurrentStep((prev) => prev + 1);
  };

  const prevStep = () => setCurrentStep((prev) => prev - 1);

  // 🚀 최종 제출 (전체 스키마 검증을 통과한 데이터)
  const onSubmit = async (data: CompleteFormData) => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        value.forEach((item) => formData.append(key, item));
      } else {
        formData.append(key, value);
      }
    });

    const result = await submitProfileAction(formData);
    setMessage(result.message);
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* 진행 표시기 */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {steps.map((step, index) => (
            <div
              key={index}
              className={`flex items-center ${
                index <= currentStep ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center border-2 ${
                  index <= currentStep
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input"
                }`}
              >
                {index + 1}
              </div>
              <span className="ml-2">{step.title}</span>
            </div>
          ))}
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* 단계별 컴포넌트 렌더링 */}
          {currentStep === 0 && <Step1Form />}
          {currentStep === 1 && <Step2Form />}
          {currentStep === 2 && <Step3Form />}

          {/* 네비게이션 버튼 */}
          <div className="flex justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={prevStep}
              disabled={currentStep === 0}
            >
              이전
            </Button>

            {currentStep < steps.length - 1 ? (
              <Button type="button" onClick={nextStep}>
                다음
              </Button>
            ) : (
              <Button type="submit">제출</Button>
            )}
          </div>
        </form>
        {message && <p role="status">{message}</p>}
      </Form>
    </div>
  );
}

// 🔧 단계별 폼 컴포넌트 정의
function Step1Form() {
  const { control } = useFormContext<CompleteFormData>();

  return (
    <div className="space-y-4">
      <FormField
        control={control}
        name="firstName"
        render={({ field }) => (
          <FormItem>
            <FormLabel>이름</FormLabel>
            <FormControl>
              <Input placeholder="이름을 입력하세요" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="lastName"
        render={({ field }) => (
          <FormItem>
            <FormLabel>성</FormLabel>
            <FormControl>
              <Input placeholder="성을 입력하세요" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="email"
        render={({ field }) => (
          <FormItem>
            <FormLabel>이메일</FormLabel>
            <FormControl>
              <Input
                type="email"
                placeholder="이메일을 입력하세요"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

function Step2Form() {
  const { control } = useFormContext<CompleteFormData>();

  return (
    <div className="space-y-4">
      <FormField
        control={control}
        name="company"
        render={({ field }) => (
          <FormItem>
            <FormLabel>회사명</FormLabel>
            <FormControl>
              <Input placeholder="회사명을 입력하세요" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="position"
        render={({ field }) => (
          <FormItem>
            <FormLabel>직책</FormLabel>
            <FormControl>
              <Input placeholder="직책을 입력하세요" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="experience"
        render={({ field }) => (
          <FormItem>
            <FormLabel>경력 수준</FormLabel>
            <Select onValueChange={field.onChange} defaultValue={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder="경력 수준을 선택하세요" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="junior">주니어 (1-3년)</SelectItem>
                <SelectItem value="mid">중급 (3-7년)</SelectItem>
                <SelectItem value="senior">시니어 (7년+)</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

function Step3Form() {
  const { control } = useFormContext<CompleteFormData>();

  return (
    <div className="space-y-4">
      <FormField
        control={control}
        name="skills"
        render={({ field }) => (
          <FormItem>
            <FormLabel>기술 스택</FormLabel>
            <FormControl>
              <div className="space-y-2">
                {["React", "TypeScript", "Next.js", "Node.js", "Python"].map(
                  (skill) => (
                    <div key={skill} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id={skill}
                        checked={field.value?.includes(skill) || false}
                        onChange={(e) => {
                          const updatedSkills = e.target.checked
                            ? [...(field.value || []), skill]
                            : (field.value || []).filter((s) => s !== skill);
                          field.onChange(updatedSkills);
                        }}
                      />
                      <label htmlFor={skill}>{skill}</label>
                    </div>
                  ),
                )}
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="portfolio"
        render={({ field }) => (
          <FormItem>
            <FormLabel>포트폴리오 URL (선택사항)</FormLabel>
            <FormControl>
              <Input
                type="url"
                placeholder="https://your-portfolio.com"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="bio"
        render={({ field }) => (
          <FormItem>
            <FormLabel>자기소개</FormLabel>
            <FormControl>
              <Textarea
                placeholder="간단한 자기소개를 작성해주세요"
                className="min-h-[100px]"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
```

### 파일 업로드 폼

이 프로젝트에는 `/api/upload` 라우트가 없습니다. 아래 예제를 쓰려면 직접 만들어야 하며, 라우트 안에서 `getClaims()`로 인증을 확인하고 파일 크기와 형식을 다시 검증하세요. 진행률이 필요 없다면 브라우저용 Supabase 클라이언트의 `supabase.storage.from('버킷').upload(경로, 파일)`이 더 간단합니다.

```tsx
// components/forms/file-upload-form.tsx
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { submitDocumentAction } from "@/app/actions/documents";

// 파일 검증 스키마
const fileSchema = z.object({
  title: z.string().min(1, "제목을 입력해주세요"),
  description: z.string().max(500, "최대 500자까지 입력 가능합니다"),
  category: z.enum(["document", "image", "video"]),
  files: z
    .array(z.instanceof(File))
    .min(1, "최소 1개의 파일을 선택해주세요")
    .max(5, "최대 5개까지 업로드 가능합니다")
    .refine(
      (files) => files.every((file) => file.size <= 5 * 1024 * 1024),
      "파일 크기는 5MB 이하여야 합니다",
    ),
});

type FileFormData = z.infer<typeof fileSchema>;

export function FileUploadForm() {
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>(
    {},
  );
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);

  const form = useForm<FileFormData>({
    resolver: zodResolver(fileSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "document",
      files: [],
    },
  });

  // 🚀 파일 선택 처리
  const handleFileChange = (files: FileList | null) => {
    if (!files) return;

    const fileArray = Array.from(files);
    form.setValue("files", fileArray);

    // 이미지 미리보기 생성
    const imageUrls = fileArray
      .filter((file) => file.type.startsWith("image/"))
      .map((file) => URL.createObjectURL(file));

    setPreviewUrls(imageUrls);
  };

  // 🚀 파일 업로드 with 진행률
  const uploadFiles = async (files: File[]): Promise<string[]> => {
    const uploadPromises = files.map(async (file, index) => {
      const formData = new FormData();
      formData.append("file", file);

      const xhr = new XMLHttpRequest();

      return new Promise<string>((resolve, reject) => {
        xhr.upload.addEventListener("progress", (e) => {
          if (e.lengthComputable) {
            const progress = (e.loaded / e.total) * 100;
            setUploadProgress((prev) => ({
              ...prev,
              [`file-${index}`]: progress,
            }));
          }
        });

        xhr.addEventListener("load", () => {
          if (xhr.status === 200) {
            const response = z
              .object({ url: z.url() })
              .parse(JSON.parse(xhr.responseText));
            resolve(response.url);
          } else {
            reject(new Error("Upload failed"));
          }
        });

        xhr.addEventListener("error", () => {
          reject(new Error("Upload failed"));
        });

        xhr.open("POST", "/api/upload");
        xhr.send(formData);
      });
    });

    return Promise.all(uploadPromises);
  };

  const onSubmit = async (data: FileFormData) => {
    try {
      // 파일 업로드
      const fileUrls = await uploadFiles(data.files);

      // 폼 데이터와 파일 URL을 서버로 전송
      const formData = new FormData();
      formData.append("title", data.title);
      formData.append("description", data.description);
      formData.append("category", data.category);
      fileUrls.forEach((url) => formData.append("fileUrls", url));

      await submitDocumentAction(formData);
    } catch (error) {
      console.error("Upload error:", error);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>제목</FormLabel>
              <FormControl>
                <Input placeholder="문서 제목을 입력하세요" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>설명</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="문서에 대한 설명을 입력하세요"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="category"
          render={({ field }) => (
            <FormItem>
              <FormLabel>카테고리</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="카테고리를 선택하세요" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="document">문서</SelectItem>
                  <SelectItem value="image">이미지</SelectItem>
                  <SelectItem value="video">비디오</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="files"
          render={({ field }) => (
            <FormItem>
              <FormLabel>파일</FormLabel>
              <FormControl>
                <Input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif,.mp4,.mov"
                  onChange={(e) => {
                    handleFileChange(e.target.files);
                    field.onChange(
                      e.target.files ? Array.from(e.target.files) : [],
                    );
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* 업로드 진행률 표시 */}
        {Object.keys(uploadProgress).length > 0 && (
          <div className="space-y-2">
            {Object.entries(uploadProgress).map(([key, progress]) => (
              <div key={key} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>{key}</span>
                  <span>{Math.round(progress)}%</span>
                </div>
                <div className="w-full bg-secondary rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 이미지 미리보기 */}
        {previewUrls.length > 0 && (
          <div className="grid grid-cols-3 gap-4">
            {previewUrls.map((url, index) => (
              // blob: URL 미리보기라 next/image 대신 img 사용
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={index}
                src={url}
                alt={`Preview ${index}`}
                className="w-full h-32 object-cover rounded-lg"
              />
            ))}
          </div>
        )}

        <Button type="submit">업로드</Button>
      </form>
    </Form>
  );
}
```

### 실시간 자동저장 폼

```typescript
// lib/schemas/draft.ts
import { z } from "zod";

export const draftSchema = z.object({
  title: z.string().max(200),
  content: z.string(),
});

export type DraftFormData = z.infer<typeof draftSchema>;
```

```tsx
// components/forms/auto-save-form.tsx
"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useDebouncedCallback } from "use-debounce";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { saveDraftAction } from "@/app/actions/drafts";
import { draftSchema, type DraftFormData } from "@/lib/schemas/draft";

export function AutoSaveForm({ draftId }: { draftId: string }) {
  const form = useForm<DraftFormData>({
    resolver: zodResolver(draftSchema),
    defaultValues: {
      title: "",
      content: "",
    },
  });

  const [status, setStatus] = useState("저장할 내용이 없습니다");

  // 🚀 디바운스된 자동저장 함수 (마지막 입력 후 2초)
  const debouncedSave = useDebouncedCallback(async (data: DraftFormData) => {
    const result = await saveDraftAction(draftId, data);
    setStatus(result.message);
  }, 2000);

  // 🚀 값 변경 시 자동저장 트리거
  useEffect(() => {
    const subscription = form.watch(() => {
      setStatus("저장 대기 중...");
      debouncedSave(form.getValues());
    });

    return () => {
      subscription.unsubscribe();
      // 다른 페이지로 이동할 때 대기 중인 내용을 바로 저장
      debouncedSave.flush();
    };
  }, [form, debouncedSave]);

  return (
    <Form {...form}>
      <div className="space-y-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>제목</FormLabel>
              <FormControl>
                <Input placeholder="글 제목을 입력하세요" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content"
          render={({ field }) => (
            <FormItem>
              <FormLabel>내용</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="글 내용을 입력하세요"
                  className="min-h-[300px]"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex items-center text-sm text-muted-foreground">
          <span>{status}</span>
        </div>
      </div>
    </Form>
  );
}
```

## 💡 실무 팁 및 최적화

### 성능 최적화 패턴

- 스키마는 컴포넌트 **밖에** 선언합니다. 매 렌더링마다 다시 만들지 않습니다.
- 입력 중 검증이 부담되면 `useForm({ mode: 'onBlur' })`를 사용합니다.
- 값 하나만 필요하면 `form.watch()` 대신 `useWatch()`를 작은 컴포넌트에서 호출합니다.

```tsx
// ✅ 글자 수 표시만 리렌더링되고 폼 전체는 그대로 유지
"use client";

import { useWatch, type Control } from "react-hook-form";
import type { DraftFormData } from "@/lib/schemas/draft";

export function ContentCounter({
  control,
}: {
  control: Control<DraftFormData>;
}) {
  const content = useWatch({ control, name: "content" });
  return <p className="text-sm text-muted-foreground">{content.length}자</p>;
}
```

### 에러 핸들링 패턴

에러 바운더리는 **렌더링 중 발생한 오류**만 잡습니다. 제출 실패는 Server Action의 반환값으로 처리하세요.

```tsx
// components/forms/error-boundary.tsx
"use client";

import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { Button } from "@/components/ui/button";

function FormErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  return (
    <div className="rounded-lg border border-destructive/50 p-4">
      <h3 className="text-lg font-semibold">폼 처리 중 오류가 발생했습니다</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        {error instanceof Error ? error.message : "알 수 없는 오류입니다"}
      </p>
      <Button variant="outline" className="mt-4" onClick={resetErrorBoundary}>
        다시 시도
      </Button>
    </div>
  );
}

export function FormWithErrorBoundary({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ErrorBoundary FallbackComponent={FormErrorFallback}>
      {children}
    </ErrorBoundary>
  );
}
```

## ⚠️ 보안 고려사항

### 인증과 권한 확인

Server Action은 화면에 폼이 보이지 않아도 외부에서 직접 호출할 수 있습니다. `proxy.ts`나 페이지의 인증 확인에 의존하지 말고 **액션마다 확인**하세요. 데이터 접근 권한은 Supabase RLS 정책으로 한 번 더 막습니다.

```typescript
const supabase = await createClient();
const { data } = await supabase.auth.getClaims();

if (!data?.claims) {
  return { success: false, message: "로그인이 필요합니다" };
}
```

### CSRF 보호

Server Actions는 POST만 허용하고 `Origin`과 `Host` 헤더를 비교하므로 **CSRF 토큰을 직접 만들 필요가 없습니다.** 리버스 프록시 때문에 두 값이 다르면 `experimental.serverActions.allowedOrigins`를 설정합니다. 이 보호는 직접 만든 Route Handler에는 적용되지 않습니다.

### Rate Limiting

- 로그인과 회원가입은 Supabase Auth에 기본 제한이 있습니다. 대시보드의 Authentication 설정에서 확인하세요.
- 그 외 액션에 필요하면 Redis나 DB처럼 **공유 저장소**를 사용하세요. 메모리의 `Map`은 서버 인스턴스마다 따로 저장되고 재시작하면 사라져 배포 환경에서는 제대로 동작하지 않습니다.

## ❌ 안티패턴 및 금지사항

### 피해야 할 패턴

```typescript
// ❌ 큰 폼에서 지양: 입력마다 폼 전체가 리렌더링됨
function BadForm() {
  const [data, setData] = useState<Record<string, string>>({})

  // 모든 입력마다 전체 상태 업데이트
  const handleChange = (field: string, value: string) => {
    setData(prev => ({ ...prev, [field]: value })) // 리렌더링 유발
  }

  return (
    <div>
      <input onChange={e => handleChange('name', e.target.value)} />
      <input onChange={e => handleChange('email', e.target.value)} />
    </div>
  )
}

// ✅ 올바른 방법: React Hook Form 사용
function GoodForm() {
  const { register, handleSubmit } = useForm()

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <input {...register('name')} />
      <input {...register('email')} />
    </form>
  )
}

// ❌ 금지: 클라이언트에서만 검증
function InsecureForm() {
  const schema = z.object({
    email: z.email(),
  })

  // 서버 검증 없이 클라이언트 검증만 수행
  const onSubmit = async (data: z.infer<typeof schema>) => {
    await fetch('/api/submit', {
      method: 'POST',
      body: JSON.stringify(data), // 서버 검증 없음
    })
  }
}

// ✅ 올바른 방법: 서버-클라이언트 이중 검증
function SecureForm() {
  // 클라이언트 검증
  const form = useForm({
    resolver: zodResolver(schema),
  })

  // 서버에서도 동일한 스키마로 검증
  const onSubmit = async (data: FormData) => {
    await serverActionWithValidation(data) // 서버에서 재검증
  }
}
```

## 🎯 체크리스트

### 폼 개발 완료 후 검증 체크리스트

```markdown
## 🚀 필수 검증 항목

- [ ] Zod 스키마 정의 및 TypeScript 타입 추론 확인
- [ ] 서버-클라이언트 이중 검증 구현
- [ ] Server Actions에서 스키마 검증 수행
- [ ] Server Action에서 `getClaims()`로 인증 확인
- [ ] 저장 테이블에 RLS 정책과 GRANT 적용
- [ ] 남용 가능한 액션에 Rate limiting 적용
- [ ] 에러 메시지 사용자 친화적으로 표시
- [ ] 로딩 상태 UI 구현
- [ ] 접근성 속성 (aria-label, aria-describedby) 적용

## ✅ 권장 검증 항목

- [ ] 디바운스된 실시간 검증 구현
- [ ] 자동저장 기능 구현 (필요시)
- [ ] 파일 업로드 진행률 표시 (필요시)
- [ ] 다단계 폼 진행률 표시 (필요시)
- [ ] 에러 바운더리 구현
- [ ] 성능 최적화 (메모이제이션, 가상화)

## 💡 코드 품질 확인

- [ ] `npx tsc --noEmit` 통과
- [ ] `npm run lint` 통과
- [ ] `npm run build` 통과
- [ ] 불필요한 리렌더링 없음
- [ ] 메모리 누수 없음 (useEffect cleanup)
```

## 🔗 관련 리소스

- [React Hook Form 공식 문서](https://react-hook-form.com/)
- [Zod 공식 문서](https://zod.dev/)
- [Next.js Server Actions 가이드](https://nextjs.org/docs/app/getting-started/mutating-data)
- [Zod 4 변경 사항](https://zod.dev/v4/changelog)
- 설치된 Next.js 문서: `node_modules/next/dist/docs/app/getting-started/mutating-data.md`

이 가이드를 따라 타입 안전하고 성능 최적화된 폼을 구현하여 최고의 사용자 경험을 제공하세요.

---

## 📝 추가 Server Actions 함수 정의

위 예제에서 사용하는 Server Actions의 기본 구현입니다. 테이블 이름은 예시이며, 새 테이블에는 RLS 정책과 `GRANT`가 모두 필요합니다.

```typescript
// app/actions/drafts.ts
"use server";

import { draftSchema, type DraftFormData } from "@/lib/schemas/draft";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types/forms";

export async function saveDraftAction(
  draftId: string,
  input: DraftFormData,
): Promise<ActionResult> {
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: "입력된 정보를 확인해주세요" };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    return { success: false, message: "로그인이 필요합니다" };
  }

  const { error } = await supabase
    .from("drafts")
    .update(parsed.data)
    .eq("id", draftId)
    .eq("user_id", data.claims.sub);

  return error
    ? { success: false, message: "자동 저장에 실패했습니다" }
    : { success: true, message: "자동 저장되었습니다" };
}
```

`submitProfileAction`과 `submitDocumentAction`도 같은 순서로 작성합니다. FormData의 배열은 `getAll()`로 읽습니다.

```typescript
// app/actions/documents.ts
"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types/forms";

const documentSchema = z.object({
  title: z.string().min(1),
  description: z.string().max(500),
  category: z.enum(["document", "image", "video"]),
  file_urls: z.array(z.url()).min(1).max(5),
});

export async function submitDocumentAction(
  formData: FormData,
): Promise<ActionResult> {
  // 1. 스키마 검증
  const parsed = documentSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    category: formData.get("category"),
    file_urls: formData.getAll("fileUrls"),
  });
  if (!parsed.success) {
    return { success: false, message: "입력된 정보를 확인해주세요" };
  }

  // 2. 인증 확인
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    return { success: false, message: "로그인이 필요합니다" };
  }

  // 3. 저장
  const { error } = await supabase
    .from("documents")
    .insert({ ...parsed.data, user_id: data.claims.sub });

  return error
    ? { success: false, message: "문서를 저장하지 못했습니다" }
    : { success: true, message: "문서가 저장되었습니다" };
}
```

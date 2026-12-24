import Link from "next/link";
import { Suspense } from "react";
import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";

export function SiteHeader() {
  return (
    <header className="border-b">
      <nav className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-5 text-sm">
        <Link href="/" className="font-semibold">
          nextjs-supabase-app
        </Link>
        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          <Suspense>
            <AuthButton />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}

import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

async function UserEmail() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) {
    redirect("/auth/login");
  }

  return <p className="text-muted-foreground">{data.claims.email}</p>;
}

export default function ProtectedPage() {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-2xl font-bold">내 페이지</h1>
      <Suspense fallback={<p>불러오는 중...</p>}>
        <UserEmail />
      </Suspense>
    </div>
  );
}

import { SiteHeader } from "@/components/site-header";

export default function Home() {
  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 p-5">
        <h1 className="text-2xl font-bold">홈</h1>
      </main>
    </div>
  );
}

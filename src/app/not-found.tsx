import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-slate-600">The page you are looking for does not exist or you do not have access.</p>
      <Link href="/app" className="text-primary underline">Go to dashboard</Link>
    </div>
  );
}

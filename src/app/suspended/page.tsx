import { SUPPORT_EMAIL } from "@/lib/brand";
import { logout } from "@/app/(auth)/actions";

export default function SuspendedPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold">Your account is paused</h1>
      <p className="max-w-md text-slate-600">Calls are stopped and the dashboard is unavailable. Please contact us at <a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary underline">{SUPPORT_EMAIL}</a> to reactivate.</p>
      <form action={logout}><button className="text-sm text-slate-500 underline">Log out</button></form>
    </div>
  );
}

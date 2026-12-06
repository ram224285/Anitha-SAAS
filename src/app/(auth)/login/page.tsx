import { LoginForm } from "../auth-forms";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  return (
    <>
      {error && <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">That link is invalid or has expired. Please try again.</p>}
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </>
  );
}

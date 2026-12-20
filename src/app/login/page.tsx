import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { FINISH_PATH, safeNext } from "@/lib/auth-redirect";
import { Wordmark } from "@/components/ui";
import Track from "@/components/Track";
import LoginForm from "./LoginForm";

export const metadata = { title: "Sign in · Can Someone Bring" };

type Props = { searchParams: Promise<{ next?: string; error?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next: rawNext, error } = await searchParams;
  const next = safeNext(rawNext);
  if (await currentUser()) redirect(next);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-4 pb-10">
      <Track step={next.startsWith("/new") ? "/login/host" : "/login"} />
      <nav className="flex h-11 items-center">
        <Wordmark />
      </nav>
      <div className="flex flex-1 flex-col justify-center py-10">
        <LoginForm next={next} savingParty={next === FINISH_PATH} linkError={error === "link"} />
      </div>
    </main>
  );
}

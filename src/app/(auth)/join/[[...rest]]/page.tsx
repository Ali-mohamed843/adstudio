import { SignIn, SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { authAppearance } from "@/components/clerk-appearance";
import { AuthScreen } from "@/features/auth/auth-screen";

export const metadata: Metadata = { title: "Join your team" };

/**
 * Where the link in an invitation email leads. Clerk says in the address whether this person
 * has an account already; its form then uses the invitation that is also in the address.
 */
export default function JoinPage({ searchParams }: PageProps<"/join/[[...rest]]">) {
  return (
    <AuthScreen photo="dusk" caption="Your team’s photos are waiting.">
      <JoinForm searchParams={searchParams} />
    </AuthScreen>
  );
}

async function JoinForm({ searchParams }: Pick<PageProps<"/join/[[...rest]]">, "searchParams">) {
  const { __clerk_status: status } = await searchParams;
  const shared = { path: "/join", routing: "path", forceRedirectUrl: "/chats", appearance: authAppearance } as const;
  if (status === "sign_up") return <SignUp {...shared} signInUrl="/sign-in" />;
  if (status === "sign_in") return <SignIn {...shared} signUpUrl="/sign-up" />;
  redirect("/chats"); // Already accepted and signed in.
}

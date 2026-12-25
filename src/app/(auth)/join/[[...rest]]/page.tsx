import { SignIn, SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Join your team" };

/**
 * Where the link in an invitation email leads. Clerk says in the address whether this person
 * has an account already; its form then uses the invitation that is also in the address.
 */
export default async function JoinPage({ searchParams }: PageProps<"/join/[[...rest]]">) {
  const { __clerk_status: status } = await searchParams;
  if (status === "sign_up") return <SignUp path="/join" routing="path" signInUrl="/sign-in" forceRedirectUrl="/chats" />;
  if (status === "sign_in") return <SignIn path="/join" routing="path" signUpUrl="/sign-up" forceRedirectUrl="/chats" />;
  redirect("/chats"); // Already accepted and signed in.
}

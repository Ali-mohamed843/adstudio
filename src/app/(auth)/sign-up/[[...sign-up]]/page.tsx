import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { authAppearance } from "@/components/clerk-appearance";
import { AuthScreen } from "@/features/auth/auth-screen";

export const metadata: Metadata = { title: "Sign up" };

export default function SignUpPage() {
  return (
    <AuthScreen photo="sunrise" caption="First light. First ad.">
      <SignUp appearance={authAppearance} />
    </AuthScreen>
  );
}

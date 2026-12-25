import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { authAppearance } from "@/components/clerk-appearance";
import { AuthScreen } from "@/features/auth/auth-screen";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <AuthScreen photo="dusk" caption="The light’s still good.">
      <SignIn appearance={authAppearance} />
    </AuthScreen>
  );
}

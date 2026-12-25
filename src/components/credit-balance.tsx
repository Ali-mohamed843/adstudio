import { requireWorkspace } from "@/server/auth/session";
import { getCreditBalance } from "@/server/credits/credits";

/** Rendered inside <Suspense>, so the header itself stays static. */
export async function CreditBalance() {
  const credits = await getCreditBalance(await requireWorkspace());
  return (
    <p className="rounded-control bg-cobalt-wash px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-cobalt-deep">
      {credits} {credits === 1 ? "credit" : "credits"}
    </p>
  );
}

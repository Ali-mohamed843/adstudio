import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PhoneScreen } from "@/features/lamp/phone-screen";
import { getLampSubject } from "@/server/lamp/lamp";

export const metadata: Metadata = {
  title: "Your lamp",
  robots: { index: false },
  // The address holds the secret code.
  referrer: "no-referrer",
};

/** Opened by scanning the square on the big screen. Nobody signs in here. */
export default async function LampPage({ params }: PageProps<"/lamp/[code]">) {
  await connection();
  const { code } = await params;
  const subject = getLampSubject(code);
  if (!subject) notFound();
  return <PhoneScreen code={code} subject={subject} />;
}

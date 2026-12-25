import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms", robots: { index: false } };

// Draft: describes what the code does. A lawyer has to complete it before launch.
export default function TermsPage() {
  return (
    <>
      <h1>Terms</h1>
      <p className="rounded-control bg-cobalt-wash p-3 font-medium">This is a draft and not yet a legal document.</p>
      <h2>Credits</h2>
      <p>
        One credit makes one image. The credit for an image that fails is returned. Unused credits end with each period
        and are not carried over.
      </p>
      <h2>Plans</h2>
      <p>An upgrade starts at once. A canceled plan works until the period that was paid for ends.</p>
      <h2>Your content</h2>
      <p>
        Upload only photos you may use. Check every ad before you publish it: images made by AI can show a product
        inaccurately.
      </p>
    </>
  );
}

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms", robots: { index: false } };

// Draft: describes what the code does. A lawyer has to complete it before launch.
export default function TermsPage() {
  return (
    <>
      <h1>Terms</h1>
      <p className="mt-5.5 rounded-2xl bg-lime-light px-4.5 py-3.5 font-semibold">This is a draft and not yet a legal document.</p>
      <h2>Images</h2>
      <p>
        One image is one new photo or one change. If a photo fails, the image is returned. Unused images end with each
        period and are not carried over.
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

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy", robots: { index: false } };

// Draft: describes what the code does. A lawyer has to complete it before launch.
export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy</h1>
      <p className="mt-5.5 rounded-2xl bg-lime-light px-4.5 py-3.5 font-semibold">This is a draft and not yet a legal document.</p>
      <h2>What we store</h2>
      <p>
        Your name, email and team membership, the product photos you upload, the messages and headlines you write, the
        ads made from them, and a record of images used. When you invite someone, their email address until they join.
      </p>
      <h2>Who processes it</h2>
      <p>
        Clerk handles sign-in, teams and payments. Cloudinary stores the images. OpenAI receives the product photo
        and your description to make an ad. Our database holds everything else.
      </p>
      <h2>Your choices</h2>
      <p>You can remove a product photo at any time. Ads made from it stay in the chat.</p>
    </>
  );
}

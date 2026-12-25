import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy", robots: { index: false } };

// Draft: describes what the code does. A lawyer has to complete it before launch.
export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy</h1>
      <p className="rounded-control bg-cobalt-wash p-3 font-medium">This is a draft and not yet a legal document.</p>
      <h2>What we store</h2>
      <p>
        Your name, email and workspace membership, the product photos you upload, the descriptions and headlines you
        write, the ads made from them, and a record of credits used.
      </p>
      <h2>Who processes it</h2>
      <p>
        Clerk handles sign-in, workspaces and payments. Cloudinary stores the images. OpenAI receives the product photo
        and your description to make an ad. Our database holds everything else.
      </p>
      <h2>Your choices</h2>
      <p>You can remove a product photo at any time. Ads made from it stay in the project.</p>
    </>
  );
}

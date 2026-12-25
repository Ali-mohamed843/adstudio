import { clerkMiddleware } from "@clerk/nextjs/server";

// Makes the session available to the app. It does not decide who may see what: every
// page, action and route handler calls requireWorkspace() itself.
export default clerkMiddleware();

export const config = {
  matcher: [
    // A phone that holds a lamp isn't signed in: its secret code is checked in src/server/lamp.
    "/((?!_next|lamp/|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};

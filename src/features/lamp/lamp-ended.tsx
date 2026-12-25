/** The phone's square is too old, or the studio was closed. Used by the page and by a lamp that is on. */
export function LampEnded() {
  return (
    <main className="grid min-h-dvh place-content-center bg-cream p-6 text-center text-lg">
      <h1 className="display text-[2.5rem]">This lamp has ended</h1>
      <p className="mt-3.5">Open Phone lamp on the big screen and scan its square again.</p>
    </main>
  );
}

import Image from "next/image";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { AD_FORMATS } from "@/config/ads";
import { RefreshWhilePending } from "@/features/generation/refresh-while-pending";
import { cn } from "@/lib/cn";
import type { Studio as StudioData, VersionView } from "@/server/generation/versions";
import { ChatForm } from "./chat-form";

type Props = {
  projectId: string;
  studio: StudioData;
  credits: number;
  comparing: boolean;
  nameOf: (userId: string) => string;
};

function Picture({ version, caption }: { version: VersionView; caption?: string }) {
  const { width, height } = AD_FORMATS[version.format];
  return (
    <figure className="min-w-0 flex-1">
      <div className="overflow-hidden rounded-panel bg-paper" style={{ aspectRatio: `${width} / ${height}` }}>
        {version.url ? (
          <Image
            src={version.url}
            alt={`Version ${version.number}: ${version.message}`}
            width={width}
            height={height}
            unoptimized
            priority
            className="size-full object-contain"
          />
        ) : version.status === "PENDING" ? (
          <p role="status" className="flex size-full animate-pulse items-center justify-center bg-edge/50 text-ink-soft">
            Making version {version.number}…
          </p>
        ) : (
          <p className="flex size-full flex-col items-center justify-center gap-1 p-6 text-center">
            <span className="text-danger">{version.failure}</span>
            <span className="text-sm text-ink-soft">Your credit was returned. Change your message or send it again.</span>
          </p>
        )}
      </div>
      {caption && <figcaption className="mt-2 text-sm font-semibold">{caption}</figcaption>}
    </figure>
  );
}

export function Studio({ projectId, studio, credits, comparing, nameOf }: Props) {
  const { selected, path, versions } = studio;
  const href = (id: string) => `/projects/${projectId}/ads/${id}`;
  const parent = path.at(-2);
  const failed = selected.status === "FAILED";
  // A failed change is written again on the version it started from.
  const base = failed ? parent : selected;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      {versions.some((version) => version.status === "PENDING") && <RefreshWhilePending />}

      <div className="space-y-4">
        <div className="flex gap-4">
          {comparing && parent && <Picture version={parent} caption={`Version ${parent.number}, before`} />}
          <Picture version={selected} caption={comparing && parent ? `Version ${selected.number}, after` : undefined} />
        </div>
        {selected.url && (
          <div className="flex flex-wrap gap-3">
            <Link href={`${href(selected.id)}/export`} className={buttonStyles()}>
              Add headline and download
            </Link>
            {parent && (
              <Link
                href={comparing ? href(selected.id) : `${href(selected.id)}?compare=1`}
                className={buttonStyles("secondary")}
              >
                {comparing ? "Stop comparing" : `Compare with version ${parent.number}`}
              </Link>
            )}
          </div>
        )}

        <nav aria-label="Versions">
          <h2 className="mb-2 font-bold">Versions</h2>
          <ol className="flex gap-2 overflow-x-auto p-1">
            {versions.map((version) => (
              <li key={version.id} className="shrink-0">
                <Link
                  href={href(version.id)}
                  aria-current={version.id === selected.id ? "page" : undefined}
                  aria-label={`Version ${version.number}: ${version.message}`}
                  className={cn(
                    "block w-24 overflow-hidden rounded-control border-2 border-transparent bg-paper text-center text-sm font-medium",
                    version.id === selected.id && "border-cobalt",
                  )}
                >
                  {version.url ? (
                    <Image src={version.url} alt="" width={96} height={96} unoptimized className="aspect-square w-full object-cover" />
                  ) : (
                    <span className="flex aspect-square items-center justify-center text-xs text-ink-soft">
                      {version.status === "PENDING" ? "Making…" : "Failed"}
                    </span>
                  )}
                  <span className="block py-1">{version.number}</span>
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <section aria-labelledby="chat-title" className="rounded-panel bg-paper">
        <h2 id="chat-title" className="px-4 pt-4 font-bold">
          Chat
        </h2>
        <ol className="max-h-[50vh] space-y-3 overflow-y-auto p-4">
          {path.map((version) => (
            <li key={version.id} className="rounded-control bg-floor p-3">
              <p className="break-words">{version.message}</p>
              <p className="mt-1 text-sm text-ink-soft">
                {nameOf(version.authorId)} made{" "}
                <Link href={href(version.id)} className="font-medium text-cobalt underline underline-offset-2">
                  version {version.number}
                </Link>
              </p>
            </li>
          ))}
        </ol>
        {selected.status === "PENDING" ? (
          <p className="border-t border-edge p-4 text-sm text-ink-soft">
            You can change this version when it is ready, or open another one now.
          </p>
        ) : (
          base?.url && (
            <ChatForm
              key={selected.id}
              projectId={projectId}
              versionId={base.id}
              versionNumber={base.number}
              credits={credits}
              initialMessage={failed ? selected.message : undefined}
            />
          )
        )}
      </section>
    </div>
  );
}

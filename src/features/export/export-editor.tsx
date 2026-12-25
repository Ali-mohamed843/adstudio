"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, buttonStyles } from "@/components/ui/button";
import { AD_FORMATS, type AdFormatId } from "@/config/ads";
import type { Headline, Placement } from "@/config/headline";
import { extendAdAction } from "@/features/generation/actions";
import { cn } from "@/lib/cn";
import type { ExportData } from "@/server/headlines/headlines";
import { AdCanvas } from "./ad-canvas";
import { download, fileName, toZip } from "./download";
import { drawAd, loadFont, pictureLoader, toFile, type FileType } from "./draw-ad";
import { movePlacement } from "./move-placement";
import { HeadlineControls } from "./headline-controls";
import { Prints, type Print } from "./prints";
import { FORMATS, SizeStep } from "./size-step";
import { useAutosave } from "./use-autosave";

type Props = { projectId: string; projectName: string; credits: number; data: ExportData };
type Finished = { prints: Print[]; file: { blob: Blob; name: string } };

const SAVE_MESSAGES = {
  unchanged: "Changes save by themselves.",
  saving: "Saving",
  saved: "Saved",
  failed: "The headline isn’t saved. Change it to try again.",
};

/** The way from a photo to finished files: write on it, look at the sizes, download. */
export function ExportEditor({ projectId, projectName, credits, data }: Props) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const extendRequest = useRef<{ format: AdFormatId; id: string } | null>(null);
  const [pictures] = useState(() => pictureLoader(data.pictures));
  const [step, setStep] = useState<"write" | "sizes">("write");
  const [format, setFormat] = useState(data.format);
  const [headline, setHeadline] = useState(data.headline);
  const [fileType, setFileType] = useState<FileType>("png");
  const [error, setError] = useState<string>();
  const [exporting, setExporting] = useState(false);
  const [extending, setExtending] = useState<AdFormatId | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  const saveState = useAutosave(data.versionId, headline);
  const chatHref = `/chats/${projectId}` as const;

  // The browser keeps the prints in memory until their addresses are given back.
  useEffect(() => () => finished?.prints.forEach(({ url }) => URL.revokeObjectURL(url)), [finished]);

  const change = (part: Partial<Headline>) => setHeadline((now) => ({ ...now, ...part }));
  const move = (part: Partial<Placement>) =>
    setHeadline((now) => ({ ...now, placement: movePlacement(now.placement, format, data.format, part) }));

  function go(to: typeof step) {
    setError(undefined);
    setStep(to);
    // The button that was pressed is gone, so the next thing to read is the new title.
    heading.current?.focus();
    window.scrollTo({ top: 0 });
  }

  async function render(of: AdFormatId) {
    const [picture] = await Promise.all([pictures(of), loadFont(headline)]);
    const target = document.createElement("canvas");
    drawAd(target, { picture, format: of, headline });
    const { width, height } = AD_FORMATS[of];
    return {
      format: of,
      name: fileName(projectName, `${width}x${height}`, fileType),
      blob: await toFile(target, fileType),
    };
  }

  async function save(formats: AdFormatId[]) {
    setExporting(true);
    setError(undefined);
    try {
      const ads = await Promise.all(formats.map(render));
      const file = ads.length === 1 ? ads[0] : { blob: await toZip(ads), name: fileName(projectName, "ads", "zip") };
      download(file.blob, file.name);
      setFinished({ file, prints: ads.map((ad) => ({ format: ad.format, url: URL.createObjectURL(ad.blob) })) });
    } catch {
      setError("The file couldn’t be made. Check your connection and try again.");
    } finally {
      setExporting(false);
    }
  }

  async function extend(to: AdFormatId) {
    // Kept after a lost answer, so pressing again cannot pay twice.
    if (extendRequest.current?.format !== to) extendRequest.current = { format: to, id: crypto.randomUUID() };
    setExtending(to);
    setError(undefined);
    try {
      const input = { requestId: extendRequest.current.id, versionId: data.versionId, format: to };
      const result = await extendAdAction(input);
      if (result.ok) {
        extendRequest.current = null;
        return router.push(chatHref); // The button stays off until the chat opens.
      }
      setError(result.message);
    } catch {
      setError("We couldn’t confirm the request. Press it again; you won’t be charged twice.");
    }
    setExtending(null);
  }

  const writing = step === "write";
  return (
    <>
      <header className="mb-6 flex flex-wrap items-center gap-x-4.5 gap-y-3">
        {writing ? (
          <Link href={chatHref} className={buttonStyles("secondary")}>
            <ArrowLeft className="size-4.5" aria-hidden />
            Back to the chat
          </Link>
        ) : (
          <Button variant="secondary" onClick={() => go("write")}>
            <ArrowLeft className="size-4.5" aria-hidden />
            Back to the headline
          </Button>
        )}
        <h1 ref={heading} tabIndex={-1} className="flex-[1_1_15rem] display text-[clamp(1.75rem,3.4vw,2.75rem)] outline-none">
          {writing ? "Write the headline" : "Fit every feed"}
        </h1>
        {writing ? (
          <Button onClick={() => go("sizes")}>Next, pick sizes</Button>
        ) : (
          <Button disabled={exporting} onClick={() => save(FORMATS)}>
            {exporting ? "Developing" : "Download all three"}
          </Button>
        )}
      </header>
      {error && (
        <p role="alert" className="mb-5 rounded-2xl bg-danger-wash px-4.5 py-3.5 font-semibold text-danger">
          {error}
        </p>
      )}

      {writing ? (
        <div className="flex flex-wrap items-start gap-8">
          <div className="min-w-0 flex-[1.5_1_20rem]">
            <AdCanvas
              key={format}
              pictures={pictures}
              format={format}
              headline={headline}
              onMove={move}
              className="mx-auto max-w-[min(38rem,calc(70dvh*var(--ratio)))] rounded-panel rounded-bl-[6.875rem]"
            />
            <div role="group" aria-label="Size to write on" className="mt-4 flex flex-wrap justify-center gap-2">
              {FORMATS.map((id) => (
                <Button key={id} variant="secondary" aria-pressed={id === format} onClick={() => setFormat(id)}>
                  {AD_FORMATS[id].label}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex min-w-0 flex-[1_1_18rem] flex-col gap-5">
            <HeadlineControls headline={headline} format={format} shotIn={data.format} onChange={change} onMove={move} />
            <p role="status" className={cn("text-sm", saveState === "failed" && "font-semibold text-danger")}>
              {SAVE_MESSAGES[saveState]}
            </p>
          </div>
        </div>
      ) : (
        <SizeStep
          pictures={pictures}
          headline={headline}
          shotIn={data.format}
          credits={credits}
          fileType={fileType}
          onFileType={setFileType}
          busy={exporting}
          extending={extending}
          onDownload={save}
          onExtend={extend}
        />
      )}

      {finished && (
        <Prints
          prints={finished.prints}
          type={fileType.toUpperCase()}
          chatHref={chatHref}
          onAgain={() => download(finished.file.blob, finished.file.name)}
          onClose={() => setFinished(null)}
        />
      )}
    </>
  );
}

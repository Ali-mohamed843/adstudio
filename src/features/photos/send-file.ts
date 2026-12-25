type Destination = { url: string; fields: Record<string, string> };

/** The storage service answered and said no. Trying again will not help. */
export class UploadRefusedError extends Error {}

/** Uploads a file and reports progress. XMLHttpRequest, because fetch has no upload progress. */
export function sendFile(to: Destination, file: File, onProgress: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const body = new FormData();
    for (const [name, value] of Object.entries(to.fields)) body.append(name, value);
    body.append("file", file);

    const request = new XMLHttpRequest();
    request.open("POST", to.url);
    request.timeout = 120_000;
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () =>
      request.status >= 200 && request.status < 300
        ? resolve()
        : reject(new UploadRefusedError(`Upload refused with status ${request.status}`));
    request.onerror = request.ontimeout = () => reject(new Error("Upload interrupted"));
    request.send(body);
  });
}

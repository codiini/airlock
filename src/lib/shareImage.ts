import { toBlob } from "html-to-image";

/**
 * Rasterize a DOM node to a PNG blob, entirely client-side (no upload).
 * 2× pixel ratio for crisp retina / social output; the Geist font is embedded
 * by html-to-image so the PNG matches the app.
 */
export async function nodeToPngBlob(node: HTMLElement): Promise<Blob> {
  // Make sure web fonts are ready so text isn't captured in a fallback face.
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      /* non-fatal */
    }
  }
  const blob = await toBlob(node, {
    pixelRatio: 2,
    cacheBust: true,
    backgroundColor: "#0a0a0a",
  });
  if (!blob) throw new Error("Could not render the image.");
  return blob;
}

/** Copy a blob to the clipboard as an image. Returns false if unsupported. */
export async function copyBlobToClipboard(blob: Blob): Promise<boolean> {
  try {
    if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) return false;
    await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
    return true;
  } catch {
    return false;
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

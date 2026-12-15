/** Stored image values are storage paths ("site/…", "artists/<user id>/…") or full URLs. */
export function mediaUrl(path: string): string {
  if (!path) return "";
  if (/^https?:\/\//.test(path) || path.startsWith("/")) return path;
  return `/api/media/${path}`;
}

/** Shrinks a photo in the browser before upload so pages stay fast. */
export async function shrinkImage(file: File, maxSide = 1800): Promise<Blob> {
  if (file.type === "image/svg+xml") throw new Error("SVG-Dateien werden nicht unterstützt.");
  if (file.type === "image/gif") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) =>
    canvas.toBlob((blob) => resolve(blob ?? file), "image/jpeg", 0.85),
  );
}

/** Uploads an image into the given folder and returns its storage path. */
export async function uploadImage(file: File, folder: string): Promise<string> {
  const { supabase } = await import("@/integrations/supabase/client");
  const blob = await shrinkImage(file);
  const ext = blob.type === "image/jpeg" ? "jpg" : (file.name.split(".").pop() ?? "img").toLowerCase();
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("media").upload(path, blob, { contentType: blob.type });
  if (error) throw new Error(error.message);
  return path;
}

// Must match exam-practice-backend/utils/imageFiles.js normalizeImageName.
// "Spinal Cord (H&E) 02.JPG" -> "spinal-cord-h-e-02"
export function pictureName(value) {
  return String(value || "")
    .trim()
    .replace(/\.(jpe?g|png|webp)$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 80);
}

export const validPictureName = (name) => /^[a-z0-9][a-z0-9_-]{0,79}$/.test(String(name || ""));

const MAX_SIDE = 1600;
const KEEP_BELOW = 350 * 1024;

/** Shrink a picture before upload so the database stays small (long side 1600 px, JPEG). */
export async function shrinkPicture(file) {
  if (typeof createImageBitmap !== "function") return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }
  const { width, height } = bitmap;
  if (file.size <= KEEP_BELOW && Math.max(width, height) <= MAX_SIDE) {
    bitmap.close?.();
    return file;
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // transparent PNGs become white, not black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

export const kb = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** Shared picture limits and the public value shape; no server image library enters the browser bundle. */
export const maxPictureBytes = 2 * 1024 * 1024;
export const maxPictureDataLength = Math.ceil(maxPictureBytes / 3) * 4 + 40;
export const maxStoredPictureBytes = 256 * 1024;
export const maxBioPictures = 5;
export interface BioPicture { tag: string; url: string; credit: string }

export function isBioPicture(value: unknown): value is BioPicture {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return Object.keys(row).length === 3 && typeof row.tag === "string" && row.tag.length > 0 && row.tag.length <= 128 &&
    typeof row.url === "string" && row.url.length <= Math.ceil(maxStoredPictureBytes / 3) * 4 + 30 &&
    /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/u.test(row.url) &&
    typeof row.credit === "string" && row.credit.length <= 100 && !/[\u0000-\u001f\u007f]/u.test(row.credit);
}

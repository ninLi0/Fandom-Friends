import { maxPictureDataLength, type BioPicture } from "../pictures.ts";

const escape = (value: string) => value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);

/** Saved cards contain normalized WebP; the owner's local preview may still contain the original raster. */
export function personalPicture(picture: BioPicture | undefined, tagName: string): string {
  if (!picture || picture.url.length > maxPictureDataLength || !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/u.test(picture.url)) return "";
  return `<figure class="card-personal-picture"><img src="${picture.url}" alt="Picture shared for ${escape(tagName)}">${picture.credit ? `<figcaption>${escape(picture.credit)}</figcaption>` : ""}</figure>`;
}

export const personalPictureStyles = `
.card.bio-card .card-personal-picture { flex-basis: 100%; margin: 8px 0 4px; max-width: 100%; }
.card.bio-card .card-personal-picture img { display: block; width: auto; max-width: 100%; max-height: 260px; object-fit: contain; border-radius: 8px; }
.card.bio-card .card-personal-picture figcaption { margin-top: 5px; color: var(--card-text); font-size: 12px; font-weight: 400; line-height: 1.5; text-decoration: none; overflow-wrap: anywhere; }
`;

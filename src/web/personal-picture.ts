import { t } from "./i18n.ts";
import { collagePrintFrame } from "./card-pictures.ts";
import { maxPictureDataLength, type BioPicture } from "../pictures.ts";

const escape = (value: string) => value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);

/** Saved cards contain normalized WebP; the owner's local preview may still contain the original raster. */
export function personalPicture(picture: BioPicture | undefined, tagName: string, collage = false): string {
  if (!picture || picture.url.length > maxPictureDataLength || !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/u.test(picture.url)) return "";
  const img = `<img src="${picture.url}" alt="${escape(t("Picture shared for {name}", { name: tagName }))}">`;
  return `<figure class="fc-personal-picture" data-personal-picture>${collage ? collagePrintFrame(img) : img}${picture.credit ? `<figcaption>${escape(picture.credit)}</figcaption>` : ""}</figure>`;
}

export const personalPictureStyles = `
.fan-card .fc-personal-picture { flex-basis: 100%; margin: .4em 0 .2em; max-width: 100%; }
.fan-card .fc-personal-picture img { display: block; width: auto; max-width: 100%; max-height: 260px; object-fit: contain; border-radius: .5em; }
.fan-card .fc-personal-picture figcaption { margin-top: .35em; color: var(--fc-ink); font-size: max(.72em, 12px); font-weight: 400; line-height: 1.5; text-decoration: none; overflow-wrap: anywhere; }
`;

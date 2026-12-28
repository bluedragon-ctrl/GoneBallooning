/** The element with this id. The page is fixed, so it is always there. */
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** A name for a file of this game: other signs than letters and digits become dashes. */
export const fileName = (about: string, ending: string) => `gone-ballooning-${about.replace(/[^\p{L}\p{N}]+/gu, '-')}.${ending}`;

/** Hands the player a file, which the browser puts with the downloads. */
export function download(content: Blob, name: string): void {
  const a = document.createElement('a'), url = URL.createObjectURL(content);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

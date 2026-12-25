/** The element with this id. The page is fixed, so it is always there. */
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

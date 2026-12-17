import type { Lang } from "./i18n";

/**
 * Navy and Gold preview: one Malayalam site with an English header and footer.
 * CHROME is the language of the top bar, menus, bottom bar and footer; SITE is the language of every page.
 * With SINGLE_LANGUAGE on, the English/Malayalam switch is gone and /en/ addresses open the Malayalam page.
 * The English pages stay in the code, so setting SINGLE_LANGUAGE to false brings them back.
 */
export const CHROME: Lang = "en";
export const SITE: Lang = "ml";
export const SINGLE_LANGUAGE = true;

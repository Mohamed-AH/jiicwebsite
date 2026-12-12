/**
 * Addresses from the old WordPress site and where they go now.
 * Old student result pages are gone for good (410) so search engines drop them.
 */
export const legacyRedirects: Record<string, string> = {
  "/home": "/",
  "/about-us": "/about/",
  "/contact-us": "/contact/",
  "/news-events": "/news/",
  "/al-fitrah-islamic-preschool": "/learn/al-fitrah/",
  "/al-fitrah-islamic-preschool/madrassa": "/learn/madrasa/",
  "/al-fitrah-islamic-preschool/thahfeedul-quran": "/learn/tahfeez/",
  "/al-fitrah-islamic-preschool/summer-vacation-class": "/learn/summer-class/",
  "/quran-classes": "/classes/",
  "/hadees-class": "/classes/",
  "/videos": "/videos/",
  "/gallery": "/activities/",
  "/photo-gallery": "/activities/",
  "/global-quiz-program": "/activities/",
  "/online-exam-portal": "/results/",
  "/online-exam-registration": "/results/",
  "/online-exam-result": "/results/",
  "/results": "/results/",
  "/category/uncategorized": "/news/",
  // Posts (old addresses are the post's slug at the site root)
  "/online-speech-03-april-2020": "/news/2020/online-speech-3-april/",
  "/ആർട്സ്-ഡേ-ഉജ്വല-കാഴ്ചൾക്": "/news/2020/arts-day/",
  "/കരുണയുടെയും-കാരുണ്യത്തി": "/news/2019/naseeruddeen-rahmani/",
  "/മൂല്യബോധത്തിന്റെ-വീണ്ടെ": "/news/2019/campaign-malayalam-news/",
  "/ഇസ്ലാഹി-സെന്‍റര്‍-കാമ്പയ": "/news/2019/islahi-centre-campaign/",
  "/വെളിച്ചം-റിസൾട്ട്-അറിയാൻ": "/news/2019/velicham-result/",
  "/വിവിധ-തരത്തിലുള്ള-കലാ-മത": "/news/2019/arts-competitions/",
  "/ഇസ്ലാഹി-സെന്റർ-ക്യാമ്പയി": "/news/2016/campaign-announced/",
  "/ശൈക്കുൽ-ഇസ്ലാം-ബിൻ-തൈമിയ": "/news/2016/anniversary/",
  "/കേരളം-നദുവത്തുൽ-മുജാഹിദ്": "/news/2015/shareef-kerala-representative/",
};

/** Old post ids (?p=123) */
export const legacyPostIds: Record<string, string> = {
  "2220": "/news/2020/online-speech-3-april/",
  "2177": "/news/2020/arts-day/",
  "1493": "/news/2019/naseeruddeen-rahmani/",
  "1489": "/news/2019/campaign-malayalam-news/",
  "1486": "/news/2019/islahi-centre-campaign/",
  "1484": "/news/2019/velicham-result/",
  "1481": "/news/2019/arts-competitions/",
  "27": "/news/2016/campaign-announced/",
  "30": "/news/2016/anniversary/",
  "34": "/news/2015/shareef-kerala-representative/",
};

const gonePrefixes = ["/rps_result_student/", "/rps_result_course/", "/wp-content/uploads/rps", "/rps-result"];
const gonePaths = new Set(["/wp-login.php", "/xmlrpc.php"]);

export type LegacyMatch = { status: 301; location: string } | { status: 410 } | null;

export function matchLegacy(url: URL): LegacyMatch {
  const p = url.searchParams.get("p") ?? url.searchParams.get("page_id");
  if (url.pathname === "/" && p) {
    const to = legacyPostIds[p];
    return to ? { status: 301, location: to } : { status: 301, location: "/" };
  }
  let path: string;
  try { path = decodeURIComponent(url.pathname); } catch { path = url.pathname; }
  path = path.normalize("NFC");
  const bare = path.length > 1 ? path.replace(/\/+$/, "") : path;
  if (gonePaths.has(bare) || gonePrefixes.some((g) => path.startsWith(g))) return { status: 410 };
  if (bare.startsWith("/wp-admin") || bare.startsWith("/wp-json") || bare === "/feed" || bare.startsWith("/wp-sitemap")) {
    return bare === "/feed" ? { status: 301, location: "/news/rss.xml" } : { status: 410 };
  }
  const to = legacyRedirects[bare];
  return to && to !== path ? { status: 301, location: to } : null;
}

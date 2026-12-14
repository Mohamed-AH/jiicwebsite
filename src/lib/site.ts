/** Site-wide facts. The contact details here are the defaults; editors change them on the Desk (Contact), and the saved ones are copied over these on each server. */
export const site = {
  name: "Jeddah Indian Islahi Center",
  shortName: "JIIC",
  nameMl: "ജിദ്ദ ഇന്ത്യൻ ഇസ്‌ലാഹി സെന്റർ",
  nameAr: "مركز شيخ الإسلام ابن تيمية لتحفيظ القرآن الكريم بجدة",
  nameArEn: "Shaikhul Islam Bin Thaimiya Center Jeddah",
  tagline: "Quran, madrasa and family learning for the Malayali community in Jeddah.",
  url: "https://islahicenter.org",
  timeZone: "Asia/Riyadh",
  address: {
    lines: ["Behind Masjid Malik Saud", "Madinah Road", "Jeddah, Saudi Arabia"],
    mapUrl: "https://www.google.com/maps/search/?api=1&query=Masjid+Malik+Saud+Madinah+Road+Jeddah",
  },
  phones: [
    { label: "Office", display: "012 653 2022", tel: "+966126532022" },
    { label: "Office", display: "012 650 4212", tel: "+966126504212" },
  ],
  mobiles: [
    { label: "Mobile", display: "055 627 4590", tel: "+966556274590", whatsapp: true },
  ],
  email: "jeddahislahicentre@gmail.com",
  social: {
    youtube: "https://www.youtube.com/@JeddahIndianIslahiCenterJIIC",
    youtubeChannelId: "UCloR1QhEtqX57uncjqzXAaw",
    facebook: "https://www.facebook.com/JeddahIndianIslahiCenter/",
    instagram: "https://www.instagram.com/jeddahindianislahicenter/",
  },
};

export type NavItem = { label: string; href: string; ml: string; children?: NavItem[] };

/** Five groups, each with real destinations (14 Dec 2026). Admissions stays a separate button. `ml` is the Malayalam label. */
export const mainNav: NavItem[] = [
  { label: "Home", ml: "ഹോം", href: "/" },
  {
    label: "Classes",
    ml: "ക്ലാസുകൾ",
    href: "/classes/",
    children: [
      { label: "This week's classes", ml: "ഈ ആഴ്ചയിലെ ക്ലാസുകൾ", href: "/classes/" },
      { label: "Activities", ml: "പ്രവർത്തനങ്ങൾ", href: "/activities/" },
    ],
  },
  {
    label: "Education",
    ml: "വിദ്യാഭ്യാസം",
    href: "/learn/",
    children: [
      { label: "Madrasa", ml: "മദ്രസ", href: "/learn/madrasa/" },
      { label: "Al-Fitrah Preschool", ml: "അൽ ഫിത്റ പ്രീസ്കൂൾ", href: "/learn/al-fitrah/" },
      { label: "Tahfeez ul Quran", ml: "തഹ്ഫീളുൽ ഖുർആൻ", href: "/learn/tahfeez/" },
      { label: "Summer Class", ml: "അവധിക്കാല കോഴ്സ്", href: "/learn/summer-class/" },
      { label: "Exam results", ml: "പരീക്ഷാഫലം", href: "/results/" },
    ],
  },
  {
    label: "Media",
    ml: "മീഡിയ",
    href: "/videos/",
    children: [
      { label: "Videos", ml: "വീഡിയോ", href: "/videos/" },
      { label: "Series", ml: "പരമ്പരകൾ", href: "/videos/series/" },
      { label: "Speakers", ml: "പ്രഭാഷകർ", href: "/videos/speakers/" },
      { label: "News & reports", ml: "വാർത്തകളും റിപ്പോർട്ടുകളും", href: "/news/" },
    ],
  },
  {
    label: "About",
    ml: "ഇസ്‌ലാഹി സെന്റർ",
    href: "/about/",
    children: [
      { label: "About JIIC", ml: "ഇസ്‌ലാഹി സെന്ററിനെക്കുറിച്ച്", href: "/about/" },
      { label: "Contact", ml: "ബന്ധപ്പെടുക", href: "/contact/" },
    ],
  },
];

/** Is `path` inside this nav group (the group's own page or any of its children)? */
export function navGroupHas(item: NavItem, path: string, lp: (href: string) => string): boolean {
  const home = lp("/");
  if (item.href === "/") return path === home || path === home.replace(/\/$/, "");
  return [item.href, ...(item.children ?? []).map((c) => c.href)].some((h) => path.startsWith(lp(h)));
}

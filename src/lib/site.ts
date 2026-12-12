/** Site-wide facts. Long-lived values; editors change these through Sveltia CMS (src/content/settings). */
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
    lines: ["Behind Masjid Malik Saud", "Madeena Road", "Jeddah, Saudi Arabia"],
    mapUrl: "https://www.google.com/maps/search/?api=1&query=Masjid+Malik+Saud+Madinah+Road+Jeddah",
  },
  phones: [
    { label: "Office", display: "012 653 2022", tel: "+966126532022" },
    { label: "Office", display: "012 650 4212", tel: "+966126504212" },
  ],
  mobiles: [
    { label: "Mobile", display: "055 627 8966", tel: "+966556278966", whatsapp: true },
    { label: "Mobile", display: "055 180 2962", tel: "+966551802962", whatsapp: true },
  ],
  email: "jeddahislahicentre@gmail.com",
  social: {
    youtube: "https://www.youtube.com/@JeddahIndianIslahiCenterJIIC",
    youtubeChannelId: "UCloR1QhEtqX57uncjqzXAaw",
    facebook: "https://www.facebook.com/JeddahIndianIslahiCenter/",
  },
};

export type NavItem = { label: string; href: string; ml?: string; children?: NavItem[] };

/** Six real destinations, replacing eleven menu items where four were dead "#" links. */
export const mainNav: NavItem[] = [
  {
    label: "Classes & Activities",
    href: "/classes/",
    children: [
      { label: "This week", href: "/classes/" },
      { label: "News & reports", href: "/news/" },
      { label: "Activities", href: "/activities/" },
    ],
  },
  {
    label: "Learn",
    href: "/learn/",
    children: [
      { label: "Madrasa", href: "/learn/madrasa/" },
      { label: "Al-Fitrah Preschool", href: "/learn/al-fitrah/" },
      { label: "Tahfeez ul Quran", href: "/learn/tahfeez/" },
      { label: "Summer Class", href: "/learn/summer-class/" },
    ],
  },
  { label: "Videos", href: "/videos/" },
  { label: "Results", href: "/results/" },
  { label: "About", href: "/about/" },
  { label: "Contact", href: "/contact/" },
];

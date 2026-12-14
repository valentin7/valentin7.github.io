// Everything a visitor reads that isn't a post lives here, so copy edits never touch layout code.
export const site = {
  name: "Valentin Perez",
  handle: "@valentin_pd",
  handleUrl: "https://twitter.com/valentin_pd",
  description: "Passionate about creating value, designing experiences, and understanding.",
  quote: "The best way to predict the future is to invent it.",
  // The Wide Angle Life link whose pages become posts. Set WAL_BLOG_FEED to read from somewhere else, or to "" for none.
  blogFeed: "https://wideanglelife.com/api/published/blog",
  // Post dates from Wide Angle Life are shown as the day it was here.
  timeZone: "America/New_York",
  newsletter: {
    name: "Occasional emails",
    url: "https://valentin-perez-2.kit.com/7d5cc9f071",
    action: "https://app.kit.com/forms/9998254/subscriptions",
  },
  nav: [
    { href: "/", label: "Home" },
    { href: "/about", label: "About" },
    { href: "/writing", label: "Writing" },
    { href: "/projects", label: "Projects" },
    { href: "/favorites", label: "Favorites" },
  ],
  links: [
    { label: "Email", href: "mailto:valpe70@gmail.com" },
    { label: "GitHub", href: "https://github.com/valentin7" },
    { label: "Instagram", href: "https://www.instagram.com/valentinperezd/" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/valentinpe" },
    { label: "Goodreads", href: "https://www.goodreads.com/user/show/76721174-valentin" },
    { label: "X (Twitter)", href: "https://twitter.com/valentin_pd" },
  ],
};

export type Project = {
  name: string;
  what: string;
  note?: string;
  href?: string;
  status: "active" | "building" | "past";
  group: "building" | "experiments";
};

export const projects: Project[] = [
  {
    name: "Studio",
    note: "Co-founder",
    what: "The Self-Actualization Company. Software tools and AI-powered experiences with world-class creators.",
    href: "https://studio.com",
    status: "active",
    group: "building",
  },
  {
    name: "Wide Angle Life",
    note: "Maker",
    what: "A local-first app for planning your whole life.",
    href: "https://wideanglelife.com",
    status: "building",
    group: "building",
  },
  {
    name: "Guinness World Records",
    note: "Challenge",
    what: "Most consecutive L-sit chin-ups (31) and 59 chin-ups in a minute, trained with 20-minute daily workouts.",
    href: "/records",
    status: "active",
    group: "experiments",
  },
  {
    name: "Theodorus frequencies",
    note: "Math x AI",
    what: "Proved exact limiting frequencies for OEIS A172164 on the spiral of Theodorus with a Lean proof, built on a plane with AI agents.",
    href: "https://github.com/valentin7/theodorus-frequencies",
    status: "past",
    group: "experiments",
  },
  {
    name: "Re Human",
    note: "Challenge",
    what: "200+ days learning across 15 different skills every week and blogging publicly every single day.",
    href: "https://medium.com/renaissance-human-lifestyle",
    status: "past",
    group: "experiments",
  },
  {
    name: "valpe",
    note: "Music",
    what: "Songs I sit down to make every 3-4 months beyond improvising on the piano. Hit ~1M streams in year one on Spotify.",
    href: "https://open.spotify.com/artist/2X1ECYYh8O4eEaMrvLtdB4?si=9q0xE7c-TgOokVZ7Lg6q0w",
    status: "active",
    group: "experiments",
  },
];

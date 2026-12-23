// Everything a visitor reads that isn't a post lives here, so copy edits never touch layout code.
export const site = {
  name: "Valentin Perez",
  handle: "@valentin_pd",
  handleUrl: "https://twitter.com/valentin_pd",
  description: "Passionate about creating value, designing experiences, and understanding.",
  quote: "The best way to predict the future is to invent it.",
  // The Wide Angle Life link whose pages become posts. Set WAL_BLOG_FEED to read from somewhere else, or to "" for none.
  blogFeed: "https://wideanglelife.com/api/published/blog",
  // Ids of Wide Angle Life pages to leave off this site, even though they're in the feed.
  // Pages inside a hidden page are left off too.
  hiddenPosts: [
    "01a2722e-e3c8-7dca-b7db-eef4e587e316", // "Test of a post on blog"
    "01a2850c-9156-76e1-83ed-d97e69501cb9", // "Direct Value", until Valentin says it's ready
  ],
  // Ids of Wide Angle Life pages to show as work in progress, on top of any marked "wip" there.
  wipPosts: ["01a2764a-20b2-7f04-ad21-1b1c6744f9a3"], // "Writing might become the new running"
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

export type ProjectArea = "Building" | "AI" | "Fitness" | "Music" | "Math" | "Learning" | "Art";

export type Project = {
  name: string;
  what: string;
  note?: string;
  href?: string;
  area: ProjectArea;
  status: "active" | "building" | "past";
};

export const projects: Project[] = [
  {
    name: "Studio",
    note: "Co-founder",
    what: "The Self-Actualization Company. Software tools and AI-powered experiences with world-class creators.",
    href: "https://studio.com",
    area: "Building",
    status: "active",
  },
  {
    name: "Wide Angle Life",
    note: "Maker",
    what: "A local-first app for planning your whole life.",
    href: "https://wideanglelife.com",
    area: "Building",
    status: "building",
  },
  {
    name: "Building with AI",
    note: "Experiments",
    what: "Exploring how much more one person can create now that AI can augment creativity and turn ideas into real software so quickly.",
    area: "AI",
    status: "active",
  },
  {
    name: "Guinness World Records",
    note: "Chin-ups",
    what: "Most consecutive L-sit chin-ups (31) and 59 chin-ups in a minute, trained with 20-minute daily workouts.",
    href: "/records",
    area: "Fitness",
    status: "active",
  },
  {
    name: "Chasing a 4:30 mile",
    note: "PR: 4:53",
    what: "Inspired by the 4-minute mile story and how much of our ceiling is mental. Working from 4:53 toward 4:30.",
    href: "/mile",
    area: "Fitness",
    status: "building",
  },
  {
    name: "valpe",
    note: "Spotify",
    what: "Piano, songwriting, and producing every 3-4 months. Hit ~1M streams in year one on Spotify.",
    href: "/music",
    area: "Music",
    status: "active",
  },
  {
    name: "Theodorus frequencies",
    note: "Lean proof",
    what: "Fun while on a flight, with AI agents. Lean proof of exact limiting frequencies for OEIS A172164 on the spiral of Theodorus.",
    href: "https://github.com/valentin7/theodorus-frequencies",
    area: "Math",
    status: "past",
  },
  {
    name: "Re Human",
    note: "200+ days",
    what: "200+ days learning across 15 different skills every week and blogging publicly every single day.",
    href: "https://medium.com/renaissance-human-lifestyle",
    area: "Learning",
    status: "past",
  },
];

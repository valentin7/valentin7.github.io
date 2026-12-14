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
  newsletter: { name: "Occasional emails", url: "https://valentin-perez-2.kit.com/7d5cc9f071" },
  nav: [
    { href: "/", label: "Home" },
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

export type Project = { name: string; what: string; note?: string; href?: string; status: "active" | "building" | "past" };

// DRAFT COPY: check every line before this goes live.
export const projects: Project[] = [
  { name: "Studio", note: "Co-founder", what: "Online classes taught by artists. Formerly Monthly.", href: "https://studio.com", status: "active" },
  { name: "Wide Angle Life", note: "Maker", what: "A local-first app for planning a whole life, not just a to-do list.", href: "https://wideanglelife.com", status: "building" },
  { name: "Theodorus frequencies", note: "Math", what: "Exact limiting frequencies for OEIS A172164 on the spiral of Theodorus, with a Lean proof.", href: "https://github.com/valentin7/theodorus-frequencies", status: "active" },
  { name: "Renaissance Human", note: "Writing", what: "A publication on living widely.", href: "https://medium.com/renaissance-human-lifestyle", status: "past" },
  { name: "Daydream", note: "iOS", what: "Turns any text into audio you can listen to anywhere.", href: "https://github.com/valentin7/Daydream", status: "past" },
  { name: "Piano Hero", note: "Brown CS032", what: "Like Guitar Hero, but with your keyboard.", href: "https://github.com/valentin7/pianoHero", status: "past" },
];

// pnpm new "My post title"  →  src/content/writing/my-post-title.md, as a draft.
import { existsSync, writeFileSync } from "node:fs";

const title = process.argv.slice(2).join(" ").trim();
if (!title) {
  console.error('Usage: pnpm new "My post title"');
  process.exit(1);
}
const slug = title.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const path = `src/content/writing/${slug}.md`;
if (existsSync(path)) {
  console.error(`${path} already exists.`);
  process.exit(1);
}
const today = new Date().toISOString().slice(0, 10);
writeFileSync(path, `---\ntitle: ${JSON.stringify(title)}\ndate: ${today}\nsummary: ""\ntags: []\ndraft: true\n---\n\n`);
console.log(`Created ${path}\nRemove "draft: true" when it's ready to publish.`);

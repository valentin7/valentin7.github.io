import { inject } from "@vercel/analytics";
import { startPalette } from "./palette";
import { startWater, type Water } from "./water";

inject();

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = document.getElementById("water") as HTMLCanvasElement | null;
const water: Water | null = canvas && !reduced ? startWater(canvas) : null;

let toastTimer = 0;
function toast(text: string) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = text;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("on"), 2600);
}

startPalette(water, toast);

// On writing posts, fade out surrounding chrome and water while the mouse rests over the reading zone.
const setFocus = (on: boolean) => document.body.classList.toggle("reading-focus", on);

document.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  if (!document.querySelector(".reading-zone")) {
    setFocus(false);
    return;
  }
  const el = e.target as Element | null;
  setFocus(Boolean(el?.closest(".reading-zone")));
}, { passive: true });

document.addEventListener("pointerleave", () => setFocus(false));
window.addEventListener("blur", () => setFocus(false));
document.addEventListener("astro:before-preparation", () => setFocus(false));
document.addEventListener("astro:page-load", () => {
  if (!document.querySelector(".reading-zone")) setFocus(false);
});

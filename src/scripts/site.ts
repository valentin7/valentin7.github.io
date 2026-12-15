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
const resetWaterBtn = document.getElementById("reset-water") as HTMLButtonElement | null;
if (resetWaterBtn && water) {
  resetWaterBtn.addEventListener("click", () => {
    water.resetTint();
    resetWaterBtn.hidden = true;
  });
}

document.addEventListener("astro:page-load", () => {
  if (!document.querySelector(".reading-zone")) setFocus(false);
  document.querySelectorAll<HTMLButtonElement>("[data-ripple-lo]").forEach((btn) => {
    if (btn.dataset.bound) return;
    btn.dataset.bound = "1";
    btn.addEventListener("pointerdown", () => {
      if (!water) return;
      const parse = (v?: string) => v?.split(",").map(Number) as [number, number, number] | undefined;
      const lo = parse(btn.dataset.rippleLo);
      const hi = parse(btn.dataset.rippleHi);
      if (lo && lo.length === 3) {
        water.tint(lo, hi && hi.length === 3 ? hi : undefined, 48);
        if (resetWaterBtn) resetWaterBtn.hidden = false;
      }
    });
  });
});

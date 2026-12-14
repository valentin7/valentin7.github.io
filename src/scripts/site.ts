import { startPalette } from "./palette";
import { startWater, type Water } from "./water";

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = document.getElementById("water") as HTMLCanvasElement | null;
const water: Water | null = canvas && !reduced ? startWater(canvas) : null;

let toastTimer = 0;
function toast(text: string) {
  const el = document.getElementById("toast")!;
  el.textContent = text;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("on"), 2600);
}

startPalette(water, toast);

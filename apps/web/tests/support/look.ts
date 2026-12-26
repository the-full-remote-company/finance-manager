import type { Page } from "@playwright/test";

/**
 * What every page must fulfil at every width since feature 010
 * (specs/010-design-foundation/quickstart.md, step 3).
 */

/** Phones, a tablet and a computer. */
export const LOOK_WIDTHS = [320, 390, 768, 1280] as const;

/** No text below 13 pixels, apart from the marks of the design system (FR-004). */
export async function tooSmall(page: Page, part = ".app-content"): Promise<string[]> {
  return page.locator(part).evaluate((root) => {
    const found: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || (node.textContent ?? "").trim() === "") continue;
      if (parent.closest("script, style, .pill")) continue;
      const size = parseFloat(getComputedStyle(parent).fontSize);
      if (size < 12.99) found.push(`${(node.textContent ?? "").slice(0, 40)}: ${String(size)}`);
    }
    return found;
  });
}

/** Borders of fields and of buttons that have one, below 3:1 to what is around them. */
export async function weakBorders(page: Page, part = ".app-content"): Promise<string[]> {
  return page.locator(part).evaluate((root) => {
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!canvas) return ["no canvas"];
    // Draws the colour, so that every way to write one can be read.
    const luminance = (color: string) => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = [...canvas.getImageData(0, 0, 1, 1).data].map((value) => {
        const part = value / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const clear = (color: string) => /^(transparent|.*[,/] ?0\))$/.test(color);
    const weak: string[] = [];
    for (const control of root.querySelectorAll("input, select, textarea, button, a.btn")) {
      const style = getComputedStyle(control);
      if (!control.checkVisibility() || style.borderTopWidth === "0px") continue;
      if (clear(style.borderTopColor)) continue;
      let ground: Element | null = control.parentElement;
      while (ground && clear(getComputedStyle(ground).backgroundColor)) {
        ground = ground.parentElement;
      }
      const [light = 1, dark = 0] = [
        luminance(style.borderTopColor),
        luminance(ground ? getComputedStyle(ground).backgroundColor : "canvas"),
      ].sort((a, b) => b - a);
      const contrast = (light + 0.05) / (dark + 0.05);
      if (contrast < 3) {
        weak.push(`${control.id || control.textContent.slice(0, 30)}: ${contrast.toFixed(2)}`);
      }
    }
    return weak;
  });
}

/**
 * Leaves out what is allowed on a computer: the rules for names and for the
 * content of fields end there, and a long title takes a second line, because it
 * could not be opened.
 */
export function withoutComputerExceptions(problems: string[], width: number): string[] {
  return problems.filter(
    (problem) =>
      width < 1024 ||
      !/^((reachable|complete) name:|one line: (h2|span\.name) |width: (the content of|".*" does not fit))/.test(
        problem,
      ),
  );
}

/**
 * Leaves out what feature 007 allows with text of 200 %: names, titles and the
 * content of a field may take less room, and a computer shortens names.
 */
export function withoutEnlargedExceptions(problems: string[]): string[] {
  return problems.filter(
    (problem) =>
      !/^((reachable|complete) name:|one line: (h1|h2|h3|span\.name|span\.ui-month-nav__label) |width: (p\.app-topbar__title |the content of|".*" does not fit))/.test(
        problem,
      ),
  );
}

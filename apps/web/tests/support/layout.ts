import { expect, type Page } from "@playwright/test";

/**
 * What every page must fulfil below 1024 pixels
 * (specs/007-phone-layout/contracts/layout.md, "What the tests look for").
 *
 * The checks look at the page as it is drawn: where each text ends, and what
 * cuts it off. Looking only at the width of the whole page finds nothing,
 * because a part that cuts off its content makes the page no wider.
 */

/** The widths of FR-027. */
export const WIDTHS = [320, 360, 390, 768] as const;

const COMPUTER_WIDTH = 1280;

/**
 * Where a name stands: of a commitment, a category, an account, or a section.
 * A new place for names belongs on this list.
 */
const NAMES = [
  ".ui-list-row__name",
  ".ui-card__header .name",
  ".cl-name > span:first-child",
  ".cl-section__title",
  "[data-testid='transfers-list'] h2",
  "[data-testid='transfers-list'] .row__t",
  "[data-testid='transfers-list'] .row__s > span",
  "td:first-child",
].join(", ");

/** Names of accounts in the commitment list, one on each line of the text. */
const ACCOUNTS = ".cl-sub";

/** Titles and amounts stay on one line like names, but may never be shortened. */
const TITLES = "h1, h2, h3, .app-topbar__title, .ui-month-nav__label";
const AMOUNTS = ".amt, .ui-summary__figure, .ui-summary__amount dd";

/** A problem, as "check: element: what is wrong". */
type Problem = string;

/**
 * Runs in the browser and returns what it finds. One function, because the
 * browser gets a copy of it and cannot see anything outside it.
 */
function inspect(selectors: { names: string; accounts: string; titles: string; amounts: string }): {
  problems: Problem[];
  shortened: string[];
} {
  const problems: Problem[] = [];
  const shortened: string[] = [];
  const screenWidth = document.documentElement.clientWidth;
  const tolerance = 1;

  const textOf = (element: Element) => element.textContent.replace(/\s+/g, " ").trim();
  const describe = (element: Element) => {
    const text = textOf(element);
    const label = text.length > 48 ? `${text.slice(0, 45)}...` : text;
    const className = element.getAttribute("class")?.split(" ")[0];
    const tag = element.tagName.toLowerCase();
    return `${tag}${className ? `.${className}` : ""}${element.id ? `#${element.id}` : ""} "${label}"`;
  };

  /** Only for screen readers, like the utility `sr-only`. */
  const forScreenReadersOnly = (element: Element) => {
    for (let part: Element | null = element; part; part = part.parentElement) {
      if (getComputedStyle(part).clipPath === "inset(50%)") return true;
    }
    return false;
  };
  // While a dialog is open, nothing behind it can be read or used.
  const dialog = document.querySelector("dialog[open]");
  const isShown = (element: Element) =>
    (dialog === null || dialog.contains(element)) &&
    element.checkVisibility({ visibilityProperty: true }) &&
    !forScreenReadersOnly(element);

  /** The part of the screen in which `element` can be seen, left to right. */
  const placeOf = (element: Element) => {
    let left = 0;
    let right = screenWidth;
    let cutBy = "the screen";
    for (let part: Element | null = element; part; part = part.parentElement) {
      if (part === document.body || part === document.documentElement) break;
      if (getComputedStyle(part).overflowX === "visible") continue;
      const box = part.getBoundingClientRect();
      const inner = box.left + part.clientLeft;
      if (inner > left) left = inner;
      if (inner + part.clientWidth < right) {
        right = inner + part.clientWidth;
        cutBy = describe(part);
      }
    }
    return { left, right, cutBy };
  };

  const textNodes: Text[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || (node.textContent ?? "").trim() === "") continue;
    if (parent.closest("script, style, option, noscript, textarea")) continue;
    if (isShown(parent)) textNodes.push(node as Text);
  }
  const rectsOf = (node: Node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return [...range.getClientRects()];
  };

  // 1. Nothing is wider than its place. Names have their own rules below.
  if (document.documentElement.scrollWidth > screenWidth + tolerance) {
    problems.push(
      `width: the page is ${String(document.documentElement.scrollWidth)} pixels wide on a screen of ${String(screenWidth)}`,
    );
  }
  for (const node of textNodes) {
    const parent = node.parentElement;
    if (!parent || parent.closest(`${selectors.names}, ${selectors.accounts}`)) continue;
    const place = placeOf(parent);
    const rects = rectsOf(node);
    if (rects.length === 0) continue;
    const left = Math.min(...rects.map((rect) => rect.left));
    const right = Math.max(...rects.map((rect) => rect.right));
    if (right > place.right + tolerance || left < place.left - tolerance) {
      problems.push(
        `width: ${describe(parent)} reaches from ${String(Math.round(left))} to ${String(Math.round(right))}, but ${place.cutBy} ends at ${String(Math.round(place.right))}`,
      );
    }
  }
  const controls = "a, button, input, select, textarea, [role='button'], [role='link'], summary";
  for (const control of document.querySelectorAll<HTMLElement>(controls)) {
    if (!isShown(control)) continue;
    const box = control.getBoundingClientRect();
    const place = placeOf(control.parentElement ?? control);
    if (box.right > place.right + tolerance || box.left < place.left - tolerance) {
      problems.push(
        `width: ${describe(control)} reaches from ${String(Math.round(box.left))} to ${String(Math.round(box.right))}, but ${place.cutBy} ends at ${String(Math.round(place.right))}`,
      );
    }
    if (
      control instanceof HTMLInputElement &&
      control.scrollWidth > control.clientWidth + tolerance
    ) {
      problems.push(`width: the content of ${describe(control)} does not fit into the field`);
    }
    // The browser does not say whether the chosen entry fits, so it is measured.
    if (control instanceof HTMLSelectElement) {
      const style = getComputedStyle(control);
      const pen = document.createElement("canvas").getContext("2d");
      if (pen) {
        pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const chosen = control.selectedOptions[0]?.text ?? "";
        const room =
          control.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        // FR-021: readable as far as the width allows. 30 letters are promised.
        if (chosen.length <= 30 && pen.measureText(chosen).width > room + tolerance) {
          problems.push(
            `width: "${chosen}" does not fit into the list ${describe(control).split(" ")[0] ?? ""}`,
          );
        }
      }
    }
    // Nor does it say whether a complete date fits beside the calendar sign.
    if (control instanceof HTMLInputElement && control.type === "date") {
      const style = getComputedStyle(control);
      const pen = document.createElement("canvas").getContext("2d");
      const room =
        control.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      if (pen) {
        pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        if (pen.measureText("30.12.2026").width + 20 > room + tolerance) {
          problems.push(`width: a date does not fit into ${describe(control)}`);
        }
      }
    }
  }

  // 2. Names, titles and amounts are one line high.
  const oneLine = [selectors.names, selectors.titles, selectors.amounts].join(", ");
  for (const element of document.querySelectorAll(oneLine)) {
    if (!isShown(element) || element.querySelector("[aria-expanded='true']")) continue;
    if (element.matches("[aria-expanded='true']")) continue;
    let lines = 0;
    let bottom = -Infinity;
    const rects = textNodes
      .filter((node) => element.contains(node))
      .flatMap(rectsOf)
      .sort((a, b) => a.top - b.top);
    for (const rect of rects) {
      if (rect.top >= bottom - rect.height / 2) lines += 1;
      bottom = Math.max(bottom, rect.bottom);
    }
    if (lines > 1) problems.push(`one line: ${describe(element)} takes ${String(lines)} lines`);
  }

  // 3. From 360 pixels on, names of up to 30 letters are complete.
  // 4. Every shortened name can be shown completely.
  for (const element of document.querySelectorAll<HTMLElement>(selectors.names)) {
    if (!isShown(element)) continue;
    const nodes = textNodes.filter((node) => element.contains(node));
    const cut = nodes.some((node) => {
      const parent = node.parentElement ?? element;
      const place = placeOf(parent);
      return (
        parent.scrollWidth > parent.clientWidth + tolerance ||
        rectsOf(node).some((rect) => rect.right > place.right + tolerance)
      );
    });
    if (!cut) continue;
    const name = textOf(element);
    if (screenWidth >= 360 && name.length <= 30) {
      problems.push(
        `complete name: ${describe(element)} is shortened to ${String(Math.round(element.clientWidth))} pixels`,
      );
    }
    // An entry of the commitment list opens the commitment, which shows the name.
    if (element.closest(".cl-row")) continue;
    // Behind the open menu nothing can be pressed, and must not be (FR-014).
    if (element.closest("[inert]")) continue;
    const button =
      element.closest("button[aria-expanded]") ?? element.querySelector("button[aria-expanded]");
    if (button === null) {
      problems.push(`reachable name: ${describe(element)} is shortened and cannot be opened`);
    } else {
      shortened.push(name);
    }
  }

  // 1 to 3 for the accounts of a commitment: each on one line, and complete up
  // to 30 letters. The entry opens the commitment, so check 4 does not apply.
  for (const node of textNodes) {
    const parent = node.parentElement;
    if (!parent?.matches(selectors.accounts)) continue;
    const place = placeOf(parent);
    let start = 0;
    for (const line of node.data.split("\n")) {
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + line.length);
      start += line.length + 1;
      const rects = [...range.getClientRects()].filter((rect) => rect.width > 0);
      const name = line.replace("→ ", "");
      // The "…" of a shortened name is a box of its own on the same line.
      const lines = new Set(rects.map((rect) => Math.round(rect.top))).size;
      if (lines !== 1) {
        problems.push(`one line: account "${name}" takes ${String(lines)} lines`);
      }
      const cut = rects.some((rect) => rect.right > place.right + tolerance);
      if (cut && screenWidth >= 360 && name.length <= 30) {
        problems.push(`complete name: account "${name}" is shortened`);
      }
    }
  }

  // 5. Everything that can be tapped is at least 44 by 44.
  for (const control of document.querySelectorAll<HTMLElement>(controls)) {
    if (!isShown(control)) continue;
    const sentence =
      control.tagName === "A" &&
      [...(control.parentElement?.childNodes ?? [])].some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
      );
    if (sentence) continue;
    const box = control.getBoundingClientRect();
    if (Math.min(box.width, box.height) < 43.9) {
      problems.push(
        `target: ${describe(control)} is ${String(Math.round(box.width))} by ${String(Math.round(box.height))}`,
      );
    }
  }

  // 6. On a phone, no text is smaller than 13 pixels, apart from the marks.
  if (screenWidth < 768) {
    for (const node of textNodes) {
      const parent = node.parentElement;
      if (!parent || parent.closest(".pill")) continue;
      const size = parseFloat(getComputedStyle(parent).fontSize);
      if (size < 12.99) {
        problems.push(
          `text size: ${describe(parent)} has ${String(Math.round(size * 10) / 10)} pixels`,
        );
      }
    }
  }

  return { problems, shortened };
}

/** Everything that breaks one of the six checks, each with the element's name. */
export async function layoutProblems(page: Page): Promise<Problem[]> {
  const selectors = { names: NAMES, accounts: ACCOUNTS, titles: TITLES, amounts: AMOUNTS };
  const { problems, shortened } = await page.evaluate(inspect, selectors);

  // Check 4 goes on here: pressing a shortened name really shows all of it.
  for (const name of new Set(shortened)) {
    const button = page.getByRole("button", { name, exact: true }).first();
    await button.click();
    const complete = await button.evaluate(
      (element) =>
        element.getAttribute("aria-expanded") === "true" &&
        element.scrollWidth <= element.clientWidth + 1,
    );
    if (!complete)
      problems.push(`reachable name: pressing "${name.slice(0, 45)}" does not show it`);
    await button.click();
  }
  return problems;
}

/** Puts the page at `width` and waits until it is drawn that way. */
export async function setWidth(page: Page, width: number, height = 844): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
}

/** Runs the six checks on the page as it is open, at every width of FR-027. */
export async function expectLayoutAtEveryWidth(page: Page, name: string): Promise<void> {
  for (const width of WIDTHS) {
    await setWidth(page, width);
    const problems = await layoutProblems(page);
    expect
      .soft(problems, [`${name} at ${String(width)} pixels:`, ...problems].join("\n  "))
      .toEqual([]);
  }
}

/** The texts of the page itself, without top bar and navigation. */
async function visibleTexts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const root = document.querySelector(".app-content") ?? document.querySelector("main");
    if (!root) return [];
    const texts: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
      if (!parent || text === "") continue;
      // The title is in the top bar below 1024 pixels, the other three are the
      // exemptions of FR-007 and contracts/layout.md.
      if (parent.closest("script, style, option, textarea, h1, .cl-icon, th, .cl-edit-btn"))
        continue;
      // Above the bars of the twelve months, a phone shows two amounts at most and
      // the first letter of a month (feature 010, FR-029). The list below them has
      // all of it, which feature-010-twelve-months checks.
      if (parent.closest(".ui-outlook__amount, .ui-outlook__name")) continue;
      if (!parent.checkVisibility({ visibilityProperty: true })) continue;

      // The part of the text that nothing cuts off. Without any, it is missing.
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      let left = box.left;
      let right = box.right;
      let screenReaderOnly = false;
      for (
        let part: Element | null = parent;
        part && part !== document.body;
        part = part.parentElement
      ) {
        const style = getComputedStyle(part);
        if (style.clipPath === "inset(50%)") screenReaderOnly = true;
        if (style.overflowX === "visible") continue;
        const place = part.getBoundingClientRect();
        left = Math.max(left, place.left);
        right = Math.min(right, place.right);
      }
      if (!screenReaderOnly && right - left > 1) texts.push(text);
    }
    return texts;
  });
}

/**
 * FR-007: everything a page shows on a computer is there on a phone too.
 * Returns what is missing.
 */
export async function missingOnPhone(page: Page): Promise<string[]> {
  await setWidth(page, COMPUTER_WIDTH, 800);
  const onComputer = await visibleTexts(page);
  await setWidth(page, 390);
  const onPhone = await visibleTexts(page);
  for (const text of onPhone) {
    const index = onComputer.indexOf(text);
    if (index >= 0) onComputer.splice(index, 1);
  }
  return onComputer;
}

/**
 * Opens the navigation if it is behind the menu button. Does nothing when the
 * side navigation is visible, as on a computer.
 */
export async function openMenu(page: Page): Promise<void> {
  const navigation = page.locator(".app-sidebar");
  // The page is there once one of the two ways to navigate is.
  await expect(
    page.locator(".app-topbar, .app-sidebar").filter({ visible: true }).first(),
  ).toBeVisible();
  // Until the page has started, a click on the button is lost.
  await expect(async () => {
    if (!(await navigation.isVisible())) {
      await page.getByRole("button", { name: "Menü", exact: true }).click();
    }
    await expect(navigation).toBeVisible({ timeout: 1_000 });
  }).toPass();
}

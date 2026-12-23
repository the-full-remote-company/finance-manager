import { expect, type APIRequestContext, type Page, type Route } from "@playwright/test";
import { registerAndConfirmViaApi, uniqueEmail } from "./account.js";
import { firstOfMonth } from "./amount-entry.js";

/**
 * What the specs of feature 006 share: an account whose months can be told
 * apart by their figures, and control over when the answer for a month arrives.
 *
 * The data is created over the API. These specs are about what a page shows for
 * a month and must not fail because of a form.
 */

export type Presentation = "cash" | "smoothed";

/** The month `offset` months from now, as "2026-12". */
export function monthAt(offset: number): string {
  return firstOfMonth(offset).slice(0, 7);
}

export interface Workspace {
  readonly cookie: string;
  create(procedure: string, data: Record<string, unknown>): Promise<string>;
}

export async function createWorkspace(
  request: APIRequestContext,
  label: string,
): Promise<Workspace> {
  const { cookie } = await registerAndConfirmViaApi(request, uniqueEmail("months", label));
  return {
    cookie,
    async create(procedure, data) {
      const response = await request.post(`/api/trpc/${procedure}`, { headers: { cookie }, data });
      expect(response.ok(), await response.text()).toBe(true);
      return ((await response.json()) as { result: { data: { id: string } } }).result.data.id;
    },
  };
}

/** Signs the browser in without a form. */
export async function signInWith(page: Page, workspace: Workspace): Promise<void> {
  const [name = "", value = ""] = workspace.cookie.split("=");
  await page.context().addCookies([
    {
      name,
      value,
      domain: "localhost",
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
}

/**
 * Expenses that differ in every month, all of them transferred to "Depot":
 *
 *   month            cash        smoothed
 *   this month       1.200,00    1.000,00
 *   next month         950,00    1.050,00
 *   the one after      975,00    1.075,00
 */
export const TOTALS = {
  cash: ["1.200,00", "950,00", "975,00"],
  smoothed: ["1.000,00", "1.050,00", "1.075,00"],
} as const;

export async function createDistinctMonths(request: APIRequestContext): Promise<Workspace> {
  const workspace = await createWorkspace(request, "distinct");
  const giro = await workspace.create("accounts.create", { name: "Girokonto" });
  const depot = await workspace.create("accounts.create", { name: "Depot" });
  const categoryId = await workspace.create("categories.create", {
    name: "Wohnen",
    direction: "expense",
  });
  const expense = (name: string, minor: string, offset: number, rhythm = "monthly") =>
    workspace.create("commitments.create", {
      name,
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId: giro,
      transferAccountId: depot,
      rhythm,
      ...(rhythm === "monthly" ? {} : { anchorMonth: monthAt(offset) }),
      startDate: firstOfMonth(offset),
      initialAmount: { minor, currency: "EUR" },
    });
  await expense("Miete", "90000", 0);
  await expense("Versicherung", "30000", 0, "quarterly");
  await expense("Strom", "5000", 1);
  await expense("Zeitung", "2500", 2);
  return workspace;
}

/**
 * Twelve categories with one expense each, the same in every month. The figures
 * are longer than the navigation beside them, so the page gets shorter when
 * they disappear.
 */
export async function createLongMonths(request: APIRequestContext): Promise<Workspace> {
  const workspace = await createWorkspace(request, "long");
  const giro = await workspace.create("accounts.create", { name: "Girokonto" });
  const depot = await workspace.create("accounts.create", { name: "Depot" });
  for (let index = 1; index <= 12; index += 1) {
    const categoryId = await workspace.create("categories.create", {
      name: `Kategorie ${String(index)}`,
      direction: "expense",
    });
    await workspace.create("commitments.create", {
      name: `Posten ${String(index)}`,
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId: giro,
      transferAccountId: depot,
      rhythm: "monthly",
      startDate: firstOfMonth(-1),
      initialAmount: { minor: "10000", currency: "EUR" },
    });
  }
  return workspace;
}

/**
 * Decides when the answer for a month arrives, or that it fails. Everything
 * that is not held or failed goes to the server as usual.
 */
export interface Answers {
  hold(month: string, presentation?: Presentation): void;
  /** Lets held answers arrive, and returns once the page had time to react. */
  release(month: string, presentation?: Presentation): Promise<void>;
  fail(month: string): void;
  recover(month: string): void;
}

export async function controlAnswers(page: Page): Promise<Answers> {
  const gates = new Map<string, { opened: Promise<void>; open: () => void }>();
  const waiting = new Map<string, Promise<void>[]>();
  const failing = new Set<string>();

  const keyOf = (month: string, presentation?: string) => `${month}:${presentation ?? "any"}`;

  await page.route(/\/api\/trpc\/(dashboard|transfers)\.month\?/, async (route: Route) => {
    const input = JSON.parse(new URL(route.request().url()).searchParams.get("input") ?? "{}") as {
      month: string;
      presentation?: string;
    };
    if (failing.has(input.month)) {
      await route.fulfill({ status: 500, contentType: "text/plain", body: "unavailable" });
      return;
    }
    const key = [keyOf(input.month, input.presentation), keyOf(input.month)].find((candidate) =>
      gates.has(candidate),
    );
    const gate = key === undefined ? undefined : gates.get(key);
    if (key === undefined || gate === undefined) {
      await route.continue();
      return;
    }
    const answer = (async () => {
      const response = await route.fetch();
      await gate.opened;
      // The page may be gone by now, which is one of the cases under test.
      await route.fulfill({ response }).catch(() => undefined);
    })();
    waiting.set(key, [...(waiting.get(key) ?? []), answer]);
    await answer;
  });

  return {
    hold(month, presentation) {
      let open = (): void => undefined;
      const opened = new Promise<void>((resolve) => {
        open = resolve;
      });
      gates.set(keyOf(month, presentation), { opened, open });
    },
    async release(month, presentation) {
      const key = keyOf(month, presentation);
      const answers = waiting.get(key) ?? [];
      expect(answers.length, `the page asked for ${key}`).toBeGreaterThan(0);
      gates.get(key)?.open();
      await Promise.all(answers);
      await page.waitForTimeout(150);
    },
    fail(month) {
      failing.add(month);
    },
    recover(month) {
      failing.delete(month);
    },
  };
}

/**
 * Feature 007: the names and amounts that are hardest to fit. 30 letters must
 * be complete from 360 pixels on (FR-003), 200 are the most a commitment can
 * have. Categories and accounts accept 120 letters, so theirs end there.
 */
export const NAME_30 = "Berufsunfähigkeitsversicherung";
/** With gaps, so it could wrap, which it must not. */
export const NAME_30_WORDS = "Kindergarten und Hort Nordwest";
export const NAME_200 = "Beitrag zur Gemeinschaft der Eigentümer "
  .repeat(5)
  .trim()
  .padEnd(200, "x");
/** One word without a gap. */
export const WORD_200 = "Donaudampfschifffahrtsgesellschaft".repeat(6).slice(0, 200);
export const LONG_DESCRIPTION =
  "Abschlag für das laufende Jahr. Zählerstand im Januar melden, sonst wird geschätzt.\n" +
  "Kundennummer und Vertrag liegen im Ordner Wohnung, zweites Fach von oben.";

export interface LayoutWorkspace extends Workspace {
  /** A commitment with everything a commitment can have. */
  readonly commitmentId: string;
}

/**
 * A household for the layout tests: long names everywhere, amounts of seven
 * digits before the comma, a near deadline, a share, a reserve, and expenses
 * above the income, so that the month ends with a shortfall.
 */
export async function createLayoutWorkspace(request: APIRequestContext): Promise<LayoutWorkspace> {
  const workspace = await createWorkspace(request, "layout");
  const account = (name: string, note?: string) =>
    workspace.create("accounts.create", note === undefined ? { name } : { name, note });
  const giro = await account("Girokonto", "Gehaltseingang und laufende Kosten");
  const account30 = await account(NAME_30_WORDS, LONG_DESCRIPTION);
  const accountLong = await account(NAME_200.slice(0, 120));
  const accountWord = await account(WORD_200.slice(0, 120));

  const category = (name: string, direction = "expense") =>
    workspace.create("categories.create", { name, direction });
  const income = await category("Gehalt", "income");
  const category30 = await category(NAME_30);
  const categoryLong = await category(NAME_200.slice(0, 120));
  const categoryWord = await category(WORD_200.slice(0, 120));
  const saving = await category("Sparen");

  const commitment = (name: string, categoryId: string, minor: string, more = {}) =>
    workspace.create("commitments.create", {
      name,
      direction: "expense",
      kind: "expense",
      categoryId,
      sourceAccountId: giro,
      rhythm: "monthly",
      startDate: firstOfMonth(-2),
      initialAmount: { minor, currency: "EUR" },
      ...more,
    });
  const nearDeadline = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);

  await commitment("Gehalt", income, "123456789", { direction: "income" });
  const commitmentId = await commitment(NAME_30, category30, "999999999", {
    sourceAccountId: account30,
    transferAccountId: accountLong,
    sharePercent: 45,
    noticeDeadline: nearDeadline,
    endDate: firstOfMonth(24),
    description: LONG_DESCRIPTION,
  });
  await commitment(NAME_30_WORDS, category30, "4550", { transferAccountId: account30 });
  await commitment(NAME_200, categoryLong, "123456789", {
    transferAccountId: accountWord,
    noticeDeadline: nearDeadline,
  });
  await commitment(WORD_200, categoryWord, "1290", { description: WORD_200 });
  // Not due this month: the smoothed view marks it.
  await commitment("Kfz-Versicherung", category30, "48960", {
    rhythm: "yearly",
    anchorMonth: monthAt(2),
  });
  await commitment("Notgroschen", saving, "25000", {
    kind: "reserve",
    transferAccountId: account30,
    sharePercent: 50,
  });

  await workspace.create("amounts.add", {
    commitmentId,
    effectiveFrom: firstOfMonth(1),
    amount: { minor: "999999999", currency: "EUR" },
  });
  await workspace.create("overrides.set", {
    commitmentId,
    month: monthAt(1),
    amount: { minor: "999999999", currency: "EUR" },
  });
  return { ...workspace, commitmentId };
}

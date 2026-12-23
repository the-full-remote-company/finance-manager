import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * The examples of FR-002 to FR-008 (feature 005), shared by every place where
 * an amount can be entered, so that all of them are held to the same rules
 * (FR-001, SC-001).
 */

/** What a text becomes: what the field shows, and how the app shows the stored amount. */
interface Readable {
  text: string;
  field: string;
  stored: string;
}

/** FR-002 to FR-005, typed key by key. */
const TYPED: Readable[] = [
  { text: "3000", field: "3000", stored: "3.000,00 €" },
  { text: "12,5", field: "12,5", stored: "12,50 €" },
  { text: "3000,00", field: "3000,00", stored: "3.000,00 €" },
  { text: "12.50", field: "12,50", stored: "12,50 €" },
  { text: "3456.78", field: "3456,78", stored: "3.456,78 €" },
  { text: "3 000,00", field: "3 000,00", stored: "3.000,00 €" },
  { text: "3.00", field: "3,00", stored: "3,00 €" },
  { text: "1.2,5", field: "1,25", stored: "1,25 €" },
];

/** FR-003 to FR-005 and FR-008, put in all at once. */
const PASTED: Readable[] = [
  { text: "3000", field: "3000,00", stored: "3.000,00 €" },
  { text: "12.50", field: "12,50", stored: "12,50 €" },
  { text: "3.000", field: "3000,00", stored: "3.000,00 €" },
  { text: "1.234.567,89", field: "1234567,89", stored: "1.234.567,89 €" },
  { text: "3 000,00", field: "3000,00", stored: "3.000,00 €" },
  { text: " 3.000,00 € ", field: "3000,00", stored: "3.000,00 €" },
  { text: "€ 50", field: "50,00", stored: "50,00 €" },
  { text: "999.999.999,99", field: "999999999,99", stored: "999.999.999,99 €" },
];

const MISSING = /Bitte einen Betrag eingeben, zum Beispiel 1250,50\./;
const NEGATIVE = /ohne Minuszeichen/;
const TOO_LARGE = /höchstens 999\.999\.999,99 €/;
export const TOO_MANY_DECIMALS = /Tausender bitte ohne Trennzeichen eingeben, zum Beispiel 3000/;
const UNREADABLE = /Dieser Betrag ist nicht lesbar/;

interface Refused {
  text: string;
  field: string;
  message: RegExp;
}

/** FR-006 and FR-007, typed key by key. */
const REFUSED_TYPED: Refused[] = [
  { text: "3.000", field: "3,000", message: TOO_MANY_DECIMALS },
  { text: "3.000,00", field: "3,00000", message: TOO_MANY_DECIMALS },
  { text: "12,345", field: "12,345", message: TOO_MANY_DECIMALS },
  { text: ",50", field: ",50", message: UNREADABLE },
  { text: "3,", field: "3,", message: UNREADABLE },
  { text: "12abc", field: "12abc", message: UNREADABLE },
  { text: "1e5", field: "1e5", message: UNREADABLE },
  { text: "-50", field: "-50", message: NEGATIVE },
  { text: "1000000000", field: "1000000000", message: TOO_LARGE },
];

/** FR-006 to FR-008, put in all at once. The text stays visible unchanged. */
const REFUSED_PASTED: Refused[] = [
  { text: "", field: "", message: MISSING },
  { text: "   ", field: "   ", message: MISSING },
  { text: "12,345", field: "12,345", message: TOO_MANY_DECIMALS },
  { text: "3,000", field: "3,000", message: TOO_MANY_DECIMALS },
  { text: "1.23.456", field: "1.23.456", message: UNREADABLE },
  { text: "12.3456", field: "12.3456", message: UNREADABLE },
  { text: "0.500", field: "0.500", message: UNREADABLE },
  { text: "3,000.00", field: "3,000.00", message: UNREADABLE },
  { text: "-950,00 €", field: "-950,00 €", message: NEGATIVE },
  { text: "1.000.000.000", field: "1.000.000.000", message: TOO_LARGE },
];

async function type(field: Locator, text: string): Promise<void> {
  await field.fill("");
  await field.pressSequentially(text);
}

async function paste(field: Locator, text: string): Promise<void> {
  await field.fill("");
  await field.fill(text);
}

/** Saves every refused example and checks that nothing leaves the browser. */
export async function expectRefusals(
  page: Page,
  field: Locator,
  save: Locator,
  path: RegExp,
): Promise<void> {
  const sent: string[] = [];
  page.on("request", (request) => {
    if (path.test(request.url())) sent.push(request.url());
  });

  for (const [enter, examples] of [
    [type, REFUSED_TYPED],
    [paste, REFUSED_PASTED],
  ] as const) {
    for (const { text, field: shown, message } of examples) {
      await test.step(`${enter.name} ${JSON.stringify(text)}`, async () => {
        await enter(field, text);
        await expect(field).toHaveValue(shown);
        await expect(field).not.toHaveAttribute("aria-invalid");

        await save.click();

        // FR-011: announced, connected to the field, and not by colour alone.
        await expect(field).toHaveAttribute("aria-invalid", "true");
        await expect(field).toHaveAccessibleDescription(message);
        await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
        await expect(field).toBeFocused();
        // FR-009: the text stays as it was.
        await expect(field).toHaveValue(shown);
      });
    }
  }

  expect(sent, "a refused amount must not be sent").toEqual([]);
}

export const EXAMPLES = [
  ...TYPED.map((example) => ({ ...example, enter: type })),
  ...PASTED.map((example) => ({ ...example, enter: paste })),
];

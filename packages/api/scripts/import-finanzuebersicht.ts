/**
 * One-shot import of Finanzübersicht.xlsx into the app.
 *
 * Usage:
 *   IMPORT_EMAIL=you@example.com IMPORT_PASSWORD=yourpassword \
 *     pnpm tsx scripts/import-finanzuebersicht.ts
 */
import { createDatabase, createPool } from "@finance/db";
import type { Context } from "../src/context.js";
import { appRouter } from "../src/router.js";

const appPool = createPool({
  connectionString: process.env.DATABASE_URL ?? "postgres://app:app@localhost:5432/finance",
});
const db = createDatabase(appPool);

const EMAIL    = process.env.IMPORT_EMAIL    ?? "";
const PASSWORD = process.env.IMPORT_PASSWORD ?? "";

if (!EMAIL || !PASSWORD) {
  console.error("Set IMPORT_EMAIL and IMPORT_PASSWORD");
  process.exit(1);
}

// ── 1. Sign in ────────────────────────────────────────────────────────────

let sessionToken: string | undefined;
const anonCtx: Context = {
  db,
  sessionToken: null,
  ip: null,
  setSessionCookie: (t) => { sessionToken = t; },
};
const anon = appRouter.createCaller(anonCtx);
await anon.auth.signIn({ email: EMAIL, password: PASSWORD });
if (!sessionToken) { console.error("Sign-in failed"); process.exit(1); }

const ctx: Context = { db, sessionToken, ip: null };
const c = appRouter.createCaller(ctx);
console.log("✓ Signed in");

// ── Helper ────────────────────────────────────────────────────────────────

const TODAY = (() => {
  const d = new Date();
  return `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
})();

function eur(amount: number): { minor: string; currency: string } {
  return { minor: String(Math.round(amount * 100)), currency: "EUR" };
}

async function mkAccount(name: string): Promise<string> {
  const existing = (await c.accounts.list({})).find((a) => a.name === name);
  if (existing) return existing.id;
  const { id } = await c.accounts.create({ name });
  return id;
}

async function mkCategory(name: string, direction: "income" | "expense"): Promise<string> {
  const existing = (await c.categories.list({})).find((a) => a.name === name);
  if (existing) return existing.id;
  const { id } = await c.categories.create({ name, direction });
  return id;
}

type CommitmentInput = {
  name: string;
  direction: "income" | "expense";
  kind?: "expense" | "reserve";
  categoryId: string;
  sourceAccountId: string;
  transferAccountId?: string;
  amount: number;
};

async function mkCommitment(input: CommitmentInput): Promise<void> {
  if (input.amount <= 0) return;
  const existing = (await c.commitments.list({})).find((x) => x.name === input.name);
  if (existing) { console.log(`  skip (exists): ${input.name}`); return; }
  await c.commitments.create({
    name:              input.name,
    direction:         input.direction,
    kind:              input.kind ?? "expense",
    categoryId:        input.categoryId,
    sourceAccountId:   input.sourceAccountId,
    transferAccountId: input.transferAccountId,
    rhythm:            "monthly",
    startDate:         TODAY,
    initialAmount:     eur(input.amount),
  });
  console.log(`  ✓ ${input.name} (${input.amount.toFixed(2)} €)`);
}

// ── 2. Accounts ───────────────────────────────────────────────────────────

console.log("\n── Konten ──");
const ACC = {
  festkosten:   await mkAccount("C24 - Festkosten"),
  giroD:        await mkAccount("C24 - Giro Dennis"),
  giroM:        await mkAccount("C24 - Giro Melle"),
  dkbL17:       await mkAccount("DKB - Lorenzstr. 17"),
  urlaub:       await mkAccount("C24 - Urlaub"),
  anschaffD:    await mkAccount("C24 - Anschaffungen Dennis"),
  ing:          await mkAccount("ING - Depotkonto"),
  zoeyKid:      await mkAccount("DKB - Kinderkonto Zoey"),
  sparenMarlen: await mkAccount("C24 - Sparen Marleen"),
  tradeRep:     await mkAccount("Trade Republik"),
  lbsD:         await mkAccount("LBS - Bausparer Dennis"),
};
console.log("✓ Konten angelegt");

// ── 3. Categories ─────────────────────────────────────────────────────────

console.log("\n── Kategorien ──");
const CAT = {
  // Income
  gehalt:       await mkCategory("Gehalt",                      "income"),
  miete_ein:    await mkCategory("Mieteinnahmen",               "income"),
  kindergeld:   await mkCategory("Kindergeld",                  "income"),
  // Expense
  wohnen:       await mkCategory("Wohnen",                      "expense"),
  auto:         await mkCategory("Auto",                        "expense"),
  zoey:         await mkCategory("Zoey",                        "expense"),
  eigL17:       await mkCategory("Eigentum Lorenzstr. 17",      "expense"),
  eigL13:       await mkCategory("Eigentum Lorenzstr. 13",      "expense"),
  eigJRA:       await mkCategory("Eigentum Johannes-Rau-Allee", "expense"),
  versich:      await mkCategory("Versicherungen",              "expense"),
  abos:         await mkCategory("Abos & Gebühren",             "expense"),
  familie:      await mkCategory("Familienunterstützung",       "expense"),
  taschengeld:  await mkCategory("Taschengeld & Freizeit",      "expense"),
  kredite:      await mkCategory("Kredite",                     "expense"),
  geschenke:    await mkCategory("Geschenke",                   "expense"),
  budget:       await mkCategory("Monatliche Budgets",          "expense"),
  // Reserves
  altersvorsorge: await mkCategory("Altersvorsorge",            "expense"),
  altersZoey:   await mkCategory("Altersvorsorge Zoey",         "expense"),
  ruecklagen:   await mkCategory("Rücklagen",                   "expense"),
};
console.log("✓ Kategorien angelegt");

// ── 4. Income commitments ─────────────────────────────────────────────────

console.log("\n── Einnahmen ──");
await mkCommitment({ name: "Gehalt Dennis",                        direction: "income", categoryId: CAT.gehalt,    sourceAccountId: ACC.giroD,     amount: 6271.00 });
await mkCommitment({ name: "Gehalt Melanie",                       direction: "income", categoryId: CAT.gehalt,    sourceAccountId: ACC.giroM,     amount: 3594.00 });
await mkCommitment({ name: "Kindergeld",                           direction: "income", categoryId: CAT.kindergeld, sourceAccountId: ACC.giroM,    amount:  259.00 });
await mkCommitment({ name: "Lorenzstr. 17 - Mieteinnahmen Wohnung", direction: "income", categoryId: CAT.miete_ein, sourceAccountId: ACC.dkbL17,  amount:  670.00 });
await mkCommitment({ name: "Lorenzstr. 17 - Mieteinnahmen Parkplatz", direction: "income", categoryId: CAT.miete_ein, sourceAccountId: ACC.dkbL17, amount:   30.00 });
await mkCommitment({ name: "Lorenzstr. 17 - Nebenkostenvorauszahlung", direction: "income", categoryId: CAT.miete_ein, sourceAccountId: ACC.dkbL17, amount: 325.00 });
await mkCommitment({ name: "Lorenzstr. 13 - Mieteinnahmen",        direction: "income", categoryId: CAT.miete_ein, sourceAccountId: ACC.festkosten, amount: 600.00 });
await mkCommitment({ name: "Lorenzstr. 13 - Nebenkostenvorauszahlung", direction: "income", categoryId: CAT.miete_ein, sourceAccountId: ACC.festkosten, amount: 220.00 });

// ── 5. Expense: Wohnen ────────────────────────────────────────────────────

console.log("\n── Wohnen ──");
await mkCommitment({ name: "Miete",                        direction: "expense", categoryId: CAT.wohnen, sourceAccountId: ACC.festkosten, amount: 1750.00 });
await mkCommitment({ name: "Nebenkosten",                  direction: "expense", categoryId: CAT.wohnen, sourceAccountId: ACC.festkosten, amount:  240.00 });
await mkCommitment({ name: "Strom",                        direction: "expense", categoryId: CAT.wohnen, sourceAccountId: ACC.festkosten, amount:  232.00 });
await mkCommitment({ name: "GEZ",                          direction: "expense", categoryId: CAT.wohnen, sourceAccountId: ACC.festkosten, amount:   18.36 });
await mkCommitment({ name: "Internet - Telekom - Glasfaser", direction: "expense", categoryId: CAT.wohnen, sourceAccountId: ACC.festkosten, amount: 59.99 });

// ── 6. Auto ───────────────────────────────────────────────────────────────

console.log("\n── Auto ──");
await mkCommitment({ name: "Auto - Leasingrate",           direction: "expense", categoryId: CAT.auto, sourceAccountId: ACC.giroD, amount: 520.00 });
await mkCommitment({ name: "Auto - Laden / Strom",         direction: "expense", categoryId: CAT.auto, sourceAccountId: ACC.giroD, amount: 125.00 });
await mkCommitment({ name: "Auto - Versicherung (HUK24)",  direction: "expense", categoryId: CAT.auto, sourceAccountId: ACC.giroD, amount: 112.84 });
await mkCommitment({ name: "Auto - Wartung",               direction: "expense", categoryId: CAT.auto, sourceAccountId: ACC.giroD, amount:   6.00 });
await mkCommitment({ name: "Auto - Reifenersatz",          direction: "expense", categoryId: CAT.auto, sourceAccountId: ACC.giroD, amount:  30.00 });
await mkCommitment({ name: "Auto - Connectdienste",        direction: "expense", categoryId: CAT.auto, sourceAccountId: ACC.giroD, amount:  10.00 });
await mkCommitment({ name: "Auto - Autowäsche",            direction: "expense", categoryId: CAT.auto, sourceAccountId: ACC.giroD, amount:  20.00 });

// ── 7. Zoey ───────────────────────────────────────────────────────────────

console.log("\n── Zoey ──");
await mkCommitment({ name: "Tagesmutter / KiTa",   direction: "expense", categoryId: CAT.zoey, sourceAccountId: ACC.giroM, amount: 1118.00 });
await mkCommitment({ name: "Essenpauschale",        direction: "expense", categoryId: CAT.zoey, sourceAccountId: ACC.giroM, amount:  102.50 });

// ── 8. Eigentum Lorenzstr. 17 ─────────────────────────────────────────────

console.log("\n── Eigentum Lorenzstr. 17 ──");
await mkCommitment({ name: "Lstr. 17 - Zinsen SPK DO",          direction: "expense", categoryId: CAT.eigL17, sourceAccountId: ACC.dkbL17, amount: 241.30 });
await mkCommitment({ name: "Lstr. 17 - Tilgung SPK DO",         direction: "expense", categoryId: CAT.eigL17, sourceAccountId: ACC.dkbL17, amount: 451.41 });
await mkCommitment({ name: "Lstr. 17 - Grundbesitzabgaben",     direction: "expense", categoryId: CAT.eigL17, sourceAccountId: ACC.dkbL17, amount:  36.97 });
await mkCommitment({ name: "Lstr. 17 - Nebenkosten",            direction: "expense", categoryId: CAT.eigL17, sourceAccountId: ACC.dkbL17, amount: 440.00 });
await mkCommitment({ name: "Lstr. 17 - Kontoführungsgebühren",  direction: "expense", categoryId: CAT.eigL17, sourceAccountId: ACC.dkbL17, amount:   3.00 });

// ── 9. Eigentum Lorenzstr. 13 ─────────────────────────────────────────────

console.log("\n── Eigentum Lorenzstr. 13 ──");
await mkCommitment({ name: "Lstr. 13 - Zinsen SPK Unna",        direction: "expense", categoryId: CAT.eigL13, sourceAccountId: ACC.festkosten, amount: 502.91 });
await mkCommitment({ name: "Lstr. 13 - Tilgung SPK Unna",       direction: "expense", categoryId: CAT.eigL13, sourceAccountId: ACC.festkosten, amount: 146.23 });
await mkCommitment({ name: "Lstr. 13 - Grundbesitzabgaben",     direction: "expense", categoryId: CAT.eigL13, sourceAccountId: ACC.festkosten, amount:  30.00 });
await mkCommitment({ name: "Lstr. 13 - Nebenkosten",            direction: "expense", categoryId: CAT.eigL13, sourceAccountId: ACC.festkosten, amount: 275.00 });

// ── 10. Eigentum Johannes-Rau-Allee 45 ───────────────────────────────────

console.log("\n── Eigentum Johannes-Rau-Allee ──");
await mkCommitment({ name: "JRA 45 - Grundbesitzabgaben",       direction: "expense", categoryId: CAT.eigJRA, sourceAccountId: ACC.festkosten, amount: 43.90 });

// ── 11. Versicherungen ────────────────────────────────────────────────────

console.log("\n── Versicherungen ──");
await mkCommitment({ name: "Rechtsschutz - Auxilia",             direction: "expense", categoryId: CAT.versich, sourceAccountId: ACC.festkosten, amount: 43.87 });
await mkCommitment({ name: "Hausrat - Die Bayerische",           direction: "expense", categoryId: CAT.versich, sourceAccountId: ACC.festkosten, amount: 17.11 });
await mkCommitment({ name: "Privathaftpflicht - VHV",            direction: "expense", categoryId: CAT.versich, sourceAccountId: ACC.festkosten, amount:  8.67 });
await mkCommitment({ name: "Krankentagegeld Dennis - UKV",       direction: "expense", categoryId: CAT.versich, sourceAccountId: ACC.giroD,     amount:  5.96 });
await mkCommitment({ name: "Krankentagegeld Melanie - UKV",      direction: "expense", categoryId: CAT.versich, sourceAccountId: ACC.giroM,     amount:  5.96 });
await mkCommitment({ name: "BU Dennis - Provinzial NW",          direction: "expense", categoryId: CAT.versich, sourceAccountId: ACC.giroD,     amount: 27.29 });
await mkCommitment({ name: "BU Melanie - Provinzial NW",         direction: "expense", categoryId: CAT.versich, sourceAccountId: ACC.giroM,     amount: 28.37 });
await mkCommitment({ name: "Risiko (Tod) - Provinzial",          direction: "expense", categoryId: CAT.versich, sourceAccountId: ACC.festkosten, amount: 17.11 });
await mkCommitment({ name: "Unfallversicherung Melle - Provinzial", direction: "expense", categoryId: CAT.versich, sourceAccountId: ACC.giroM, amount: 12.26 });
await mkCommitment({ name: "Zahnzusatz Dennis - Ergo",           direction: "expense", categoryId: CAT.versich, sourceAccountId: ACC.giroD,     amount: 44.10 });
await mkCommitment({ name: "Zahnzusatz Melanie - Ergo",          direction: "expense", categoryId: CAT.versich, sourceAccountId: ACC.giroM,     amount: 44.10 });
await mkCommitment({ name: "Auslandskrankenversicherung - DKV",  direction: "expense", categoryId: CAT.versich, sourceAccountId: ACC.festkosten, amount:  1.65 });

// ── 12. Altersvorsorge (Rücklagen) ────────────────────────────────────────

console.log("\n── Altersvorsorge ──");
await mkCommitment({ name: "ETFs Dennis - ING",   direction: "expense", kind: "reserve", categoryId: CAT.altersvorsorge, sourceAccountId: ACC.giroD, transferAccountId: ACC.ing,     amount: 150.00 });
await mkCommitment({ name: "ETFs Melanie - ING",  direction: "expense", kind: "reserve", categoryId: CAT.altersvorsorge, sourceAccountId: ACC.giroM, transferAccountId: ACC.ing,     amount: 150.00 });
await mkCommitment({ name: "ETFs Zoey",           direction: "expense", kind: "reserve", categoryId: CAT.altersZoey,    sourceAccountId: ACC.giroD, transferAccountId: ACC.zoeyKid, amount: 255.00 });

// ── 13. Rücklagen ─────────────────────────────────────────────────────────

console.log("\n── Rücklagen ──");
await mkCommitment({ name: "Urlaub Dennis",              direction: "expense", kind: "reserve", categoryId: CAT.ruecklagen, sourceAccountId: ACC.giroD, transferAccountId: ACC.urlaub,    amount: 300.00 });
await mkCommitment({ name: "Urlaub Melanie",             direction: "expense", kind: "reserve", categoryId: CAT.ruecklagen, sourceAccountId: ACC.giroM, transferAccountId: ACC.urlaub,    amount: 300.00 });
await mkCommitment({ name: "Puffer C24 Festkosten",      direction: "expense", kind: "reserve", categoryId: CAT.ruecklagen, sourceAccountId: ACC.giroD, transferAccountId: ACC.festkosten, amount: 50.00 });

// ── 14. Kredite ───────────────────────────────────────────────────────────

console.log("\n── Kredite ──");
await mkCommitment({ name: "Urlaubskredit",                      direction: "expense", categoryId: CAT.kredite, sourceAccountId: ACC.giroD, amount:  207.00 });
await mkCommitment({ name: "Tilgung Dennis - Fokus C24",         direction: "expense", kind: "reserve", categoryId: CAT.kredite, sourceAccountId: ACC.giroD, amount:  634.70 });
await mkCommitment({ name: "Tilgung Melanie - Fokus C24",        direction: "expense", kind: "reserve", categoryId: CAT.kredite, sourceAccountId: ACC.giroM, amount: 1000.00 });

// ── 15. Familienunterstützung ─────────────────────────────────────────────

console.log("\n── Familienunterstützung ──");
await mkCommitment({ name: "Familienunterstützung Ute",          direction: "expense", categoryId: CAT.familie, sourceAccountId: ACC.giroD, amount: 200.00 });

// ── 16. Taschengeld & Freizeit ────────────────────────────────────────────

console.log("\n── Taschengeld & Freizeit ──");
await mkCommitment({ name: "Unverplant Dennis",             direction: "expense", categoryId: CAT.taschengeld, sourceAccountId: ACC.giroD, amount:  72.53 });
await mkCommitment({ name: "Dennis - iPhone 17 Pro Max",    direction: "expense", categoryId: CAT.taschengeld, sourceAccountId: ACC.giroD, amount:  54.96 });
await mkCommitment({ name: "Dennis - DAZN Mama / Papa",     direction: "expense", categoryId: CAT.taschengeld, sourceAccountId: ACC.giroD, amount:  50.00 });
await mkCommitment({ name: "Dennis - FC Bayern",            direction: "expense", categoryId: CAT.taschengeld, sourceAccountId: ACC.giroD, amount:   4.20 });
await mkCommitment({ name: "Dennis - Sleep Cycle",          direction: "expense", categoryId: CAT.taschengeld, sourceAccountId: ACC.giroD, amount:   0.83 });
await mkCommitment({ name: "Dennis - Playstation Plus",     direction: "expense", categoryId: CAT.taschengeld, sourceAccountId: ACC.giroD, amount:   6.00 });
await mkCommitment({ name: "Dennis - Domain",               direction: "expense", categoryId: CAT.taschengeld, sourceAccountId: ACC.giroD, amount:   1.49 });
await mkCommitment({ name: "Dennis - Youtube Premium",      direction: "expense", categoryId: CAT.taschengeld, sourceAccountId: ACC.giroD, amount:  14.99 });
await mkCommitment({ name: "Dennis - Peloton Membership",   direction: "expense", categoryId: CAT.taschengeld, sourceAccountId: ACC.giroD, amount:  45.00 });
await mkCommitment({ name: "Unverplant Melle",              direction: "expense", categoryId: CAT.taschengeld, sourceAccountId: ACC.giroM, amount: 250.00 });

// ── 17. Abos & Gebühren ───────────────────────────────────────────────────

console.log("\n── Abos & Gebühren ──");
await mkCommitment({ name: "Sky Stream",                    direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.festkosten, amount:  64.50 });
await mkCommitment({ name: "DAZN",                          direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.festkosten, amount:  29.99 });
await mkCommitment({ name: "Netflix",                       direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.festkosten, amount:  19.99 });
await mkCommitment({ name: "Amazon Prime",                  direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.festkosten, amount:   7.50 });
await mkCommitment({ name: "Spotify",                       direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.festkosten, amount:  12.99 });
await mkCommitment({ name: "1Password",                     direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroD,     amount:   6.70 });
await mkCommitment({ name: "Dropbox",                       direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroD,     amount:  10.00 });
await mkCommitment({ name: "Amazon Photos",                 direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroD,     amount:   2.00 });
await mkCommitment({ name: "Outbank",                       direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroD,     amount:   3.99 });
await mkCommitment({ name: "iCloud 50 GB",                  direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroD,     amount:   0.99 });
await mkCommitment({ name: "iCloud 2 TB",                   direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroD,     amount:   9.99 });
await mkCommitment({ name: "Handy Melle - Telekom",         direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroM,     amount:  19.95 });
await mkCommitment({ name: "Handy Dennis - Telekom",        direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroD,     amount:  39.99 });
await mkCommitment({ name: "Arlo Sicherheitskameras",       direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.festkosten, amount:  15.83 });
await mkCommitment({ name: "C24 - Kontoführungsgebühren",   direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroD,     amount:   5.90 });
await mkCommitment({ name: "TickTick - Dennis",             direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroD,     amount:   3.33 });
await mkCommitment({ name: "TickTick - Melle",              direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroM,     amount:   3.33 });
await mkCommitment({ name: "Home Assistant - Nabu Casa",    direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroD,     amount:   7.50 });
await mkCommitment({ name: "Cookidoo",                      direction: "expense", categoryId: CAT.abos, sourceAccountId: ACC.giroM,     amount:   5.00 });

// ── 18. Geschenke ─────────────────────────────────────────────────────────

console.log("\n── Geschenke ──");
await mkCommitment({ name: "Handy Martina - 1&1",           direction: "expense", categoryId: CAT.geschenke, sourceAccountId: ACC.giroD, amount:  9.95 });
await mkCommitment({ name: "Handy Ute - Telekom",           direction: "expense", categoryId: CAT.geschenke, sourceAccountId: ACC.giroD, amount:  9.95 });
await mkCommitment({ name: "Sparbuch Marleen",              direction: "expense", categoryId: CAT.geschenke, sourceAccountId: ACC.giroD, amount: 10.00 });
await mkCommitment({ name: "Geburtstag Marleen",            direction: "expense", categoryId: CAT.geschenke, sourceAccountId: ACC.giroD, amount: 50.00 });

// ── 19. Monatliche Budgets ────────────────────────────────────────────────

console.log("\n── Monatliche Budgets ──");
await mkCommitment({ name: "Kosten alltäglicher Bedarf",    direction: "expense", categoryId: CAT.budget, sourceAccountId: ACC.giroM, amount: 700.00 });
await mkCommitment({ name: "Freizeit / Fast Food",          direction: "expense", categoryId: CAT.budget, sourceAccountId: ACC.giroM, amount: 300.00 });
await mkCommitment({ name: "Katze",                         direction: "expense", categoryId: CAT.budget, sourceAccountId: ACC.giroD, amount: 100.00 });

// ── Done ──────────────────────────────────────────────────────────────────

await appPool.end();
console.log("\n✅ Import abgeschlossen");
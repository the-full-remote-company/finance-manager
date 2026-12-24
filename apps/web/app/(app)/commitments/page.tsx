"use client";

import { Amount, Icon, Name, PageHeader } from "@finance/ui";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { formatDate } from "../../../lib/format-date.js";
import { trpc } from "../../../lib/trpc/browser.js";
import { useRequireSession } from "../../../lib/use-require-session.js";

interface CommitmentRow {
  id: string;
  name: string;
  direction: "income" | "expense";
  kind: "expense" | "reserve";
  categoryName: string;
  sourceAccountName: string;
  transferAccountName: string | null;
  rhythm: "monthly" | "quarterly" | "half_yearly" | "yearly" | "one_off";
  currentAmount: { minor: string; currency: string };
  noticeDeadline: string | null;
  description: string | null;
}

/** Returns true when the notice deadline falls within the next 30 days. */
function isDeadlineApproaching(d: string): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const deadline = new Date(d);
  deadline.setHours(0, 0, 0, 0);
  const days = (deadline.getTime() - today.getTime()) / 86_400_000;
  return days >= 0 && days <= 30;
}

/** Sum of minor units in a group for the section total. */
function groupTotal(rows: CommitmentRow[]): { minor: string; currency: string } {
  if (rows.length === 0) return { minor: "0", currency: "EUR" };
  const currency = rows[0]?.currentAmount.currency ?? "EUR";
  const total = rows.reduce((acc, r) => acc + BigInt(r.currentAmount.minor), 0n);
  return { minor: total.toString(), currency };
}

const RHYTHM_SHORT: Record<string, string> = {
  monthly: "monatl.",
  quarterly: "vjährl.",
  half_yearly: "halbj.",
  yearly: "jährl.",
  one_off: "einmalig",
};

export default function CommitmentsPage() {
  const ready = useRequireSession();
  const t = useTranslations("commitments.list");

  const [commitments, setCommitments] = useState<CommitmentRow[]>([]);
  const [hasAccount, setHasAccount] = useState(true);
  const [hasCategory, setHasCategory] = useState(true);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!ready) return;
    void Promise.all([
      trpc.commitments.list.query({}),
      trpc.accounts.list.query({}),
      trpc.categories.list.query({}),
    ]).then(([list, accounts, categories]) => {
      setCommitments(list);
      setHasAccount(accounts.length > 0);
      setHasCategory(categories.length > 0);
      setLoaded(true);
    });
  }, [ready]);

  if (!ready || !loaded) return null;

  if (!hasAccount || !hasCategory) {
    return (
      <div>
        <PageHeader title={t("title")} />
        <p>{t("needsSetupFirst")}</p>
        <p>
          <Link href="/settings/accounts" className="btn btn--secondary">
            {t("goToAccounts")}
          </Link>{" "}
          <Link href="/settings/categories" className="btn btn--secondary">
            {t("goToCategories")}
          </Link>
        </p>
      </div>
    );
  }

  // ── Group by direction → then by category name ──────────────────────────
  const income = commitments.filter((c) => c.direction === "income");
  const expenses = commitments.filter((c) => c.direction === "expense");

  // Preserve insertion order of categories from the API
  const categoryOrder: string[] = [];
  const byCategory = new Map<string, CommitmentRow[]>();
  for (const c of expenses) {
    if (!byCategory.has(c.categoryName)) {
      categoryOrder.push(c.categoryName);
      byCategory.set(c.categoryName, []);
    }
    byCategory.get(c.categoryName)?.push(c);
  }

  function renderRow(row: CommitmentRow) {
    // The line break shows only below 1024 pixels, where each account has a line
    // of its own. A computer shows it as a space (globals.css, .cl-sub).
    const sub = row.transferAccountName
      ? `${row.sourceAccountName}\n→ ${row.transferAccountName}`
      : row.sourceAccountName;

    return (
      <div className="cl-row" key={row.id}>
        {/* Icon */}
        <div className={`cl-icon cl-icon--${row.direction}`}>
          {row.categoryName.charAt(0).toUpperCase()}
        </div>

        {/* Name + subtitle */}
        <div className="cl-name-block">
          <div className="cl-name">
            <span
              style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              title={row.name}
            >
              {row.name}
            </span>
            {row.noticeDeadline && isDeadlineApproaching(row.noticeDeadline) ? (
              <span className="pill" style={{ flexShrink: 0 }}>
                {t("deadlineApproaching")}
              </span>
            ) : null}
          </div>
          <div className="cl-sub" title={sub.replace("\n", " ")}>
            {sub}
          </div>
          {/* Feature 001, story 7: readable here, without opening the commitment. */}
          {row.noticeDeadline ? (
            <div className="cl-detail cl-deadline">
              {t("noticeDeadlineLabel")}: {formatDate(row.noticeDeadline)}
            </div>
          ) : null}
          {row.description ? <div className="cl-detail">{row.description}</div> : null}
        </div>

        {/* Rhythm */}
        <div className="cl-rhythm">{RHYTHM_SHORT[row.rhythm] ?? row.rhythm}</div>

        {/* Amount */}
        <div className="cl-amount">
          <Amount
            value={{
              minor: BigInt(row.currentAmount.minor),
              currency: row.currentAmount.currency,
            }}
            direction={row.direction}
            directionLabel={
              row.direction === "income" ? t("directionIncome") : t("directionExpense")
            }
          />
        </div>

        {/* Edit: a button on a computer and a tablet. On a phone it covers the whole
            entry and shows "›". There, globals.css puts the name of the commitment
            before "Bearbeiten" for screen readers (FR-020). */}
        <div className="cl-action">
          <Link href={`/commitments/${row.id}`} className="cl-edit-btn" data-name={row.name}>
            <span className="cl-edit-btn__text">{t("editAction")}</span>
            <span className="md:hidden" aria-hidden="true">
              ›
            </span>
          </Link>
        </div>
      </div>
    );
  }

  function renderSection(title: string, rows: CommitmentRow[], direction: "income" | "expense") {
    if (rows.length === 0) return null;
    const total = groupTotal(rows);
    return (
      <div className="cl-section" key={title}>
        <div className="cl-section__header">
          <Name text={title} className="cl-section__title" />
          <span className="cl-section__total">
            <Amount
              value={{ minor: BigInt(total.minor), currency: total.currency }}
              direction={direction}
              directionLabel={direction === "income" ? t("directionIncome") : t("directionExpense")}
            />
          </span>
        </div>
        {rows.map(renderRow)}
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("title")}
        actions={
          <Link href="/commitments/new" className="btn btn--primary">
            <Icon name="plus" />
            {t("createLink")}
          </Link>
        }
      />

      {commitments.length === 0 ? (
        <p>{t("empty")}</p>
      ) : (
        <>
          {/* Income section */}
          {renderSection(t("incomeSection"), income, "income")}

          {/* Expense sections — one per category */}
          {categoryOrder.map((cat) => renderSection(cat, byCategory.get(cat) ?? [], "expense"))}
        </>
      )}
    </div>
  );
}

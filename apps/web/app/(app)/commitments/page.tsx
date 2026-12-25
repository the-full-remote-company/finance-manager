"use client";

import { Amount, Card, Icon, ListRow, Name, PageHeader } from "@finance/ui";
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
        <Card>
          <p>{t("needsSetupFirst")}</p>
          <div className="setup-links">
            <Link href="/settings/accounts" className="btn btn--secondary">
              {t("goToAccounts")}
            </Link>
            <Link href="/settings/categories" className="btn btn--secondary">
              {t("goToCategories")}
            </Link>
          </div>
        </Card>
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

  const amount = (value: CommitmentRow["currentAmount"], direction: CommitmentRow["direction"]) => (
    <Amount
      value={{ minor: BigInt(value.minor), currency: value.currency }}
      direction={direction}
      directionLabel={direction === "income" ? t("directionIncome") : t("directionExpense")}
    />
  );

  function renderRow(row: CommitmentRow) {
    // The line break shows only below 1024 pixels, where each account has a line
    // of its own. A computer shows it as a space (globals.css).
    const accounts = row.transferAccountName
      ? `${row.sourceAccountName}\n→ ${row.transferAccountName}`
      : row.sourceAccountName;

    return (
      <ListRow
        key={row.id}
        name={row.name}
        detail={RHYTHM_SHORT[row.rhythm] ?? row.rhythm}
        amount={amount(row.currentAmount, row.direction)}
        link={{
          label: t("editAction"),
          render: (props) => <Link href={`/commitments/${row.id}`} {...props} />,
        }}
        details={
          <>
            <div className="commitment-accounts" title={accounts.replace("\n", " ")}>
              {accounts}
            </div>
            {/* Feature 001, story 7: readable here, without opening the commitment. */}
            {row.noticeDeadline ? (
              <div className="commitment-deadline">
                <span>
                  {t("noticeDeadlineLabel")}: {formatDate(row.noticeDeadline)}
                </span>
                {isDeadlineApproaching(row.noticeDeadline) ? (
                  <span className="pill">{t("deadlineApproaching")}</span>
                ) : null}
              </div>
            ) : null}
            {row.description ? (
              <div className="commitment-description">{row.description}</div>
            ) : null}
          </>
        }
      />
    );
  }

  function renderSection(title: string, rows: CommitmentRow[], direction: "income" | "expense") {
    if (rows.length === 0) return null;
    return (
      <Card
        key={title}
        flush
        title={<Name text={title} className="" />}
        total={amount(groupTotal(rows), direction)}
      >
        {rows.map(renderRow)}
      </Card>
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
        <Card>
          <p>{t("empty")}</p>
        </Card>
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

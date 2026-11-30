"use client";

import { Amount, DatePicker, Select } from "@finance/ui";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useState, type SubmitEvent } from "react";
import { toAppClientError, trpc } from "../../../../lib/trpc/browser.js";
import { useRequireSession } from "../../../../lib/use-require-session.js";

type Direction = "income" | "expense";
type Kind = "expense" | "reserve";
type Rhythm = "monthly" | "quarterly" | "half_yearly" | "yearly" | "one_off";

interface Option {
  id: string;
  name: string;
}

interface AmountEntry {
  id: string;
  effectiveFrom: string;
  amount: { minor: string; currency: string };
}

interface OverrideEntry {
  id: string;
  month: string;
  amount: { minor: string; currency: string };
}

/**
 * T085 / T140: the commitment edit form plus amount-history panel and
 * override editor, per contracts/procedures.md (US8).
 *
 * Amount history: the effective-dated charges for this commitment.
 * LAST_AMOUNT and AMOUNT_GAP are explained inline.
 *
 * Override editor: a one-month replacement of the amount in force. The month
 * picker is restricted to `dueMonths` from `commitments.get` so the
 * MONTH_NOT_DUE backstop is discoverable rather than a surprise error (OQ-1).
 */
export default function EditCommitmentPage() {
  const ready = useRequireSession();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const t = useTranslations("commitments.form");
  const tErrors = useTranslations("commitments.errors");
  const tRhythm = useTranslations("commitments.rhythm");
  const tAmounts = useTranslations("commitments.amounts");
  const tOverrides = useTranslations("commitments.overrides");

  const [accounts, setAccounts] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [notFound, setNotFound] = useState(false);

  // Commitment fields
  const [name, setName] = useState("");
  const [direction, setDirection] = useState<Direction>("expense");
  const [kind, setKind] = useState<Kind>("expense");
  const [categoryId, setCategoryId] = useState("");
  const [sourceAccountId, setSourceAccountId] = useState("");
  const [transferAccountId, setTransferAccountId] = useState("");
  const [rhythm, setRhythm] = useState<Rhythm>("monthly");
  const [anchorMonth, setAnchorMonth] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [noticeDeadline, setNoticeDeadline] = useState("");
  const [description, setDescription] = useState("");

  // Amount history state (T140)
  const [amounts, setAmounts] = useState<AmountEntry[]>([]);
  const [overrides, setOverrides] = useState<OverrideEntry[]>([]);
  const [dueMonths, setDueMonths] = useState<string[]>([]);

  // Form-level errors
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Amount panel state
  const [newEffectiveFrom, setNewEffectiveFrom] = useState("");
  const [newAmountEuros, setNewAmountEuros] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [addingAmount, setAddingAmount] = useState(false);

  // Override panel state
  const [overrideMonth, setOverrideMonth] = useState("");
  const [overrideAmountEuros, setOverrideAmountEuros] = useState("");
  const [overrideError, setOverrideError] = useState<string | null>(null);
  const [settingOverride, setSettingOverride] = useState(false);

  const nameId = useId();
  const newAmountId = useId();
  const overrideAmountId = useId();

  const refreshAmountsData = useCallback(async () => {
    const commitment = await trpc.commitments.get.query({ id: params.id });
    setAmounts(commitment.amounts);
    setOverrides(commitment.overrides);
    setDueMonths(commitment.dueMonths);
  }, [params.id]);

  useEffect(() => {
    if (!ready) return;
    void Promise.all([
      trpc.accounts.list.query({}),
      trpc.categories.list.query({}),
      trpc.commitments.get.query({ id: params.id }),
    ])
      .then(([accountList, categoryList, commitment]) => {
        setAccounts(accountList);
        setCategories(categoryList);
        setName(commitment.name);
        setDirection(commitment.direction);
        setKind(commitment.kind);
        setCategoryId(commitment.categoryId);
        setSourceAccountId(commitment.sourceAccountId);
        setTransferAccountId(commitment.transferAccountId ?? "");
        setRhythm(commitment.rhythm);
        setAnchorMonth(commitment.anchorMonth ?? "");
        setStartDate(commitment.startDate);
        setEndDate(commitment.endDate ?? "");
        setNoticeDeadline(commitment.noticeDeadline ?? "");
        setDescription(commitment.description ?? "");
        setAmounts(commitment.amounts);
        setOverrides(commitment.overrides);
        setDueMonths(commitment.dueMonths);
        if (commitment.dueMonths[0]) setOverrideMonth(commitment.dueMonths[0]);
        setLoaded(true);
      })
      .catch(() => {
        setNotFound(true);
        setLoaded(true);
      });
  }, [ready, params.id]);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      await trpc.commitments.update.mutate({
        id: params.id,
        name,
        direction,
        kind,
        categoryId,
        sourceAccountId,
        transferAccountId: transferAccountId.length > 0 ? transferAccountId : null,
        rhythm,
        anchorMonth: rhythm === "monthly" ? undefined : anchorMonth,
        startDate,
        endDate: endDate.length > 0 ? endDate : null,
        noticeDeadline: noticeDeadline.length > 0 ? noticeDeadline : null,
        description: description.length > 0 ? description : null,
      });
      router.push("/commitments");
    } catch (error) {
      const appError = toAppClientError(error);
      switch (appError?.appCode) {
        case "ANCHOR_REQUIRED":
          setFormError(tErrors("anchorRequired"));
          break;
        case "TRANSFER_EQUALS_SOURCE":
          setFormError(tErrors("transferEqualsSource"));
          break;
        case "END_BEFORE_START":
          setFormError(tErrors("endBeforeStart"));
          break;
        case "DIRECTION_MISMATCH":
          setFormError(tErrors("directionMismatch"));
          break;
        case "VALIDATION_FAILED":
          setFormError(tErrors("validationFailed"));
          break;
        default:
          setFormError(tErrors("generic"));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddAmount(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setAmountError(null);
    setAddingAmount(true);
    const minor = Math.round(
      Number.parseFloat(newAmountEuros.replace(",", ".")) * 100,
    ).toString();
    try {
      await trpc.amounts.add.mutate({
        commitmentId: params.id,
        effectiveFrom: newEffectiveFrom,
        amount: { minor, currency: "EUR" },
      });
      setNewEffectiveFrom("");
      setNewAmountEuros("");
      await refreshAmountsData();
    } catch (error) {
      const appError = toAppClientError(error);
      switch (appError?.appCode) {
        case "EFFECTIVE_MONTH_TAKEN":
          setAmountError(tAmounts("errors.effectiveMonthTaken"));
          break;
        default:
          setAmountError(tAmounts("errors.generic"));
      }
    } finally {
      setAddingAmount(false);
    }
  }

  async function handleRemoveAmount(id: string) {
    setAmountError(null);
    try {
      await trpc.amounts.remove.mutate({ id });
      await refreshAmountsData();
    } catch (error) {
      const appError = toAppClientError(error);
      switch (appError?.appCode) {
        case "LAST_AMOUNT":
          setAmountError(tAmounts("errors.lastAmount"));
          break;
        case "AMOUNT_GAP":
          setAmountError(tAmounts("errors.amountGap"));
          break;
        default:
          setAmountError(tAmounts("errors.generic"));
      }
    }
  }

  async function handleSetOverride(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setOverrideError(null);
    setSettingOverride(true);
    const minor = Math.round(
      Number.parseFloat(overrideAmountEuros.replace(",", ".")) * 100,
    ).toString();
    try {
      await trpc.overrides.set.mutate({
        commitmentId: params.id,
        month: overrideMonth,
        amount: { minor, currency: "EUR" },
      });
      setOverrideAmountEuros("");
      await refreshAmountsData();
    } catch (error) {
      const appError = toAppClientError(error);
      switch (appError?.appCode) {
        case "MONTH_NOT_ACTIVE":
          setOverrideError(tOverrides("errors.monthNotActive"));
          break;
        case "MONTH_NOT_DUE":
          setOverrideError(tOverrides("errors.monthNotDue"));
          break;
        default:
          setOverrideError(tOverrides("errors.generic"));
      }
    } finally {
      setSettingOverride(false);
    }
  }

  async function handleRemoveOverride(id: string) {
    setOverrideError(null);
    try {
      await trpc.overrides.remove.mutate({ id });
      await refreshAmountsData();
    } catch {
      setOverrideError(tOverrides("errors.generic"));
    }
  }

  if (!ready || !loaded) return null;
  if (notFound) return <p role="alert">{tErrors("generic")}</p>;

  return (
    <>
      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <h1>{t("editTitle")}</h1>

        <div className="field">
          <label htmlFor={nameId}>{t("nameLabel")}</label>
          <input
            id={nameId}
            type="text"
            required
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </div>

        <Select
          id="commitment-direction"
          label={t("directionLabel")}
          value={direction}
          onChange={(value) => {
            const next = value === "income" ? "income" : "expense";
            setDirection(next);
            if (next === "income") setKind("expense");
          }}
          options={[
            { value: "expense", label: t("directionExpense") },
            { value: "income", label: t("directionIncome") },
          ]}
        />

        {direction === "expense" && (
          <Select
            id="commitment-kind"
            label={t("kindLabel")}
            value={kind}
            onChange={(value) => {
              setKind(value === "reserve" ? "reserve" : "expense");
            }}
            options={[
              { value: "expense", label: t("kindExpense") },
              { value: "reserve", label: t("kindReserve") },
            ]}
          />
        )}

        <Select
          id="commitment-category"
          label={t("categoryLabel")}
          value={categoryId}
          onChange={setCategoryId}
          options={categories.map((category) => ({ value: category.id, label: category.name }))}
        />

        <Select
          id="commitment-source-account"
          label={t("sourceAccountLabel")}
          value={sourceAccountId}
          onChange={setSourceAccountId}
          options={accounts.map((account) => ({ value: account.id, label: account.name }))}
        />

        <Select
          id="commitment-transfer-account"
          label={t("transferAccountLabel")}
          value={transferAccountId}
          onChange={setTransferAccountId}
          options={[
            { value: "", label: t("transferAccountNone") },
            ...accounts.map((account) => ({ value: account.id, label: account.name })),
          ]}
        />

        <Select
          id="commitment-rhythm"
          label={t("rhythmLabel")}
          value={rhythm}
          onChange={(value) => {
            setRhythm(value as Rhythm);
          }}
          options={[
            { value: "monthly", label: tRhythm("monthly") },
            { value: "quarterly", label: tRhythm("quarterly") },
            { value: "half_yearly", label: tRhythm("half_yearly") },
            { value: "yearly", label: tRhythm("yearly") },
            { value: "one_off", label: tRhythm("one_off") },
          ]}
        />

        {rhythm !== "monthly" && (
          <div className="field">
            <label htmlFor="commitment-anchor-month">{t("anchorMonthLabel")}</label>
            <input
              id="commitment-anchor-month"
              type="month"
              required
              value={anchorMonth}
              onChange={(event) => {
                setAnchorMonth(event.target.value);
              }}
            />
          </div>
        )}

        <DatePicker
          id="commitment-start-date"
          label={t("startDateLabel")}
          value={startDate}
          onChange={setStartDate}
        />
        <DatePicker
          id="commitment-end-date"
          label={t("endDateLabel")}
          value={endDate}
          onChange={setEndDate}
        />

        <DatePicker
          id="commitment-notice-deadline"
          label={t("noticeDeadlineLabel")}
          value={noticeDeadline}
          onChange={setNoticeDeadline}
        />

        <div className="field">
          <label htmlFor="commitment-description">{t("descriptionLabel")}</label>
          <textarea
            id="commitment-description"
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
            }}
          />
        </div>

        {formError !== null && <p role="alert">{formError}</p>}

        <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
          {submitting ? t("editSubmitting") : t("editSubmit")}
        </button>
      </form>

      {/* T140: Amount history panel */}
      <section aria-labelledby="amounts-heading">
        <h2 id="amounts-heading">{tAmounts("historyTitle")}</h2>

        {amountError !== null && <p role="alert">{amountError}</p>}

        <div className="list">
          {amounts.map((entry) => (
            <div className="row" key={entry.id}>
              <div className="row__main">
                <div className="row__t">
                  {new Intl.DateTimeFormat("de-DE").format(new Date(entry.effectiveFrom))}
                </div>
              </div>
              <Amount
                value={{ minor: BigInt(entry.amount.minor), currency: entry.amount.currency }}
                direction="expense"
                directionLabel={tAmounts("amountLabel")}
              />
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => void handleRemoveAmount(entry.id)}
              >
                {tAmounts("removeAction")}
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={(event) => void handleAddAmount(event)} noValidate>
          <h3>{tAmounts("addTitle")}</h3>
          <DatePicker
            id="new-amount-effective-from"
            label={tAmounts("effectiveFromLabel")}
            value={newEffectiveFrom}
            onChange={setNewEffectiveFrom}
          />
          <div className="field">
            <label htmlFor={newAmountId}>{tAmounts("amountLabel")}</label>
            <input
              id={newAmountId}
              type="text"
              inputMode="decimal"
              className="num"
              value={newAmountEuros}
              onChange={(event) => {
                setNewAmountEuros(event.target.value);
              }}
            />
          </div>
          <button
            type="submit"
            className="btn btn--secondary btn--block"
            disabled={addingAmount || newEffectiveFrom.length === 0 || newAmountEuros.length === 0}
          >
            {tAmounts("addSubmit")}
          </button>
        </form>
      </section>

      {/* T140: Override editor */}
      {dueMonths.length > 0 && (
        <section aria-labelledby="overrides-heading">
          <h2 id="overrides-heading">{tOverrides("title")}</h2>

          {overrideError !== null && <p role="alert">{overrideError}</p>}

          {overrides.length > 0 ? (
            <div className="list">
              {overrides.map((entry) => (
                <div className="row" key={entry.id}>
                  <div className="row__main">
                    <div className="row__t">{entry.month}</div>
                  </div>
                  <Amount
                    value={{
                      minor: BigInt(entry.amount.minor),
                      currency: entry.amount.currency,
                    }}
                    direction="expense"
                    directionLabel={tOverrides("amountLabel")}
                  />
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => void handleRemoveOverride(entry.id)}
                  >
                    {tOverrides("removeAction")}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p>{tOverrides("empty")}</p>
          )}

          <form onSubmit={(event) => void handleSetOverride(event)} noValidate>
            <div className="field">
              <label htmlFor="override-month">{tOverrides("monthLabel")}</label>
              <select
                id="override-month"
                value={overrideMonth}
                onChange={(event) => {
                  setOverrideMonth(event.target.value);
                }}
              >
                {dueMonths.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor={overrideAmountId}>{tOverrides("amountLabel")}</label>
              <input
                id={overrideAmountId}
                type="text"
                inputMode="decimal"
                className="num"
                value={overrideAmountEuros}
                onChange={(event) => {
                  setOverrideAmountEuros(event.target.value);
                }}
              />
            </div>
            <button
              type="submit"
              className="btn btn--secondary btn--block"
              disabled={settingOverride || overrideAmountEuros.length === 0}
            >
              {tOverrides("setSubmit")}
            </button>
          </form>
        </section>
      )}
    </>
  );
}

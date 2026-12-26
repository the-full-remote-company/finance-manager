"use client";

import {
  Amount,
  AmountField,
  Card,
  DatePicker,
  FieldGroup,
  ListRow,
  PageHeader,
  Select,
} from "@finance/ui";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useState, type SubmitEvent } from "react";
import { formatDate } from "../../../../lib/format-date.js";
import { formatMonthLong } from "../../../../lib/format-month.js";
import { toAppClientError, trpc } from "../../../../lib/trpc/browser.js";
import { useAmountField } from "../../../../lib/use-amount-field.js";
import { useRequireSession } from "../../../../lib/use-require-session.js";
import { BackToCommitments } from "../../_components/back-to-commitments.js";
import { EditAmountDialog, type EditableAmount } from "./edit-amount-dialog.js";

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

/** Letters that the commitment list promises to show completely (FR-003). */
const COMPLETE_IN_LIST = 30;

/**
 * T085 / T140: the commitment edit form plus amount-history panel and
 * override editor, per contracts/procedures.md (US8).
 *
 * Amount history: the effective-dated charges for this commitment.
 * LAST_AMOUNT and AMOUNT_GAP are explained inline. Every entry can be edited in
 * place, including the only one and past ones (feature 005, User Story 2).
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
  const tCommon = useTranslations("common");

  const [accounts, setAccounts] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [notFound, setNotFound] = useState(false);

  // Commitment fields
  const [name, setName] = useState("");
  // The name as stored, shown completely above the form if it is long.
  const [storedName, setStoredName] = useState("");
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

  // The direction as stored, for the amounts below the form. `direction` is the
  // choice in the form and may not be saved yet (feature 006, FR-007).
  const [storedDirection, setStoredDirection] = useState<Direction>("expense");

  // Amount history state (T140)
  const [amounts, setAmounts] = useState<AmountEntry[]>([]);
  const [overrides, setOverrides] = useState<OverrideEntry[]>([]);
  const [dueMonths, setDueMonths] = useState<string[]>([]);

  // Form-level errors
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Amount panel state
  const [newEffectiveFrom, setNewEffectiveFrom] = useState("");
  const newAmount = useAmountField();
  const [amountError, setAmountError] = useState<string | null>(null);
  const [addingAmount, setAddingAmount] = useState(false);
  const [editedAmount, setEditedAmount] = useState<EditableAmount | null>(null);

  // Override panel state
  const [overrideMonth, setOverrideMonth] = useState("");
  const overrideAmount = useAmountField();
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
        setStoredName(commitment.name);
        setDirection(commitment.direction);
        setStoredDirection(commitment.direction);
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
    const amount = newAmount.read();
    if (amount === null) return;
    setAddingAmount(true);
    try {
      await trpc.amounts.add.mutate({
        commitmentId: params.id,
        effectiveFrom: newEffectiveFrom,
        amount,
      });
      setNewEffectiveFrom("");
      newAmount.clear();
      await refreshAmountsData();
    } catch (error) {
      const appError = toAppClientError(error);
      switch (appError?.appCode) {
        case "OFFLINE_READ_ONLY":
          setAmountError(tCommon("offlineReadOnly"));
          break;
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

  async function handleAmountSaved(id: string) {
    setAmountError(null);
    try {
      await refreshAmountsData();
    } catch {
      setAmountError(tAmounts("errors.generic"));
    }
    setEditedAmount((current) => (current?.id === id ? null : current));
  }

  async function handleSetOverride(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setOverrideError(null);
    const amount = overrideAmount.read();
    if (amount === null) return;
    setSettingOverride(true);
    try {
      await trpc.overrides.set.mutate({
        commitmentId: params.id,
        month: overrideMonth,
        amount,
      });
      overrideAmount.clear();
      await refreshAmountsData();
    } catch (error) {
      const appError = toAppClientError(error);
      switch (appError?.appCode) {
        case "OFFLINE_READ_ONLY":
          setOverrideError(tCommon("offlineReadOnly"));
          break;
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
  if (notFound) {
    return (
      <>
        <BackToCommitments />
        <PageHeader title={t("editTitle")} />
        <Card>
          <p role="alert">{tErrors("generic")}</p>
        </Card>
      </>
    );
  }

  return (
    <>
      <BackToCommitments />
      {/* The commitment list shortens a long name, and the field is too short for it (FR-003). */}
      {storedName.length > COMPLETE_IN_LIST ? (
        <p className="complete-name lg:hidden">{storedName}</p>
      ) : null}
      <PageHeader title={t("editTitle")} />
      <div className="commitment-edit">
        <form onSubmit={(event) => void handleSubmit(event)} noValidate>
          <FieldGroup title={t("groupBasics")}>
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
              id="commitment-category"
              label={t("categoryLabel")}
              value={categoryId}
              onChange={setCategoryId}
              options={categories.map((category) => ({ value: category.id, label: category.name }))}
            />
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
          </FieldGroup>

          <FieldGroup title={t("groupPayment")}>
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
          </FieldGroup>

          <FieldGroup title={t("groupContract")}>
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
          </FieldGroup>

          {formError !== null && (
            <p role="alert" className="form-error">
              {formError}
            </p>
          )}

          <button type="submit" className="btn btn--primary form-submit" disabled={submitting}>
            {submitting ? t("editSubmitting") : t("editSubmit")}
          </button>
        </form>

        {/* Each amount keeps a form of its own, so they stand beside the main form. */}
        <div className="commitment-edit__amounts">
          {/* T140: Amount history panel */}
          <section aria-labelledby="amounts-heading">
            <Card title={<span id="amounts-heading">{tAmounts("historyTitle")}</span>}>
              {amountError !== null && (
                <p role="alert" className="form-error">
                  {amountError}
                </p>
              )}

              {amounts.map((entry) => (
                <ListRow
                  key={entry.id}
                  name={formatDate(entry.effectiveFrom)}
                  amount={
                    <Amount
                      value={{ minor: BigInt(entry.amount.minor), currency: entry.amount.currency }}
                      direction={storedDirection}
                      directionLabel={
                        storedDirection === "income"
                          ? t("directionIncome")
                          : tAmounts("amountLabel")
                      }
                    />
                  }
                >
                  <div className="amount-actions">
                    <button
                      type="button"
                      className="btn btn--ghost"
                      aria-label={tAmounts("editActionLabel", {
                        date: formatDate(entry.effectiveFrom),
                      })}
                      onClick={() => {
                        setEditedAmount({
                          id: entry.id,
                          minor: entry.amount.minor,
                          since: formatDate(entry.effectiveFrom),
                        });
                      }}
                    >
                      {tAmounts("editAction")}
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost ui-removes"
                      onClick={() => void handleRemoveAmount(entry.id)}
                    >
                      {tAmounts("removeAction")}
                    </button>
                  </div>
                </ListRow>
              ))}

              <form
                className="amount-form"
                onSubmit={(event) => void handleAddAmount(event)}
                noValidate
              >
                {/* The button below the fields says the same to the eye. */}
                <h3 className="sr-only">{tAmounts("addTitle")}</h3>
                <DatePicker
                  id="new-amount-effective-from"
                  label={tAmounts("effectiveFromLabel")}
                  value={newEffectiveFrom}
                  onChange={setNewEffectiveFrom}
                />
                <AmountField
                  {...newAmount.fieldProps}
                  id={newAmountId}
                  label={tAmounts("amountLabel")}
                />
                <div className="amount-form__actions">
                  <button
                    type="submit"
                    className="btn btn--secondary"
                    disabled={addingAmount || newEffectiveFrom.length === 0}
                  >
                    {tAmounts("addSubmit")}
                  </button>
                </div>
              </form>
            </Card>
          </section>

          {/* T140: Override editor */}
          {dueMonths.length > 0 && (
            <section aria-labelledby="overrides-heading">
              <Card title={<span id="overrides-heading">{tOverrides("title")}</span>}>
                {overrideError !== null && (
                  <p role="alert" className="form-error">
                    {overrideError}
                  </p>
                )}

                {overrides.length > 0 ? (
                  overrides.map((entry) => (
                    <ListRow
                      key={entry.id}
                      name={formatMonthLong(entry.month)}
                      amount={
                        <Amount
                          value={{
                            minor: BigInt(entry.amount.minor),
                            currency: entry.amount.currency,
                          }}
                          direction={storedDirection}
                          directionLabel={
                            storedDirection === "income"
                              ? t("directionIncome")
                              : tOverrides("amountLabel")
                          }
                        />
                      }
                    >
                      <div className="amount-actions">
                        <button
                          type="button"
                          className="btn btn--ghost ui-removes"
                          onClick={() => void handleRemoveOverride(entry.id)}
                        >
                          {tOverrides("removeAction")}
                        </button>
                      </div>
                    </ListRow>
                  ))
                ) : (
                  <p>{tOverrides("empty")}</p>
                )}

                <form
                  className="amount-form"
                  onSubmit={(event) => void handleSetOverride(event)}
                  noValidate
                >
                  <Select
                    id="override-month"
                    label={tOverrides("monthLabel")}
                    value={overrideMonth}
                    onChange={setOverrideMonth}
                    options={dueMonths.map((month) => ({
                      value: month,
                      label: formatMonthLong(month),
                    }))}
                  />
                  <AmountField
                    {...overrideAmount.fieldProps}
                    id={overrideAmountId}
                    label={tOverrides("amountLabel")}
                  />
                  <div className="amount-form__actions">
                    <button type="submit" className="btn btn--secondary" disabled={settingOverride}>
                      {tOverrides("setSubmit")}
                    </button>
                  </div>
                </form>
              </Card>
            </section>
          )}
        </div>
      </div>

      <EditAmountDialog
        amount={editedAmount}
        onClose={() => {
          setEditedAmount(null);
        }}
        onSaved={(id) => void handleAmountSaved(id)}
      />
    </>
  );
}

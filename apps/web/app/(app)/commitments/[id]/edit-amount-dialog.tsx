"use client";

import { amountText } from "@finance/core/money";
import { AmountField, Modal } from "@finance/ui";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode, type SubmitEvent } from "react";
import { toAppClientError, trpc } from "../../../../lib/trpc/browser.js";
import { useAmountField } from "../../../../lib/use-amount-field.js";

/** The stored amount being edited. */
export interface EditableAmount {
  id: string;
  /** Whole cents as text, the wire format. */
  minor: string;
  /** The date from which it applies, as the amount history shows it. */
  since: string;
}

interface EditAmountDialogProps {
  /** `null` while the dialog is closed. */
  amount: EditableAmount | null;
  onClose: () => void;
  onSaved: (id: string) => void;
}

/**
 * Feature 005, User Story 2: edits the figure of one stored amount.
 *
 * Only the figure is sent, so the date stays and no second entry appears
 * (FR-013). The form exists only while the dialog is open: it always starts
 * from the stored amount, and the page has no hidden second amount field.
 */
export function EditAmountDialog({ amount, onClose, onSaved }: EditAmountDialogProps): ReactNode {
  const t = useTranslations("commitments.amounts");
  const titleId = useId();

  return (
    <Modal
      open={amount !== null}
      onClose={onClose}
      titleId={titleId}
      title={t("editTitle")}
      closeLabel={t("closeLabel")}
    >
      {amount !== null && (
        <EditAmountForm key={amount.id} amount={amount} onClose={onClose} onSaved={onSaved} />
      )}
    </Modal>
  );
}

interface EditAmountFormProps extends EditAmountDialogProps {
  amount: EditableAmount;
}

function EditAmountForm({ amount, onClose, onSaved }: EditAmountFormProps): ReactNode {
  const t = useTranslations("commitments.amounts");
  const tCommon = useTranslations("common");
  const fieldId = useId();
  const field = useAmountField(amountText(BigInt(amount.minor)));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const entered = field.read();
    if (entered === null) return;
    setSaving(true);
    try {
      await trpc.amounts.update.mutate({ id: amount.id, amount: entered });
    } catch (cause) {
      setError(
        toAppClientError(cause)?.appCode === "OFFLINE_READ_ONLY"
          ? tCommon("offlineReadOnly")
          : t("errors.generic"),
      );
      setSaving(false);
      return;
    }
    onSaved(amount.id);
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate>
      <p>{t("editSince", { date: amount.since })}</p>
      <AmountField {...field.fieldProps} id={fieldId} label={t("amountLabel")} required />
      {error !== null && <p role="alert">{error}</p>}
      <div className="ui-modal__actions">
        <button type="submit" className="btn btn--primary" disabled={saving}>
          {tCommon("save")}
        </button>
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          {tCommon("cancel")}
        </button>
      </div>
    </form>
  );
}

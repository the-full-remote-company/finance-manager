"use client";

import { nextAmountText, readAmountText, type AmountTextProblem } from "@finance/core/money";
import { useTranslations } from "next-intl";
import { useRef, useState, type RefObject } from "react";

/** The wire format of an amount: whole cents as text (contracts/README.md). */
export interface EnteredAmount {
  minor: string;
  currency: "EUR";
}

export interface AmountFieldState {
  /** Spread into `AmountField`; the caller adds `id` and `label`. */
  fieldProps: {
    value: string;
    onChange: (value: string) => void;
    nextText: (previous: string, entered: string) => string;
    errorMessage: string | undefined;
    inputRef: RefObject<HTMLInputElement | null>;
  };
  /**
   * The amount to send, or `null` if it was refused. A refusal shows its
   * reason at the field and moves the focus there. Call it when saving.
   */
  read: () => EnteredAmount | null;
  clear: () => void;
}

/**
 * One amount field, the same for every form (feature 005, FR-001).
 *
 * The rule itself is in `@finance/core`; this hook only connects it to the
 * field and chooses the German message. The text is never logged: amounts are
 * personal data (Article VIII).
 *
 * `initialText` is for editing a stored amount; it comes from `amountText`.
 */
export function useAmountField(initialText = ""): AmountFieldState {
  const t = useTranslations("amountField.errors");
  const [text, setText] = useState(initialText);
  const [problem, setProblem] = useState<AmountTextProblem | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  return {
    fieldProps: {
      value: text,
      onChange: (next) => {
        if (next === text) return;
        setText(next);
        setProblem(null);
      },
      nextText: nextAmountText,
      errorMessage: problem === null ? undefined : t(problem),
      inputRef,
    },
    read: () => {
      const result = readAmountText(text);
      if (result.ok) {
        setProblem(null);
        return { minor: result.minor.toString(), currency: "EUR" };
      }
      setProblem(result.problem);
      inputRef.current?.focus();
      return null;
    },
    clear: () => {
      setText("");
      setProblem(null);
    },
  };
}

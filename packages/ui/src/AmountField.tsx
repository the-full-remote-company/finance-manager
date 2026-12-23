import type { ReactNode, Ref } from "react";

export interface AmountFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /**
   * Decides what the field shows after an input, given the text before it and
   * the text the browser now holds. The rule belongs to `packages/core` and is
   * passed in, so that this component stays presentational (Article VI).
   */
  nextText: (previous: string, entered: string) => string;
  /** Why the amount was refused, as a sentence supplied by the caller. */
  errorMessage?: string | undefined;
  required?: boolean;
  /** For moving the focus here when the amount is refused. */
  inputRef?: Ref<HTMLInputElement>;
}

/**
 * A text field for an amount of money. Not shipped by `@tfrc/product@1.1.0`;
 * built on its `.field` and `.num` classes and logged in `PROMOTE.md`.
 *
 * `type="text"` with a decimal keypad, not `type="number"`: a number field
 * hides what it cannot read and follows the settings of the device, so a
 * refused amount could neither be shown nor explained.
 */
export function AmountField({
  id,
  label,
  value,
  onChange,
  nextText,
  errorMessage,
  required = false,
  inputRef,
}: AmountFieldProps): ReactNode {
  const errorId = errorMessage === undefined ? undefined : `${id}-error`;

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        className="num"
        required={required}
        value={value}
        aria-invalid={errorMessage === undefined ? undefined : true}
        aria-describedby={errorId}
        onChange={(event) => {
          const input = event.target;
          const next = nextText(value, input.value);
          if (next !== input.value) {
            // React would move the cursor to the end when it writes a text the
            // browser does not hold yet, and the next key would land in the
            // wrong place. So the text is written here, and the cursor keeps
            // its distance to the end, which none of the rules changes while
            // someone is typing.
            const fromEnd = input.value.length - (input.selectionStart ?? input.value.length);
            const cursor = Math.max(0, next.length - fromEnd);
            input.value = next;
            input.setSelectionRange(cursor, cursor);
          }
          onChange(next);
        }}
      />
      {errorMessage === undefined ? null : (
        <p id={errorId} role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  );
}

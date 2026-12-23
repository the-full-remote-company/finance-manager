import { isValidElement, type ChangeEvent, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AmountField, type AmountFieldProps } from "../src/AmountField.js";

const unchanged = (_previous: string, entered: string) => entered;

function props(overrides: Partial<AmountFieldProps> = {}): AmountFieldProps {
  return {
    id: "amount",
    label: "Betrag",
    value: "",
    onChange: () => undefined,
    nextText: unchanged,
    ...overrides,
  };
}

/** Finds the rendered `<input>` element without a DOM. */
function inputOf(node: ReactNode): ReactElement<{
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}> {
  const children = (node as ReactElement<{ children: ReactNode[] }>).props.children;
  const input = children.find((child) => isValidElement(child) && child.type === "input");
  return input as ReturnType<typeof inputOf>;
}

/** What the component uses of an `<input>` while someone types. */
function browserInput(value: string, cursor: number | null) {
  const input = {
    value,
    selectionStart: cursor,
    setSelectionRange: vi.fn((start: number) => {
      input.selectionStart = start;
    }),
  };
  return input;
}

function enter(input: ReturnType<typeof browserInput>, overrides: Partial<AmountFieldProps>) {
  const event = { target: input } as unknown as ChangeEvent<HTMLInputElement>;
  inputOf(AmountField(props(overrides))).props.onChange(event);
}

describe("AmountField", () => {
  it("associates the label, offers a decimal keypad, and reports no error by default", () => {
    const html = renderToStaticMarkup(<AmountField {...props({ value: "12,50" })} />);

    expect(html).toContain('for="amount"');
    expect(html).toContain('id="amount"');
    expect(html).toContain('type="text"');
    expect(html).toContain('inputMode="decimal"');
    expect(html).toContain('class="num"');
    expect(html).toContain('value="12,50"');
    expect(html).not.toContain("aria-invalid");
    expect(html).not.toContain('role="alert"');
  });

  it("connects the message to the input and announces it", () => {
    const html = renderToStaticMarkup(
      <AmountField {...props({ errorMessage: "Nicht lesbar", required: true })} />,
    );

    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="amount-error"');
    expect(html).toContain('<p id="amount-error" role="alert">Nicht lesbar</p>');
    expect(html).toContain("required");
  });

  it("asks for the next text with the text before and the text entered", () => {
    const nextText = vi.fn(unchanged);
    const onChange = vi.fn();
    const input = browserInput("300", 3);
    enter(input, { value: "30", nextText, onChange });

    expect(nextText).toHaveBeenCalledWith("30", "300");
    expect(onChange).toHaveBeenCalledWith("300");
    expect(input.setSelectionRange).not.toHaveBeenCalled();
  });

  it("keeps the cursor behind a character that was replaced in the middle", () => {
    const onChange = vi.fn();
    const input = browserInput("12.50", 3);
    enter(input, { value: "1250", nextText: () => "12,50", onChange });

    expect(input.value).toBe("12,50");
    expect(input.selectionStart).toBe(3);
    expect(onChange).toHaveBeenCalledWith("12,50");
  });

  it("puts the cursor back when a character was not added", () => {
    const input = browserInput("1.2,50", 2);
    enter(input, { value: "12,50", nextText: () => "12,50" });

    expect(input.value).toBe("12,50");
    expect(input.selectionStart).toBe(1);
  });

  it("puts the cursor at the end after a pasted text was tidied", () => {
    const input = browserInput("3.000,00 €", null);
    enter(input, { value: "", nextText: () => "3000,00" });

    expect(input.selectionStart).toBe(7);
  });
});

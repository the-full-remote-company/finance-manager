import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export interface NameProps {
  /** The complete name. */
  text: string;
  /** Style of the place where the name stands. */
  className: string;
}

/** Below this width a name that does not fit can be opened. On a computer, never. */
const BELOW_COMPUTER = "(width < 64rem)";

/**
 * The name of a commitment, a category, an account or a section, on one line
 * (feature 007, FR-003, research R9).
 *
 * Plain text as long as it fits, so that names are no stops for the keyboard.
 * Only a name that is cut off becomes a button, which shows it completely, over
 * several lines, and back. The look is `.name` in
 * `styles/components.css`.
 */
export function Name({ text, className }: NameProps): ReactNode {
  const place = useRef<HTMLSpanElement>(null);
  const [cutOff, setCutOff] = useState(false);
  const [complete, setComplete] = useState(false);

  useLayoutEffect(() => {
    const element = place.current;
    if (element === null) return;
    const belowComputer = window.matchMedia(BELOW_COMPUTER);

    const measure = () => {
      const button = element.querySelector("button");
      const line = button ?? element;
      // A name that is shown over several lines is measured on one. The browser
      // draws nothing in between. Only then, because it costs a new layout.
      const wrapped = button?.getAttribute("aria-expanded") === "true";
      if (wrapped) line.style.whiteSpace = "nowrap";
      const tooLong = belowComputer.matches && line.scrollWidth > line.clientWidth;
      if (wrapped) line.style.whiteSpace = "";
      setCutOff(tooLong);
      if (!tooLong) setComplete(false);
    };

    measure();
    const size = new ResizeObserver(measure);
    size.observe(element);
    belowComputer.addEventListener("change", measure);
    // A typeface that arrives late changes the width of the text, but not
    // always that of its place.
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      size.disconnect();
      belowComputer.removeEventListener("change", measure);
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [text]);

  return (
    <span ref={place} className={`name ${className}`}>
      {cutOff ? (
        <button
          type="button"
          className="name__button"
          aria-expanded={complete}
          onClick={() => {
            setComplete(!complete);
          }}
        >
          {text}
        </button>
      ) : (
        text
      )}
    </span>
  );
}

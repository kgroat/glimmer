type Child = Node | string | null | undefined | false;

type Props<K extends keyof HTMLElementTagNameMap> = Partial<
  Omit<HTMLElementTagNameMap[K], "style" | "children">
> & { class?: string; aria?: Record<string, string> };

/** Makes an element. That's most of what this game needs from a UI library. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props<K> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  const { class: className, aria, ...rest } = props;
  if (className) element.className = className;
  for (const [name, value] of Object.entries(aria ?? {})) {
    element.setAttribute(name === "role" ? name : `aria-${name}`, value);
  }
  Object.assign(element, rest);
  element.append(...children.filter(isPresent));
  return element;
}

const isPresent = (child: Child): child is Node | string =>
  child !== null && child !== undefined && child !== false;

/** Changes text only when it's different, so a render every frame costs almost nothing. */
export function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

/** Hidden elements take no space. Showing one plays its arrival animation. */
export function show(element: HTMLElement, visible: boolean): void {
  if (element.hidden === visible) element.hidden = !visible;
}

/** Rebuilds children only when `key` changes, which keeps focus and animations alive. */
export function rebuild(element: HTMLElement, key: string, make: () => Child[]): void {
  if (element.dataset["key"] === key) return;
  element.dataset["key"] = key;
  element.replaceChildren(...make().filter(isPresent));
}

const HOLD_DELAY_MS = 350;
const HOLD_EVERY_MS = 180;

/** A button in square brackets. */
export function button(label: string, onPress: () => void, className = ""): HTMLButtonElement {
  return el("button", { type: "button", class: className, onclick: onPress }, label);
}

/**
 * A button that keeps going while it's held, so nobody has to click a thousand times. An `eager` one
 * answers as the finger lands instead of as it lifts, for when timing matters.
 */
export function holdButton(
  label: string,
  onPress: () => void,
  { eager = false, className = "" }: { eager?: boolean; className?: string } = {},
): HTMLButtonElement {
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Whether this press has already done something, so the click at the end of it doesn't. */
  let answered = false;
  const stop = () => clearTimeout(timer);
  const repeat = () => {
    answered = true;
    onPress();
    timer = setTimeout(repeat, HOLD_EVERY_MS);
  };
  const element = button(label, () => {}, className);
  element.addEventListener("click", (event) => {
    // Clicks from a keyboard have no count, and never come with a pointer.
    if (event.detail === 0 || !answered) onPress();
    answered = false;
  });
  element.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    answered = eager;
    if (eager) onPress();
    stop();
    timer = setTimeout(repeat, HOLD_DELAY_MS);
  });
  for (const type of ["pointerup", "pointerleave", "pointercancel"]) {
    element.addEventListener(type, stop);
  }
  element.addEventListener("contextmenu", (event) => event.preventDefault());
  return element;
}

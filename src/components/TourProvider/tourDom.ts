/** DOM helpers for the tour runtime (browser only). */

function visible(element: Element): boolean {
  if (!element.getClientRects().length) return false;
  const style = getComputedStyle(element);
  return style.visibility !== "hidden" && style.display !== "none";
}

/**
 * The topmost open modal: everything outside it is inert. A native modal `<dialog>` wins (it is in the top layer);
 * otherwise it is the last shown `aria-modal="true"` panel. A closed `keepMounted` modal keeps the attribute, so only a
 * rendered one counts.
 */
export function topModal(): HTMLElement | null {
  const native = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].filter((dialog) => {
    try {
      return dialog.matches(":modal");
    } catch {
      return true;
    }
  });
  return (
    native.at(-1) ??
    [...document.querySelectorAll<HTMLElement>('[aria-modal="true"]')].filter(visible).at(-1) ??
    null
  );
}

/** The attribute a menu root carries to say which anchors its items hold, as a space-separated list of ids. */
export const MENU_TARGETS_ATTRIBUTE = "data-tour-menu-targets";

const quote = (value: string) => value.replace(/["\\]/g, "\\$&");

/**
 * What opens something that holds anchors: a popup trigger (`aria-haspopup` menu, dialog, listbox or true) or a
 * disclosure that is closed (`aria-expanded="false"`). One that is already open does not stand in.
 */
const TRIGGER_SELECTOR = [
  '[aria-haspopup="menu"]',
  '[aria-haspopup="dialog"]',
  '[aria-haspopup="listbox"]',
  '[aria-haspopup="true"]',
  '[aria-expanded="false"]',
].join(",");

/**
 * The trigger of a closed container that holds the anchor. Its items are not on screen until it is open (an overflow
 * menu, a navigation sheet, a collapsed group), so it stands in for them: the root lists the ids it holds in
 * `data-tour-menu-targets`. The root is the trigger when it is one itself, otherwise its first descendant trigger.
 */
function menuTrigger(id: string, reachable: (element: HTMLElement) => boolean): HTMLElement | null {
  for (const root of document.querySelectorAll<HTMLElement>(`[${MENU_TARGETS_ATTRIBUTE}]`)) {
    const held = (root.getAttribute(MENU_TARGETS_ATTRIBUTE) ?? "").split(/\s+/);
    if (!held.includes(id)) continue;
    const trigger = root.matches(TRIGGER_SELECTOR) ? root : root.querySelector<HTMLElement>(TRIGGER_SELECTOR);
    // An open or unreachable container is skipped, so a nested one (a group inside the open sheet) can stand in.
    if (trigger && trigger.getAttribute("aria-expanded") !== "true" && reachable(trigger)) return trigger;
  }
  return null;
}

/**
 * The first visible element carrying the anchor that the person can reach: inside the open modal, if there is one. An
 * anchor held by a closed container (an overflow menu, a navigation sheet, a collapsed group) is stood in for by its trigger; once it is open its item is found
 * directly.
 */
export function findTourAnchor(id: string, attribute: string): HTMLElement | null {
  const modal = topModal();
  const reachable = (element: HTMLElement) => visible(element) && (!modal || modal.contains(element));
  const anchors = document.querySelectorAll<HTMLElement>(`[${attribute}="${quote(id)}"]`);
  for (const element of anchors) if (reachable(element)) return element;
  return menuTrigger(id, reachable);
}

/** True when the element is the trigger of a closed container that stands in for the step's anchor. */
export function isMenuStandIn(element: Element, id: string | undefined, attribute: string): boolean {
  return Boolean(
    id &&
    element.matches(TRIGGER_SELECTOR) &&
    element.getAttribute("aria-expanded") !== "true" &&
    element.getAttribute(attribute) !== id,
  );
}

/** The anchors on a click's path, innermost first. */
export function anchorsOnPath(target: EventTarget | null, attribute: string): string[] {
  const ids: string[] = [];
  for (let node = target instanceof Element ? target : null; node; node = node.parentElement) {
    const id = node.getAttribute(attribute);
    if (id) ids.push(id);
  }
  return ids;
}

export function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

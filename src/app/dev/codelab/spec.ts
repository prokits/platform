/** Where a test puts the widget it wants to see: the browser tab's own storage, which a reload of the page finds again. */
export const SPEC_STORE = "setpoint:dev-spec";

/**
 * The JSON that describes the widget these pages are to show: what `?spec=` holds, or with `?spec=stored` what the
 * tab's storage has under `SPEC_STORE`. A spec with a whole program in it is too long for an address: the dev server
 * answers a refresh of one with 431, in the middle of whatever was running. Only call this in the browser.
 */
export function readSpec(query: URLSearchParams): string | null {
  const spec = query.get("spec");
  if (spec !== "stored") return spec;
  try {
    return window.sessionStorage.getItem(SPEC_STORE);
  } catch {
    return null;
  }
}

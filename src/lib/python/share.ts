/**
 * "Send me a link": a lesson's address with one lab's code in its fragment, so a learner can start on a phone
 * and carry on at a keyboard. Nothing is uploaded: the code travels in the link itself, after the #, which
 * browsers do not send to the server.
 *
 *   https://.../learn/what-is-a-robot/first-program#lab=first-program-park&code=cm9ib3Qud2hlZWxz...
 */

export type SharedLab = { lab: string; code: string };

/** Longest program a link will carry. Past this, messaging apps start cutting links short. */
export const SHARE_LIMIT = 6000;

function toBase64Url(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): string | null {
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/**
 * The page's address with the lab and its code in the fragment. `page` is the address the learner is on.
 * Null when the program is too long to send this way.
 */
export function shareLink(page: string, lab: string, code: string): string | null {
  if (code.length > SHARE_LIMIT) return null;
  const url = new URL(page);
  url.hash = `lab=${encodeURIComponent(lab)}&code=${toBase64Url(code)}`;
  return url.href;
}

/** What a fragment made by `shareLink` carries, or null when it is something else. */
export function readShareLink(hash: string): SharedLab | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const lab = params.get("lab");
  const packed = params.get("code");
  if (!lab || packed === null) return null;
  const code = fromBase64Url(packed);
  return code === null ? null : { lab, code };
}

/**
 * Copies text that is still being made. Safari lets a page write to the clipboard only during the click that asked for
 * it, so the write starts at once and is handed the text when it is ready. Rejects when the browser refuses, or when
 * the text could not be made.
 */
export async function copyWhenReady(text: Promise<string>): Promise<void> {
  if (typeof ClipboardItem === "undefined" || typeof navigator.clipboard.write !== "function") {
    await navigator.clipboard.writeText(await text);
    return;
  }
  const blob = text.then((ready) => new Blob([ready], { type: "text/plain" }));
  // A refused write rejects before the text is ready. If the text then fails as well, nobody is left to hear of it.
  blob.catch(() => {});
  await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
}

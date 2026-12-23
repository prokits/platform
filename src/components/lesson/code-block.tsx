import { type ReactElement, type ReactNode, isValidElement } from "react";
import { codeToHtml } from "shiki";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node as ReactElement<{ children?: ReactNode }>).props.children);
  return "";
}

const THEMES = { light: "github-light", dark: "github-dark-default" } as const;

/**
 * Highlighting is cached: the tokenizer reads the clock to enforce its time limit,
 * which a prerendered page may only do inside a cached function.
 */
async function highlight(code: string, language: string): Promise<string> {
  "use cache";
  try {
    return await codeToHtml(code, { lang: language, themes: THEMES, defaultColor: false });
  } catch {
    return await codeToHtml(code, { lang: "text", themes: THEMES, defaultColor: false });
  }
}

/** Fenced code blocks in lesson files, highlighted at build time with both themes baked in. */
export async function CodeBlock({ children }: { children?: ReactNode }) {
  const child = isValidElement(children) ? (children as ReactElement<{ className?: string; children?: ReactNode }>) : null;
  const language = child?.props.className?.replace("language-", "") ?? "text";
  const code = textOf(child ? child.props.children : children).replace(/\n$/, "");
  const html = await highlight(code, language);
  return (
    <div
      className="scroll-quiet overflow-x-auto rounded-lg bg-sunken px-5 py-4 font-mono text-[0.875rem] leading-[1.7] [&_pre]:!bg-transparent [&_pre]:outline-none"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

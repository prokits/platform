import { type ReactElement, type ReactNode, isValidElement } from "react";
import { codeToHtml } from "shiki";
import { ConsoleBlock } from "./console-block";
import { CopyCommands } from "./copy-commands";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node as ReactElement<{ children?: ReactNode }>).props.children);
  return "";
}

const THEMES = { light: "github-light", dark: "github-dark-default" } as const;
/** The light theme is made for a white page. On our grey one its red and its comments are a little too pale to read. */
const DARKER = { "github-light": { "#d73a49": "#c42b3c", "#6a737d": "#5c6570" } };

/**
 * Highlighting is cached: the tokenizer reads the clock to enforce its time limit,
 * which a prerendered page may only do inside a cached function.
 */
export async function highlight(code: string, language: string): Promise<string> {
  "use cache";
  try {
    return await codeToHtml(code, { lang: language, themes: THEMES, colorReplacements: DARKER, defaultColor: false });
  } catch {
    return await codeToHtml(code, { lang: "text", themes: THEMES, colorReplacements: DARKER, defaultColor: false });
  }
}

/** Fenced code blocks in lesson files, highlighted at build time with both themes baked in. `console` is a terminal session, `bash` is lines to run: both can be copied. */
export async function CodeBlock({ children }: { children?: ReactNode }) {
  const child = isValidElement(children) ? (children as ReactElement<{ className?: string; children?: ReactNode }>) : null;
  const language = child?.props.className?.replace("language-", "") ?? "text";
  const code = textOf(child ? child.props.children : children).replace(/\n$/, "");
  if (language === "console") return <ConsoleBlock code={code} />;
  const html = await highlight(code, language);
  const block = "scroll-quiet overflow-x-auto px-5 py-4 font-mono text-[0.875rem] leading-[1.7] has-[pre:focus-visible]:outline-[2.5px] has-[pre:focus-visible]:outline-offset-2 has-[pre:focus-visible]:outline-accent [&_pre]:!bg-transparent [&_pre]:outline-none";
  if (language !== "bash") return <div className={`${block} rounded-lg bg-sunken`} dangerouslySetInnerHTML={{ __html: html }} />;
  return (
    <div className="not-prose flex items-start rounded-lg bg-sunken">
      <div className={`${block} min-w-0 flex-1 rounded-lg`} dangerouslySetInnerHTML={{ __html: html }} />
      <CopyCommands text={code} many={code.includes("\n")} />
    </div>
  );
}

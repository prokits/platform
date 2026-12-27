import { Children, type ReactElement, type ReactNode, cloneElement, isValidElement } from "react";
import { ArticlePage, type Section } from "./article-page";
import { Sources } from "./sources";

/**
 * The root of an article, in place of <Lesson>: one page to read, with no steps and nothing to unlock. The author writes
 * headings, prose and figures; the page adds the title, a list of its sections and the "Done reading" button.
 *
 * The headings get their ids here, on the server, so that a link to a section works before any script has run.
 */
export function Article({ children }: { children: ReactNode }) {
  const sections: Section[] = [];
  const body = Children.map(children, (child) => {
    if (!isValidElement(child)) return child;
    if (child.type === Sources) sections.push({ id: "sources", title: "Sources" });
    if (child.type !== "h2") return child;
    const heading = child as ReactElement<{ id?: string; children?: ReactNode }>;
    const title = textOf(heading.props.children);
    const id = heading.props.id ?? sectionId(title);
    sections.push({ id, title });
    return cloneElement(heading, { id });
  });
  return <ArticlePage sections={sections}>{body}</ArticlePage>;
}

/** The address of a section on its page: "A 386 and a copy of MINIX" is #a-386-and-a-copy-of-minix. */
export function sectionId(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  return isValidElement(node) ? textOf((node as ReactElement<{ children?: ReactNode }>).props.children) : "";
}

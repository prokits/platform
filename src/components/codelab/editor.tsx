"use client";

import {
  type Completion,
  type CompletionContext,
  type CompletionResult,
  acceptCompletion,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  snippetCompletion,
} from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab, temporarilySetTabFocusMode } from "@codemirror/commands";
import { globalCompletion, localCompletionSource, python } from "@codemirror/lang-python";
import { HighlightStyle, bracketMatching, indentOnInput, indentUnit, syntaxHighlighting, syntaxTree } from "@codemirror/language";
import { highlightSelectionMatches } from "@codemirror/search";
import { Compartment, EditorState, Prec, RangeSet, StateEffect, StateField, Transaction } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  GutterMarker,
  type Tooltip,
  drawSelection,
  gutterLineClass,
  highlightActiveLine,
  highlightActiveLineGutter,
  hoverTooltip,
  keymap,
  lineNumbers,
  tooltips,
} from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { type Ref, useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { type ProgramKind, findBlanks } from "@/lib/python";
import { type ApiDoc, type ApiOwner, BARE_NAMES, OWNER_OF, findApiDoc, membersOf } from "./api-docs";

/* -------------------------------------------------------------------------- */
/*  Theme: every colour is a design token, so the editor follows light / dark */
/* -------------------------------------------------------------------------- */

const theme = EditorView.theme({
  "&": { color: "var(--ink)", backgroundColor: "transparent", fontSize: "0.84375rem", height: "100%" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    fontFamily: "var(--font-mono)",
    lineHeight: "1.7",
    overflow: "auto",
    scrollbarWidth: "thin",
    scrollbarColor: "var(--ink-4) transparent",
  },
  ".cm-content": { padding: "12px 0", caretColor: "var(--ink)", outline: "none" },
  ".cm-line": { padding: "0 16px 0 6px" },
  ".cm-gutters": { backgroundColor: "var(--surface)", color: "var(--ink-3)", border: "none" },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 10px 0 14px", minWidth: "3.1em", fontVariantNumeric: "tabular-nums" },
  // CodeMirror only measures line heights once an editor is on screen, and until then lays the line numbers out
  // on a guess. One line of code is exactly one line-height tall here (nothing wraps), so say so up front.
  // The first element is CodeMirror's invisible width spacer, which must stay at zero height.
  ".cm-lineNumbers .cm-gutterElement:not(:first-child)": { minHeight: "1.7em" },
  ".cm-activeLine": { backgroundColor: "transparent" },
  "&.cm-focused .cm-activeLine": { backgroundColor: "var(--sunken)" },
  ".cm-activeLineGutter": { backgroundColor: "transparent" },
  "&.cm-focused .cm-activeLineGutter": { color: "var(--ink)" },
  ".cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground": { backgroundColor: "var(--accent-soft)" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--ink)", borderLeftWidth: "2px" },
  ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": { backgroundColor: "var(--accent-soft)", color: "inherit", outline: "1px solid var(--line-strong)" },
  ".cm-nonmatchingBracket, &.cm-focused .cm-nonmatchingBracket": { backgroundColor: "var(--red-soft)", color: "inherit" },
  ".cm-selectionMatch": { backgroundColor: "var(--yellow-soft)" },
  ".cm-snippetField": { backgroundColor: "var(--accent-soft)", borderRadius: "3px" },
  ".cm-snippetFieldPosition": { borderLeft: "1.5px solid var(--accent)" },

  // A blank the learner has to fill in: ___ in the starter.
  ".cm-lab-blank": { backgroundColor: "var(--accent-soft)", borderRadius: "4px", boxShadow: "0 0 0 1.5px var(--accent)", padding: "1px 0" },

  // The line Python stopped on.
  ".cm-lab-error-line": { backgroundColor: "var(--red-soft) !important" },
  ".cm-lab-error-range": { textDecoration: "underline wavy var(--red)", textDecorationSkipInk: "none", textUnderlineOffset: "3px" },
  ".cm-lab-error-gutter": { color: "var(--red) !important", fontWeight: "600", backgroundColor: "var(--red-soft)" },

  // Floating things: completion list, hover cards.
  ".cm-tooltip": {
    backgroundColor: "var(--raised)",
    color: "var(--ink)",
    border: "none",
    borderRadius: "12px",
    boxShadow: "var(--shadow-pop)",
    overflow: "hidden",
    fontFamily: "var(--font-sans)",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul": {
    fontFamily: "var(--font-mono)",
    fontSize: "0.8125rem",
    maxHeight: "15rem",
    padding: "4px",
    scrollbarWidth: "thin",
    scrollbarColor: "var(--ink-4) transparent",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li": { padding: "4px 10px", borderRadius: "8px", lineHeight: "1.5", color: "var(--ink)" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "var(--accent)", color: "var(--on-accent)" },
  ".cm-completionLabel": { fontWeight: "500" },
  ".cm-completionMatchedText": { textDecoration: "none", fontWeight: "600" },
  ".cm-completionDetail": { fontStyle: "normal", color: "var(--ink-3)", marginLeft: "0.75em" },
  "li[aria-selected] .cm-completionDetail": { color: "inherit", opacity: "0.8" },
  ".cm-tooltip.cm-completionInfo": { padding: "0", maxWidth: "20rem", margin: "0 6px" },
  ".cm-tooltip-hover": { maxWidth: "22rem" },
  ".cm-lab-doc": { padding: "10px 12px", fontSize: "0.8125rem", lineHeight: "1.45" },
  ".cm-lab-doc-signature": { fontFamily: "var(--font-mono)", fontWeight: "600", fontSize: "0.8125rem", color: "var(--ink)" },
  ".cm-lab-doc-returns": { fontFamily: "var(--font-sans)", fontWeight: "600", color: "var(--ink-3)", marginLeft: "0.6em", fontSize: "0.75rem" },
  ".cm-lab-doc-summary": { marginTop: "4px", color: "var(--ink-2)" },
  ".cm-lab-doc-example": {
    marginTop: "8px",
    padding: "5px 8px",
    borderRadius: "6px",
    backgroundColor: "var(--sunken)",
    fontFamily: "var(--font-mono)",
    fontSize: "0.75rem",
    color: "var(--ink)",
    whiteSpace: "pre-wrap",
  },
  ".cm-lab-doc-error .cm-lab-doc-signature": { color: "var(--red)", fontFamily: "var(--font-sans)", fontWeight: "700" },
});

/** What each kind of token looks like. The read-only code view in static-code.tsx colours with the same list. */
export const HIGHLIGHT_RULES = [
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.definitionKeyword, t.moduleKeyword], color: "var(--violet)" },
  { tag: [t.string, t.special(t.string), t.docString], color: "var(--green)" },
  { tag: [t.number, t.bool, t.null, t.atom, t.escape], color: "var(--orange)" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "var(--ink-3)", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.function(t.variableName))], color: "var(--blue)" },
  { tag: [t.className, t.definition(t.className), t.typeName, t.self, t.standard(t.variableName)], color: "var(--cyan)" },
  { tag: [t.operator, t.punctuation, t.bracket, t.separator, t.derefOperator], color: "var(--ink-2)" },
  { tag: t.invalid, color: "var(--red)" },
];

const highlight = HighlightStyle.define(HIGHLIGHT_RULES);

/* -------------------------------------------------------------------------- */
/*  Blanks                                                                    */
/* -------------------------------------------------------------------------- */

const blankMark = Decoration.mark({ class: "cm-lab-blank" });
const blankMarks = (text: string): DecorationSet => Decoration.set(findBlanks(text).map((blank) => blankMark.range(blank.from, blank.to)));

/** Every ___ that still stands where code should go, marked so it is easy to find. */
const blankField = StateField.define<DecorationSet>({
  create: (state) => blankMarks(state.doc.toString()),
  update: (value, tr) => (tr.docChanged ? blankMarks(tr.state.doc.toString()) : value),
  provide: (field) => EditorView.decorations.from(field),
});

/** A click on a blank selects all of it, so the next thing typed takes its place. */
const blankClicks = EditorView.domEventHandlers({
  click: (event, view) => {
    const cursor = view.state.selection.main;
    if (!cursor.empty || event.detail !== 1 || view.state.readOnly) return false;
    const blank = findBlanks(view.state.doc.toString()).find((b) => cursor.head >= b.from && cursor.head <= b.to);
    if (blank) view.dispatch({ selection: { anchor: blank.from, head: blank.to } });
    return false;
  },
});

/* -------------------------------------------------------------------------- */
/*  API docs: completion and hover                                            */
/* -------------------------------------------------------------------------- */

function docCard(doc: ApiDoc): HTMLElement {
  const root = document.createElement("div");
  root.className = "cm-lab-doc";
  const signature = root.appendChild(document.createElement("div"));
  signature.className = "cm-lab-doc-signature";
  signature.textContent = doc.signature;
  if (doc.returns) {
    const returns = signature.appendChild(document.createElement("span"));
    returns.className = "cm-lab-doc-returns";
    returns.textContent = doc.returns;
  }
  const summary = root.appendChild(document.createElement("div"));
  summary.className = "cm-lab-doc-summary";
  summary.textContent = doc.summary;
  if (doc.example) {
    const example = root.appendChild(document.createElement("div"));
    example.className = "cm-lab-doc-example";
    example.textContent = doc.example;
  }
  return root;
}

function toCompletion(doc: ApiDoc, boost: number): Completion {
  const base: Completion = {
    label: doc.name,
    type: doc.kind === "constant" ? "constant" : doc.kind === "object" ? "variable" : "function",
    detail: doc.kind === "constant" || doc.kind === "object" ? doc.returns : doc.signature.slice(doc.signature.indexOf("(")),
    info: () => docCard(doc),
    boost,
  };
  return doc.snippet ? snippetCompletion(doc.snippet, base) : base;
}

const QUIET_NODES = new Set(["String", "FormatString", "Comment", "ContinuedString"]);

/** What the program is given under a name of its own: the `s` of the reward lab, and its fields. */
export type GivenName = { name: string; fields: readonly ApiDoc[] };

function completionSource(kind: ProgramKind, given?: GivenName) {
  const parts = given?.fields.map((doc) => toCompletion(doc, 1)) ?? [];
  const members: Record<ApiOwner, Completion[]> = {
    robot: membersOf("robot").map((doc) => toCompletion(doc, doc.kind === "constant" ? 0 : 1)),
    arm: membersOf("arm").map((doc) => toCompletion(doc, doc.kind === "constant" ? 0 : 1)),
    motor: membersOf("motor").map((doc) => toCompletion(doc, doc.kind === "constant" ? 0 : 1)),
    // An arm's program is told where its bins are, and a rover's about its room: neither has the other's.
    task: membersOf("task")
      .filter((doc) => (doc.name === "bins") === (kind === "arm"))
      .map((doc) => toCompletion(doc, 1)),
  };
  // The object this lab is about comes first, the other two last. A lab with no robot has none of these names to offer.
  const bare = kind === "python" ? [] : BARE_NAMES.map((doc) => toCompletion(doc, doc.kind === "object" ? (doc.name === OWNER_OF[kind] ? 3 : -2) : 2));
  const bareNames = new Set(BARE_NAMES.map((doc) => doc.name));

  return (context: CompletionContext): CompletionResult | null => {
    const node = syntaxTree(context.state).resolveInner(context.pos, -1);
    if (QUIET_NODES.has(node.name)) return null;

    const part = given ? context.matchBefore(/\b[A-Za-z_]\w*\.\w*$/) : null;
    if (part && part.text.startsWith(`${given?.name}.`)) return { from: part.from + part.text.indexOf(".") + 1, options: parts, validFor: /^\w*$/ };

    const member = context.matchBefore(/\b(?:robot|arm|motor|task)\.\w*$/);
    if (member && kind !== "python") {
      const dot = member.text.indexOf(".");
      const owner = member.text.slice(0, dot) as ApiOwner;
      return { from: member.from + dot + 1, options: members[owner], validFor: /^\w*$/ };
    }

    const word = context.matchBefore(/[\w\u00a1-\uffff]+$/);
    if (!word && !context.explicit) return null;
    const from = word ? word.from : context.pos;
    // Something else's attribute: nothing useful to offer.
    if (from > 0 && context.state.sliceDoc(from - 1, from) === ".") return null;

    const options: Completion[] = [...bare];
    for (const source of [localCompletionSource, globalCompletion]) {
      const result = source(context) as CompletionResult | null;
      if (!result || result.from !== from) continue;
      for (const option of result.options) if (!bareNames.has(option.label)) options.push(option);
    }
    return { from, options, validFor: /^[\w\u00a1-\uffff]*$/ };
  };
}

/* -------------------------------------------------------------------------- */
/*  Error marking                                                             */
/* -------------------------------------------------------------------------- */

export type EditorError = {
  /** 1-based. */
  line: number;
  /** 1-based column range on that line, when Python reported one. */
  column?: number;
  endColumn?: number;
  title: string;
  message: string;
};

type ErrorMark = { decorations: DecorationSet; gutter: RangeSet<GutterMarker>; from: number; to: number; error: EditorError } | null;

const setError = StateEffect.define<EditorError | null>();

const errorGutterMarker = new (class extends GutterMarker {
  elementClass = "cm-lab-error-gutter";
})();

const errorField = StateField.define<ErrorMark>({
  create: () => null,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (!effect.is(setError)) continue;
      const error = effect.value;
      if (!error || error.line < 1 || error.line > tr.state.doc.lines) return null;
      const line = tr.state.doc.line(error.line);
      const ranges = [Decoration.line({ class: "cm-lab-error-line" }).range(line.from)];
      if (error.column !== undefined && line.length > 0) {
        const from = Math.min(line.to - 1, line.from + Math.max(0, error.column - 1));
        const to = Math.min(line.to, Math.max(from + 1, line.from + (error.endColumn ?? error.column) - 1));
        ranges.push(Decoration.mark({ class: "cm-lab-error-range" }).range(from, to));
      }
      return { decorations: Decoration.set(ranges), gutter: RangeSet.of([errorGutterMarker.range(line.from)]), from: line.from, to: line.to, error };
    }
    // The mark describes the program that ran. Once the text changes it no longer does.
    if (tr.docChanged) return null;
    return value;
  },
  provide: (field) => [
    EditorView.decorations.from(field, (value) => value?.decorations ?? Decoration.none),
    gutterLineClass.from(field, (value) => value?.gutter ?? RangeSet.empty),
  ],
});

const hoverDocs = (given?: GivenName) => hoverTooltip(
  (view, pos): Tooltip | null => {
    const mark = view.state.field(errorField);
    if (mark && pos >= mark.from && pos <= mark.to) {
      return {
        pos: mark.from,
        end: mark.to,
        above: true,
        create: () => {
          const dom = docCard({ owner: null, name: "", kind: "function", signature: mark.error.title, summary: mark.error.message });
          dom.classList.add("cm-lab-doc-error");
          return { dom };
        },
      };
    }
    const word = view.state.wordAt(pos);
    if (!word) return null;
    const name = view.state.sliceDoc(word.from, word.to);
    let owner: string | null = null;
    let from = word.from;
    if (word.from > 0 && view.state.sliceDoc(word.from - 1, word.from) === ".") {
      const before = view.state.wordAt(word.from - 1);
      if (!before) return null;
      owner = view.state.sliceDoc(before.from, before.to);
      from = before.from;
    }
    // A program with a name of its own to read has none of the robot's.
    const doc = given ? (owner === given.name ? given.fields.find((one) => one.name === name) : undefined) : findApiDoc(owner, name);
    if (!doc) return null;
    const node = syntaxTree(view.state).resolveInner(pos, 1);
    if (QUIET_NODES.has(node.name)) return null;
    return { pos: from, end: word.to, above: true, create: () => ({ dom: docCard(doc) }) };
  },
  { hoverTime: 280 },
);

/* -------------------------------------------------------------------------- */
/*  The component                                                             */
/* -------------------------------------------------------------------------- */

export type EditorHandle = {
  getDoc: () => string;
  /** Replace the whole text. By default this is an undoable edit, so Cmd/Ctrl+Z brings the old text back. */
  setDoc: (text: string, options?: { undoable?: boolean }) => void;
  focus: () => void;
  /** Put the cursor on a line (1-based) and scroll it into view. */
  goToLine: (line: number) => void;
  /** Select a stretch of the text (offsets into it), scroll it into view and take focus. */
  select: (from: number, to: number) => void;
};

export type CodeEditorProps = {
  /** The text the editor starts with. Later changes go through the handle. */
  initialDoc: string;
  kind: ProgramKind;
  /** Complete and explain the fields of this name instead of the robot's. Read when the editor is made. */
  given?: GivenName;
  onChange?: (doc: string) => void;
  /** Cmd/Ctrl+Enter. */
  onRun?: () => void;
  readOnly?: boolean;
  /** The line to mark as the place the last run stopped. Cleared by the editor when the text changes. */
  error?: EditorError | null;
  /** Name for screen readers: "main.py, Python code". */
  label: string;
  ref?: Ref<EditorHandle>;
  className?: string;
};

/**
 * A CodeMirror 6 editor set up for learner Python: highlighting, four-space indentation, completion and hover
 * docs for the setpoint API, and a mark on the line an error came from.
 * Tab indents. Escape then Tab moves focus out, so the editor is never a keyboard trap.
 */
/**
 * CodeMirror measures nothing while an editor is off screen. Until it does, the line numbers are laid out on
 * guessed heights and without the content's top padding: wrong for a frame when a reader scrolls down to the
 * lab, and for good in a full-page capture. Measuring once the way CodeMirror does for printing, where
 * everything counts as visible, puts them right from the start.
 * `viewState.printing` and `measure()` are internal to CodeMirror; if they ever go away this does nothing.
 */
function measureOffscreen(view: EditorView): void {
  // Inside a hidden pane there is nothing to measure yet. It is measured the ordinary way when it is shown.
  if (view.dom.getBoundingClientRect().height === 0) return;
  const internals = view as unknown as { viewState?: { printing?: unknown }; measure?: () => void };
  const state = internals.viewState;
  if (!state || typeof state.printing !== "boolean" || typeof internals.measure !== "function") return;
  state.printing = true;
  try {
    internals.measure();
  } finally {
    state.printing = false;
  }
}

export function CodeEditor({ initialDoc, kind, given, onChange, onRun, readOnly = false, error = null, label, ref, className }: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const [mounted, setMounted] = useState(false);
  const hintId = useId();

  const callbacks = useRef({ onChange, onRun });
  useEffect(() => {
    callbacks.current = { onChange, onRun };
  });
  const startDoc = useRef(initialDoc);
  const writable = useRef(new Compartment());
  const pending = useRef<{ doc: string | null; error: EditorError | null }>({ doc: null, error: null });

  useEffect(() => {
    const parent = host.current;
    if (!parent) return;
    const stash = pending.current;
    const view = new EditorView({
      parent,
      state: EditorState.create({
        doc: pending.current.doc ?? startDoc.current,
        extensions: [
          Prec.highest(
            keymap.of([
              {
                key: "Mod-Enter",
                preventDefault: true,
                run: () => {
                  callbacks.current.onRun?.();
                  return true;
                },
              },
              // Tab takes the highlighted completion when the list is open; otherwise it indents.
              { key: "Tab", run: acceptCompletion },
            ]),
          ),
          lineNumbers(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          highlightSelectionMatches({ minSelectionLength: 2 }),
          EditorState.tabSize.of(4),
          indentUnit.of("    "),
          python(),
          syntaxHighlighting(highlight),
          autocompletion({ override: [completionSource(kind, given)], icons: false }),
          // Escape closes the completion list first (its own keymap runs earlier); pressed again, it lets Tab leave the editor.
          keymap.of([{ key: "Escape", run: temporarilySetTabFocusMode }, ...closeBracketsKeymap, ...historyKeymap, indentWithTab, ...defaultKeymap]),
          errorField,
          blankField,
          blankClicks,
          hoverDocs(given),
          // Floating cards mount on <body>: the lab frame clips its overflow.
          tooltips({ parent: document.body }),
          theme,
          writable.current.of([]),
          // The text takes the keyboard, and with it the arrow keys that scroll a long program. A browser focuses editable
          // text without being told; the attribute says so to whatever reads the page, and makes a read-only program focusable too.
          EditorView.contentAttributes.of({ tabindex: "0", "aria-label": label, "aria-describedby": hintId, spellcheck: "false", autocapitalize: "off", autocorrect: "off" }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) callbacks.current.onChange?.(update.state.doc.toString());
          }),
        ],
      }),
    });
    viewRef.current = view;
    if (pending.current.error) view.dispatch({ effects: setError.of(pending.current.error) });
    measureOffscreen(view);
    setMounted(true);
    return () => {
      // Keep the text across a remount (React re-runs effects in development).
      stash.doc = view.state.doc.toString();
      view.destroy();
      viewRef.current = null;
    };
    // The editor is created once; later prop changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: writable.current.reconfigure(readOnly ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : []),
    });
  }, [readOnly, mounted]);

  useEffect(() => {
    pending.current.error = error;
    viewRef.current?.dispatch({ effects: setError.of(error) });
  }, [error]);

  useImperativeHandle(
    ref,
    () => ({
      getDoc: () => viewRef.current?.state.doc.toString() ?? pending.current.doc ?? startDoc.current,
      setDoc: (text, options) => {
        const view = viewRef.current;
        if (!view) {
          pending.current.doc = text;
          return;
        }
        if (view.state.doc.toString() === text) return;
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: text },
          selection: { anchor: 0 },
          scrollIntoView: true,
          annotations: options?.undoable === false ? Transaction.addToHistory.of(false) : undefined,
        });
      },
      focus: () => viewRef.current?.focus(),
      goToLine: (line) => {
        const view = viewRef.current;
        if (!view) return;
        const target = view.state.doc.line(Math.max(1, Math.min(view.state.doc.lines, line)));
        view.dispatch({ selection: { anchor: target.from }, effects: EditorView.scrollIntoView(target.from, { y: "center" }) });
        view.focus();
      },
      select: (from, to) => {
        const view = viewRef.current;
        if (!view) return;
        const end = view.state.doc.length;
        const anchor = Math.max(0, Math.min(end, from));
        view.dispatch({ selection: { anchor, head: Math.max(anchor, Math.min(end, to)) }, effects: EditorView.scrollIntoView(anchor, { y: "center" }) });
        view.focus();
      },
    }),
    [],
  );

  return (
    <div className={cn("relative min-h-0 min-w-0", className)}>
      <div ref={host} className="absolute inset-0" />
      {!mounted && (
        // What the server sends, and what shows until CodeMirror takes over: the same text in the same place.
        <pre aria-hidden className="absolute inset-0 m-0 overflow-hidden py-3 pl-[calc(3.1em+6px)] pr-4 font-mono text-[0.84375rem] leading-[1.7] text-ink">
          {initialDoc}
        </pre>
      )}
      <span id={hintId} className="sr-only">
        {readOnly ? "Read-only code." : "Tab indents. Press Escape and then Tab to move out of the editor. Press Control or Command with Enter to run the code."}
      </span>
    </div>
  );
}

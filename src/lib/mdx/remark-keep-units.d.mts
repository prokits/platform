/** Swaps the space between a number and its unit's symbol for a no-break space: "14 s" stays on one line. */
export const keepUnits: (text: string) => string;
/** The same, as a remark plugin for the lessons' prose. */
export default function remarkKeepUnits(): (tree: unknown) => void;

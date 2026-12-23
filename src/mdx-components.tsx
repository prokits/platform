import type { MDXComponents } from "mdx/types";
import { Callout, Columns, Explain, Figure, Lesson, NumericAnswer, Option, Order, Quiz, Recap, Reveal, Sort, Step, Term, Try, Video, Wide } from "@/components/lesson";
import { ConnectButton, DevicePanel, LiveEncoders, LiveLine, LiveRange, UnsupportedNotice } from "@/components/hardware";
import { PredictPanel } from "@/components/robot";
import { CodeBlock } from "@/components/lesson/code-block";

/** Everything a lesson file can use without importing it. */
const components: MDXComponents = {
  Lesson,
  Step,
  Quiz,
  Option,
  Explain,
  NumericAnswer,
  Order,
  Sort,
  PredictPanel,
  Term,
  Callout,
  Try,
  Reveal,
  Recap,
  Wide,
  Columns,
  Figure,
  Video,
  // Real hardware (optional in every lesson): quiet when no robot is connected.
  ConnectButton,
  DevicePanel,
  LiveRange,
  LiveLine,
  LiveEncoders,
  UnsupportedNotice,
  pre: CodeBlock,
};

export function useMDXComponents(): MDXComponents {
  return components;
}

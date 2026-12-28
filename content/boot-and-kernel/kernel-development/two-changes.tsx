"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";

/* F-L74, F-L76. 6.1.64 and a kernel with both changes were tried on gull; what a kernel without Kara's change does is in Kara's text. */
type Kernel = "6.1.63" | "6.1.64" | "6.1.66" | "6.7";
const kernels: Record<Kernel, { hellwig: boolean; kara: boolean; file: string[]; dd: string; says: string }> = {
  "6.1.63": { hellwig: false, kara: false, file: ["A", "B", "C"], dd: "The file is complete. But if the power fails immediately after the write, it can be too short. This is the problem that Kara wanted to repair.", says: "The old problem" },
  "6.1.64": { hellwig: false, kara: true, file: ["C"], dd: "The kernel wrote every block to the beginning of the file, so each block replaced the one before. Only C is left, and dd reports no error.", says: "Two blocks are lost" },
  "6.1.66": { hellwig: true, kara: true, file: ["A", "B", "C"], dd: "The file is complete, also after a power failure. Now this kernel has both changes.", says: "Everything works" },
  "6.7": { hellwig: true, kara: true, file: ["A", "B", "C"], dd: "The file is complete, also after a power failure. Kara wrote the repair for this kernel, and Hellwig's change was already in it.", says: "Everything works" },
};
const tones: Record<string, string> = { A: "bg-accent text-on-accent", B: "bg-violet text-bg", C: "bg-orange text-bg" };

function Change({ who, what, there }: { who: string; what: string; there: boolean }) {
  const Icon = there ? Check : X;
  return (
    <li className={cn("flex items-center gap-2.5 rounded-lg border-2 px-3 py-2", there ? "border-green bg-surface" : "border-dashed border-line-strong text-ink-3")}>
      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", there ? "bg-green text-bg" : "bg-sunken")}><Icon className="size-4" strokeWidth={3} aria-hidden /></span>
      <span className="leading-tight">
        <strong className="block">{who}</strong>
        <span className="text-[0.8125rem]">{what}</span>
        <span className="sr-only">: {there ? "is in this kernel" : "is not in this kernel"}</span>
      </span>
    </li>
  );
}

/** Which of the two changes a kernel has, and what becomes of a file that is written in three pieces. */
export function TwoChanges() {
  const [kernel, setKernel] = useState<Kernel>("6.1.64");
  const { hellwig, kara, file, dd, says } = kernels[kernel];
  return (
    <figure className="not-prose mx-auto max-w-[620px] text-sm text-ink">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="px-3 py-3 sm:px-4">
          <Segmented aria-label="Version of the kernel" value={kernel} onChange={setKernel} options={(Object.keys(kernels) as Kernel[]).map((value) => ({ value, label: value }))} className="flex w-full [&_button]:h-10 [&_button]:flex-1 [&_button]:px-1" />
        </div>
        <div className="grid gap-3 border-y-2 border-line bg-stage p-3 sm:grid-cols-[1fr_1.1fr] sm:p-4">
          <ul className="grid content-start gap-2">
            <Change who="Hellwig, June" what="moves the line for the position" there={hellwig} />
            <Change who="Kara, October" what="repairs the length of the file" there={kara} />
          </ul>
          <div className="grid content-start gap-1.5 rounded-lg bg-surface p-3">
            <p className="flex justify-between font-bold"><span>dd writes A, B and C</span><span className="tabular text-ink-2">12288 bytes</span></p>
            <div className="grid grid-cols-3 gap-1 rounded-md bg-sunken p-1 text-base font-bold" role="img" aria-label={`In the file: ${file.join(", ")}`}>
              {[0, 1, 2].map((i) => (
                <span key={i} className={cn("grid h-12 place-items-center rounded-sm", file[i] ? tones[file[i]] : "border-2 border-dashed border-line-strong")}>{file[i]}</span>
              ))}
            </div>
            <p className="flex justify-between font-bold"><span>In the file</span><span className={cn("tabular", file.length < 3 ? "text-red" : "text-ink-2")}>{file.length * 4096} bytes</span></p>
          </div>
        </div>
        <p role="status" className="min-h-[5.5rem] px-3 py-3 leading-snug sm:min-h-[4.25rem] sm:px-4">
          <strong className={cn("block text-base", file.length < 3 ? "text-red" : hellwig ? "text-green" : "text-orange")}>{says}</strong>
          {dd}
        </p>
      </div>
      <figcaption className="mt-2.5 px-1 leading-snug text-ink-3">The program <code className="font-mono">dd</code> writes three blocks of 4,096 bytes with the option <code className="font-mono">oflag=direct</code>. The picture shows what is in the file at the end.</figcaption>
    </figure>
  );
}

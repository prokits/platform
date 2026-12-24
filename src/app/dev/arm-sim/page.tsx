import { ArmSimPlayer } from "./player";

/** Development page for the arm bench simulator of chapter 9: its programs played back on the live picture. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[860px] px-5 py-14">
      <h1 className="mb-2 text-2xl font-bold">The arm bench in time</h1>
      <p className="mb-8 text-ink-2">The reference programs of chapter 9, and a few wrong ones, run on the simulator the code lab will use.</p>
      <ArmSimPlayer />
    </main>
  );
}

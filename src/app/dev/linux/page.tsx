import { KeyPath } from "@/components/linux/key-path";
import { InodeView } from "@/components/linux/inode-view";
import { FdTable } from "@/components/linux/fd-table";
import { RegexLab } from "@/components/linux/regex-lab";
import { PipelineView } from "@/components/linux/pipeline-view";
import { MachineDock } from "@/components/linux/machine/dock";

export default function Page() {
  return (
    <main className="mr-(--dock-right) pb-24">
      <div className="mx-auto grid max-w-[720px] gap-10 px-5 py-8 sm:px-6">
        <KeyPath />
        <InodeView directory="/home/learner/links" />
        <PipelineView />
        <FdTable start={["> out.txt"]} />
        <FdTable pid="shell" />
        <RegexLab goal="$3 >= 34" />
      </div>
      <MachineDock />
    </main>
  );
}

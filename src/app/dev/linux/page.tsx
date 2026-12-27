import { Suspense } from "react";
import { KeyPath } from "@/components/linux/key-path";
import { InodeView } from "@/components/linux/inode-view";
import { FdTable } from "@/components/linux/fd-table";
import { RegexLab } from "@/components/linux/regex-lab";
import { PipelineView } from "@/components/linux/pipeline-view";
import { PermissionBits } from "@/components/linux/permission-bits";
import { ProcessTree } from "@/components/linux/process-tree";
import { UnitGraph } from "@/components/linux/unit-graph";
import { CgroupTree } from "@/components/linux/cgroup-tree";
import { DiskMap } from "@/components/linux/disk-map";
import { RouteTable } from "@/components/linux/route-table";
import { UseChecklist } from "@/components/linux/use-checklist";
import { FlameGraph } from "@/components/linux/flame-graph";
import { MemoryMap } from "@/components/linux/memory-map";
import { NamespaceView } from "@/components/linux/namespace-view";
import { TraceView } from "@/components/linux/trace-view";
import { WireView } from "@/components/linux/wire-view";
import { ExpansionView } from "@/components/linux/expansion-view";
import { MachineDock } from "@/components/linux/machine/dock";

type Props = { searchParams: Promise<{ recorded?: string }> };

async function DemoDock({ searchParams }: Props) {
  return (await searchParams).recorded === undefined ? <MachineDock /> : null;
}

export default function Page(props: Props) {
  return (
    <main className="mr-(--dock-right) pb-24">
      <div className="mx-auto grid max-w-[720px] gap-10 px-5 py-8 sm:px-6">
        <KeyPath />
        <InodeView directory="/home/learner/links" />
        <PipelineView />
        <FdTable start={["> out.txt"]} />
        <FdTable pid="shell" />
        <RegexLab goal="$3 >= 34" />
        <PermissionBits
          file={{ name: "readings.csv", owner: "amara", group: "devs", mode: "640" }}
          people={[{ name: "amara", groups: ["devs"] }, { name: "tomas", groups: ["devs"] }, { name: "pat", groups: ["dialout"] }, { name: "root", groups: ["root"] }]}
          question={{ who: "tomas", what: "write" }}
        />
        <PermissionBits path="/tmp" special />
        <PermissionBits path="/home/learner/.bashrc" people={["learner", "pat", "root"]} />
        <ProcessTree />
        <ProcessTree root="shell" />
        <UnitGraph unit="ssh.service" gate />
        <CgroupTree gate />
        <DiskMap />
        <RouteTable gate />
        <WireView />
        <UseChecklist gate />
        <FlameGraph />
        <FlameGraph file="~/gusts.data" recording="gusts" gate />
        <MemoryMap gate />
        <NamespaceView gate />
        <TraceView gate />
        <TraceView path="~/dns.trace" recording="dns" />
        <TraceView path="~/request.trace" recording="request" />
        <ExpansionView gate />
        <ExpansionView
          line="rm *"
          examples={["rm -- *", "rm ./*", "echo {1..$n}", "echo .*", 'echo "$(cat a.csv)"']}
          vars={{ n: "3" }}
          files={{ "-rf": "", "a.csv": "north west\n", "gust log.csv": "", ".hidden": "" }}
        />
      </div>
      <Suspense fallback={null}>
        <DemoDock {...props} />
      </Suspense>
    </main>
  );
}

import { Suspense } from "react";
import { AnnotatedOutput } from "@/components/linux/annotated-output";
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
    <main className="pb-24">
      <div className="mx-auto grid max-w-[720px] gap-10 px-5 py-8 sm:px-6">
        <AnnotatedOutput
          command="ls -l /etc/station"
          output={`total 8
«type:d»«may:rwxr-xr-x» «links:2» «owner:root» «group:root» «size:4096» «date:Mar 14  2025» «name:api.d»
«type:-»«may:rw-r--r--» «links:1» «owner:root» «group:root» «size: 292» «date:Mar 14  2025» «name:station.conf»`}
          parts={{
            type: { label: "Type", note: "`d` for a directory and `-` for an ordinary file." },
            may: { label: "Permissions", note: "Who may read, change and run it." },
            links: { label: "Links", note: "How many names this file has." },
            owner: { label: "Owner", note: "The user it belongs to." },
            group: { label: "Group", note: "The group it belongs to." },
            size: { label: "Size", note: "In bytes." },
            date: { label: "Last changed", note: "When the contents were last written." },
            name: { label: "Name", note: "The name of the file or directory." },
          }}
        />
        <AnnotatedOutput
          command="ls /etc/staton"
          output="«who:ls»: «tried:cannot access '/etc/staton'»: «wrong:No such file or directory»"
          parts={{
            who: { label: "Who is speaking", note: "The program that printed the message." },
            tried: { label: "What it tried", note: "What it was doing, and with which file." },
            wrong: { label: "What went wrong", note: "The reason." },
          }}
        />
        <AnnotatedOutput
          command="df -h /"
          output={`Filesystem      Size  Used Avail Use% Mounted on
«disk:/dev/sda1»       «size:2.0G»  «used:1.1G»  «free:756M»  «full:60%» «where:/»`}
          parts={{ disk: { label: "Device", note: "The disk." }, size: { label: "Size" }, used: { label: "Used" }, free: { label: "Free" }, full: { label: "Per cent used", note: "How full." }, where: { label: "Where it is", note: "The directory." } }}
        />
        <AnnotatedOutput
          command="systemctl status station-collect"
          output={`● station-collect.service - «name:Store readings from the weather sensor»
     Loaded: loaded («file:/etc/systemd/system/station-collect.service»; «boot:enabled»)
     Active: «now:active (running)» since Tue 2027-01-05 08:00:04 UTC; 6h ago
   Main PID: «pid:412» (station-collect)`}
          parts={{ name: { label: "Name", note: "What it is." }, file: { label: "File", note: "The unit file." }, boot: { label: "At boot", note: "It starts with the machine." }, now: { label: "Now", note: "It runs." }, pid: { label: "Process", note: "Its number." } }}
        />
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

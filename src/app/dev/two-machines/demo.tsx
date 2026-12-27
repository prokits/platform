"use client";

import { useMemo, useState } from "react";
import { type LessonInfo, LessonInfoProvider } from "@/components/lesson/context";
import { MachineAnswer } from "@/components/linux/machine/machine-answer";
import { MachineDock } from "@/components/linux/machine/dock";
import { TaskCheck } from "@/components/linux/machine/task-check";
import { BootTimeline } from "@/components/linux/boot-timeline";
import { DeskBrowser } from "@/components/linux/desk-browser";
import { NetfilterPath } from "@/components/linux/netfilter-path";
import { RouteTable } from "@/components/linux/route-table";
import { TlsChain } from "@/components/linux/tls-chain";
import { WireView } from "@/components/linux/wire-view";
import { Button } from "@/components/ui/button";
import { useMachine } from "@/lib/machine/machine";
import type { LabFiles } from "@/lib/machine/scripts";

const LABS: Record<string, Omit<LabFiles, "lib">> = {
  both: {
    id: "networking/demo-both",
    setup: `give "$HOME_L/note-gull.txt" <<< "on gull"
# on: desk
give "$HOME_L/note-desk.txt" <<< "on desk"
`,
    checks: `check_page() {
  stage "gull answers on port 80"
  ss -tlnH 'sport = 80' | grep -q . || fail "Nothing listens on port 80."
  stage "A stranger is turned away from port 22"
  tell WORD "$(hostname)"
  probe tcp 22 silent "A stranger at 10.20.0.66 gets an answer from port 22."
}
# on: desk
check_page() {
  stage "desk gets the page from $WORD"
  curl -fsS -m 5 http://gull/latest > /dev/null || fail "\\\`curl http://gull/latest\\\` on desk gets no reading."
}
answer_key() { ssh-keygen -l -f /etc/ssh/ssh_host_ed25519_key.pub | cut -d ' ' -f 2; }
`,
    reference: `nohup socat TCP-LISTEN:80,fork,reuseaddr TCP:127.0.0.1:8080 > /dev/null 2>&1 &
nft add table inet demo; nft 'add chain inet demo input { type filter hook input priority 0; }'
nft add rule inet demo input ip saddr 10.20.0.66 drop
tell NAME "$(hostname)"
# on: desk
echo "$NAME did it" > /home/learner/reference.txt
`,
  },
  one: { id: "networking/demo-one", setup: `give "$HOME_L/note-one.txt" <<< "one"\n` },
  core: { id: "command-line/demo-core" },
  // gull installed anew, with a home directory of its own.
  blank: { id: "config-management/rebuild", setup: "# on: desk\ntrue\n" },
  // A restart stops at the boot menu here.
  boot: {
    id: "boot-and-kernel/demo-boot",
    setup: `give "$HOME_L/note-boot.txt" <<< "boot"\n`,
    checks: `check_page() {
  stage "gull was told to be quick about it"
  grep -q quick /proc/cmdline || fail "There is no \\\`quick\\\` in \\\`/proc/cmdline\\\`."
}
answer_key() { cut -d ' ' -f 1 /proc/cmdline; }
`,
  },
};

export function Demo({ lib }: { lib: string }) {
  const [which, setWhich] = useState("both");
  const state = useMachine();
  const info = useMemo(() => ({ lab: { ...LABS[which], lib } }) as LessonInfo, [which, lib]);
  return (
    <LessonInfoProvider info={info}>
      <main className="mr-(--dock-right) pb-24">
        <div className="mx-auto grid max-w-[720px] gap-8 px-5 py-8 sm:px-6">
          <div className="flex flex-wrap gap-3">
            {Object.keys(LABS).map((name) => (
              <Button key={name} variant={name === which ? "ink" : "ghost"} onClick={() => setWhich(name)}>
                {name}
              </Button>
            ))}
          </div>
          <output data-state className="font-mono text-sm">{`${state.phase} ${state.item} ${state.hosts.join("+")} ${state.busy ? "busy" : "idle"}`}</output>
          {which === "boot" && <BootTimeline gate />}
          <DeskBrowser gate="reading" />
          <TlsChain gate="breaks" />
          <TlsChain source="gull" gate="trusted" />
          <NetfilterPath gate="both" />
          <RouteTable on="desk" gate />
          <WireView gate="handshake:80" />
          <WireView file="~/web.pcap" on="desk" gate="http" />
          <TaskCheck lab="page">Serve a page on gull, and keep strangers away from SSH.</TaskCheck>
          <MachineAnswer compute="key" kind="text" exact>
            Which fingerprint has desk&apos;s host key?
          </MachineAnswer>
        </div>
        <MachineDock />
      </main>
    </LessonInfoProvider>
  );
}

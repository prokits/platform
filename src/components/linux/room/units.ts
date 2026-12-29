// Only the centre needs the expensive per-unit properties. ListUnits supplies
// every neighbour's state in one pass, even for a target with many children.
export const unitQuery = String.raw`
IFS= read -r -d '' unit || exit 1
[[ $unit =~ ^[a-zA-Z0-9_:@.\\-]{1,255}$ ]] || exit 0
props=Id,Description,LoadState,ActiveState,SubState,FragmentPath,DropInPaths,UnitFileState,MainPID,DefaultDependencies
props+=,Requires,Wants,BindsTo,RequiredBy,WantedBy,BoundBy,After,Before
info=$(systemctl show --no-pager -p "$props" -- "$unit" 2>/dev/null)
printf '%s\n' "$info"
[[ $info =~ (Requires|Wants|BindsTo|RequiredBy|WantedBy|BoundBy|Before|After)=[^[:space:]] ]] || exit 0
while IFS='=' read -r key value; do
  if [[ $key == Id ]]; then unit=$value; break; fi
done <<< "$info"
for link in /{etc,run}/systemd/system/{*.{wants,requires}/"$unit","$unit".{wants,requires}/*}; do
  [[ -L $link ]] && printf 'Link=%s\n' "$link"
done
{ printf '%s\n\n' "$info"; systemctl list-units --all --plain --no-legend --full --no-pager; } |
  awk '!NF {list=1; next}
       !list && /^(Requires|Wants|BindsTo|RequiredBy|WantedBy|BoundBy|Before|After)=/ {
         sub(/^[^=]*=/,""); for(i=1;i<=NF;i++) wanted[$i]=1
       }
       list && ($1 in wanted) {print "State=" $1,$2,$3,$4}'
`;

export type UnitState = { name: string; load: string; active: string; sub: string };
export const incoming = ["RequiredBy", "BoundBy", "WantedBy"] as const;
export const outgoing = ["Requires", "BindsTo", "Wants"] as const;
export type Relation = (typeof incoming)[number] | (typeof outgoing)[number] | "After" | "Before";
export type Edge = { relation: Relation; unit: UnitState; link?: string; automatic: boolean };
const defaults = new Set(["sysinit.target", "basic.target", "shutdown.target", "system.slice", "-.mount", "systemd-journald.socket"]);

export function readUnit(text: string) {
  const states = new Map<string, UnitState>();
  const props: Record<string, string> = {};
  const links: string[] = [];
  for (const line of text.split("\n")) {
    const i = line.indexOf("=");
    if (i < 0) continue;
    const key = line.slice(0, i);
    const value = line.slice(i + 1);
    if (key === "State") {
      const [name, load, active, sub] = value.split(" ");
      states.set(name, { name, load, active, sub });
    } else if (key === "Link") links.push(value);
    else props[key] = value;
  }
  const centre = { name: props.Id, load: props.LoadState, active: props.ActiveState, sub: props.SubState };
  const edges: Edge[] = [];
  for (const relation of [...incoming, ...outgoing, "After", "Before"] as const) {
    const names = (props[relation] || "").split(" ").filter(Boolean).sort();
    for (const name of names) {
      const reverse = relation.endsWith("By");
      const kind = relation.startsWith("Want") ? "wants" : relation.startsWith("Require") ? "requires" : undefined;
      const suffix = reverse ? `/${name}.${kind}/${centre.name}` : `/${centre.name}.${kind}/${name}`;
      edges.push({
        relation,
        unit: states.get(name) ?? { name, load: "", active: "not loaded", sub: "" },
        link: kind && links.find((path) => path.endsWith(suffix)),
        automatic: centre.name.endsWith(".service") && props.DefaultDependencies === "yes" && defaults.has(name) && !reverse,
      });
    }
  }
  return { centre, props, edges };
}

export function stateLabel(unit: UnitState) {
  if (unit.load === "masked") return "masked";
  if (unit.load === "not-found") return "no unit file";
  if (unit.load && unit.load !== "loaded") return unit.load;
  return unit.active === "active" && unit.sub && unit.sub !== unit.active ? `active (${unit.sub})` : unit.active;
}

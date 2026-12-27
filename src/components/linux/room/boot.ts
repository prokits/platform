// One start of the machine, in seconds since the kernel began: systemd's clock and the kernel's messages both count from
// there. A start does not change once it is over, so what gull answers is kept in /run. `systemd-analyze` would say the
// same and take ten seconds here.
export const bootQuery = String.raw`
kept=/run/course-boot
if [ ! -s $kept ]; then
  info=$(systemctl show -p UserspaceTimestampMonotonic -p FinishTimestampMonotonic)
  [[ $info =~ FinishTimestampMonotonic=[1-9] ]] || exit 0
  {
    printf '%s\n' "$info"
    dmesg | sed -n 's/^\[ *\([0-9.]*\)\] Run \/init as init process.*/Init=\1/p'
    systemctl show -p Id -p InactiveExitTimestampMonotonic -p ActiveEnterTimestampMonotonic -p After \
      -- $(systemctl list-units --type=service,mount,socket,target --state=active --plain --no-legend | awk '{print $1}') |
      awk '{i = index($0, "="); v[substr($0, 1, i - 1)] = substr($0, i + 1)}
           function unit() {print "Unit=" v["Id"], v["InactiveExitTimestampMonotonic"], v["ActiveEnterTimestampMonotonic"], v["After"]}
           !NF {unit()} END {unit()}'
  } > $kept.new && mv $kept.new $kept
fi
cat $kept
`;

export type BootUnit = { name: string; from: number; to: number; after: string[] };
export type BootTimes = { init: number; userspace: number; end: number; units: Map<string, BootUnit> };

/** Null while the machine is still starting. */
export function readBoot(text: string): BootTimes | null {
  const values: Record<string, string> = {};
  const units = new Map<string, BootUnit>();
  for (const line of text.split("\n")) {
    const i = line.indexOf("=");
    const [key, value] = [line.slice(0, i), line.slice(i + 1)];
    if (key !== "Unit") {
      values[key] = value;
      continue;
    }
    const [name, from, to, ...after] = value.split(" ");
    units.set(name, { name, from: Number(from) / 1e6, to: Number(to) / 1e6, after });
  }
  const end = Number(values.FinishTimestampMonotonic) / 1e6;
  if (!end || units.size === 0) return null;
  // What was started once the machine was up is not part of the start.
  for (const unit of units.values()) if (!(unit.to > 0 && unit.to <= end + 0.05)) units.delete(unit.name);
  return { init: Number(values.Init) || 0, userspace: Number(values.UserspaceTimestampMonotonic) / 1e6, end, units };
}

/**
 * What `systemd-analyze critical-chain` prints: of all units that this one starts after, the one that was ready last,
 * then the same for that one. The first is the unit itself.
 */
export function criticalChain({ units }: BootTimes, name: string): BootUnit[] {
  const chain: BootUnit[] = [];
  for (let unit = units.get(name); unit && !chain.includes(unit); ) {
    chain.push(unit);
    const { from, after } = unit;
    unit = after
      .map((other) => units.get(other))
      .filter((other) => other !== undefined && other.to <= from + 0.001)
      .reduce<BootUnit | undefined>((last, other) => (last && last.to >= other!.to ? last : other), undefined);
  }
  return chain;
}

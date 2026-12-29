# What lesson 8.5 leaves on the server: both services of the station in a sandbox, with a memory limit, and at work.
# A sandbox of the learner's own stays, in whatever file it is, if it does the job. One that keeps a service from its
# work does not: the station must not be without readings.
units=/etc/systemd/system

property() { systemctl show -p "$2" --value "$1"; }

sandbox_of() {
  if [[ $1 == station-api ]]; then
    printf '%s\n' '[Service]' ProtectSystem=strict ProtectHome=yes PrivateTmp=yes PrivateDevices=yes \
      IPAddressDeny=any IPAddressAllow=localhost
  else
    printf '%s\n' '[Service]' ProtectSystem=strict ReadWritePaths=$READINGS ProtectHome=yes PrivateTmp=yes \
      DeviceAllow=/dev/ttyS1 PrivateNetwork=yes
  fi
  printf '%s\n' NoNewPrivileges=yes CapabilityBoundingSet= SystemCallFilter=@system-service RestrictNamespaces=yes MemoryMax=32M
}

# Has this collector stored a reading since it started? They are ten seconds apart, so one that is new gets that long.
stores() {
  local began last tries
  began=$(systemctl show --timestamp=unix -p ExecMainStartTimestamp --value station-collect)
  for ((tries = 12; ; tries--)); do
    last=$(date -d "$(tail -n 1 "$READINGS/$(today).csv" | cut -d, -f1)" +%s 2>/dev/null)
    (( ${last:-0} > ${began#@} && $(date +%s) - last < 25 )) && return 0
    ((tries > 0)) || return 1
    sleep 1
  done
}

# Is the sandbox in force for the process that runs now, and does the service do its work in it?
suits() {
  local pid=$(main_pid "$1") root
  root=/proc/$pid/root
  [[ $(unit_state "$1") == active && $pid != 0 && $(property "$1" NeedDaemonReload) == no ]] &&
    [[ ! -w $root/etc && ! -w $root/var/lib && -z $(ls -A "$root/home") ]] &&
    [[ $(cat "/sys/fs/cgroup$(property "$1" ControlGroup)/memory.max") != max ]] || return 1
  # The file below, as an earlier run of this script left it, is known to work.
  [[ $(cat $units/$1.service.d/sandbox.conf 2>/dev/null) == "$(sandbox_of "$1")" &&
    $(property "$1" DropInPaths) == "$units/$1.service.d/sandbox.conf" ]] && return 0
  if [[ $1 == station-api ]]; then
    [[ ! -w $root$READINGS ]] && wait_for 4 curl -fsS -m 2 http://127.0.0.1:8080/latest
  else
    stores
  fi
}

new=()
for name in station-api station-collect; do
  suits $name && continue
  # Take the options of this kind out of the unit and all of its drop-ins. What lesson 8.3 put there stays.
  files=$(ls $units/$name.service {/etc,/run}/systemd/{system,system.control}/$name.service.d/*.conf 2>/dev/null)
  sed -i -E '/^[[:space:]]*((Protect|Private|Restrict|SystemCall|IPAddress|SocketBind|Memory|Tasks|CPU|Limit|Bind)[A-Za-z]*|(ReadWrite|ReadOnly|Inaccessible|Exec|NoExec)Paths|Device(Allow|Policy)|TemporaryFileSystem|NoNewPrivileges|CapabilityBoundingSet|AmbientCapabilities|LockPersonality|ProcSubset|RemoveIPC|UMask|Root(Directory|Image)|DynamicUser)[[:space:]]*=/d' $files
  mkdir -p $units/$name.service.d
  file=$units/$name.service.d/sandbox.conf
  grep -qs '^[[:space:]]*[A-Z][A-Za-z]*[[:space:]]*=' $file || rm -f $file
  sandbox_of $name >> $file
  new+=($name)
done

if ((${#new[@]})); then
  # When systemd reads its files again, one of its helpers writes to the console, which is the learner's terminal.
  read -r level _ < /proc/sys/kernel/printk
  echo 1 > /proc/sys/kernel/printk
  systemctl daemon-reload
  echo "$level" > /proc/sys/kernel/printk
  systemctl reset-failed "${new[@]}" 2>/dev/null
  systemctl restart "${new[@]}"
fi
true

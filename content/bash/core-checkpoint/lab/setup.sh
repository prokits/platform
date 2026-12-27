desk=$HOME_L/dispatch
give "$desk/attempts.csv" <<'DATA'
batch,route,result
31,radio,sent
32,radio,retry
33,cable,sent
34,radio,retry
32,radio,sent
35,cable,retry
36,radio,retry
34,radio,retry
37,radio,sent
38,radio,retry
34,cable,sent
36,radio,sent
38,radio,retry
39,cable,retry
40,radio,sent
41,radio,retry
DATA

give "$desk/post" <<'SCRIPT'
#!/bin/bash
label=$(station-label "$1") || exit
dir=${2:-"$HOME/dispatch/out"}
printf '%s\n' "$label" > "$dir/$1.txt"
SCRIPT

# The spool and its ownership survive a reload. The local tool does not.
if [[ ! -e $desk/out && ! -L $desk/out ]]; then
  install -d -o root -g root -m 755 "$desk/out"
fi
if [[ ! -e /usr/local/bin/station-label ]]; then
  cat > /usr/local/bin/station-label <<'SCRIPT'
#!/bin/sh
printf '%s %s %s\n' "$(hostname)" "$LOGNAME" "$1"
SCRIPT
  chmod 755 /usr/local/bin/station-label
fi

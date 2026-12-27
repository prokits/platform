# Each computer is asked by itself, gull first. `getent ahostsv4` finds a name as most programs do: by /etc/nsswitch.conf, so
# first in /etc/hosts and then from the name server. learner asks, and not root.

# The address that programs on gull get for its own name.
answer_own() { getent hosts gull | awk '{ print $1 }'; }

# The lines of /etc/hosts for some names, one name to a line: "10.20.0.9 gull".
in_file() {
  awk -v names=" $* " '{ sub(/#.*/, ""); for (i = 2; i <= NF; i++) if (index(names, " " tolower($i) " ")) print $1, $i }' /etc/hosts
}

# What programs get for some names, one address to a line: "gull 10.20.0.2". It stops at the first name without one, because
# with a dead name server each takes seconds.
found() {
  as "$L" bash -c '
    for name; do
      list=$(getent ahostsv4 "$name") || break
      while read -r address kind _; do [[ $kind != STREAM ]] || echo "$name $address"; done <<< "$list"
    done' _ "$@"
}

# "files dns", from /etc/nsswitch.conf.
hosts_order() { sed -nE 's/^[[:space:]]*hosts:[[:space:]]*//p' /etc/nsswitch.conf; }

answers() { dig +time=1 +tries=1 "@$1" SOA station.internal > /dev/null 2>&1; }

# The lines that every Debian has: localhost, and the computer's own name.
own_lines() {
  local me=$1 own=$2 value
  stage "$me: \`/etc/hosts\` still has the lines that came with Debian"
  [[ -f /etc/hosts ]] || fail "$me has no file \`/etc/hosts\` any more."
  value=$(mode /etc/hosts)
  ((8#$value & 4)) || fail "On $me, \`/etc/hosts\` has the mode $value. Programs that do not run as root cannot read it."
  value=$(in_file localhost)
  [[ $'\n'$value == *$'\n'127.* ]] ||
    fail "On $me, \`/etc/hosts\` no longer has \`localhost\`. DNS does not know this name, so programs on $me find no address for it."
  value=$(in_file "$me" "$me.station.internal" | head -n 1)
  [[ -n $value ]] ||
    fail "On $me, the line with $me's own name is gone from \`/etc/hosts\`. When the name server does not answer, $me does not know its own name."
  [[ $value == 127.* || $value == "$own "* ]] || fail "On $me, \`/etc/hosts\` has ${value% *} for $me's own name."
}

# No line for a name that DNS knows. Each argument is a name and its address: "gull 10.20.0.2".
no_lines() {
  local me=$1 pair name right value; shift
  stage "$me: no line in \`/etc/hosts\` stands in front of DNS"
  for pair in "$@"; do
    read -r name right <<< "$pair"
    value=$(in_file "$name" "$name.station.internal" | head -n 1)
    [[ -n $value ]] || continue
    [[ ${value% *} != "$right" ]] ||
      fail "On $me, \`/etc/hosts\` has \`${value#* }\` at $right. That is right today. If $name moves, DNS will know, and this line will not."
    [[ $(hosts_order) != *dns*files* ]] ||
      fail "On $me, \`/etc/hosts\` still has \`${value#* }\` at ${value% *}. DNS is asked first now. If it does not answer, programs take this address."
    fail "On $me, \`/etc/hosts\` has \`${value#* }\` at ${value% *}. Programs take that address, whatever DNS says."
  done
}

by_dns() {
  local me=$1 pair name right long value; shift
  local -a names=()
  local -A got=()
  stage "$me: programs get the right addresses from DNS"
  for pair in "$@"; do
    names+=("${pair% *}.station.internal" "${pair% *}")
  done
  while read -r name value; do got[$name]+="${got[$name]:+ }$value"; done < <(found "${names[@]}")
  for pair in "$@"; do
    read -r name right <<< "$pair"
    for long in "$name.station.internal" "$name"; do
      value=${got[$long]}
      [[ $value != "$right" ]] || continue
      [[ -z $value ]] || fail "On $me, programs get $value for \`$long\`. In DNS it is $right."
      value=$(hosts_order)
      [[ " $value " == *" dns "* ]] ||
        fail "On $me, programs find no address for \`$long\`. For hosts, \`/etc/nsswitch.conf\` has \`$value\`, and no \`dns\`."
      value=$(awk '$1 == "nameserver" { print $2; exit }' /etc/resolv.conf)
      [[ -n $value ]] || fail "On $me, \`/etc/resolv.conf\` names no name server."
      answers "$value" ||
        fail "On $me, programs find no address for \`$long\`. By \`/etc/resolv.conf\` they ask $value, and no name server answers there."
      [[ $long != "$name" ]] ||
        fail "$me finds \`$name.station.internal\`, but not \`$name\`. \`/etc/resolv.conf\` does not say which domain belongs to a short name."
      fail "On $me, programs find no address for \`$long\`. The name server at $value does not have the name."
    done
  done
}

check_names() {
  own_lines gull 10.20.0.2
  no_lines gull "desk 10.20.0.3" "www 10.20.0.2"
  by_dns gull "desk 10.20.0.3" "www 10.20.0.2"
  # For the part on desk: the functions above, and whether this file has the old name.
  tell SAME "$(declare -f in_file found hosts_order answers own_lines no_lines by_dns)"
  tell ON_GULL "$(in_file station)"
}

# on: desk
check_names() {
  local value other
  eval "$SAME"
  own_lines desk 10.20.0.3
  no_lines desk "gull 10.20.0.2" "www 10.20.0.2"
  by_dns desk "gull 10.20.0.2" "www 10.20.0.2"

  stage "desk: \`station\` leads to the server"
  value=$(found station)
  if [[ -z $value ]]; then
    value=$(grep -E '^[^#]*\bstation([[:space:]]|$)' /etc/hosts | grep -vE '\.station([[:space:]]|$)' | head -n 1)
    [[ -z $value ]] || fail "desk has the line \`$value\` in \`/etc/hosts\`, and programs get no address for \`station\` from it."
    [[ -z $ON_GULL ]] || fail "desk does not know the name \`station\`. The line for it is in gull's \`/etc/hosts\`, and only gull reads that file."
    fail "desk does not know the name \`station\`. Neither DNS nor desk's \`/etc/hosts\` has it."
  fi
  [[ $value == "station 10.20.0.2" ]] || fail "On desk, \`station\` leads to $(sed 's/^station //' <<< "$value" | paste -sd ' '). The server is at 10.20.0.2."

  # Not wrong as long as the router answers.
  for other in $(awk '$1 == "nameserver" && $2 != "10.20.0.1" { print $2 }' /etc/resolv.conf); do
    answers "$other" || note "desk's \`/etc/resolv.conf\` also has the name server $other, and none answers there."
  done
}

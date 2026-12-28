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
  stage "$me: the lines from Debian are still in \`/etc/hosts\`"
  [[ -f /etc/hosts ]] || fail "The file \`/etc/hosts\` does not exist on $me any more. Create it again. It needs at least the line \`127.0.0.1 localhost\` and the line \`127.0.1.1 $me.station.internal $me\`."
  value=$(mode /etc/hosts)
  ((8#$value & 4)) || fail "On $me, the file \`/etc/hosts\` has the mode $value, so only root can read it. Other programs cannot find the names in it. Run \`sudo chmod 644 /etc/hosts\`."
  value=$(in_file localhost)
  [[ $'\n'$value == *$'\n'127.* ]] ||
    fail "On $me, the line for \`localhost\` is missing in \`/etc/hosts\`. DNS does not know this name, so programs on $me cannot find it any more. Add the line \`127.0.0.1 localhost\` again."
  value=$(in_file "$me" "$me.station.internal" | head -n 1)
  [[ -n $value ]] ||
    fail "On $me, the line with the name of $me itself is missing in \`/etc/hosts\`. Without it, $me cannot find its own name when the name server does not answer. Add the line \`127.0.1.1 $me.station.internal $me\` again."
  [[ $value == 127.* || $value == "$own "* ]] || fail "On $me, \`/etc/hosts\` contains the address ${value% *} for the name of $me itself. This is not an address of $me. Change it back to 127.0.1.1."
}

# No line for a name that DNS knows. Each argument is a name and its address: "gull 10.20.0.2".
no_lines() {
  local me=$1 pair name right value; shift
  stage "$me: \`/etc/hosts\` contains no names that DNS knows"
  for pair in "$@"; do
    read -r name right <<< "$pair"
    value=$(in_file "$name" "$name.station.internal" | head -n 1)
    [[ -n $value ]] || continue
    [[ ${value% *} != "$right" ]] ||
      fail "On $me, \`/etc/hosts\` still contains the name \`${value#* }\`, with the address $right. This address is right today. But when $name gets a new address in DNS, $me will not notice it because of this line. Remove \`${value#* }\` from the file."
    [[ $(hosts_order) != *dns*files* ]] ||
      fail "On $me, \`/etc/hosts\` still contains the name \`${value#* }\` with the wrong address ${value% *}. You have changed the order in \`/etc/nsswitch.conf\`, so DNS is asked first now. But when the name server does not answer, programs still use the wrong address. Remove the line."
    fail "On $me, \`/etc/hosts\` still contains the name \`${value#* }\` with the address ${value% *}. Programs read this file first, so they never ask DNS for the right address. Remove the line."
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
      [[ -z $value ]] || fail "On $me, programs get the address $value for the name \`$long\`. The right address is $right."
      value=$(hosts_order)
      [[ " $value " == *" dns "* ]] ||
        fail "On $me, programs cannot find \`$long\`. The line \`hosts:\` in \`/etc/nsswitch.conf\` contains only \`$value\`, so they never ask DNS. Change it back to \`hosts: files dns\`."
      value=$(awk '$1 == "nameserver" { print $2; exit }' /etc/resolv.conf)
      [[ -n $value ]] || fail "On $me, there is no name server in \`/etc/resolv.conf\`. Add the line \`nameserver 10.20.0.1\`."
      answers "$value" ||
        fail "On $me, programs cannot find \`$long\`. The file \`/etc/resolv.conf\` tells them to ask $value, but no name server answers at this address. The right address is 10.20.0.1."
      [[ $long != "$name" ]] ||
        fail "Programs on $me can find \`$name.station.internal\`, but not the short name \`$name\`. The line \`search station.internal\` is missing in \`/etc/resolv.conf\`."
      fail "On $me, programs cannot find \`$long\`. The name server $value answers, but it does not know this name. The right name server is 10.20.0.1."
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

  stage "desk: the name \`station\` leads to gull"
  value=$(found station)
  if [[ -z $value ]]; then
    value=$(grep -E '^[^#]*\bstation([[:space:]]|$)' /etc/hosts | grep -vE '\.station([[:space:]]|$)' | head -n 1)
    [[ -z $value ]] || fail "On desk, \`/etc/hosts\` contains the line \`$value\`, but programs cannot use it. The address has to come first, and then the name: \`10.20.0.2 station\`."
    [[ -z $ON_GULL ]] || fail "desk does not know the name \`station\` yet. You have written the line into \`/etc/hosts\` on gull, but desk only reads its own file. Write the same line into \`/etc/hosts\` on desk."
    fail "desk does not know the name \`station\` yet. Add a line for it to \`/etc/hosts\` on desk, with the address 10.20.0.2."
  fi
  [[ $value == "station 10.20.0.2" ]] || fail "On desk, the name \`station\` leads to $(sed 's/^station //' <<< "$value" | paste -sd ' '). But gull has the address 10.20.0.2. Correct the line in \`/etc/hosts\`."

  # Not wrong as long as the router answers.
  for other in $(awk '$1 == "nameserver" && $2 != "10.20.0.1" { print $2 }' /etc/resolv.conf); do
    answers "$other" || note "On desk, \`/etc/resolv.conf\` also contains the name server $other, but no name server answers at this address."
  done
}

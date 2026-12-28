# Lesson 8.1: units, targets and systemctl.

# The unit that the running collector belongs to, with or without its ending.
answer_home() {
  local unit
  unit=$(ps -C station-collect -o unit= | sort -u)
  if [[ $unit ]]; then
    printf '%s\n' "$unit" "${unit%.*}"
  else
    echo "nothing, because no collector is running"
  fi
}

# The file that the unit for / was written from when the machine started.
answer_source() {
  systemctl show --property=SourcePath --value -- -.mount
}

# Of the units that want network.target, the ones that are active.
answer_network() {
  local unit
  for unit in $(systemctl show --property=WantedBy --value network.target); do
    systemctl is-active --quiet "$unit" && printf '%s\n' "$unit" "${unit%.service}"
  done
  return 0
}

# Is a unit in one of these lists of another unit? listed UNIT PROPERTY... NAME
listed() {
  local unit=$1 name=${*: -1} property
  for property in "${@:2:$#-2}"; do
    [[ " $(systemctl show -p "$property" --value "$unit") " == *" $name "* ]] && return 0
  done
  return 1
}

check_order() {
  local directory=/run/systemd/system file section last

  stage "The web site asks for the database"
  for file in db web; do
    [[ $(systemctl show -p LoadState --value $file.service) == loaded ]] ||
      fail "\`systemd\` cannot find a usable file for \`$file.service\`. Copy the two files again: \`sudo cp ~/units/*.service $directory\`."
  done
  listed web.service Wants Requires BindsTo db.service ||
    fail "\`web.service\` does not ask for the database any more, because the line \`Wants=db.service\` is missing. The file needs both lines: one that starts the database, and one that makes the web site wait."

  stage "The web site waits until the database is ready"
  file=$(systemctl show -p FragmentPath --value web.service)
  if ! listed web.service After db.service; then
    [[ $(systemctl show -p NeedDaemonReload --value web.service) == no ]] ||
      fail "The file \`$file\` has changed, but \`systemd\` still uses the version that it read before. Run \`sudo systemctl daemon-reload\`."
    section=$(awk '/^\[/ { section = $1 } /^[[:space:]]*After[[:space:]]*=.*db\.service/ { print section; exit }' "$file")
    [[ -z $section || $section == '[Unit]' ]] ||
      fail "The line \`After=db.service\` is in the section \`$section\` of \`$file\`, and \`systemd\` ignores it there. Move the line to the section \`[Unit]\`."
    listed db.service After web.service &&
      fail "The order is the wrong way round: the database waits for the web site. The line with \`After=\` belongs in the file of the unit that should wait."
    grep -qs '^After=' "$HOME_L/units/web.service" &&
      fail "You have changed the file \`~/units/web.service\`, but \`systemd\` does not read files in your home directory. Change the copy, \`$file\`."
    fail "Nothing tells the web site to wait, so \`systemd\` starts both units at the same moment. The file \`$file\` needs one more line in the section \`[Unit]\`."
  fi

  stage "The log shows the right order"
  last=$(journalctl -b -u db.service -u web.service -o cat --no-pager 2>/dev/null | awk '
    /^Starting db\.service/ { db = "busy" }
    /^Finished db\.service/ { db = "ready" }
    /^Start(ing|ed) web\.service/ { order = db; db = "" }
    END { print order }')
  [[ $last == ready ]] ||
    fail "The settings are right now, but the web site has not been started with them yet. Run \`sudo systemctl start web\`."
}

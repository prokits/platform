LINK=/dev/station-sensor
CONF=/etc/station/station.conf

check_rule() {
  local files
  stage "The link leads to the sensor"
  [[ -e $LINK || -L $LINK ]] || fail "There is no \`$LINK\` yet. If you have already written the rule, udev uses it only for new events: load the rules again with \`udevadm control --reload\`, and then create an event with \`udevadm trigger /dev/ttyS1\`."
  [[ $(readlink -f $LINK) == /dev/ttyS1 ]] || fail "\`$LINK\` leads to \`$(readlink -f $LINK)\`, but the sensor is connected to \`/dev/ttyS1\`."
  stage "udev has made the link"
  [[ " $(udevadm info -q symlink /dev/ttyS1) " == *" station-sensor "* ]] || fail "The link exists, but udev does not know it. Somebody made it by hand, so it will be gone after the next restart, because \`/dev\` is in memory."
  files=$(grep -ls station-sensor /etc/udev/rules.d/*.rules)
  [[ -n $files ]] || fail "The rule is not in a file in \`/etc/udev/rules.d\` whose name ends with \`.rules\`. This is the directory for your own rules. Files in \`/usr/lib/udev/rules.d\` belong to packages, and an update can replace them."
  stage "The link comes back after every event"
  rm -f $LINK
  udevadm control --reload
  udevadm trigger --settle /dev/ttyS1
  [[ $(readlink -f $LINK) == /dev/ttyS1 && -L $LINK ]] || { udevadm trigger --settle --action=add /dev/ttyS1; fail "The check created an event of the kind \`change\` for the device, and after it, the link was gone. A rule with \`ACTION==\"add\"\` is only used when the device appears for the first time."; }
}

check_collector() {
  local pid last
  stage "The settings contain the new name"
  grep -qE "^[[:space:]]*sensor_device[[:space:]]*=[[:space:]]*$LINK[[:space:]]*$" $CONF || fail "The file \`$CONF\` contains this line: \`$(grep -E '^[[:space:]]*sensor_device' $CONF)\`. It should name \`$LINK\`."
  stage "station-collect uses the new settings"
  pid=$(systemctl show -p MainPID --value station-collect)
  [[ $(unit_state station-collect) == active && $pid != 0 ]] || fail "The service \`station-collect\` is not running. Its last message is: $(journalctl -u station-collect -n 1 -o cat --no-pager)"
  (($(stat -c %Y $CONF) <= $(date -d "$(systemctl show -p ExecMainStartTimestamp --value station-collect)" +%s))) || fail "The service \`station-collect\` was started before you changed the settings, and it reads them only once. Restart it."
  stage "New readings arrive"
  # The collector writes a line every ten seconds.
  sleep 11
  last=$(tail -n 1 "$READINGS/$(today).csv" | cut -d , -f 1)
  (($(date +%s) - $(date -d "$last" +%s) <= 25)) || fail "The last reading is from $last. \`station-collect\` is running, but it does not get any data from \`$LINK\`."
}

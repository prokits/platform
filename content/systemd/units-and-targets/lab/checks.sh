# The unit that the running collector belongs to, with or without its ending.
answer_home() {
  local unit
  unit=$(ps -C station-collect -o unit= | sort -u)
  if [[ $unit ]]; then
    printf '%s\n' "$unit" "${unit%.*}"
  else
    echo "that no collector is running"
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

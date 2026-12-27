answer_pat() {
  id -u pat
}

check_units() {
  local file=/etc/station/station.conf count who bits

  stage "One metric setting in the live file"
  [[ -f $file && ! -L $file ]] ||
    fail "\`$file\` is missing or is not a regular file."
  count=$(grep -Ec '^[[:space:]]*units[[:space:]]*=' "$file")
  [[ $count == 1 ]] || fail "There are $count units settings in \`$file\`. There should be one."
  if grep -qx 'units = imperial' "$file"; then
    fail "The file in \`/etc\` still says \`units = imperial\`. A reload keeps your home directory but restores the system file."
  fi
  grep -qx 'units = metric' "$file" ||
    fail "The units line in \`$file\` differs from \`units = metric\`, including the spaces."

  stage "Everything else is unchanged"
  # Neither a previous lesson's draft nor a backup made after an edit is authoritative.
  cmp -s "$file" - <<'CONFIG' || fail "Something else in the file changed. The comments, line order and final newline count too."
# /etc/station/station.conf
# Settings for station-collect and station-api. See station-collect(8).
station_name = gull
sensor_device = /dev/ttyS1
sensor_baud = 9600
interval_s = 10
data_dir = /var/lib/station/readings
keep_days = 30
gale_kn = 34
units = metric
api_listen = 127.0.0.1:8080
CONFIG

  stage "Owned by root:root with mode 644"
  who=$(owner "$file")
  [[ $who == root:root ]] ||
    fail "The file belongs to \`$who\`, not \`root:root\`. Moving a draft into place keeps the draft's owner and group."
  bits=$(mode "$file")
  [[ $bits == 644 ]] || fail "The mode is $bits. It was 644 before the edit."
}

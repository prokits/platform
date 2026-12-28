# Lesson 5.3: root, su and sudo.

answer_pat() { id -u pat; }

check_units() {
  local file=/etc/station/station.conf count line wrong who bits

  stage "The station's settings say metric"
  [[ -f $file && ! -L $file ]] ||
    fail "There is no file \`$file\` any more. If you made a backup, copy it back with \`sudo cp -a\`. Otherwise choose \"Reset the machine\" in the menu above the terminal."
  count=$(grep -Ec '^[[:space:]]*units[[:space:]]*=' "$file")
  [[ $count != 0 ]] || fail "There is no line that begins with \`units =\` in \`$file\`. The file should contain the line \`units = metric\`."
  [[ $count == 1 ]] || fail "There are $count lines that begin with \`units =\` in \`$file\`. There should be only one. Change the old line instead of adding a new one."
  line=$(grep -E '^[[:space:]]*units[[:space:]]*=' "$file")
  if [[ $line == 'units = imperial' ]]; then
    [[ -f $HOME_L/station.conf.new ]] && grep -qx 'units = metric' "$HOME_L/station.conf.new" &&
      fail "The file \`$file\` still says \`units = imperial\`. Your copy \`~/station.conf.new\` is right, but the programs of the station do not read it. Change the file in \`/etc/station\`."
    fail "The file \`$file\` still says \`units = imperial\`. If you have already changed it, check that you saved it before you left the editor."
  fi
  [[ $line == 'units = metric' ]] ||
    fail "The line with the units in \`$file\` is \`$line\`. It should be exactly \`units = metric\`, with one space on each side of the equals sign."

  stage "Everything else is as it was before"
  # The original text is written here, because a backup may have been made after a change.
  wrong=$(diff - "$file" <<'CONFIG' | grep -m 1 '^[<>]'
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
  )
  case $wrong in
    '<'*) fail "Another line of \`$file\` has changed or is missing. The original line is: \`${wrong:2}\`. Compare the file with your backup, using \`diff\`." ;;
    '>'*) fail "There is a line in \`$file\` that was not there before: \`${wrong:2}\`. Compare the file with your backup, using \`diff\`." ;;
  esac

  stage "The file belongs to root, and only root can change it"
  who=$(owner "$file")
  [[ $who == root:root ]] ||
    fail "The file \`$file\` belongs to \`$who\` now. It should belong to \`root:root\`, because its owner can change the settings at any time. This happens when a file is moved into place with \`mv\`. You can repair it with \`chown\`."
  bits=$(mode "$file")
  [[ $bits == 644 ]] ||
    fail "The file \`$file\` has the permissions $bits. It should have 644, so that everybody can read it and only \`root\` can change it. You can repair it with \`chmod\`."
}

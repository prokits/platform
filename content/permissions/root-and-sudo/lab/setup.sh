# Practise appending to a root-owned file without changing the settings.
if [[ ! -e /run/station-trial ]]; then
  install -m 644 /dev/null /run/station-trial
fi

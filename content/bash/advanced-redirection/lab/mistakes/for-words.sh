# fails at: Every station gets the report
# Names with a space become two names.
as learner tee "$HOME_L/redirect/send-all" >/dev/null <<'SCRIPT'
#!/bin/bash
# Sends the weather report to all stations in the list.
cd ~/redirect || exit 1
for station in $(cat stations.txt); do
  ./deliver "$station"
done
SCRIPT

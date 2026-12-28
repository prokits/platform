# fails at: Every station gets the report
# The output of `deliver` is not the problem. Its input is.
as learner tee "$HOME_L/redirect/send-all" >/dev/null <<'SCRIPT'
#!/bin/bash
# Sends the weather report to all stations in the list.
cd ~/redirect || exit 1
while read -r station; do
  ./deliver "$station" 2>/dev/null
done < stations.txt
SCRIPT

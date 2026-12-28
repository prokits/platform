# fails at: The script runs
# The list arrives on descriptor 3, but `read` still reads the standard input.
as learner tee "$HOME_L/redirect/send-all" >/dev/null <<'SCRIPT'
#!/bin/bash
# Sends the weather report to all stations in the list.
cd ~/redirect || exit 1
while read -r station; do
  ./deliver "$station"
done 3< stations.txt
SCRIPT

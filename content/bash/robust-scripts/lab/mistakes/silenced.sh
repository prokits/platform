# fails at: It counts the lines of each file
as learner tee "$HOME_L/robust/count-lines" >/dev/null <<'SCRIPT'
#!/bin/bash
# Counts the lines of all CSV files in a directory.
# shellcheck disable=SC2086,SC2164
cd "$1"
for file in *.csv; do
  wc -l $file
done
SCRIPT

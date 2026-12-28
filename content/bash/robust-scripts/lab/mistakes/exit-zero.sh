# fails at: It stops if there is no such directory
as learner tee "$HOME_L/robust/count-lines" >/dev/null <<'SCRIPT'
#!/bin/bash
# Counts the lines of all CSV files in a directory.
cd "$1" || exit 0
for file in *.csv; do
  wc -l "$file"
done
SCRIPT

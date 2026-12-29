# fails at: ShellCheck finds nothing
as learner tee "$HOME_L/robust/count-lines" >/dev/null <<'SCRIPT'
#!/bin/bash
# Counts the lines of all CSV files in a directory.
cd "$1"
for file in *.csv; do
  wc -l "$file"
done
SCRIPT

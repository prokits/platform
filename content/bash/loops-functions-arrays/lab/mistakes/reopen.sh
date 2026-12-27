# fails at: A good file with status zero
give "$HOME_L/bin/check-readings" 755 <<'SCRIPT'
#!/bin/bash
for f in "$@"; do
  # Opening the file on every read starts at the first line again.
  while IFS= read -r line < "$f"; do ((n++)); done
  echo "ok $f"
done
SCRIPT

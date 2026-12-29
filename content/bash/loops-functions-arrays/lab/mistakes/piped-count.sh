# fails at: It checks all the files and counts the problems
# The loop after the pipe adds the names to its own copy of the array.
as learner mkdir -p "$HOME_L/bin"
as learner tee "$HOME_L/bin/check-readings" >/dev/null <<'SCRIPT'
#!/bin/bash
# Checks files with measurements from other stations.

# Prints what is wrong with a file, if anything.
problem_in() {
  local file=$1
  if [[ ! -s $file ]]; then
    echo "the file is empty"
    return
  fi
  if [[ $(head -n 1 "$file") != time,* ]]; then
    echo "the header is missing"
    return
  fi
  if ! awk -F, 'NF != 8 { exit 1 }' "$file"; then
    echo "a line is incomplete"
    return
  fi
}

bad=()
printf '%s\n' "$@" | while read -r file; do
  problem=$(problem_in "$file")
  if [[ $problem ]]; then
    echo "$file: $problem"
    bad+=("$file")
  else
    echo "$file: ok"
  fi
done

echo "${#bad[@]} of $# files have a problem."
if (( ${#bad[@]} > 0 )); then
  exit 1
fi
SCRIPT
as learner chmod u+x "$HOME_L/bin/check-readings"

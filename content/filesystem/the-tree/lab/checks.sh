# Lesson 3.1: the directory tree and where things live.

answer_tmp_type() { df --output=source /tmp | tail -n 1; }

# The month of the oldest file, as its name says it, and the other ways in which somebody may write it.
answer_oldest() {
  local first month
  first=$(find "$READINGS" -maxdepth 1 -name '20*' -printf '%f\n' | sort | head -n 1)
  month=${first:0:7}
  printf '%s\n' "$month" "$first" "$(LC_ALL=C date -d "$month-01" '+%B %Y')" "$(LC_ALL=C date -d "$month-01" '+%b %Y')"
}

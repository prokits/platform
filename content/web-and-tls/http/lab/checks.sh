# This lesson has no task, only one question that gull answers.

# How many requests the browser in the lesson has made. Its script asks again every ten seconds, so the number moves.
answer_requests() {
  local n
  n=$(grep -c desk-browser /var/log/nginx/access.log)
  ((n > 0)) && echo "$n" || echo "none, because desk's browser has not opened the page yet"
}

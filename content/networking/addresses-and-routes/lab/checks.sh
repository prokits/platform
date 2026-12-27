# This lesson has no task, only two questions that the machines answer.

answer_gulls_card() {
  ip -br link show eth0 | awk '{ print $3 }'
}

# on: desk
# desk knows the router's card only if it has asked for it lately, so it sends the router something first.
answer_sender_card() {
  ping -c 1 -W 1 10.20.0.1 > /dev/null
  ip neigh show 10.20.0.1 | grep -oE '([0-9a-f]{2}:){5}[0-9a-f]{2}'
}

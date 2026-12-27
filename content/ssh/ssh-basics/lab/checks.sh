# This lesson has no task, only two questions that gull answers.

# With and without the name of the checksum in front.
answer_fingerprint() {
  ssh-keygen -l -f /etc/ssh/ssh_host_ed25519_key.pub | awk '{ print $2; print substr($2, 8) }'
}

# The port on desk that the last login came from.
answer_port() {
  local port
  port=$(journalctl -u ssh -b -o cat --no-pager |
    sed -nE 's/^Accepted [a-z]+ for learner from 10\.20\.0\.3 port ([0-9]+) .*/\1/p' | tail -n 1)
  echo "${port:-none, because nobody has logged in from desk yet}"
}

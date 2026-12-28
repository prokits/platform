# This lesson has no task, only two questions that gull answers.

# With and without the name of the checksum in front.
answer_fingerprint() {
  ssh-keygen -l -f /etc/ssh/ssh_host_ed25519_key.pub | awk '{ print $2; print substr($2, 8) }'
}

# The free space on the root filesystem in megabytes, as `df -h /` prints it.
answer_free() {
  df -m --output=avail / | tail -n 1 | tr -d ' '
}

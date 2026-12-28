# The lesson has no task, only one question whose answer is on the machine.
# on: desk

# The module that restarts a computer and waits until it is back: the short name, then the full one. ansible-doc -l reads
# the same descriptions, but it is too slow for an answer on a busy computer.
answer_restart() {
  grep -li '^short_description:.*reboot' /usr/lib/python3/dist-packages/ansible/modules/*.py \
    | sed -n 's|.*/\(.*\)\.py$|\1\nansible.builtin.\1|p'
}

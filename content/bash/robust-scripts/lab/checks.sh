answer_pipe() {
  # The check runner can ignore SIGPIPE. Match the terminal's setting.
  as "$L" env --default-signal=PIPE bash -o pipefail -c \
    'yes | head -1 >/dev/null; echo "$?"'
}

answer_cd() {
  as "$L" shellcheck -f gcc "$HOME_L/failures/draft" |
    awk -F '[][]' '/cd fails/ {print $2}'
}

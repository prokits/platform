answer_matches() {
  cd "$HOME_L/quoting" || return 1
  v="*"
  # Leave the pattern unquoted to reproduce the learner's experiment.
  printf '<%s>\n' $v | wc -l
}

# check: whole
# fails at: The last run contains all four roles
# After the complete run, there was one more with --tags, so nobody knows whether everything still fits.
# on: desk
cd "$HOME_L/station" || exit 1
log() { # MINUTES AGO, PROCESS, ROLES…
  local when process role
  when=$(date -d "$1 minutes ago" "+%F %T"),000 process=$2
  shift 2
  for role in "$@"; do echo "$when p=$process u=learner n=ansible INFO| TASK [$role : A task] ****"; done
  echo "$when p=$process u=learner n=ansible INFO| gull                       : ok=30   changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   "
}
{ log 9 900 base backup station web; log 2 950 web; } | as "$L" tee ansible.log > /dev/null

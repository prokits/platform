# check: whole
# fails at: The last run contains all four roles
# A file of the description has been changed after the run, so gull does not have this change yet.
# on: desk
cd "$HOME_L/station" || exit 1
log() { # MINUTES AGO, PROCESS, ROLES…
  local when process role
  when=$(date -d "$1 minutes ago" "+%F %T"),000 process=$2
  shift 2
  for role in "$@"; do echo "$when p=$process u=learner n=ansible INFO| TASK [$role : A task] ****"; done
  echo "$when p=$process u=learner n=ansible INFO| gull                       : ok=30   changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   "
}
log 9 900 base backup station web | as "$L" tee ansible.log > /dev/null
echo "interval_s: 5" | as "$L" tee -a group_vars/servers.yml > /dev/null

# gull is asked first, as root: what is in /root/restic.env, who can read it, what gull's key opens on desk, and which snapshots
# there are. Then desk says whether its account is held to its rule, and whether every file of the repository is still what
# restic put there.
#
# The names of the account, the key and the directory are the learner's. They are found out from /root/restic.env.
# restic runs with --no-lock, so a lock that was left behind does no harm, and the check leaves none.

# Run something with the settings, as the page says to do it.
with_settings() { (cd /root && set -a && . /root/restic.env > /dev/null 2>&1; set +a; "$@"); }
# Is there somebody besides root who gets in?
closed() { [[ $(stat -Lc %u "$1") == 0 ]] && ((0$(stat -Lc %a "$1") % 0100 == 0)); }
# What restic complains of, in one line.
complaint() { { sed -nE 's/.*"message":"(Fatal: )?([^"]*)".*/\2/p' "$1"; grep -v '^{' "$1"; } | sed -E 's/\\n.*//; s/^(subprocess ssh|Fatal): //' | grep -m 1 . | cut -c 1-200; }

check_offsite() {
  local file value target host user path port=() options word list count dir missing='' socket=/run/check-ssh said=/run/check-said gone=''
  [[ ! -e $HOME_L/id_ed25519.pub && -z $(find "$HOME_L" -maxdepth 1 -name '*.pub' -print -quit) ]] || gone=" If you had already done this part, you have probably reloaded the page. A reload keeps only the home directories on both computers, so the rest of the work has to be done again."

  stage "gull: \`restic\` is installed and its settings are in \`/root/restic.env\`"
  command -v restic > /dev/null || fail "The program \`restic\` is not installed on gull.$gone"
  [[ -f /root/restic.env ]] || fail "The file \`/root/restic.env\` does not exist on gull.$gone"
  value=$(bash -c 'cd /root; set -a; . /root/restic.env' 2>&1 > /dev/null | head -n 1 | sed 's/^bash: line [0-9]*: //')
  [[ -z $value ]] || fail "The shell reports an error when it reads \`/root/restic.env\`: \`$value\`"
  value=$(with_settings bash -c 'echo "${RESTIC_REPOSITORY:-$(cat "$RESTIC_REPOSITORY_FILE" 2> /dev/null)}"')
  [[ -n $value ]] || fail "The file \`/root/restic.env\` does not contain the address of the repository."

  stage "The repository is on desk, and it has its own account there"
  case $value in
    sftp://*)
      target=${value#sftp://} path=/${target#*/} target=${target%%/*}
      path=${path#/}
      [[ $target != *:* ]] || { port=(-p "${target##*:}"); target=${target%:*}; }
      ;;
    sftp:*) target=${value#sftp:} path=${target#*:} target=${target%%:*} ;;
    rest:* | s3:* | b2:* | azure:* | gs:* | swift:* | rclone:*) fail "The address of the repository is \`$value\`. This is not an address for sftp, so the check cannot find the repository on desk." ;;
    *) fail "The repository is in \`$value\`, which is a directory on gull itself. Somebody who becomes root on gull could delete the files and their backup together." ;;
  esac
  options=$(ssh -G "${port[@]}" "$target" 2> /dev/null)
  user=$(sed -n 's/^user //p' <<< "$options") host=$(sed -n 's/^hostname //p' <<< "$options")
  value=$(getent ahostsv4 "$host" | awk '{ print $1; exit }')
  [[ -n $value ]] || fail "The address of the repository names the computer \`$host\`, but gull does not know a computer with this name."
  [[ $value != 10.20.0.2 && $value != 127.* ]] || fail "The address of the repository names the computer \`$host\`, but this is gull itself."
  [[ $value == 10.20.0.3 ]] || fail "The repository is on the computer \`$host\` with the address $value. This computer is not desk."
  [[ $user != root ]] || fail "gull logs in to desk as the user \`root\`. Somebody who becomes root on gull could then change or delete every file on desk too."
  [[ $user != "$L" ]] || fail "gull logs in to desk as \`$L\`, which is your own account. Somebody who has gull's key could then read and change all your files on desk."

  stage "gull: only root can read the password and the settings"
  closed /root/restic.env || fail "The file \`/root/restic.env\` belongs to \`$(owner /root/restic.env)\` and has the mode $(mode /root/restic.env). It should belong to root, and nobody else should have permission to read it."
  file=$(with_settings bash -c 'echo "$RESTIC_PASSWORD_FILE"') word=$(with_settings bash -c 'echo "$RESTIC_PASSWORD_COMMAND"')
  if [[ -n $file ]]; then
    [[ $file == /* ]] || fail "The settings name the password file as \`$file\`, without a \`/\` at the beginning. \`restic\` therefore looks for it in the current directory, and does not find it when it is started somewhere else."
    [[ -f $file ]] || fail "The settings name the password file \`$file\`, but this file does not exist."
    closed "$file" || fail "The password file \`$file\` belongs to \`$(owner "$file")\` and has the mode $(mode "$file"). It should belong to root, and nobody else should have permission to read it."
    PASSWORD=$(head -n 1 "$file")
  elif [[ -n $word ]]; then
    for file in $word; do
      file=${file//[\"\']/}
      [[ $file != /* || $file == /usr/* || $file == /bin/* || ! -f $file ]] || closed "$file" ||
        fail "The settings get the password from the command \`$word\`. The file \`$file\` in this command belongs to \`$(owner "$file")\` and has the mode $(mode "$file"), so root is not the only user who can read it."
    done
    PASSWORD=$(cd / && timeout 5 bash -c "$word" 2> /dev/null < /dev/null | head -n 1)
    [[ -n $PASSWORD ]] || fail "The settings get the password from the command \`$word\`, but this command prints nothing when nobody is at the keyboard."
  else
    PASSWORD=$(with_settings bash -c 'echo "$RESTIC_PASSWORD"')
    [[ -n $PASSWORD ]] || fail "The file \`/root/restic.env\` does not say where the password is. Somebody would have to type the password for every backup, or write it into the command, where other users can see it."
  fi
  if ((${#PASSWORD} > 5)); then
    file=$(grep -rlsF -m 1 -e "$PASSWORD" "$HOME_L" /tmp /srv/team /home/amara /home/tomas 2> /dev/null | head -n 1)
    [[ -z $file ]] || fail "The password is also in the file \`$file\`, which belongs to \`$(owner "$file")\`."
  fi

  stage "gull's key can use sftp on desk and nothing else"
  # One connection serves all that follows. It ends with the check, however that ends.
  trap "ssh -S $socket -O exit '$target' 2> /dev/null; rm -f $said" EXIT
  if ! ssh -o BatchMode=yes -o ConnectTimeout=8 -o ClearAllForwardings=yes -o ControlMaster=yes -o ControlPath=$socket -o ControlPersist=30 \
    "${port[@]}" -fN "$target" > $said 2>&1 < /dev/null; then
    value=$(grep -vE '^(Warning|debug|\*\*|@)' $said | tail -n 1 | tr -d '\r' | cut -c 1-160)
    [[ $value != *"Host key verification"* ]] || fail "The user root on gull has not confirmed desk's host key yet, so \`ssh\` refuses the connection: \`$value\`"
    fail "The user root on gull cannot log in to desk as \`$user\` when nobody is there to type a password or a passphrase. \`ssh\` says: \`$value\`"
  fi
  value=$(timeout 8 ssh -S $socket "$target" 'echo shell $((6 * 7))' 2>&1 < /dev/null)
  [[ $value != *"shell 42"* ]] || fail "gull's key can run commands on desk. The check started an \`echo\` command there, and it worked."
  value=$(timeout 6 ssh -S $socket -W 127.0.0.1:22 "$target" 2> /dev/null < /dev/null | head -c 4 | tr -d '\0')
  [[ $value != SSH- ]] || fail "gull's key cannot run commands on desk, but it can still forward ports. The check used it to reach port 22 at \`127.0.0.1\` on desk. In the same way, gull could reach every computer that desk can reach."

  stage "At least two snapshots contain \`/etc\`, \`/srv/team\` and \`/var/lib/station\`"
  over=(-o "sftp.command=ssh -S $socket $target -s sftp" --no-lock)
  list=$(with_settings timeout 25 restic "${over[@]}" snapshots --json 2> $said < /dev/null)
  if [[ $list != '['* && $list != null ]]; then
    echo "$list" >> $said
    fail "\`restic\` cannot open the repository with these settings. It says: \`$(complaint $said)\`"
  fi
  for dir in /etc /srv/team /var/lib/station; do
    count=$(jq --arg dir $dir '[.[]? | select(any(.paths[]; . as $path | $path == "/" or $path == $dir or ($dir | startswith($path + "/"))))] | length' <<< "$list")
    ((count > 0)) || fail "$([[ $(jq length <<< "$list") == 0 ]] && echo "The repository exists, but it does not contain a snapshot yet." || echo "No snapshot contains \`$dir\`. The newest snapshot contains $(jq -r 'sort_by(.time) | last.paths | map("`" + . + "`") | join(" and ")' <<< "$list").")"
    ((count > 1)) || missing+="${missing:+ and }\`$dir\`"
  done
  [[ -z $missing ]] || fail "Only one snapshot contains $missing. The task asks for at least two."

  stage "\`restic check\` finds no errors"
  with_settings timeout 16 restic "${over[@]}" check --with-cache > $said 2>&1 < /dev/null
  value=$?
  # On a slow computer it may not finish. desk still looks at every file, at the end.
  ((value != 124)) || note "\`restic check\` needed more than 16 seconds on this computer, so it was stopped before it had finished. The last stage has still compared every file with its checksum."
  ((value == 0 || value == 124)) ||
    fail "\`restic check\` has found an error in the repository: \`$(grep -vE '^(using|create|load|check|\[|no errors|subprocess)' $said | grep -m 1 . | sed 's/^Fatal: //' | cut -c 1-200)\`"

  tell ACCOUNT "$user"
  tell WHERE "$path"
  tell SNAPSHOT "$(jq -r 'sort_by(.time) | last.id' <<< "$list")"
  tell PASSWORD "$PASSWORD"
  # The rest of the size: what restic would give back, and what it has stored.
  tell WOULD "$(jq '[.[].summary.total_bytes_processed // 0] | add' <<< "$list")"
  tell HOW_MANY "$(jq length <<< "$list")"
}

# on: desk

check_offsite() {
  local home rule file dir value uid sshd where
  uid=$(id -u "$ACCOUNT") home=$(getent passwd "$ACCOUNT" | cut -d : -f 6)
  sshd=$(sshd -T -C "user=$ACCOUNT,host=gull.station.internal,addr=10.20.0.2" 2> /dev/null)
  setting() { sed -n "s/^$1 //p" <<< "$sshd"; }

  stage "desk: the account cannot remove its own limits"
  [[ $uid != 0 ]] || fail "The account \`$ACCOUNT\` on desk has the user ID 0. This means that it has all the rights of root."
  value=$(id -nG "$ACCOUNT" | tr ' ' '\n' | grep -xE 'sudo|adm|disk|shadow|root' | head -n 1)
  [[ -z $value ]] || fail "The account \`$ACCOUNT\` on desk is a member of the group \`$value\`. This group gives it more rights than it needs to store files."
  if [[ $(setting forcecommand) == none ]]; then
    # So the rule stands in front of the key. Who may write that file, or put another one in its place?
    for file in $(setting authorizedkeysfile); do
      file=${file//%h/$home} file=${file//%u/$ACCOUNT}
      [[ $file == /* ]] || file=$home/$file
      [[ -f $file ]] || continue
      for rule in "$file" "${file%/*}" "$home"; do
        [[ $rule == "$file" || $file == "$home"/* ]] || continue
        [[ $(stat -Lc %u "$rule") != "$uid" ]] && ! as "$ACCOUNT" test -w "$rule" ||
          fail "$([[ $(stat -Lc %u "$rule") == "$uid" ]] && echo "\`$rule\` on desk belongs to \`$ACCOUNT\`." || echo "The account \`$ACCOUNT\` has permission to change \`$rule\` on desk.") So gull could use sftp to replace the file \`${file##*/}\` with one that has no options in front of the key."
      done
    done
    if [[ $(passwd -S "$ACCOUNT" | cut -d ' ' -f 2) == P && $(setting passwordauthentication) == yes && ! $(getent passwd "$ACCOUNT" | cut -d : -f 7) =~ (nologin|false)$ ]]; then
      fail "The account \`$ACCOUNT\` on desk has a password and a normal shell. The options in front of the key only limit the key. Somebody who logs in with the password can run any command."
    fi
  fi

  stage "desk: the password of the repository is not stored there"
  if ((${#PASSWORD} > 5)); then
    file=$(grep -rlsF -m 1 -e "$PASSWORD" "$HOME_L" /root /tmp /srv "$home" 2> /dev/null | head -n 1)
    [[ -z $file ]] || fail "The password of the repository is in the file \`${file/#$HOME_L/\~}\` on desk. Somebody who can read this file and the repository can read your whole backup."
  fi

  stage "desk: every file in the repository is undamaged"
  for where in "$WHERE" "$home/$WHERE" "$(setting chrootdirectory)/$WHERE"; do [[ ! -e $where/snapshots/$SNAPSHOT ]] || break; done
  [[ -e $where/snapshots/$SNAPSHOT ]] || where=$(find / -xdev -path "*/snapshots/$SNAPSHOT" -printf '%h' -quit 2> /dev/null | sed 's|/snapshots$||')
  [[ -d $where ]] || fail "The check could not find the directory of the repository on desk."
  cd "$where" || exit 1
  # Each is named after the SHA-256 of its content.
  file=$(find data index snapshots keys -type f -regextype egrep -regex '.*/[0-9a-f]{64}' -printf '%f  %p\n' | sha256sum -c --quiet 2> /dev/null | head -n 1 | sed 's/: FAILED.*//')
  [[ -z $file ]] || fail "\`$(cut -c 1-20 <<< "$file")…\` in \`$where\` is damaged. The name of this file is the SHA-256 checksum of the data that \`restic\` wrote, but the data in the file now has a different checksum."

  value=$(find data -type f -printf '%s\n' | awk '{ sum += $1 } END { printf "%.1f", sum / 1e6 }')
  note "Your $HOW_MANY snapshots contain $((WOULD / 1000000)) MB of files in all. Because \`restic\` compresses the data and stores each piece only once, they need only $value MB on desk."
  [[ -z $(ls -A locks) ]] || note "There is still a lock in the repository. You can go on making backups, but \`restic forget\` and \`restic check\` will refuse to run until the lock is removed."
  ((${#PASSWORD} > 15)) || note "Your password has only ${#PASSWORD} characters. Somebody who has a copy of the repository can try as many passwords as they like, so a longer one is safer."
}

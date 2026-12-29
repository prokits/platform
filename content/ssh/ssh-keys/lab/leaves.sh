# What the lessons after 12.2 start from: `ssh gull` on desk logs in without a question and shares its connection. What the
# learner has made stays as it is, and is only completed.
#
# The key made here has NO PASSPHRASE. Later lessons and their checks log in from desk with nobody at the keyboard, and an
# agent would be gone after every reload. It is good for this lab and for nothing else. Whoever did the lesson has a key with
# a passphrase, which stays, and starts an agent when a later lesson wants to log in.
# only a part: a key without a passphrase, and no agent
tell HOST_KEY "$(cut -d ' ' -f 1,2 /etc/ssh/ssh_host_ed25519_key.pub)"

# on: desk
dir=$HOME_L/.ssh
key=$dir/id_ed25519
[ -d "$dir" ] || install -d -o "$L" -g "$L" -m 700 "$dir"
[ -e "$key" ] || as "$L" ssh-keygen -q -t ed25519 -N '' -C learner@desk -f "$key"
[ -s "$key.pub" ] || as "$L" ssh-keygen -y -P '' -f "$key" > "$key.pub" 2> /dev/null
# The lesson has the learner loosen the mode, and a key made with sudo belongs to root.
chown "$L:$L" "$dir" "$key" "$key.pub"
chmod 700 "$dir"
chmod 600 "$key"
chmod 644 "$key.pub"
tell PUBLIC "$(cat "$key.pub")"

# ssh takes the first value that it finds. So an entry at the end only adds what the learner's own do not say. If they have
# switched sharing off, it stays off.
if settings=$(as "$L" ssh -G gull 2> /dev/null) && ! grep -qs '^# From lesson 12\.2' "$dir/config" &&
  ! { grep -qE '^controlmaster (auto|yes)$' <<< "$settings" && grep -q '^controlpath ' <<< "$settings"; }; then
  [ -s "$dir/config" ] && { [ -z "$(tail -c 1 "$dir/config")" ] || echo; echo; } >> "$dir/config"
  cat >> "$dir/config" <<'ENTRY'
# From lesson 12.2. What stands above comes first.
Host gull
    HostName gull.station.internal
    User learner
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes
    ControlMaster auto
    ControlPath ~/.ssh/%C
    ControlPersist 10m
ENTRY
  chown "$L:$L" "$dir/config"
  chmod 600 "$dir/config"
fi

# The entry may lead to gull under a name that desk has no host key for.
known=$dir/known_hosts
[ -e "$known" ] || install -o "$L" -g "$L" -m 600 /dev/null "$known"
name=$(as "$L" ssh -G gull 2> /dev/null | awk '$1 == "hostname" { print $2 }')
if [ -n "$name" ] && ! as "$L" ssh-keygen -F "$name" -f "$known" 2> /dev/null | grep -qF "$HOST_KEY"; then
  as "$L" ssh-keygen -R "$name" -f "$known" > /dev/null 2>&1
  [ -z "$(tail -c 1 "$known")" ] || echo >> "$known"
  echo "$name $HOST_KEY" >> "$known"
fi

# on: gull
dir=$HOME_L/.ssh
file=$dir/authorized_keys
[ -d "$dir" ] || install -d -o "$L" -g "$L" -m 700 "$dir"
[ -e "$file" ] || install -o "$L" -g "$L" -m 600 /dev/null "$file"
half=$(cut -d ' ' -f 1,2 <<< "$PUBLIC")
if [ -n "$half" ] && ! grep -v '^[[:space:]]*#' "$file" | grep -qF "$half"; then
  [ -z "$(tail -c 1 "$file")" ] || echo >> "$file"
  echo "$PUBLIC" >> "$file"
fi
# sshd reads the file only if nobody but learner can change it. The lesson has the learner loosen this one too.
chown "$L:$L" "$HOME_L" "$dir" "$file"
chmod go-w "$HOME_L"
chmod 700 "$dir"
chmod 600 "$file"

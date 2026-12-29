# Who has logged in, as the journal of gull says? This is the ID from the certificate of the last login.
answer_who() {
  local id
  id=$(journalctl -u ssh -b -o cat --no-pager |
    sed -nE 's/^Accepted publickey for [^ ]+ from 10\.20\.0\.3 .*-CERT [^ ]+ ID (.*) \(serial [0-9]+\) CA .*/\1/p' | tail -n 1)
  echo "${id:-nobody has logged in with a certificate yet}"
}

# gull only tells what it knows. All stages are on desk, in the order in which you do the work, and at the end there is a
# login as learner. Nobody can type a passphrase during the check, so a key with a passphrase needs learner's agent.
check_certificates() {
  local settings path loaded files

  # What sshd reads from its files. The one that runs may not have read them yet, and the login on desk shows that.
  if ! settings=$(sshd -T -C user=learner,host=desk,addr=10.20.0.3 2>&1); then
    tell BROKEN "$(sshd -t 2>&1 | head -n 1)"
    return
  fi
  of() { awk -v what="$1" '$1 == what { sub(/^[^ ]+ /, ""); print }' <<< "$settings"; }

  # Which authorities gull trusts: the keys in the file for all accounts, and those marked cert-authority in learner's own.
  path=$(of trustedusercakeys)
  tell CA_FILE "$path"
  [[ ! -f $path ]] || tell CA_OWNER "$(stat -c %U "$path")"
  # In learner's own files, apart from that: which keys may log in without any certificate, and in which file.
  files=$(for path in $(of authorizedkeysfile); do
    path=${path//%h/$HOME_L}; path=${path//%u/$L}; [[ $path == /* ]] || path=$HOME_L/$path
    [[ ! -f $path ]] || echo "$path"
  done)
  tell TRUSTS "$({
    ssh-keygen -l -f "$(of trustedusercakeys)"
    while read -r path; do grep -h cert-authority "$path" | ssh-keygen -l -f -; done <<< "$files"
  } 2> /dev/null | awk '{ print $2 }')"
  tell PLAIN "$(while read -r path; do
    [[ -z $path ]] || grep -v cert-authority "$path" | ssh-keygen -l -f - 2> /dev/null | awk -v path="$path" '{ print $2, path }'
  done <<< "$files")"

  # Private keys in the usual places: the checksum of each, and its file. gull's own host keys are among them.
  tell PRIVATE "$(find /etc/ssh /root /tmp "$HOME_L" -maxdepth 3 -type f -size -20k -exec grep -ls -e '-----BEGIN .*PRIVATE KEY-----' {} + 2> /dev/null |
    while read -r path; do echo "$(ssh-keygen -l -f "$path" 2> /dev/null | awk '{ print $2; exit }') $path"; done)"

  # The certificate that gull shows, and gull's own keys.
  path=$(of hostcertificate | head -n 1)
  tell HOST_FILE "$path"
  [[ ! -f $path ]] || tell HOST_CERT "$(ssh-keygen -L -f "$path" 2>&1)"
  tell HOST_KEYS "$(for path in $(of hostkey); do cut -d ' ' -f 2 "$path.pub"; done 2> /dev/null)"
  tell HOST_SUMS "$(for path in $(of hostkey); do ssh-keygen -l -f "$path.pub"; done 2> /dev/null | awk '{ print $2 }')"

  # sshd reads its settings and its certificate at the start and at a reload. Has one of the files changed since?
  loaded=$(journalctl -u ssh -b -o short-unix --no-pager | awk '/ Server listening on / { at = $1 } END { print int(at) }')
  for path in /etc/ssh/sshd_config /etc/ssh/sshd_config.d /etc/ssh/sshd_config.d/*.conf $(of hostcertificate); do
    if [[ -e $path ]] && (($(stat -c %Z "$path") > loaded)); then tell UNREAD "$path"; break; fi
  done
}

# on: desk
check_certificates() {
  local settings name file key='' cert='' text='' sum from to until now ca host_ca accounts value line known out dir

  # Fields of what `ssh-keygen -L` prints, and the names in its list.
  field() { sed -nE "s/^ *$1: *//p" <<< "$2" | head -n 1; }
  names() { awk '/^ *Principals:/ { on = 1; next } /^ *Critical Options:/ { on = 0 } on { $1 = $1; print }' <<< "$1"; }
  signer() { field 'Signing CA' "$1" | awk '{ print $2 }'; }
  seconds() { [[ -z $1 ]] || date -d "$1" +%s 2> /dev/null; }
  has() { [[ $'\n'$2$'\n' == *$'\n'"$1"$'\n'* ]]; }

  if ! settings=$(as "$L" ssh -G gull 2> /dev/null); then
    stage "desk: \`ssh\` can read its settings"
    fail "\`ssh\` on desk cannot read its settings. Correct this line in \`~/.ssh/config\`: \`$(as "$L" ssh -T -G gull 2>&1 | head -n 1)\`."
  fi
  of() { awk -v what="$1" '$1 == what { sub(/^[^ ]+ /, ""); print }' <<< "$settings"; }
  name=$(of hostname)
  now=$(date +%s)

  stage "desk: your key has a certificate"
  # ssh takes the certificates that its settings name, and for each key the file beside it that ends in -cert.pub.
  while read -r file; do
    file=${file/#\~/$HOME_L}
    [[ -f $file ]] || continue
    if [[ $file == *-cert.pub ]]; then cert=$file; break; fi
    [[ -n $key ]] || key=$file
    [[ ! -f $file-cert.pub ]] || { key=$file cert=$file-cert.pub; break; }
  done < <(of certificatefile; of identityfile)
  if [[ -z $cert ]]; then
    value=$(find "$HOME_L" -maxdepth 3 -name '*-cert.pub' -exec sh -c 'ssh-keygen -L -f "$1" 2> /dev/null | grep -q "user certificate"' _ {} \; -print -quit)
    [[ -z $value ]] || fail "There is a certificate in \`$value\`, but \`ssh\` does not look there. It has to be next to your key, in \`${key:-$HOME_L/.ssh/id_ed25519}-cert.pub\`. Sign the file \`${key:-$HOME_L/.ssh/id_ed25519}.pub\` itself, and not a copy of it."
    fail "Your key on desk does not have a certificate yet. The file \`${key:-$HOME_L/.ssh/id_ed25519}-cert.pub\` does not exist. Sign your public key with \`ssh-keygen -s\`."
  fi
  text=$(ssh-keygen -L -f "$cert" 2>&1)
  [[ $text == *"Signing CA:"* ]] || fail "The file \`$cert\` is not a certificate that \`ssh\` can read. Sign your public key again."
  [[ $text == *"user certificate"* ]] || fail "The file \`$cert\` is a certificate for a host, so nobody can log in with it. Sign your public key again, without the option \`-h\`."
  sum=$(field 'Public key' "$text" | awk '{ print $2 }')
  if [[ -n $key && $(ssh-keygen -l -f "$key" 2> /dev/null | awk '{ print $2 }') != "$sum" ]]; then
    fail "The certificate \`$cert\` belongs to another key, and not to \`$key\`. Perhaps you have created a new key pair after signing. Sign the new public key."
  fi
  ca=$(signer "$text")

  stage "desk: the certificate is only for \`learner\`, and only for one day"
  accounts=$(names "$text" | xargs)
  [[ $accounts != "(none)" && -n $accounts ]] ||
    fail "There is no account in your certificate, so gull does not accept it for any account. Sign your public key again, with \`-n learner\`."
  [[ $accounts == "$L" ]] || fail "Your certificate is valid for these accounts: \`$accounts\`. It should only be valid for \`learner\`. Sign your public key again, with \`-n learner\`."
  value=$(field Valid "$text")
  from=$(seconds "$(sed -nE 's/.*from ([^ ]+).*/\1/p' <<< "$value")")
  to=$(seconds "$(sed -nE 's/.* to ([^ ]+).*/\1/p' <<< "$value")")
  [[ -n $from && -n $to ]] || fail "Your certificate never expires. It says: \`Valid: $value\`. If somebody steals your key, they can use it for ever. Sign your public key again, with \`-V +8h\`."
  ((from <= now)) || fail "Your certificate is not valid yet. It begins at $(date -d "@$from" '+%H:%M on %-d %B'), and now it is $(date '+%H:%M on %-d %B'). Sign your public key again, with \`-V +8h\`."
  ((now < to)) || fail "Your certificate expired at $(date -d "@$to" '+%H:%M on %-d %B'), and now it is $(date '+%H:%M on %-d %B'). Sign your public key again, with \`-V +8h\`."
  # ssh-keygen lets it begin a minute or two early.
  until=$(date -d "@$to" '+%H:%M on %-d %B')
  ((to - from <= 86400 + 180)) || fail "Your certificate is valid for $(((to - from) / 86400)) days, until $(date -d "@$to" '+%-d %B %Y'). This is too long, because you cannot take it back. Sign your public key again, with \`-V +8h\`."

  stage "gull: the private key of the authority is not there"
  [[ -z $BROKEN ]] || fail "\`sshd\` on gull cannot read its settings. Correct this mistake: \`$BROKEN\`"
  host_ca=$(signer "$HOST_CERT")
  line=$(awk -v one="$ca" -v two="$host_ca" '$1 == one || (two != "" && $1 == two) { print $2; exit }' <<< "$PRIVATE")
  [[ -z $line ]] ||
    fail "The private key of your authority is also on gull, in \`$line\`. An attacker who breaks into gull could sign certificates for every account on every server. Delete this file on gull. gull only needs the file that ends with \`.pub\`."

  stage "gull: \`sshd\` trusts your authority"
  if ! has "$ca" "$TRUSTS"; then
    [[ $CA_FILE != none ]] || fail "\`sshd\` on gull does not trust any authority yet. The setting \`TrustedUserCAKeys\` is missing in \`/etc/ssh/sshd_config.d/ca.conf\`. (If you have reloaded the page, the settings on gull are gone, and you have to write them again.)"
    [[ -n $CA_OWNER ]] || fail "\`sshd\` on gull looks for the key of the authority in \`$CA_FILE\`, but this file does not exist. Copy \`user_ca.pub\` to this place."
    [[ -n $TRUSTS ]] || fail "The file \`$CA_FILE\` on gull does not contain a public key. Copy \`user_ca.pub\` from desk to this place."
    has "$sum" "$TRUSTS" && fail "The file \`$CA_FILE\` on gull contains your own public key. gull needs the public key of the authority there, from the file \`user_ca.pub\`."
    fail "The key in \`$CA_FILE\` on gull is not the one that has signed your certificate. If you have created a new authority on desk, copy its file \`user_ca.pub\` to gull again."
  fi

  [[ -z $CA_OWNER || $CA_OWNER == root ]] ||
    note "The file \`$CA_FILE\` on gull belongs to $CA_OWNER, and not to root. If you can change this file, you can decide who logs in to every account. On a real server, only root should be able to do this."

  stage "gull: your key is not in \`authorized_keys\`"
  line=$(awk -v sum="$sum" '$1 == sum { print $2; exit }' <<< "$PLAIN")
  [[ -z $line ]] || fail "The file \`$line\` on gull still contains your public key. So gull accepts this key even if the certificate has expired. Delete the line, or move the file away."

  stage "gull: the host key has a certificate"
  [[ $HOST_FILE != none && -n $HOST_FILE ]] || fail "\`sshd\` on gull does not show a certificate yet. The setting \`HostCertificate\` is missing in \`/etc/ssh/sshd_config.d/ca.conf\`. (If you have reloaded the page, the settings on gull are gone, and you have to write them again.)"
  [[ -n $HOST_CERT ]] || fail "\`sshd\` on gull looks for its certificate in \`$HOST_FILE\`, but this file does not exist. Copy \`gull-cert.pub\` from desk to this place."
  [[ $HOST_CERT == *"Signing CA:"* ]] || fail "The file \`$HOST_FILE\` on gull is not a certificate. You need the file from desk whose name ends with \`-cert.pub\`."
  [[ $HOST_CERT == *"host certificate"* ]] || fail "The file \`$HOST_FILE\` on gull is a certificate for a user, so desk does not accept it from a server. Sign the host key again on desk, with the option \`-h\`."
  has "$(field 'Public key' "$HOST_CERT" | awk '{ print $2 }')" "$HOST_SUMS" || fail "The certificate \`$HOST_FILE\` on gull does not belong to a host key of gull. Copy \`/etc/ssh/ssh_host_ed25519_key.pub\` from gull to desk, and sign this file."
  accounts=$(names "$HOST_CERT")
  has "$name" "$accounts" ||
    fail "\`ssh gull\` connects to the name \`$name\`, but the certificate of gull is only valid for $(sed 's/.*/`&`/' <<< "$accounts" | paste -sd , | sed 's/,/, /g'). Sign the host key again with both names after \`-n\`, and copy the new certificate to gull."
  value=$(field Valid "$HOST_CERT")
  to=$(seconds "$(sed -nE 's/.*(to|before) ([^ ]+).*/\2/p' <<< "$value")")
  [[ -z $to ]] || ((now < to)) || fail "The certificate of gull expired at $(date -d "@$to" '+%H:%M on %-d %B'). Sign the host key again."

  stage "desk: \`known_hosts\` contains the authority, and not the host key of gull"
  while read -r known; do
    known=${known/#\~/$HOME_L}
    [[ -f $known ]] || continue
    # Under any name, in clear text or hashed. A line with a mark in front is about something else.
    line=$(awk -v keys="$HOST_KEYS" 'BEGIN { split(keys, list, "\n"); for (i in list) gulls[list[i]] = 1 }
      /^[^@#]/ && ($3 in gulls) { print NR, ($1 ~ /^\|/ ? "a name that is stored as a checksum" : "the name `" $1 "`"); exit }' "$known")
    [[ -z $line ]] || fail "Line ${line%% *} of \`${known/#$HOME_L/\~}\` on desk still contains a host key of gull, for ${line#* }. As long as this line is there, desk does not need the certificate. Delete it with \`ssh-keygen -R\` and the name of gull."
  done < <(of userknownhostsfile | tr ' ' '\n'; of globalknownhostsfile | tr ' ' '\n')
  value=$(while read -r known; do as "$L" ssh-keygen -F "$name" -f "${known/#\~/$HOME_L}"; done 2> /dev/null \
    < <(of userknownhostsfile | tr ' ' '\n'; of globalknownhostsfile | tr ' ' '\n') | sed -n 's/^@cert-authority [^ ]* //p' | ssh-keygen -l -f - 2> /dev/null | awk '{ print $2 }')
  if ! has "$host_ca" "$value"; then
    [[ -z $value ]] || fail "The authority in \`~/.ssh/known_hosts\` on desk is not the one that has signed the certificate of gull. After \`@cert-authority\` and the names, you need the contents of \`host_ca.pub\`, and not of \`user_ca.pub\`."
    line=$(grep -m 1 -s '^@cert-authority' "$HOME_L/.ssh/known_hosts" | awk '{ print $2 }')
    [[ -z $line ]] || fail "The line \`@cert-authority\` in \`~/.ssh/known_hosts\` on desk does not work for \`$name\`. It is for the names \`$line\`. Check these names, and check that the whole public key from \`host_ca.pub\` comes after them."
    fail "The file \`~/.ssh/known_hosts\` on desk does not contain an authority for \`$name\` yet. Add a line that begins with \`@cert-authority\`."
  fi

  stage "\`ssh gull\` logs in with both certificates"
  key_opens || fail "Your key has a passphrase, and there is no agent that has this key. This check cannot type the passphrase. Start an agent on desk with \`eval \$(ssh-agent)\`, and add your key with \`ssh-add\`. (An agent also ends when you reload the page.)"
  # Over a connection of its own: a shared one that is still open would let anybody through it.
  out=$(log_in -v gull 'echo "$(id -un) on $(hostname)"' 2>&1)
  if [[ $out != *"$L on gull"* ]]; then
    [[ $out == *"Remote protocol version"* ]] ||
      fail "gull has ended the connection before the login. After several failed logins, gull refuses all connections from desk for about 15 seconds. Wait for a moment, and then check again."
    [[ -z $UNREAD ]] || fail "The files on gull are right, but \`sshd\` has not read them yet. You have changed \`$UNREAD\` after the last reload. Run \`sudo systemctl reload ssh\` on gull."
    line=$(grep -m 1 '^Certificate invalid' <<< "$out")
    [[ $out != *"Host key verification failed"* ]] || fail "desk does not accept the certificate of gull, so \`ssh\` still asks about the host key.${line:+ It says: \`$line\`}"
    [[ $out != *"Permission denied"* ]] || fail "gull does not accept your certificate. Look for the reason in its journal, with \`sudo journalctl -u ssh -n 5\`."
    fail "The login from desk to gull does not work. \`ssh\` says: \`$(tail -n 1 <<< "$out")\`"
  fi
  grep -qE '^debug1: Server accepts key: .*-CERT ' <<< "$out" || fail "The login works, but gull has accepted your key alone, and not your certificate. So your public key is still in a file on gull. Delete it there."
  grep -q '^debug1: Found CA key in ' <<< "$out" || fail "The login works, but desk has not used the certificate of gull. So the host key of gull is still stored on desk. Delete it with \`ssh-keygen -R\`."

  stage "gull does not accept certificates from other authorities"
  dir=$(as "$L" mktemp -d)
  as "$L" sh -c 'cd "$1" && ssh-keygen -q -t ed25519 -N "" -f other && ssh-keygen -q -t ed25519 -N "" -f key &&
    ssh-keygen -q -s other -I nobody -n learner -V +5m key.pub' _ "$dir"
  out=$(log_in -F /dev/null -o BatchMode=yes -o ConnectTimeout=8 -i "$dir/key" -o IdentitiesOnly=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null "$L@10.20.0.2" 'echo let in' 2>&1)
  rm -rf "$dir"
  [[ $out != *"let in"* ]] || fail "The check has created its own authority, and gull has accepted a certificate from it. Look at the settings of \`sshd\` on gull, and remove everything that you have not written yourself."
  note "Your certificate is valid until $until. After that, you have to sign a new one."
}

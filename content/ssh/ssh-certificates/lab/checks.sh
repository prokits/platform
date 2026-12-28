# Whose login was it, by gull's journal? The ID that stands in the certificate of the last one.
answer_who() {
  local id
  id=$(journalctl -u ssh -b -o cat --no-pager |
    sed -nE 's/^Accepted publickey for [^ ]+ from 10\.20\.0\.3 .*-CERT [^ ]+ ID (.*) \(serial [0-9]+\) CA .*/\1/p' | tail -n 1)
  echo "${id:-none, because nobody has logged in with a certificate yet}"
}

# gull only tells what it knows. All stages are on desk, in the order in which one does the work, and the login at the end is
# one as learner. Nothing here asks a person: a key with a passphrase needs learner's agent.
check_certificates() {
  local settings path loaded files

  # What sshd reads from its files. The one that runs may not have read them yet, and the login on desk shows that.
  if ! settings=$(sshd -T -C user=learner,host=desk,addr=10.20.0.3 2>&1); then
    tell BROKEN "$(sshd -t 2>&1 | head -n 1)"
    return
  fi
  of() { awk -v what="$1" '$1 == what { sub(/^[^ ]+ /, ""); print }' <<< "$settings"; }

  # Whom gull believes: the keys in the file for all accounts, and those marked cert-authority in learner's own.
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

  # Private halves in the usual places: the checksum of each, and its file. gull's own host keys are among them.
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
    fail "\`ssh\` on desk refuses its settings: \`$(as "$L" ssh -T -G gull 2>&1 | head -n 1)\`."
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
    [[ -z $value ]] || fail "There is a certificate in \`$value\`. \`ssh\` looks for one beside the key, in \`${key:-$HOME_L/.ssh/id_ed25519}-cert.pub\`."
    fail "No certificate lies beside your key. \`ssh\` looks for it in \`${key:-$HOME_L/.ssh/id_ed25519}-cert.pub\`."
  fi
  text=$(ssh-keygen -L -f "$cert" 2>&1)
  [[ $text == *"Signing CA:"* ]] || fail "\`$cert\` is no certificate that \`ssh\` can read."
  [[ $text == *"user certificate"* ]] || fail "\`$cert\` is a certificate for a host. gull lets nobody in with it."
  sum=$(field 'Public key' "$text" | awk '{ print $2 }')
  if [[ -n $key && $(ssh-keygen -l -f "$key" 2> /dev/null | awk '{ print $2 }') != "$sum" ]]; then
    fail "\`$cert\` is for another key than \`$key\`. That key was made anew after the signature."
  fi
  ca=$(signer "$text")

  stage "desk: it is for \`learner\` alone, and for a day at most"
  accounts=$(names "$text" | xargs)
  [[ $accounts != "(none)" && -n $accounts ]] ||
    fail "The certificate names no account. gull takes that for none at all, and not for all of them."
  [[ $accounts == "$L" ]] || fail "The certificate is for \`$accounts\`, and not for \`learner\` alone."
  value=$(field Valid "$text")
  from=$(seconds "$(sed -nE 's/.*from ([^ ]+).*/\1/p' <<< "$value")")
  to=$(seconds "$(sed -nE 's/.* to ([^ ]+).*/\1/p' <<< "$value")")
  [[ -n $from && -n $to ]] || fail "The certificate has no end. It says: \`Valid: $value\`. If the key gets lost, gull goes on letting it in."
  ((from <= now)) || fail "The certificate is not valid yet: from $(date -d "@$from" '+%H:%M on %-d %B'), and on desk it is $(date '+%H:%M on %-d %B')."
  ((now < to)) || fail "The certificate ran out at $(date -d "@$to" '+%H:%M on %-d %B'). On desk it is $(date '+%H:%M on %-d %B')."
  # ssh-keygen lets it begin a minute or two early.
  until=$(date -d "@$to" '+%H:%M on %-d %B')
  ((to - from <= 86400 + 180)) || fail "The certificate is valid for $(((to - from) / 86400)) days, until $(date -d "@$to" '+%-d %B %Y')."

  stage "gull: the authority's private half is not there"
  [[ -z $BROKEN ]] || fail "\`sshd\` on gull refuses its settings: \`$BROKEN\`"
  host_ca=$(signer "$HOST_CERT")
  line=$(awk -v one="$ca" -v two="$host_ca" '$1 == one || (two != "" && $1 == two) { print $2; exit }' <<< "$PRIVATE")
  [[ -z $line ]] ||
    fail "The private half of your authority lies on gull, in \`$line\`. Whoever breaks into gull can sign with it, for every account on every server."

  stage "gull: \`sshd\` trusts your authority"
  if ! has "$ca" "$TRUSTS"; then
    [[ $CA_FILE != none ]] || fail "\`sshd\` on gull trusts no authority. After a reload of the page its settings are gone."
    [[ -n $CA_OWNER ]] || fail "\`sshd\` on gull looks for authorities in \`$CA_FILE\`, and there is no such file."
    [[ -n $TRUSTS ]] || fail "There is no public key in \`$CA_FILE\` on gull that \`sshd\` can read."
    has "$sum" "$TRUSTS" && fail "\`$CA_FILE\` on gull has your own key. The one that signed your certificate is another."
    fail "The key in \`$CA_FILE\` on gull is not the one that signed your certificate."
  fi

  [[ -z $CA_OWNER || $CA_OWNER == root ]] ||
    note "\`$CA_FILE\` on gull belongs to $CA_OWNER. Whoever can write there decides who may log in, to every account."

  stage "gull: \`authorized_keys\` does not let your key in"
  line=$(awk -v sum="$sum" '$1 == sum { print $2; exit }' <<< "$PLAIN")
  [[ -z $line ]] || fail "\`$line\` on gull still has your key. gull lets it in without looking at the certificate, tomorrow too."

  stage "gull: its host key has a certificate"
  [[ $HOST_FILE != none && -n $HOST_FILE ]] || fail "\`sshd\` on gull has no certificate to show. After a reload of the page its settings are gone."
  [[ -n $HOST_CERT ]] || fail "\`sshd\` on gull looks for its certificate in \`$HOST_FILE\`, and there is no such file."
  [[ $HOST_CERT == *"Signing CA:"* ]] || fail "\`$HOST_FILE\` on gull is no certificate."
  [[ $HOST_CERT == *"host certificate"* ]] || fail "\`$HOST_FILE\` on gull is a certificate for a user. desk does not take that from a host."
  has "$(field 'Public key' "$HOST_CERT" | awk '{ print $2 }')" "$HOST_SUMS" || fail "\`$HOST_FILE\` on gull is for a key that is not one of gull's host keys."
  accounts=$(names "$HOST_CERT")
  has "$name" "$accounts" ||
    fail "\`ssh gull\` goes to \`$name\`, and gull's certificate is for $(sed 's/.*/`&`/' <<< "$accounts" | paste -sd , | sed 's/,/, /g')."
  value=$(field Valid "$HOST_CERT")
  to=$(seconds "$(sed -nE 's/.*(to|before) ([^ ]+).*/\2/p' <<< "$value")")
  [[ -z $to ]] || ((now < to)) || fail "gull's certificate ran out at $(date -d "@$to" '+%H:%M on %-d %B')."

  stage "desk: \`known_hosts\` has the authority, and not gull's own key"
  while read -r known; do
    known=${known/#\~/$HOME_L}
    [[ -f $known ]] || continue
    # Under any name, in clear text or hashed. A line with a mark in front is about something else.
    line=$(awk -v keys="$HOST_KEYS" 'BEGIN { split(keys, list, "\n"); for (i in list) gulls[list[i]] = 1 }
      /^[^@#]/ && ($3 in gulls) { print NR, ($1 ~ /^\|/ ? "a hashed name" : "the name `" $1 "`"); exit }' "$known")
    [[ -z $line ]] || fail "Line ${line%% *} of \`${known/#$HOME_L/\~}\` still has gull's own key, under ${line#* }. With that line desk needs no certificate to know gull."
  done < <(of userknownhostsfile | tr ' ' '\n'; of globalknownhostsfile | tr ' ' '\n')
  value=$(while read -r known; do as "$L" ssh-keygen -F "$name" -f "${known/#\~/$HOME_L}"; done 2> /dev/null \
    < <(of userknownhostsfile | tr ' ' '\n'; of globalknownhostsfile | tr ' ' '\n') | sed -n 's/^@cert-authority [^ ]* //p' | ssh-keygen -l -f - 2> /dev/null | awk '{ print $2 }')
  if ! has "$host_ca" "$value"; then
    [[ -z $value ]] || fail "For \`$name\` your \`known_hosts\` names an authority, but not the one that signed gull's certificate."
    line=$(grep -m 1 -s '^@cert-authority' "$HOME_L/.ssh/known_hosts" | awk '{ print $2 }')
    [[ -z $line ]] || fail "The line \`@cert-authority\` in your \`known_hosts\` is for \`$line\`. That does not fit \`$name\`, or no whole key follows."
    fail "Your \`known_hosts\` on desk names no authority for \`$name\`."
  fi

  stage "\`ssh gull\` logs in with both certificates"
  key_opens || fail "Your key has a passphrase, and no agent of yours holds it. This check cannot type, so it cannot log in. No agent outlives a reload of the page."
  # Over a connection of its own: a shared one that is still open would let anybody through it.
  out=$(log_in -v gull 'echo "$(id -un) on $(hostname)"' 2>&1)
  if [[ $out != *"$L on gull"* ]]; then
    [[ $out == *"Remote protocol version"* ]] ||
      fail "gull has closed the connection before the login. After several failed ones in a row it refuses desk for some fifteen seconds. Then check again."
    [[ -z $UNREAD ]] || fail "The files on gull are in order, but \`sshd\` has not read them: \`$UNREAD\` is newer than its last start or reload."
    line=$(grep -m 1 '^Certificate invalid' <<< "$out")
    [[ $out != *"Host key verification failed"* ]] || fail "desk does not believe that this is gull.${line:+ It says: \`$line\`}"
    [[ $out != *"Permission denied"* ]] || fail "gull does not let the certificate in. Its journal says why."
    fail "The login does not work. \`ssh\` says: \`$(tail -n 1 <<< "$out")\`"
  fi
  grep -qE '^debug1: Server accepts key: .*-CERT ' <<< "$out" || fail "gull has let you in, but by the key alone and not by the certificate."
  grep -q '^debug1: Found CA key in ' <<< "$out" || fail "The login works, but desk did not know gull by its certificate."

  stage "gull refuses a certificate from any other authority"
  dir=$(as "$L" mktemp -d)
  as "$L" sh -c 'cd "$1" && ssh-keygen -q -t ed25519 -N "" -f other && ssh-keygen -q -t ed25519 -N "" -f key &&
    ssh-keygen -q -s other -I nobody -n learner -V +5m key.pub' _ "$dir"
  out=$(log_in -F /dev/null -o BatchMode=yes -o ConnectTimeout=8 -i "$dir/key" -o IdentitiesOnly=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null "$L@10.20.0.2" 'echo let in' 2>&1)
  rm -rf "$dir"
  [[ $out != *"let in"* ]] || fail "The check has made an authority of its own, and gull has let its certificate in."
  note "Your certificate lets you in until $until. After that you need a new one."
}

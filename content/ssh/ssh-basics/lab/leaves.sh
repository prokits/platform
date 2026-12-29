# desk knows gull, so that `ssh gull` in a later lesson asks no question. A learner who has gull's key already keeps their
# file as it is.
tell KEYS "$(cd /etc/ssh && cut -d ' ' -f 1,2 ssh_host_ed25519_key.pub ssh_host_ecdsa_key.pub ssh_host_rsa_key.pub)"

# on: desk
known=$HOME_L/.ssh/known_hosts

# Does the file have one of gull's keys under this name? Lines with a mark, such as @cert-authority, are about something else.
knows() {
  as "$L" ssh-keygen -F "$1" -f "$known" 2> /dev/null | awk '!/^[@#]/ { print $2, $3 }' | grep -qxF "$KEYS"
}

if ! knows gull; then
  [ -d "${known%/*}" ] || install -d -o "$L" -g "$L" -m 700 "${known%/*}"
  [ -e "$known" ] || install -o "$L" -g "$L" -m 600 /dev/null "$known"
  for name in gull gull.station.internal 10.20.0.2; do
    knows "$name" && continue
    # A key that is not gull's would stop every login. It is from the gull that chapter 16 installs anew.
    as "$L" ssh-keygen -R "$name" -f "$known" > /dev/null 2>&1
    [ -z "$(tail -c 1 "$known")" ] || echo >> "$known"
    echo "$name $(head -n 1 <<< "$KEYS")" >> "$known"
  done
fi
true

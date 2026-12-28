# Two authorities on desk, one for people and one for hosts. Each has a private half, which stays on desk, and a public half,
# which goes to those who have to believe it.
tell HOST_KEY "$(cat /etc/ssh/ssh_host_ed25519_key.pub)"

# on: desk
key_for_reference
dir=$HOME_L/ca
[ -d "$dir" ] || install -d -o "$L" -g "$L" -m 700 "$dir"
cd "$dir"

# Yours are used if they are there. One with a passphrase that only you know is put aside, because nobody can type it here.
for name in user_ca host_ca; do
  if [ -e "$name" ] && ! as "$L" ssh-keygen -y -P '' -f "$name" > /dev/null 2>&1; then
    mv "$name" "$name.yours"; mv -f "$name.pub" "$name.yours.pub" 2> /dev/null
  fi
  [ -e "$name" ] || as "$L" ssh-keygen -q -t ed25519 -N '' -C "station ${name%_ca} CA" -f "$name"
  as "$L" sh -c 'ssh-keygen -y -P "" -f "$1" > "$1.pub"' _ "$name"
done

# Who learner is: this key may log in to the account learner, until this evening. The certificate comes to lie beside the
# key, where ssh finds it by itself.
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner -V +8h -z 1 "$HOME_L/.ssh/id_ed25519.pub"

# Which computer gull is: -h makes it a certificate for a host. It has every name that somebody on desk may use for it.
echo "$HOST_KEY" | as "$L" tee gull.pub > /dev/null
as "$L" ssh-keygen -s host_ca -h -I gull -n gull,gull.station.internal -V +52w gull.pub

# desk believes the authority for hosts, for these names, and forgets gull's own key.
known=$HOME_L/.ssh/known_hosts
for name in gull gull.station.internal 10.20.0.2; do as "$L" ssh-keygen -R "$name" > /dev/null 2>&1; done
half=$(cut -d ' ' -f 1,2 host_ca.pub)
grep -qsF "@cert-authority gull,*.station.internal $half" "$known" ||
  echo "@cert-authority gull,*.station.internal $half station host CA" | as "$L" tee -a "$known" > /dev/null

tell USER_CA "$(cat user_ca.pub)"
tell HOST_CERT "$(cat gull-cert.pub)"
tell MINE "$(cut -d ' ' -f 2 "$HOME_L/.ssh/id_ed25519.pub")"

# on: gull
echo "$USER_CA" > /etc/ssh/user_ca.pub
echo "$HOST_CERT" > /etc/ssh/gull-cert.pub
cat > /etc/ssh/sshd_config.d/ca.conf <<'CONF'
# Whoever this key has signed for may log in, to the accounts that their certificate names.
TrustedUserCAKeys /etc/ssh/user_ca.pub
# What gull shows to those who connect, beside its host key.
HostCertificate /etc/ssh/gull-cert.pub
CONF
sshd -t && systemctl reload ssh

# The line for the key itself is no longer needed.
file=$HOME_L/.ssh/authorized_keys
[ ! -e "$file" ] || sed -i "\\|$MINE|d" "$file"

# on: desk
# A shared connection from before would hide all of this.
as "$L" ssh -O exit gull 2> /dev/null
log_in gull 'echo "$(id -un) on $(hostname), by certificate"'

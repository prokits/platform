# This script creates two authorities on desk, one for people and one for hosts. Their private keys stay on desk. Their public
# keys are copied to the computers that have to trust them.
tell HOST_KEY "$(cat /etc/ssh/ssh_host_ed25519_key.pub)"

# on: desk
key_for_reference
dir=$HOME_L/ca
[ -d "$dir" ] || install -d -o "$L" -g "$L" -m 700 "$dir"
cd "$dir"

# If you have already created the authorities, they are used. If one of them has a passphrase that only you know, it is
# renamed, and a new one is created.
for name in user_ca host_ca; do
  if [ -e "$name" ] && ! as "$L" ssh-keygen -y -P '' -f "$name" > /dev/null 2>&1; then
    mv "$name" "$name.yours"; mv -f "$name.pub" "$name.yours.pub" 2> /dev/null
  fi
  [ -e "$name" ] || as "$L" ssh-keygen -q -t ed25519 -N '' -C "station ${name%_ca} CA" -f "$name"
  as "$L" sh -c 'ssh-keygen -y -P "" -f "$1" > "$1.pub"' _ "$name"
done

# Sign the public key of learner. It may log in to the account learner for eight hours. ssh-keygen stores the certificate
# next to the key, and ssh finds it there.
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner -V +8h -z 1 "$HOME_L/.ssh/id_ed25519.pub"

# Sign the host key of gull. -h creates a certificate for a host. It contains all names that people on desk use for gull.
echo "$HOST_KEY" | as "$L" tee gull.pub > /dev/null
as "$L" ssh-keygen -s host_ca -h -I gull -n gull,gull.station.internal -V +52w gull.pub

# desk trusts the authority for hosts, and only for these names. The old host keys of gull are deleted.
known=$HOME_L/.ssh/known_hosts
for name in gull gull.station.internal 10.20.0.2; do as "$L" ssh-keygen -R "$name" > /dev/null 2>&1; done
key=$(cut -d ' ' -f 1,2 host_ca.pub)
grep -qsF "@cert-authority gull,*.station.internal $key" "$known" ||
  echo "@cert-authority gull,*.station.internal $key station host CA" | as "$L" tee -a "$known" > /dev/null

tell USER_CA "$(cat user_ca.pub)"
tell HOST_CERT "$(cat gull-cert.pub)"
tell MINE "$(cut -d ' ' -f 2 "$HOME_L/.ssh/id_ed25519.pub")"

# on: gull
echo "$USER_CA" > /etc/ssh/user_ca.pub
echo "$HOST_CERT" > /etc/ssh/gull-cert.pub
cat > /etc/ssh/sshd_config.d/ca.conf <<'CONF'
# Accept every key that this authority has signed, for the accounts that are in the certificate.
TrustedUserCAKeys /etc/ssh/user_ca.pub
# Show this certificate to every computer that connects.
HostCertificate /etc/ssh/gull-cert.pub
CONF
sshd -t && systemctl reload ssh

# gull does not need the public key of learner any more.
file=$HOME_L/.ssh/authorized_keys
[ ! -e "$file" ] || sed -i "\\|$MINE|d" "$file"

# on: desk
# End the shared connection, because it was opened before the changes. Then test a new login.
as "$L" ssh -O exit gull 2> /dev/null
log_in gull 'echo "$(id -un) on $(hostname), by certificate"'

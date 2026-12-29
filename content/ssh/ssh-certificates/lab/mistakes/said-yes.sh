# fails at: desk: `known_hosts` contains the authority, and not the host key of gull
# The first login came before the reload, so ssh asked about the host key, and the answer was yes. This added a line with the
# host key, and since then desk does not need the certificate.
tell HOST_KEY "$(cat /etc/ssh/ssh_host_ed25519_key.pub)"
# on: desk
as "$L" mkdir -m 700 "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" ssh-keygen -q -t ed25519 -N "" -f user_ca
as "$L" ssh-keygen -q -t ed25519 -N "" -f host_ca
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner -V +8h "$HOME_L/.ssh/id_ed25519.pub"
echo "$HOST_KEY" | as "$L" tee gull.pub
as "$L" ssh-keygen -s host_ca -h -I gull -n gull,gull.station.internal -V +52w gull.pub
for name in gull gull.station.internal 10.20.0.2; do as "$L" ssh-keygen -R "$name"; done
as "$L" ssh -o StrictHostKeyChecking=accept-new gull true
echo "@cert-authority gull,*.station.internal $(cat host_ca.pub)" | as "$L" tee -a "$HOME_L/.ssh/known_hosts"
tell CA "$(cat user_ca.pub)"
tell CERT "$(cat gull-cert.pub)"
# on: gull
echo "$CA" > /etc/ssh/user_ca.pub
echo "$CERT" > /etc/ssh/gull-cert.pub
printf "%s\n" "TrustedUserCAKeys /etc/ssh/user_ca.pub" "HostCertificate /etc/ssh/gull-cert.pub" > /etc/ssh/sshd_config.d/ca.conf
rm "$HOME_L/.ssh/authorized_keys"
systemctl reload ssh

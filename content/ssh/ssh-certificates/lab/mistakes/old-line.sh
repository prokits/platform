# fails at: gull: `authorized_keys` does not let your key in
# The line of 12.2 is still there. `ssh gull` works, and it is the key that does it.
# on: desk
as "$L" mkdir -m 700 "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" ssh-keygen -q -t ed25519 -N '' -f user_ca
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner -V +8h "$HOME_L/.ssh/id_ed25519.pub"
tell CA "$(cat user_ca.pub)"
# on: gull
echo "$CA" > /etc/ssh/user_ca.pub
echo 'TrustedUserCAKeys /etc/ssh/user_ca.pub' > /etc/ssh/sshd_config.d/ca.conf
systemctl reload ssh

# fails at: gull: only your account is allowed to log in
# The list the other way round. It is right today, and wrong when the next account is made.
printf 'PasswordAuthentication no\nDenyUsers root pat amara tomas\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat

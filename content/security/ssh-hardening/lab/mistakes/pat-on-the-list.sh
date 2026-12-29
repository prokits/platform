# fails at: gull: only your account is allowed to log in
# Two names, because pat has always been able to log in.
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowUsers learner pat\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat

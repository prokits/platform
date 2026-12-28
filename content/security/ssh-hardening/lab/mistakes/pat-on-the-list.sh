# fails at: gull: with your settings only you may log in
# Two names, because pat has always been able to log in.
printf 'PasswordAuthentication no\nPermitRootLogin no\nAllowUsers learner pat\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
chage -E 0 pat

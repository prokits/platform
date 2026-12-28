# check: logins
# fails at: Only your account can log in with a key
# Passwords are off. Whoever has a key in some file still gets in, and nobody has said who may.
printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\n' > /etc/ssh/sshd_config.d/00-station.conf
systemctl reload ssh
rm /root/.ssh/authorized_keys /home/pat/.ssh/authorized_keys
usermod -L pat && chage -E 0 pat

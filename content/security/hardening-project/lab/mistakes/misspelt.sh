# check: logins
# fails at: The SSH server can read its settings
# One letter is missing. The sshd that runs goes on, and after a restart there would be none.
printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\nAllowUser learner\n' > /etc/ssh/sshd_config.d/00-station.conf
rm /root/.ssh/authorized_keys /home/pat/.ssh/authorized_keys
usermod -L pat && chage -E 0 pat

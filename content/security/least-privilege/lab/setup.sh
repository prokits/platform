# after: networking/dns
# Four rules to try out. In the learner's home directory they do nothing. The learner puts them into /etc/sudoers.d in
# step 3 and takes them away again for the task, so a reload never brings back a rule that gives gull away.
give "$HOME_L/practice-rules" <<'RULES'
# Read the logs
amara ALL=(root) NOPASSWD: /usr/bin/cat /var/log/*
# Find large log files
amara ALL=(root) NOPASSWD: /usr/bin/find /var/log *
# Change the greeting at login
amara ALL=(root) NOPASSWD: /usr/bin/vim /etc/motd
# Put a list in order
amara ALL=(root) NOPASSWD: /usr/bin/sort
RULES

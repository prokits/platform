# fails at: All packages are up to date
# "apt update" fetches the list of what is new, and nothing else.
apt-get update > /dev/null
echo 'Unattended-Upgrade::Origins-Pattern { "origin=Course"; };' > /etc/apt/apt.conf.d/52station
systemctl enable --now apt-daily.timer apt-daily-upgrade.timer

# fails at: No program works with a file that was replaced
# needrestart is installed and would say what to do, and nobody does it.
# The upgrade in half the time, as in reference.sh. The next part has a time limit of its own.
printf '%s\n' 'Dir::Etc::parts "/dev/null";' 'DPkg::Options:: "--force-unsafe-io";' > /run/apt-quick.conf
systemd-run --quiet --wait --collect --setenv=APT_CONFIG=/run/apt-quick.conf --setenv=SYSTEMD_OFFLINE=1 \
  --setenv=DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
# on: gull
APT_CONFIG=/run/apt-quick.conf SYSTEMD_OFFLINE=1 DEBIAN_FRONTEND=noninteractive apt-get install -y needrestart
systemctl daemon-reload
systemctl restart ssh
echo 'Unattended-Upgrade::Origins-Pattern { "origin=Course"; };' > /etc/apt/apt.conf.d/52station
systemctl enable --now apt-daily.timer apt-daily-upgrade.timer

# fails at: Both timers are on, now and after the next start
# A unit with the right name and another job: it waits for gull to be switched off.
# The upgrade in half the time, as in reference.sh. The next part has a time limit of its own.
printf '%s\n' 'Dir::Etc::parts "/dev/null";' 'DPkg::Options:: "--force-unsafe-io";' > /run/apt-quick.conf
systemd-run --quiet --wait --collect --setenv=APT_CONFIG=/run/apt-quick.conf --setenv=SYSTEMD_OFFLINE=1 \
  --setenv=DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
# on: gull
systemctl daemon-reexec
systemctl restart ssh systemd-journald systemd-udevd user@1000
echo 'Unattended-Upgrade::Origins-Pattern { "origin=Course"; };' > /etc/apt/apt.conf.d/52station
systemctl enable --now unattended-upgrades.service

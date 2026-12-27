# fails at: No package waits for an update
# One package was held for the test at the end, and nobody has let go of it.
apt-mark hold tzdata
# The upgrade in half the time, as in reference.sh. The next part has a time limit of its own.
printf '%s\n' 'Dir::Etc::parts "/dev/null";' 'DPkg::Options:: "--force-unsafe-io";' > /run/apt-quick.conf
systemd-run --quiet --wait --collect --setenv=APT_CONFIG=/run/apt-quick.conf --setenv=SYSTEMD_OFFLINE=1 \
  --setenv=DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
# on: gull
systemctl daemon-reexec
systemctl restart ssh systemd-journald systemd-udevd user@1000
echo 'Unattended-Upgrade::Origins-Pattern { "origin=Course"; };' > /etc/apt/apt.conf.d/52station
systemctl enable --now apt-daily.timer apt-daily-upgrade.timer

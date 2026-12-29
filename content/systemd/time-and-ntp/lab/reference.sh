# The server that this network has. A file of our own, so that an update of the package leaves it alone.
mkdir -p /etc/systemd/timesyncd.conf.d
cat > /etc/systemd/timesyncd.conf.d/station.conf <<'CONF'
[Time]
NTP=10.20.0.1
CONF

# Switch the client on, now and at every start of gull.
timedatectl set-ntp true

# If it was on already, it still has the settings that it was started with.
systemctl restart systemd-timesyncd

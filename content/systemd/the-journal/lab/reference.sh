# 217 MB of zeros from an old speed test.
rm -f /var/tmp/disktest

# A file of your own: an update of the package leaves it alone.
mkdir -p /etc/systemd/journald.conf.d
cat > /etc/systemd/journald.conf.d/size.conf <<'CONF'
[Journal]
SystemMaxUse=64M
CONF
systemctl restart systemd-journald

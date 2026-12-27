# fails at: A program looks after the clock, now and after the next start
mkdir -p /etc/systemd/timesyncd.conf.d
printf '[Time]\nNTP=ntp.station.internal\n' > /etc/systemd/timesyncd.conf.d/station.conf
systemctl start systemd-timesyncd

# fails at: It asks 10.20.0.1
mkdir -p /etc/systemd/timesyncd.conf.d
echo 'NTP=10.20.0.1' > /etc/systemd/timesyncd.conf.d/station.conf
timedatectl set-ntp true

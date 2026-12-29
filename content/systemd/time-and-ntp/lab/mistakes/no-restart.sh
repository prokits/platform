# fails at: The program asks the server 10.20.0.1
# The file is right, and the client was started before it was there.
timedatectl set-ntp true
mkdir -p /etc/systemd/timesyncd.conf.d
printf '[Time]\nNTP=10.20.0.1\n' > /etc/systemd/timesyncd.conf.d/station.conf

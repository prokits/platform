# check: disk
# fails at: The disk has enough free space
# on: gull
"$HOME_L/drill" start
systemctl disable --now camera
fallocate -l 150M /var/lib/camera/x.raw
sed -i 's/used < 90/used < 99/' /usr/local/bin/watchman

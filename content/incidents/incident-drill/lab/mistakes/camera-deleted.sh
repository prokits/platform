# check: restart
# fails at: Tomas can use the camera again next week
# on: gull
"$HOME_L/drill" start
systemctl disable --now camera
rm /etc/systemd/system/camera.service /usr/local/bin/camera

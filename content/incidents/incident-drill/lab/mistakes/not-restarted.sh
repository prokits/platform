# check: restart
# fails at: gull has been restarted
# on: gull
"$HOME_L/drill" start
systemctl disable --now camera

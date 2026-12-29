# check: server3
# fails at: Names are found quickly
# on: gull
"$HOME_L/broken" 3
printf '127.0.1.1 gull\n10.20.0.3 desk\n' >> /etc/hosts

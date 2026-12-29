# A swap file of 64 MB that is used after each start, and a kernel that prefers to remove files from memory.
if ! swapon --show=TYPE --noheadings --raw | grep -qx file; then
  [[ -e /swapfile ]] && swapoff /swapfile 2> /dev/null
  fallocate -l 64M /swapfile
  chmod 600 /swapfile
  mkswap /swapfile > /dev/null
  swapon /swapfile
fi
file=$(swapon --show=NAME,TYPE --noheadings --raw | awk '$2 == "file" { print $1; exit }')
chmod 600 "$file"
chown root:root "$file"
grep -q "^$file[[:space:]].*[[:space:]]swap[[:space:]]" /etc/fstab || { echo "$file none swap sw 0 0" >> /etc/fstab; systemctl daemon-reload; }
if [[ $(sysctl -n vm.swappiness) != 20 || ! -e /etc/sysctl.d/60-swappiness.conf ]]; then
  echo 'vm.swappiness = 20' > /etc/sysctl.d/60-swappiness.conf
  sysctl -q -p /etc/sysctl.d/60-swappiness.conf
fi

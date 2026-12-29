# after: networking/dns ssh/ssh-basics ssh/ssh-keys security/reading-attacks security/nftables
# Two things of its own, both only for this lesson. A file among sshd's settings that allows passwords, as the image of a rented
# server may bring one along. And a key for pat's account, whose private half lies on desk: it stands in for the one of
# 3 January, which nobody here has.

# on: desk
key=$HOME_L/pat_key
[ -s "$key" ] || { rm -f "$key" "$key.pub"; as "$L" ssh-keygen -q -t ed25519 -N '' -C practice@desk -f "$key"; }
[ -s "$key.pub" ] || as "$L" ssh-keygen -y -f "$key" > "$key.pub"
tell PRACTICE "$(cut -d ' ' -f 1,2 "$key.pub") practice@desk"

# on: gull
# Only once: whoever has dealt with the file and the account does not find them as they were when they come back.
mark=/var/lib/course/ssh-hardening
if [[ ! -e $mark ]]; then
  settings=/etc/ssh/sshd_config.d
  # A later lesson has been opened first, and has brought this one's result along (leaves.sh). Here it is still to be done.
  if grep -qs '^# From lesson 14\.4' $settings/00-station.conf; then
    rm -f $settings/00-station.conf
    groupdel ssh-users
    if id pat > /dev/null 2>&1; then chage -E -1 pat; usermod -U pat; fi
  fi
  printf '%s\n' "# From the image that this server was made from" 'PasswordAuthentication yes' > $settings/10-image.conf
  systemctl reload ssh
  if id pat > /dev/null 2>&1; then
    install -d -o pat -g pat -m 700 /home/pat/.ssh
    echo "$PRACTICE" >> /home/pat/.ssh/authorized_keys
    chown pat:pat /home/pat/.ssh/authorized_keys
    chmod 600 /home/pat/.ssh/authorized_keys
  fi
  mkdir -p "${mark%/*}" && touch $mark
fi
true

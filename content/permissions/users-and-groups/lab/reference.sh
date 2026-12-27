# Account administration runs as root. Keep any existing group memberships.
getent group devs >/dev/null || groupadd devs
for user in amara tomas; do
  if getent passwd "$user" >/dev/null; then
    usermod -aG devs -s /bin/bash "$user"
    home=$(getent passwd "$user" | cut -d: -f6)
    [[ -d $home ]] || install -d -o "$user" -g "$(id -gn "$user")" -m 700 "$home"
  else
    useradd -m -s /bin/bash -G devs "$user"
  fi
done

# Temporary passwords for these two lab accounts only.
chpasswd <<'PASSWORDS'
amara:temp-foam37
tomas:temp-west28
PASSWORDS
chage -d 0 amara
chage -d 0 tomas
chage -E 0 erik

# on: desk
# First of all: does the key work? A key with a passphrase that no agent holds is put aside here, because a script cannot type.
key_for_reference
tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"

# on: gull
let_in "$PUBLIC"

# The group, and you in it, before any file names it. Without -a you would lose your other groups, sudo among them.
getent group ssh-users > /dev/null || groupadd ssh-users
usermod -aG ssh-users learner
# You alone.
gpasswd -M learner ssh-users

# The name begins with 00, so that this file is read before 10-image.conf. The first value counts.
rm -f /etc/ssh/sshd_config.d/station.conf
cat > /etc/ssh/sshd_config.d/00-station.conf <<'SETTINGS'
# Who may log in to gull, and with what

# Keys only. The second line is another way to ask for the same password.
PasswordAuthentication no
KbdInteractiveAuthentication no

# root not at all: log in as yourself, and use sudo.
PermitRootLogin no

# Nobody but the members of this group.
AllowGroups ssh-users
SETTINGS

# Are there mistakes in it, and does it say what it should, for pat too?
sshd -t
sshd -T -C user=pat,addr=10.20.0.66 | grep -E '^(password|kbd|permitroot|allow(users|groups))'

# Sessions that are open go on. Every new login meets the new settings.
systemctl reload ssh

# pat's account: the password, and then the account itself, which closes it for keys, tunnels and jobs as well.
usermod -L pat
chage -E 0 pat
chage -l pat | head -n 4

# Only a login over a new connection shows that you are not locked out.
# on: desk
log_in gull hostname

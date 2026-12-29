# What lesson 14.4 leaves on gull: nobody logs in with a password, root not at all, and of the others only the members of the group
# ssh-users. That is learner. pat's account is closed, for keys and for its own jobs too.
#
# To let somebody else in: put them into the group (usermod -aG ssh-users amara) and a key into their authorized_keys.
# sshd asks for the group at each login, so nothing has to be reloaded.
#
# A learner's own settings stay if they do the same, with amara or tomas on the list or without.
settings=/etc/ssh/sshd_config.d
own=$settings/00-station.conf

on_list() {
  local text=$1 user=$2 kind of name pattern hit
  for kind in deny allow; do
    for of in users groups; do
      hit= name=
      while read -r pattern; do
        [[ -n $pattern ]] || continue
        name=yes
        for one in $([[ $of == users ]] && echo "$user" || id -nG "$user"); do [[ $one != ${pattern%%@*} ]] || hit=yes; done
      done < <(sed -nE "s/^$kind$of //p" <<< "$text")
      if [[ $kind == deny && -n $hit || $kind == allow && -n $name && -z $hit ]]; then return 1; fi
    done
  done
}
suits() {
  local user text match
  text=$(sshd -T 2> /dev/null) || return 1
  # Only a Match can make a difference between two accounts. Without one, a single question is enough.
  match=$(grep -rhiE '^[[:space:]]*match[[:space:]]' /etc/ssh/sshd_config $settings 2> /dev/null | head -n 1)
  for user in learner root pat backup amara tomas; do
    id "$user" > /dev/null 2>&1 || continue
    [[ -z $match ]] || text=$(sshd -T -C "user=$user,addr=10.20.0.3,host=desk.station.internal" 2> /dev/null)
    if ! grep -qE '^authenticationmethods publickey$' <<< "$text"; then
      [[ $text == *'passwordauthentication no'* && $text == *'kbdinteractiveauthentication no'* ]] || return 1
    fi
    case $user in
      learner) [[ $text == *'pubkeyauthentication yes'* ]] && on_list "$text" learner || return 1 ;;
      root) [[ $text == *'permitrootlogin no'* ]] || ! on_list "$text" root || return 1 ;;
      pat | backup) ! on_list "$text" "$user" || return 1 ;;
    esac
  done
}

if ! suits; then
  getent group ssh-users > /dev/null || groupadd ssh-users
  usermod -aG ssh-users learner
  cat > $own <<'SETTINGS'
# From lesson 14.4: who may log in to gull, and with what.
# sshd takes the first value that it reads, so this file has the
# first name.

# Keys only. The second line is another way to ask for the password.
PasswordAuthentication no
KbdInteractiveAuthentication no

# root not at all: log in as yourself, and use sudo.
PermitRootLogin no

# Nobody but the members of this group.
AllowGroups ssh-users
SETTINGS
  # Something that is read before it, or a mistake in another file. That one is kept under a name that sshd does not read.
  if ! suits; then
    wrong=$(sshd -t 2>&1 | grep -oE "$settings/[^ :]+\.conf" | sort -u)
    for file in $(grep -liE '^[[:space:]]*(match|include|allow|deny|permitrootlogin|passwordauth|kbdinter|challenge|authenticationmethods|pubkeyauth)' $settings/*.conf) $wrong; do
      [[ $file == "$own" || ! -e $file ]] || mv --backup=numbered "$file" "$file.yours"
    done
  fi
  if ! suits; then
    mv --backup=numbered /etc/ssh/sshd_config /etc/ssh/sshd_config.yours
    install -m 644 /usr/share/openssh/sshd_config /etc/ssh/sshd_config
  fi
fi

# What the settings cannot help with: whoever is in has to be able to become root, and sshd takes no key from a file that others
# may write.
id -nG learner | grep -qw sudo || usermod -aG sudo learner
for path in /home/learner /home/learner/.ssh /home/learner/.ssh/authorized_keys; do [[ ! -e $path ]] || chmod go-w "$path"; done

if id pat > /dev/null 2>&1; then
  [[ $(passwd -S pat | cut -d ' ' -f 2) == L ]] || usermod -L pat
  end=$(getent shadow pat | cut -d : -f 8)
  [[ -n $end ]] && ((end * 86400 <= $(date +%s))) || chage -E 0 pat
  # The key of the exercise. Its private half lies on desk.
  ! grep -qs ' practice@desk$' /home/pat/.ssh/authorized_keys || sed -i '/ practice@desk$/d' /home/pat/.ssh/authorized_keys
fi

# Has a file changed since sshd read them last? It writes its number anew each time.
if [[ $(systemctl is-active ssh) != active ]]; then systemctl restart ssh
elif [[ -n $(find /etc/ssh/sshd_config $settings -cnewer /run/sshd.pid 2> /dev/null) ]]; then systemctl reload ssh; fi
true

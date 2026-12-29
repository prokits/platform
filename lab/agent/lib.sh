# Helpers for the checks of the Linux course. Every item's checks.sh is read after this file.
#
# A check asks questions and changes nothing. It is a function called check_NAME, made of stages:
#
#   check_gales() {
#     stage "The file exists"
#     [ -f "$HOME_L/gales.txt" ] || fail "There is no file \`gales.txt\` in your home directory."
#     stage "Every gale line is in it"
#     ...
#   }
#
# It stops at the first `fail`. A message says what is wrong on the machine, never what to type.
# An answer is a function called answer_NAME that prints the right answer, worked out on this machine.

L=learner
HOME_L=/home/learner
READINGS=/var/lib/station/readings

stage() { printf '\001S%s\n' "$1"; }
fail() { printf '\001F%s\n' "$*"; exit 0; }
note() { printf '\001N%s\n' "$*"; }

# For lessons with two machines (a line "# on: desk" or "# on: gull" begins a part for that one).
#   tell NAME VALUE                     the parts that run after this one have VALUE in the variable NAME
#   probe PROTOCOL PORT WANTED MESSAGE  after this part, a stranger at 10.20.0.66 sends a packet to this machine. WANTED is
#                                       answered, refused or silent. If it is not, the stage before this line fails with MESSAGE.
tell() { printf '\001V%s %s\n' "$1" "$(printf %s "$2" | base64 -w0)"; }
probe() { local protocol=$1 port=$2 wanted=$3; shift 3; printf '\001P%s %s %s %s\n' "$protocol" "$port" "$wanted" "$*"; }

as() { local user=$1; shift; runuser -u "$user" -- "$@"; }
mode() { stat -c %a -- "$1"; }
owner() { stat -c %U:%G -- "$1"; }
inode() { stat -c %i -- "$1"; }
sha() { sha256sum < "$1" | cut -d' ' -f1; }
today() { date -u +%F; }
unit_state() { systemctl is-active "$1"; }
main_pid() { systemctl show -p MainPID --value "$1"; }
http_code() { curl -s -o /dev/null -m 5 -w '%{http_code}' "$1"; }
wait_for() { local n=$1; shift; while [ "$n" -gt 0 ]; do "$@" >/dev/null 2>&1 && return 0; sleep 1; n=$((n - 1)); done; return 1; }

# For the parts on desk after 12.2. A learner who did that lesson has a key with a passphrase, and whoever skipped it has one
# without. So a login from a script goes through the learner's agent if one holds a key, and otherwise uses the file.
#   agent_socket                    the socket of such an agent, or nothing
#   with_agent COMMAND...           run a command as learner that may log in: ssh, scp, rsync, ansible
#   log_in [OPTIONS] HOST COMMAND   ssh as learner with their settings, through a jump host too, without questions and over a
#                                   connection of its own: a shared one that is still open would hide what has changed on
#                                   the server
#   key_opens                       is there a way to use the key with nobody at the keyboard?
agent_socket() {
  local path
  while read -r path; do
    [ "$(stat -c %U "$path" 2> /dev/null)" = "$L" ] || continue
    as "$L" env SSH_AUTH_SOCK="$path" ssh-add -l > /dev/null 2>&1 && { echo "$path"; return 0; }
  done < <(ss -xlpH | awk '/"ssh-agent"/ { print $5 }')
  return 1
}
with_agent() { local at; at=$(agent_socket); as "$L" env ${at:+SSH_AUTH_SOCK="$at"} "$@"; }
log_in() {
  # The settings are in a file and not on the command line, because ssh passes only a file on to the ssh that goes through a
  # jump host.
  local settings status
  settings=$(mktemp) && chmod 644 "$settings"
  printf '%s\n' 'Host *' 'BatchMode yes' 'ControlMaster no' 'ControlPath none' 'ClearAllForwardings yes' 'ConnectTimeout 8' \
    "Include $HOME_L/.ssh/config" 'Include /etc/ssh/ssh_config' > "$settings"
  with_agent timeout 25 ssh -F "$settings" "$@" < /dev/null
  status=$?
  rm -f "$settings"
  return $status
}
key_opens() { agent_socket > /dev/null || as "$L" ssh-keygen -y -P '' -f "$HOME_L/.ssh/id_ed25519" > /dev/null 2>&1; }

# For reference.sh, which cannot type a passphrase either. On desk `key_for_reference` leaves the key alone if it opens, and
# otherwise puts it aside and makes one without a passphrase. Then `tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"`, and on
# gull `let_in "$PUBLIC"`.
key_for_reference() {
  local key=$HOME_L/.ssh/id_ed25519
  key_opens && return 0
  if [ -e "$key" ]; then
    mv "$key" "$key.yours"; [ ! -e "$key.pub" ] || mv "$key.pub" "$key.yours.pub"
    echo "Your key has a passphrase that only you know, and no agent holds it. It is in ~/.ssh/id_ed25519.yours now, and a key without a passphrase lies in its place."
  fi
  as "$L" ssh-keygen -q -t ed25519 -N '' -C learner@desk -f "$key"
}
let_in() {
  local file=$HOME_L/.ssh/authorized_keys
  [ -d "${file%/*}" ] || install -d -o "$L" -g "$L" -m 700 "${file%/*}"
  [ -e "$file" ] || install -o "$L" -g "$L" -m 600 /dev/null "$file"
  grep -qF "$(cut -d ' ' -f 1,2 <<< "$1")" "$file" || { [ -z "$(tail -c 1 "$file")" ] || echo; echo "$1"; } >> "$file"
}

# For setup.sh: put a file in place only if the learner has not got one, and give it to them.
#   give ~/name [MODE] < content
give() {
  local path=$1 mode=${2:-644}
  [ -e "$path" ] && { cat > /dev/null; return 0; }
  install -d -o "$L" -g "$L" "$(dirname "$path")"
  cat > "$path" && chown "$L:$L" "$path" && chmod "$mode" "$path"
}

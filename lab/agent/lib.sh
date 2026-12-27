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

# For setup.sh: put a file in place only if the learner has not got one, and give it to them.
#   give ~/name [MODE] < content
give() {
  local path=$1 mode=${2:-644}
  [ -e "$path" ] && { cat > /dev/null; return 0; }
  install -d -o "$L" -g "$L" "$(dirname "$path")"
  cat > "$path" && chown "$L:$L" "$path" && chmod "$mode" "$path"
}

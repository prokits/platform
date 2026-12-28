# check: reach
# fails at: desk knows the new key of gull
# The warning is gone, because ssh does not compare the key any more.
# on: desk
key_for_reference
tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"
{ printf '%s\n' 'Host gull' '    StrictHostKeyChecking no' '    UserKnownHostsFile /dev/null'; cat "$HOME_L/.ssh/config"; } > /run/config
as "$L" tee "$HOME_L/.ssh/config" < /run/config > /dev/null
# on: gull
let_in "$PUBLIC"

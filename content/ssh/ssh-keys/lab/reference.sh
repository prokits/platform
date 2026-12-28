# What desk has to know about gull: its host key, from gull itself.
tell HOST_KEY "$(cut -d ' ' -f 1,2 /etc/ssh/ssh_host_ed25519_key.pub)"

# on: desk
words='tern and plover'
dir=$HOME_L/.ssh
key=$dir/id_ed25519
[ -d "$dir" ] || install -d -o "$L" -g "$L" -m 700 "$dir"
[ ! -e "$key" ] || chmod 600 "$key"

# A key with a passphrase. If you have one, it stays: without a passphrase it gets this one, and if it has another, which
# only you know, a second key is made beside it.
if [ -e "$key" ] && ! as "$L" ssh-keygen -y -P "$words" -f "$key" > /dev/null 2>&1; then
  as "$L" ssh-keygen -q -p -P '' -N "$words" -f "$key" 2> /dev/null || key=$dir/gull_ed25519
fi
[ -e "$key" ] || as "$L" ssh-keygen -q -t ed25519 -C learner@desk -N "$words" -f "$key"
tell PUBLIC "$(cat "$key.pub")"

# One entry for gull. What was in the file is kept beside it.
[ ! -e "$dir/config" ] || mv "$dir/config" "$dir/config.old"
as "$L" tee "$dir/config" > /dev/null <<ENTRY
Host gull
    HostName gull.station.internal
    User learner
    IdentityFile ${key/#$HOME_L/\~}
    IdentitiesOnly yes
    ControlMaster auto
    ControlPath ~/.ssh/%C
    ControlPersist 10m
ENTRY

# The name in the entry is new to desk. The key is gull's own, so nobody has to say yes.
as "$L" ssh-keygen -R gull.station.internal > /dev/null 2>&1
echo "gull.station.internal $HOST_KEY" | as "$L" tee -a "$dir/known_hosts" > /dev/null

# An agent, and the key in it. By hand it is `eval $(ssh-agent)` and `ssh-add`, and you type the passphrase. Here a small
# program answers in your place.
eval "$(as "$L" ssh-agent)" > /dev/null
answer=$(mktemp)
printf '#!/bin/sh\necho "%s"\n' "$words" > "$answer" && chmod 755 "$answer"
as "$L" env SSH_AUTH_SOCK="$SSH_AUTH_SOCK" SSH_ASKPASS="$answer" SSH_ASKPASS_REQUIRE=force ssh-add -q "$key"
rm -f "$answer"

as "$L" tee "$HOME_L/about-the-key.txt" > /dev/null <<TEXT
The key for gull is ${key/#$HOME_L/\~}, and its passphrase is
$words
An agent holds it, but your terminal does not know that agent.
To have one of your own: eval \$(ssh-agent) and then ssh-add.
TEXT

# on: gull
dir=$HOME_L/.ssh
[ -d "$dir" ] || install -d -o "$L" -g "$L" -m 700 "$dir"

# A private half has no business here, neither as a file nor among the keys that may log in.
sum=$(ssh-keygen -l -f - <<< "$PUBLIC" | awk '{ print $2 }')
[ ! -e "$dir/authorized_keys" ] || sed -i '/-----BEGIN .*PRIVATE KEY/,/-----END/d' "$dir/authorized_keys"
find "$HOME_L" -maxdepth 2 -type f -size -20k -exec grep -ls -e '-----BEGIN .*PRIVATE KEY-----' {} + | while read -r file; do
  [[ $(ssh-keygen -l -f "$file" 2> /dev/null) != *"$sum"* ]] || rm -- "$file"
done

# The public half is one more line of the file. `ssh-copy-id gull` does the same from desk.
if ! grep -qsF "$PUBLIC" "$dir/authorized_keys"; then echo "$PUBLIC" >> "$dir/authorized_keys"; fi

# sshd reads the file only if nobody but learner can change it, or the directories above it.
chown "$L:$L" "$HOME_L" "$dir" "$dir/authorized_keys"
chmod go-w "$HOME_L"
chmod 700 "$dir"
chmod 600 "$dir/authorized_keys"
cat "$dir/authorized_keys"

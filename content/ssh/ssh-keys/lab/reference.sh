# desk needs the host key of gull. It comes from gull itself, so nobody has to check a fingerprint.
tell HOST_KEY "$(cut -d ' ' -f 1,2 /etc/ssh/ssh_host_ed25519_key.pub)"

# on: desk
words='tern and plover'
dir=$HOME_L/.ssh
key=$dir/id_ed25519
[ -d "$dir" ] || install -d -o "$L" -g "$L" -m 700 "$dir"
[ ! -e "$key" ] || chmod 600 "$key"

# Create a key with a passphrase. If you already have a key, it is not deleted. If it has no passphrase, it gets this one. If
# it has a passphrase that only you know, a second key is created beside it.
if [ -e "$key" ] && ! as "$L" ssh-keygen -y -P "$words" -f "$key" > /dev/null 2>&1; then
  as "$L" ssh-keygen -q -p -P '' -N "$words" -f "$key" 2> /dev/null || key=$dir/gull_ed25519
fi
[ -e "$key" ] || as "$L" ssh-keygen -q -t ed25519 -C learner@desk -N "$words" -f "$key"
tell PUBLIC "$(cat "$key.pub")"

# Write the entry for gull. If there is already a config file, it is kept as config.old.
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

# desk does not know the full name of gull yet. The host key comes from gull itself, so it can be stored without a question.
as "$L" ssh-keygen -R gull.station.internal > /dev/null 2>&1
echo "gull.station.internal $HOST_KEY" | as "$L" tee -a "$dir/known_hosts" > /dev/null

# Start an agent and add the key. In a terminal, you do this with `eval $(ssh-agent)` and `ssh-add`, and you type the
# passphrase yourself. Here, a small program gives the answer.
eval "$(as "$L" ssh-agent)" > /dev/null
answer=$(mktemp)
printf '#!/bin/sh\necho "%s"\n' "$words" > "$answer" && chmod 755 "$answer"
as "$L" env SSH_AUTH_SOCK="$SSH_AUTH_SOCK" SSH_ASKPASS="$answer" SSH_ASKPASS_REQUIRE=force ssh-add -q "$key"
rm -f "$answer"

as "$L" tee "$HOME_L/about-the-key.txt" > /dev/null <<TEXT
Your key for gull is in the file ${key/#$HOME_L/\~}.
Its passphrase is:
$words
An agent already has this key, but your terminal does not know
this agent. To start one for your terminal, run these commands:
eval \$(ssh-agent)
ssh-add ${key/#$HOME_L/\~}
TEXT

# on: gull
dir=$HOME_L/.ssh
[ -d "$dir" ] || install -d -o "$L" -g "$L" -m 700 "$dir"

# The private key must not be on gull. Remove it if it was copied as a file or pasted into authorized_keys.
sum=$(ssh-keygen -l -f - <<< "$PUBLIC" | awk '{ print $2 }')
[ ! -e "$dir/authorized_keys" ] || sed -i '/-----BEGIN .*PRIVATE KEY/,/-----END/d' "$dir/authorized_keys"
find "$HOME_L" -maxdepth 2 -type f -size -20k -exec grep -ls -e '-----BEGIN .*PRIVATE KEY-----' {} + | while read -r file; do
  [[ $(ssh-keygen -l -f "$file" 2> /dev/null) != *"$sum"* ]] || rm -- "$file"
done

# Add the public key as a new line. `ssh-copy-id gull` on desk does the same.
if ! grep -qsF "$PUBLIC" "$dir/authorized_keys"; then echo "$PUBLIC" >> "$dir/authorized_keys"; fi

# sshd only uses the file if no other user can write to it, or to the directories above it.
chown "$L:$L" "$HOME_L" "$dir" "$dir/authorized_keys"
chmod go-w "$HOME_L"
chmod 700 "$dir"
chmod 600 "$dir/authorized_keys"
cat "$dir/authorized_keys"

# check: backup
# fails at: desk lets in the new gull, and not the old one
# The new key has been added below the old one, which somebody may have copied.
# on: gull
mkdir -p -m 700 /root/.ssh
ssh-keygen -q -t ed25519 -N '' -C root@gull -f /root/.ssh/id_ed25519
tell KEY "$(cat /root/.ssh/id_ed25519.pub)"
# on: desk
as "$L" tee "$HOME_L/station/gull-root.pub" > /dev/null <<< "$KEY"
echo "restrict,command=\"internal-sftp\" $KEY" >> /srv/backup/.ssh/authorized_keys

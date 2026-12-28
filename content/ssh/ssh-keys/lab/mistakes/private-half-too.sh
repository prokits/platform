# fails at: gull: your private key is not there
# Both files copied over. The login works, because the public half is where it should be.
# on: desk
as "$L" ssh-keygen -q -t ed25519 -N 'tern and plover' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
as "$L" sshpass -p gull-lab ssh-copy-id gull
as "$L" sshpass -p gull-lab scp -o PubkeyAuthentication=no "$HOME_L/.ssh/id_ed25519" "$HOME_L/.ssh/id_ed25519.pub" gull:.ssh/

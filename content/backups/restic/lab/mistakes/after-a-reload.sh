# fails at: gull: restic is installed and its settings are in /root/restic.env
# Everything was right, and then the page was loaded again. What is left lies in the home directories.
as "$L" cp /etc/ssh/ssh_host_ed25519_key.pub "$HOME_L/id_ed25519.pub"

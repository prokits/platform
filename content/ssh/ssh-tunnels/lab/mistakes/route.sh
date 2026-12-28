# fails at: desk: `~/.ssh/config` knows a way to mast
# gull made a router: desk gets to mast without a login on gull, and so could every other computer.
sysctl -qw net.ipv4.ip_forward=1
nft add table ip leak
nft add chain ip leak out '{ type nat hook postrouting priority srcnat; }'
nft add rule ip leak out oifname mast0 masquerade
tell MAST "$(cat /etc/ssh/ssh_known_hosts)"
# on: desk
ip route add 10.30.0.0/24 via 10.20.0.2
echo "10.30.0.2 ${MAST#* }" >> "$HOME_L/.ssh/known_hosts"
printf '\nHost mast\n    HostName 10.30.0.2\n' | as "$L" tee -a "$HOME_L/.ssh/config"
as "$L" ssh mast hostname < /dev/null

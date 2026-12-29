as "$L" mkdir -p "$HOME_L/redirect"
dir=$HOME_L/redirect

# The packages of a second server: like gull's, but six are missing and two are new. The order is mixed.
{
  dpkg-query -W -f '${Package}\n' |
    grep -vxE 'nano|strace|shellcheck|acl|less|man-db'
  printf '%s\n' nginx htop
} | sort -k1.3 | give "$dir/new-server.txt"

give "$dir/stations.txt" <<'END'
west
east
north pier
south pier
harbour
END

give "$dir/deliver" 755 <<'SCRIPT'
#!/bin/bash
# Sends the weather report to one station. Like ssh, it reads its standard input until the end.
cat > /dev/null
echo "The report was sent to $1."
SCRIPT

give "$dir/send-all" 755 <<'SCRIPT'
#!/bin/bash
# Sends the weather report to all stations in the list.
cd ~/redirect || exit 1
while read -r station; do
  ./deliver "$station"
done < stations.txt
SCRIPT

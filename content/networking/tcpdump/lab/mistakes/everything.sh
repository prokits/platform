# fails at: gull: the file contains no other packets
# No filter. The ping before the visit is in the file, and the search for hardware addresses.
tcpdump -ni eth0 -w "$HOME_L/http.pcap" > /dev/null < /dev/null 2> /run/capture.log &
wait_for 20 grep -q 'listening on' /run/capture.log
# on: desk
ip neigh flush all
ping -c 1 gull
as "$L" curl -s http://gull/
sleep 2
# on: gull
pkill -x tcpdump
sleep 1

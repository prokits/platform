# fails at: gull: `~/http.pcap` contains packets
# Captured on the other side. The packets are the right ones, and the file is on desk.
# on: desk
tcpdump -ni eth0 -w "$HOME_L/http.pcap" port 80 < /dev/null > /run/capture.log 2>&1 &
wait_for 20 grep -q 'listening on' /run/capture.log
as "$L" curl -s http://gull/
sleep 2
pkill -x tcpdump
sleep 1

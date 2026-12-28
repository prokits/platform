# fails at: gull: the file contains one visit from desk
# On lo, with a visit from gull itself.
tcpdump -ni lo -w "$HOME_L/http.pcap" port 80 < /dev/null > /run/capture.log 2>&1 &
wait_for 20 grep -q 'listening on' /run/capture.log
as "$L" curl -s http://gull/
sleep 2
pkill -x tcpdump
sleep 1

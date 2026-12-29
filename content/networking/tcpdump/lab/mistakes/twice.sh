# fails at: gull: the file contains one visit from desk
# tcpdump ran on while desk came a second time.
tcpdump -ni eth0 -w "$HOME_L/http.pcap" port 80 > /dev/null < /dev/null 2> /run/capture.log &
wait_for 20 grep -q 'listening on' /run/capture.log
# on: desk
as "$L" curl -s http://gull/
as "$L" curl -s http://gull/
sleep 2
# on: gull
pkill -x tcpdump
sleep 1

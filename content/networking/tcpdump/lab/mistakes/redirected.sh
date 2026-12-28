# fails at: gull: `~/http.pcap` contains packets
# The lines that tcpdump prints go into the file, and not the packets.
tcpdump -ni eth0 port 80 > "$HOME_L/http.pcap" < /dev/null 2> /run/capture.log &
wait_for 20 grep -q 'listening on' /run/capture.log
# on: desk
as $L curl -s http://gull/
sleep 2
# on: gull
pkill -x tcpdump
sleep 1

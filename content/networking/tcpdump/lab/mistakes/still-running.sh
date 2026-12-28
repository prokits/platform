# fails at: gull: `~/http.pcap` contains packets
# tcpdump has not been stopped, and the file is empty until then.
tcpdump -ni eth0 -w "$HOME_L/http.pcap" port 80 > /dev/null < /dev/null 2> /run/capture.log &
wait_for 20 grep -q 'listening on' /run/capture.log
# on: desk
as $L curl -s http://gull/
sleep 2
# on: gull
true

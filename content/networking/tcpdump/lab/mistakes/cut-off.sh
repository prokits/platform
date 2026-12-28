# fails at: gull: the visit is whole, from the first `SYN` to the last `FIN`, with the page
# `-c 6` stops after six packets, and the visit has ten.
tcpdump -ni eth0 -c 6 -w "$HOME_L/http.pcap" port 80 > /dev/null < /dev/null 2> /run/capture.log &
wait_for 20 grep -q 'listening on' /run/capture.log
# on: desk
as $L curl -s http://gull/
sleep 2
# on: gull
pkill -x tcpdump
sleep 1

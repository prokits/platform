# fails at: gull: `~/http.pcap` contains packets
# Nothing came by while tcpdump listened. The same file is left by Ctrl+C in the moment in which the page has come.
tcpdump -ni eth0 -w "$HOME_L/http.pcap" port 80 < /dev/null > /run/capture.log 2>&1 &
wait_for 20 grep -q 'listening on' /run/capture.log
pkill -x tcpdump
sleep 1

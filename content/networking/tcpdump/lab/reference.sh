# gull listens first, in the background, and only then desk fetches the page. -w writes the packets into the file.
pkill -x tcpdump && sleep 1
rm -f "$HOME_L/http.pcap"
tcpdump -ni eth0 -w "$HOME_L/http.pcap" port 80 < /dev/null > /run/capture.log 2>&1 &
wait_for 20 grep -q 'listening on' /run/capture.log

# on: desk
as "$L" curl -s http://gull/
# tcpdump gets its packets from the kernel up to a second late.
sleep 2

# on: gull
# In the terminal Ctrl+C ends it. It writes what it still holds, and the file is complete.
pkill -x tcpdump
sleep 1
tcpdump -nr "$HOME_L/http.pcap"

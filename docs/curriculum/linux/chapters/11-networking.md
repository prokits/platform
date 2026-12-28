# Chapter 11: Networking

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Briefs for the five items of `networking`. Read with [linux-item.md](../../../authoring/linux-item.md),
[linux-lab.md](../../../authoring/linux-lab.md) (section on two machines), [facts.md](../facts.md) and the finished lessons of chapters 8
to 10. Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Everything on one machine: processes, descriptors, services, packages, disks. They have used `curl` against
`127.0.0.1` and seen `ss` once or twice. They have not left gull.

**The thread.** A second computer. `desk` is the learner's own workstation, 10.20.0.3; the station's server is gull, 10.20.0.2; between
them and the rest of the world is the router, 10.20.0.1 (`gw`). 9.2 put the station's page on port 80 of gull, and nobody has looked at it
from anywhere else. 11.1 goes from an address to a hardware address; 11.2 from a name to an address; 11.3 finds that the page is served to
gull alone and opens it; 11.4 reads the conversation off the wire; 11.5 has three faults and one method.

**The machines.** Every item has both: put a `# on: desk` part in `setup.sh` (an empty check that the home directory exists is enough).
gull is the server after chapter 10; nginx is installed with the station's site. On desk `/usr/sbin` is not in the learner's `PATH`, as on every Debian: `sysctl` is "command not found" there without `sudo`. desk has `nmap`, `mtr`, `w3m`, `dig`, `traceroute`,
`tcpdump`, `nc`, `socat`; password for `sudo` there `desk-lab`, on gull `gull-lab` as before: say it once, in 11.1. The prompt says where
one is: `learner@desk`, `learner@gull`. In a transcript keep the prompt whenever both machines occur.

**The network of the lab** (true, tried): 10.20.0.0/24. The router answers ping, DNS and NTP, sends "time exceeded" and "network
unreachable", and forwards to one host only, `outside.test`, 192.0.2.10, 8 ms away, which serves a page on port 80. There is no other
internet: `example.com` does not resolve, 203.0.113.5 is unreachable. No IPv6 beyond the machines' own link-local addresses: the lab's
network does not carry it, so talk about IPv6 and do not have the learner use it. Another computer, 10.20.0.66, belongs to chapter 14. Do
not mention it.

**Shared interactives, built:** `<WireView>` (every frame as it passes, or a capture file; `gate` values in linux-lab.md) and
`<RouteTable>`. `<WireView>` shows all frames of the segment, those between gull and the router too. It does not show loopback. Give it a
`<Try>` that says what to run and what to look for. One of them to a step, and not both in one step.

**Lessons build on each other:** 11.4 and 11.5 come `# after: networking/ports-and-sockets`, whose `leaves.sh` opens the page to the
network. The others leave nothing.

**Do not let a mistake lock the learner out.** They sit at gull's own terminal, not in an SSH session, so a broken network breaks nothing
but the network. Say so in 11.1, and that over SSH the same mistake would have been the last command (chapter 12).

---

## 11.1 Interfaces, addresses and routes (`addresses-and-routes`, lesson, 15 min)

No task; two or three `<MachineAnswer>`s and the gates of the interactives. **Film:** V7, "A request from desk to gull"
(`/media/video/linux-desk-to-gull.mp4`), in a step after the learner has seen ARP themselves. **Interactives:** `<RouteTable gate />`,
`<WireView gate="arp" />`, and one of your own in the item's folder, the subnet: an address and a prefix length to slide from /8 to /30;
32 bits with the host part marked, first and last address, how many hosts, and whether a second address (typed) is on the same network.

- **Opens on** desk: `ping -c 1 gull` answers in a few milliseconds. What had to be known for that? Three things: which address, which way, which card.
- **`ip address`** taken apart (tried): `eth0`, the hardware address `00:22:15:…`, `10.20.0.3/24`, `UP`, `LOWER_UP`, `mtu 1500`; `lo`. `ip -br address` for every day. `ifconfig` in old guides (F-A20). Card names on real machines: `enp0s10`, `wlp2s0` (gull knows its other names: `altname enp0s10`, tried).
- **The prefix.** What /24 says. Private ranges and the documentation ranges, which is where 192.0.2.10 comes from (F-A69), and why there are private ranges and NAT at all (F-A70). A question with a wrong answer that people believe: is 10.20.1.9 a neighbour of 10.20.0.3? With /24 not, with /16 yes.
- **Routes.** `ip route` (tried): `default via 10.20.0.1 dev eth0 onlink`, `10.20.0.0/24 dev eth0 proto kernel scope link src 10.20.0.3`. Two lines, one rule: the longest prefix that fits. `<RouteTable>`. `ip route get 192.0.2.10` and `ip route get 10.20.0.2` say what the kernel would do (tried).
- **ARP** (F-A65): Ethernet does not know 10.20.0.2. `ip neigh` (empty after `sudo ip neigh flush all`), ping, `ip neigh`: `10.20.0.2 dev eth0 lladdr 00:22:15:6e:7a:d4 REACHABLE`. For 10.20.0.9, which nobody has: `INCOMPLETE`, then `FAILED`, and ping's "Destination Host Unreachable" comes from desk itself (tried). For 192.0.2.10 the table gets an entry for the router and none for 192.0.2.10: predict this, then look at the opened frame in `<WireView>`: Ethernet to the router, IP to 192.0.2.10. This is the centre of the lesson.
- **Hops.** `traceroute outside.test`: `gw`, then `outside.test`. How it works: time to live 1, 2, 3 (F-A72). By hand: `ping -c 1 -t 1 outside.test`: `From gw.station.internal (10.20.0.1) icmp_seq=1 Time to live exceeded` (tried). The answer from outside has `ttl=63`, from gull 64: count the hops from it.
- **Who says no?** A table: "Network is unreachable" (this machine has no route; nothing was sent), "Destination Host Unreachable" (nobody answered ARP), "Destination Net Unreachable" from 10.20.0.1 (the router has no route, 203.0.113.5), silence. All tried. Four different places to look.
- **Changes that last and changes that do not.** `sudo ip address add 10.20.0.77/24 dev eth0`: desk can ping it at once; `sudo systemctl restart networking`: gone (tried). What lasts is in `/etc/network/interfaces` on Debian. Callouts: Ubuntu's netplan (`/etc/netplan/*.yaml`, `netplan try` takes a change back by itself), NetworkManager and `nmcli` on Fedora and on desktops.
- **In `<Reveal>`s:** MTU (`ping -M do -s 1472` passes, 1473 says "message too long, mtu=1500", tried; the 28 bytes are the IP and ICMP headers); IPv6 (128 bits, `fe80::…` on every card without anybody's doing, neighbour discovery instead of ARP); the day in 1983 on which the ARPANET changed over (F-A66); ping's name (F-A71).
- **Recall:** desk sends to 192.0.2.10. Whose hardware address is on the frame, whose IP address in the packet?

## 11.2 Names and DNS (`dns`, lab, 14 min)

**Interactive of your own**, in the item's folder: a walk from the root to `www.debian.org`, from the recording in
`docs/curriculum/linux/captures/dig-trace-debian.txt` (27 December 2026, from a computer on the internet; say so). The learner is the
resolver: at each stop they see whom they asked and what came back (a list of names to ask next, or addresses), and choose where to go
next. The last stops surprise: `debian.org` hands `www` to servers of its own (`geo1` to `geo3`), so there are four questions, not three.
Root servers: F-A74.

- **`setup.sh`**: on desk, a stale line `10.20.0.9 gull gull.station.internal` in `/etc/hosts`, "# old address of the station, tomas 2024", once (a mark in `/var/lib/course`). On gull, nothing.
- **Opens on** a contradiction on desk (tried in this form with the names exchanged; print it again): `ping -c 1 gull` goes to 10.20.0.9 and fails. `dig +short gull.station.internal` says 10.20.0.2. Both are right about what they asked.
- **Where a name comes from.** `/etc/nsswitch.conf`: `hosts: files dns`. `getent hosts gull` asks as programs do; `dig` asks the name server and nothing else. That is the first thing to know about every "DNS problem". `strace -f -e trace=openat,connect getent hosts desk` (tried on gull): `host.conf`, `resolv.conf`, `nsswitch.conf`, `hosts`, then port 53. The hosts file is older than DNS and once was the whole system (F-A11).
- **`/etc/resolv.conf`**: `search station.internal`, `nameserver 10.20.0.1`. `dig desk` says `NXDOMAIN`, `dig +search desk` finds it, `ping desk` works (tried): the search list belongs to the library, not to DNS. `.internal`: F-A35. The dot at the end of a full name.
- **Read an answer of `dig`** with `<CommandParts>` or marked lines: status, `aa`, question, answer, the time to live counting. Types (tried): `A`, `AAAA` (none here; programs ask anyway, `<WireView gate="dns" />` shows both questions), `PTR` with `dig -x 10.20.0.2`, `CNAME` (`www.station.internal`), `NS`, `SOA`. `NXDOMAIN` is an answer; "no servers could be reached" is not.
- **The walk**, with the interactive. The router's name server does this for us. A cache keeps each answer for its time to live: the reason why a change "has not arrived yet". In the recording, asking again three seconds later gives a time three seconds shorter.
- **When the name server is gone** (tried on desk): `nameserver 10.20.0.254`: `ping gull`: "Temporary failure in name resolution"; `ping 10.20.0.2` works. Facebook on 4 October 2021, in a paragraph (F-A73).
- **Task.** On both machines, `gull`, `desk` and `www.station.internal` resolve to the right addresses, by DNS: no line for them in `/etc/hosts`. And give the harbour's old name back: `station` should resolve to 10.20.0.2 on desk by whatever means fits (a line in desk's `/etc/hosts`, since the learner does not run the name server): this shows what the file is still good for. **Check** with `getent` on both, `/etc/hosts` read for lines with the DNS names at wrong or right addresses. **Mistakes:** the stale line corrected to 10.20.0.2 instead of removed (works today, wrong at the next move: fail with that reason); `/etc/hosts` emptied, `localhost` with it; 10.20.0.2 written into `resolv.conf`; `station` only on gull.
- **On Ubuntu and Fedora:** `resolvectl status`, the stub at 127.0.0.53, `/etc/resolv.conf` being a link. gull has none of it.

## 11.3 TCP, UDP, ports and sockets (`ports-and-sockets`, lab, 14 min)

- **`setup.sh`**: `# after: packages/apt` until the machine has it built in. Check that the site listens on `127.0.0.1:80` unless the mark says that the task was done. Say nothing to the learner. And a filter rule that drops port 7001, for the comparison below: `nft add table inet try`, `nft 'add chain inet try in { type filter hook input priority 0; }'`, `nft add rule inet try in tcp dport 7001 drop`; the text says that it was put there for this lesson and that chapter 14 explains it.
- **Opens on** the harbour master's complaint: the page does not open. On gull `curl -s http://127.0.0.1/` gives it. On desk `curl http://gull/`: `curl: (7) Failed to connect to gull port 80 after 50 ms: Could not connect to server` (tried). Name and route are right: `ping gull`. Where is the fault?
- **`ss -tlnp`** with `sudo` (tried): `0.0.0.0:22`, `127.0.0.1:80`, `127.0.0.1:8080`, `[::]:22`. A listening socket is an address **and** a port. `0.0.0.0` means every address this machine has. From here the learner can say what is wrong. The API on `127.0.0.1:8080` is so on purpose.
- **Refused or silent.** desk: `curl http://gull:8080/latest` is refused in milliseconds; a filter that drops says nothing, and the program waits: `nc -zv gull 81` ("Connection refused", tried) against `nc -zv -w 5 gull 7001` (nothing until it gives up). `<WireView gate="silent:7001" />`: a SYN and an RST from gull's kernel for the first, the same SYN again after 1 and 3 seconds for the second. No program was asked in either case. A refusal is good news: the machine is up and the way there is right. A third answer that people take for the second: `nc -zv -w 5 10.20.0.9 80` says "No route to host" after 3 s (tried). That is desk itself, which got no answer to ARP (11.1).
- **A connection by hand** (tried): `nc -l 7000` on gull, `nc -N gull 7000` on desk, a line each way; `ss -tn` on both sides shows the same four numbers in the opposite order. The connection *is* these four. The port on desk's side is picked by the kernel, from `/proc/sys/net/ipv4/ip_local_port_range`. After the end: `TIME-WAIT` on the side that closed first (tried), and why: a late packet of the old connection must not arrive in a new one, which is also what the handshake's numbers are for (F-A67).
- **States** as a small diagram or an `<Order>`: LISTEN, SYN-SENT, ESTAB, FIN-WAIT, TIME-WAIT, CLOSE-WAIT. The last means: the program has not closed (a leak of descriptors).
- **UDP:** no handshake, no "connection refused" unless ICMP brings it. DNS and NTP use it. `ss -ulnp`. In a `<Reveal>`: what QUIC does.
- **Ports.** `/etc/services`; below 1024 only root (`sysctl net.ipv4.ip_unprivileged_port_start`, tried: 1024); `CAP_NET_BIND_SERVICE` from 8.5. The calls behind it, `socket`, `bind`, `listen`, `accept` (F-A68): `strace -e trace=network nc -l 7000` prints `socket`, `bind` to 0.0.0.0 port 7000, `listen`, and waits in `accept4` (tried).
- **Task.** The page opens from desk at `http://gull/`; the API stays on `127.0.0.1` alone; everything survives a restart of nginx. **The trap** (tried): after changing `listen 127.0.0.1:80;` to `listen 80;`, `nginx -t` is happy, `systemctl reload nginx` reports success, and the page is still refused. `/var/log/nginx/error.log`: `bind() to 0.0.0.0:80 failed (98: Address already in use)`. nginx binds the new address before it lets go of the old one, and that one is in the way. `systemctl restart nginx`. Do not warn beforehand; a hint and the check's message lead to the log. `listen 10.20.0.2:80;` works with a reload, and then `http://127.0.0.1/` on gull is refused: accept it if the learner did it, and say what it means for a check that runs on gull. **Check** with `curl` from desk, `ss` on gull, a probe is not needed. **Mistakes:** reloaded and not restarted; the API opened as well (`socat` or its unit changed); a forwarder with `socat` on another port that dies with the shell; the default site switched on again, so that desk sees nginx's page.
- **`leaves.sh`**: `listen 80;`, nginx restarted.
- **Ends on** `nmap gull` from desk (tried, 1 s): ports 22 and 80 open. What an attacker sees is the same list, and chapter 14 comes back to it.

## 11.4 Watching packets with tcpdump (`tcpdump`, lab, 15 min)

- **`# after: networking/ports-and-sockets`.** The learner knows `<WireView>` by now; this lesson is the tool that exists everywhere. Say so: on a real server there is no picture, but there is `tcpdump`, and the file it writes opens in Wireshark on a workstation. Here it opens in the page: `<WireView file="~/http.pcap" on="gull" gate="http" />`.
- **Opens on** a question the logs cannot answer: nginx's `access.log` says that desk asked for `/`. What exactly did desk send, and in how many packets? Guess the number first.
- **First capture** on gull (tried): `sudo tcpdump -ni eth0 -c 10 port 80`, then `curl` on desk. Take one line apart: time, `IP`, source and port, destination and port, `Flags [S]`, `seq`, `ack`, `win`, `options`, `length`. The flags: `[S]`, `[S.]`, `[.]`, `[P.]`, `[F.]`, `[R.]`. Why root: a raw socket sees everybody's traffic. Who wrote it (F-A72).
- **Filters:** `host desk`, `port 80`, `tcp`, `and`, `not port 22`; `'tcp[tcpflags] & tcp-syn != 0'` in a `<Reveal>`. The filter runs inside the kernel, as a small program: `sudo tcpdump -d port 80` prints it (tried: 24 instructions; `jeq #0x50` is the comparison with 80). In a `<Reveal>`, with what became of it (22.4). Always `not port 22` when connected over SSH, or it sees itself.
- **`-n` or not:** without it tcpdump asks the name server about every address, and those questions are in the capture.
- **The handshake and what follows** (tried): numbers relative after the first; `ack` is the next byte expected. Add up the lengths: request and answer. Then the farewell. Compare with `ss`.
- **DNS** (tried): `sudo tcpdump -ni eth0 port 53` on desk while `curl http://gull/` runs there: `AAAA?` and `A?`, with the search list at work for a name that does not exist.
- **In clear text** (tried): `sudo tcpdump -A -i lo port 8080` on gull shows `GET /latest HTTP/1.1` and the answer. The same on `eth0` port 80. Everybody on the way can read it: passwords too. That is why chapters 12 and 13 exist. Port 22: after the banner nothing readable.
- **A file** (tried): `-w` writes frames, not text, and says nothing; the file belongs to `tcpdump` and it writes when it stops; `-r` reads it back, with filters; `-c` or `Ctrl+C`. When the output of tcpdump goes into a pipe it holds lines back: `-l`.
- **Task.** `~/http.pcap` on gull holds one visit from desk to `http://gull/` from the SYN to the FIN, with the page in it, and nothing but port 80. Then two `<MachineAnswer>`s from the learner's own file: desk's port, and the number of packets from desk to gull. **Check** by reading the file with `tcpdump -nr` as root: a SYN from 10.20.0.3 to port 80, `HTTP/1.1 200`, a FIN, no other port. **Mistakes:** text redirected into the file with `>`; captured on `lo` or with a visit from gull itself; cut off after ten packets; everything captured (port 53 and ARP in it).
- **Ends on** what tcpdump can prove in an argument: whether a packet left, whether it arrived, and whether an answer came back. Capture on both sides, and the fault is between the last place where it was seen and the first where it was not.

## 11.5 Finding where a connection fails (`network-troubleshooting`, lab, 15 min)

- **`setup.sh`** (`# after: networking/ports-and-sockets`), once: tomas began to move the station to new addresses on Monday evening and stopped halfway. On gull: `gateway 10.20.0.254` in `/etc/network/interfaces`, `listen 10.20.0.20:80;` in the station's site, nginx stopped by it. On desk: `nameserver 10.20.0.254` in `/etc/resolv.conf`. His note is `/srv/team/new-addresses.txt` (owner tomas, group devs): router .254, gull .20, "from next week, after the router has been changed". The router is still at .1. All three were tried on 27 December 2026.
- **Opens on** three reports: "The page is down." "From desk I cannot reach gull at all." "gull cannot fetch anything from outside.test." One change or three faults? What would you try first?
- **The method, as a ladder**, each rung with one command and what its success rules out: link (`ip -br link`), address (`ip -br address`), neighbour (`ip neigh`, ping the router), route (`ip route get`, ping by address, traceroute), name (`getent hosts`, then `dig @server`), port (`nc -zv`, `ss -tln` on the other side), program (`curl -v`, its log). Two ways to use it: from the bottom up, or split it in the middle: `ping` by address answers for everything below. An interactive or an `<Order>` for the rungs; a table with symptom, layer, command to keep.
- **`curl -v` and `curl -w`** as a thermometer (tried): `%{time_namelookup} %{time_connect} %{time_starttransfer}` say in which phase the time went.
- **What each looks like here** (tried). Name: `curl: (6) Could not resolve host: gull`, `dig`: no servers could be reached, `ping 10.20.0.2` answers. Port: `curl: (7)`, `systemctl status nginx` failed, its journal: `bind() to 10.20.0.20:80 failed (99: Cannot assign requested address)` (tried: 11.3's was 98, this is 99, and the difference is the fault). Route: on gull `ping desk` answers, `ping outside.test` is silent, `ip neigh`: `10.20.0.254 dev eth0 INCOMPLETE`; `<RouteTable>` shows that the default route is taken and by whom.
- **Evidence before changes.** Write down what was found, change one thing, look again. Restarting everything destroys the evidence.
- **Two tasks:** from desk `curl http://gull/` works; from gull `curl http://outside.test/` works. Both in the configuration, so that they survive: the check says beforehand that it restarts `networking` on both machines and nginx on gull, does it, and asks again (allow 15 s). Then the learner decides what to do with tomas's note (nothing, or a comment): not checked. **Mistakes:** `ip route replace` by hand, gone after the restart; `10.20.0.2 gull` in desk's `/etc/hosts` instead of the name server; 10.20.0.20 added to gull with `ip address add`; the gateway corrected but `networking` not restarted.
- **A last case for the head**, without the machine: "It works from some places and not from others", "It works for small files and hangs for large ones" (MTU), "It fails every second time" (two addresses for one name, one dead). A question each or one for all.
- **`leaves.sh`**: none. The next chapters start from a network that works.

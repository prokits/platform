import { machine, guard, show, ROOT, join, writeFileSync, zstdCompressSync, constants } from "./lib.mjs";
const m = machine({ hdb: { buffer: new ArrayBuffer(512 << 20) } }); guard(m);
await m.waitFor(/learner@gull:~\$ /, 250000); console.log("prompt after", m.elapsed());
await m.run("stty cols 110 rows 40; export PAGER=cat SYSTEMD_PAGER= LANG=C.UTF-8 PS1='$ ' PS2=''");
await m.run("systemctl is-system-running --wait", 200000); console.log("up after", m.elapsed());
await m.run("sync; echo 3 | sudo tee /proc/sys/vm/drop_caches"); await new Promise((r) => setTimeout(r, 2000));
{ const s = Buffer.from(await m.vm.save_state()); writeFileSync(join(ROOT, "out/deb2.state"), s);
  const z = zstdCompressSync(s, { params: { [constants.ZSTD_c_compressionLevel]: 19 } }); writeFileSync(join(ROOT, "out/deb2.state.zst"), z); console.log("state MB", s.length / 1e6, "zstd", z.length / 1e6); }
await show(m, [
  "systemctl --failed --no-legend; free -m | sed -n 2p",
  "strace -c ls / 2>&1 | head -8", "strace -f -e trace=clone,execve,wait4 sh -c 'ls >/dev/null; true' 2>&1 | head -6",
  "sudo sfdisk -q /dev/sdb <<< $',200M\\n,200M\\n' && lsblk /dev/sdb",
  "sudo pvcreate -q /dev/sdb1 /dev/sdb2 && sudo vgcreate data /dev/sdb1 /dev/sdb2 && sudo lvcreate -L 120M -n logs data && sudo mkfs.ext4 -q /dev/data/logs && sudo mount /dev/data/logs /mnt && df -h /mnt | tail -1",
  "sudo lvextend -r -L +100M data/logs 2>&1 | tail -1; df -h /mnt | tail -1",
  "sudo umount /mnt; sudo vgremove -fq data; sudo pvremove -q /dev/sdb1 /dev/sdb2; sudo modprobe raid1; yes | sudo mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb1 /dev/sdb2 2>&1 | tail -1; cat /proc/mdstat | sed -n 2,3p",
  "sudo mdadm /dev/md0 --fail /dev/sdb2 2>&1; cat /proc/mdstat | sed -n 2,3p",
  "sudo unshare --fork --pid --mount-proc --uts --net sh -c 'hostname box; hostname; ps ax; ip -br link'",
  "stat -fc %T /sys/fs/cgroup; cat /sys/fs/cgroup/cgroup.controllers",
  "sudo systemd-run -q --wait -p MemoryMax=20M sh -c 'tail /dev/zero'; echo code $?; sudo journalctl -k -n 2 --no-pager | cut -c1-140",
  "sudo ip netns add a && sudo ip link add v0 type veth peer name v1 netns a && sudo ip addr add 10.9.0.1/24 dev v0 && sudo ip link set v0 up && sudo ip -n a addr add 10.9.0.2/24 dev v1 && sudo ip -n a link set v1 up && ping -c1 10.9.0.2 | sed -n 2p",
  "sudo nft add table inet f && sudo nft 'add chain inet f in { type filter hook input priority 0; }' && sudo nft add rule inet f in tcp dport 80 counter drop && curl -m 2 -s localhost; echo $?; sudo nft list ruleset; sudo nft flush ruleset",
  "sudo timeout 6 tcpdump -c 4 -nni lo port 80 2>/dev/null & sleep 2; curl -s localhost >/dev/null; wait",
  "openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout k.pem -out c.pem -days 9 -subj /CN=gull 2>/dev/null; openssl x509 -in c.pem -noout -subject",
  "printf 'int main(){return 7;}' > a.c && gcc a.c -o a && ./a; echo $?",
  "sudo setcap cap_net_bind_service=+ep a && getcap a", "vmstat 1 2 | tail -1; sudo iostat -d 2>/dev/null | sed -n 4p; perf --version",
  "sudo perf stat -e task-clock,page-faults ls 2>&1 | tail -8", "cat /sys/kernel/security/lsm; sudo aa-status 2>&1 | head -2", "sudo auditctl -s 2>&1 | head -2",
  "sudo sysctl -w vm.swappiness=10; lsmod | wc -l; sudo modprobe dummy && ip -br link | tail -2", "sudo mkfs.xfs -q -f /dev/sdb1 2>&1 | tail -1; sudo mkfs.btrfs -q -f /dev/sdb1 2>&1 | tail -2; ansible --version 2>&1 | head -1",
], 120000);
process.exit(0);

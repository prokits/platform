import { machine, guard, show, ROOT, join, readFileSync, zstdDecompressSync } from "./lib.mjs";
const raw = zstdDecompressSync(readFileSync(join(ROOT, "out/deb2.state.zst")));
const m = machine({ hdb: { buffer: new ArrayBuffer(512 << 20) }, initial_state: { buffer: raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) } }); guard(m);
await new Promise((r) => m.vm.add_listener("emulator-ready", r)); m.vm.serial0_send("\n"); await m.waitFor(/\$ /, 60000);
await show(m, [
  "date; sudo date -s @" + Math.floor(Date.now() / 1000) + " >/dev/null; date; systemctl is-system-running",
  "(sudo apt-get update 2>&1 | grep -c ^E; sudo apt-get install -y cowsay >/dev/null 2>&1; echo apt $?; dpkg -s cowsay | sed -n 2p)",
  "sudo setcap cap_net_raw+ep /usr/bin/ping; ping -c1 127.0.0.1 | sed -n 2p",
  "sudo mkfs.xfs -q -f /dev/sdb && sudo mount /dev/sdb /mnt && df -T /mnt | tail -1; sudo umount /mnt",
  "sudo mkfs.btrfs -q -f /dev/sdb && sudo mount /dev/sdb /mnt && sudo btrfs subvolume create /mnt/a && sudo btrfs subvolume snapshot /mnt/a /mnt/b; sudo umount /mnt",
  "sudo systemctl start auditd; sudo auditctl -w /etc/passwd -p wa -k who; sudo touch /etc/passwd; sudo ausearch -k who 2>/dev/null | grep -c type=SYSCALL",
  "printf 'profile t /usr/bin/head { /** rm, deny /etc/hostname r, }' | sudo apparmor_parser -r; head -1 /etc/hosts; head -1 /etc/hostname",
  "mkdir -p box/bin && cp /bin/busybox box/bin/ && for a in sh ls ps mount hostname; do ln -sf busybox box/bin/$a; done; mkdir -p box/proc; sudo unshare -fpmun chroot box /bin/sh -c 'mount -t proc proc /proc; hostname box; hostname; ps; ls /'",
  "unshare -r id -u",
  "printf '[Timer]\\nOnActiveSec=2\\nAccuracySec=1\\n[Install]\\nWantedBy=timers.target\\n' | sudo tee /etc/systemd/system/x.timer >/dev/null; printf '[Service]\\nExecStart=/bin/touch /tmp/fired\\n' | sudo tee /etc/systemd/system/x.service >/dev/null; sudo systemctl daemon-reload; sudo systemctl start x.timer; sleep 5; ls -l /tmp/fired",
  "sudo perf stat -e cycles,instructions true 2>&1 | grep -i 'cycles\\|instr'; ansible localhost -m ping 2>/dev/null | tail -4",
  "echo '/dev/sdb /mnt btrfs defaults 0 0' | sudo tee -a /etc/fstab; sync",
]);
const from = m.len(), t = Date.now(); m.vm.serial0_send("sudo reboot\n"); await m.waitFor(/learner@gull:~\$ /, 120000, from); console.log("reboot to prompt", Date.now() - t, "ms");
await show(m, ["findmnt /mnt | tail -1; uptime -p; dpkg -s cowsay | sed -n 2p"]); process.exit(0);

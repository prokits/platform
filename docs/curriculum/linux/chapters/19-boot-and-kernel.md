# Chapter 19: Boot, the kernel and devices

Briefs for the six items of `boot-and-kernel`. Read with [linux-item.md](../../../authoring/linux-item.md),
[linux-lab.md](../../../authoring/linux-lab.md), [facts.md](../facts.md) and the finished lessons of chapters 8 and 18. Titles, summaries and
minutes are in `content/linux-course.ts`.

**What the learner has.** Units, targets and `systemd-analyze` in passing (8.1), the journal with its list of boots (8.4), partitions and
`fstab` (10.x), a first restart (8.x, 10.3), system calls, `fork` and `exec` (6.x, 17.x), memory and the page cache (18.x), `sudoers.d` (5.6).
They have never seen the time before the login prompt.

**The thread.** A machine that does not start, and how to get back in. 19.1 follows a start and gives every stage its landmark. 19.2 loses
`sudo` and gets it back through the boot menu. 19.3 has a kernel that cannot find its disk. 19.4 and 19.5 turn to the running kernel: its
parts, its settings, and how it tells the rest of the system about a device. 19.6 is the article on the people who make it.

**The boot menu.** gull's disk has no boot loader: the page plays one. In the lessons of this chapter a restart stops at GRUB's menu, drawn
in the terminal, with GRUB's keys and GRUB's error messages. It reads the kernel and the initramfs from gull's own disk, and passes on the
edited line. Say so once, in 19.1, in one sentence; after that write about it as about any GRUB. What a learner does here is what they would
do on a machine of their own, key by key.

- `sudo reboot`, or **Restart gull** in the terminal's menu (three dots), which works without `sudo`. **Cut gull's power** is the other one.
- The menu waits 5 seconds. A key stops the countdown.
- `e` edits, arrows move, Ctrl+E goes to the end of a line, Ctrl+X or F10 boots, Esc leaves. On a phone the bar above the keyboard has the
  arrows, Esc and Ctrl+X.
- A start takes 30 to 50 seconds, with `(initramfs)` at the end of it about 30 seconds longer, because the script waits for the disk. Say so
  before each restart, and give the learner something to look at.
- A restart keeps the disk. **A reload of the page does not**: it brings back the machine of the chapter's beginning, with the home
  directory. Say it once in 19.2, where someone may think that a reload helps.
- While nobody in gull answers (at the menu, in a rescue shell), checks and interactives say that gull is not up. A learner who is stuck can
  take "Reset the machine".

**In labs:** a line `# restart` in `reference.sh`, `leaves.sh` or a mistake restarts gull in the middle. Trials that have to press keys at the
menu: `restore(name, { menu: true })` in `lab/harness.mjs`, then `m.engine.restart()`, `m.waitFor(/GNU GRUB/)` and `m.engine.send("e")`, as in
[the script at the end](#a-script-that-drives-the-menu).

Everything marked (tried) was tried on 27 December 2026 on `admin-start`. Print it again on the machine of this chapter (`internals-start`).

**The machine must bring** (for whoever builds `internals-start`): `backup_initramfs=yes` in `/etc/initramfs-tools/update-initramfs.conf` (it says `no` now); for
19.3 an initramfs made without the driver of the disk, in `/var/lib/course/initrd.nodisk` (building one takes 50 s, too long for a
`setup.sh`); the packages `grub2-common` and `grub-common` with `/etc/default/grub` and a `/boot/grub/grub.cfg` written by `update-grub`,
which the page's menu then reads. If that last part does not work out, 19.2 shows `/etc/default/grub` as a transcript.

---

## 19.1 How Linux boots (`boot-process`, lesson, 15 min)

- **Opens on** a server that somebody restarted a minute ago, and no prompt. Where in the start is it? Nobody can say who does not know the stages. At the end the learner has a table for that.
- **First the film** V13, `linux-boot`, 115 s. Then the same on gull: restart it, and see the menu.
- **Once without `quiet`.** At the menu `e`, take `quiet` out of the line that begins with `linux`, Ctrl+X (tried): some 300 lines run through. Afterwards read them at leisure: `sudo dmesg | less`. The learner finds five landmarks and says which stage each belongs to (a `<Sort>` or `<Order>` on real lines, all tried):

  | Line in `dmesg` | Seconds | What it tells |
  |---|---|---|
  | `Linux version 6.1.0-59-686 …` | 0.0 | GRUB has done its work, the kernel runs |
  | `Kernel command line: BOOT_IMAGE=/boot/vmlinuz-… root=UUID=84001a32-… ro …` | 0.05 | What GRUB told it |
  | `Memory: 210508K/245368K available (9399K kernel code, …)` | 0.1 | |
  | `Trying to unpack rootfs image as initramfs...` | 0.8 | A filesystem without a disk |
  | `Run /init as init process` | 4.7 | The first program. From here on user space |
  | `EXT4-fs (sda): mounted filesystem …` | 9 | The disk has been found and is `/` |
  | `systemd[1]: …` or the first line of the journal | 10.6 | |

- **Before the kernel.** Firmware: BIOS reads 512 bytes, the first sector (F-L65), and those 512 bytes can hardly do more than load the next piece. UEFI can read a FAT partition and starts a file from it: `/boot/efi/EFI/debian/grubx64.efi` (transcript of `lsblk` and `efibootmgr -v` from a PC, marked as such; it is not on gull). Both are a chain in which each link knows just enough to find the next. That is why there are so many.
- **GRUB** with its real configuration: `grep -A 12 menuentry /boot/grub/grub.cfg`. Written by `update-grub` from `/etc/default/grub`; never by hand. The history in two sentences, F-L65.
- **Why the initramfs?** The question before the answer, as a `<Quiz>`: the driver for the disk is a file, `/lib/modules/6.1.0-59-686/kernel/drivers/ata/ata_piix.ko`. Where does it lie? On the disk. F-L66. 19.3 opens the thing; here two sentences.
- **From process 1 to the prompt.** `exec`, no `fork` (6.x): the script `/init` becomes `systemd`, still number 1. `systemd-analyze` (tried): `Startup finished in 10.6s (kernel) + 17.4s (userspace)`. `systemd-analyze blame` is a list of who took long, and a bad answer to "what must I make faster?": things run side by side. `systemd-analyze critical-chain` is the right one (tried): `ssh.service`, `network.target`, `networking.service`, `ifupdown-pre.service +7.7s`, `systemd-udev-trigger.service +4.7s`. **`<BootTimeline>`** draws this start from gull's own times, with the chain in it. Predict: `apparmor.service` took 5 s; does the login come 5 s earlier without it? No, because it is not on the chain. That is the recorded start; the chain differs from one start to the next (tried: in another start of gull `apparmor.service` took 16.5 s and was on it), so say in the prediction which start it is about and let the learner find both kinds in their own. On gull `systemd-analyze blame`, `critical-chain` and `plot` take 6 to 11 s each: say so before the learner runs one.
- **Targets** instead of runlevels: `systemctl get-default`, `list-dependencies` (8.1 has shown the arrows). `graphical.target` on a server without a screen: it is reached all the same, because it is a name for a list. In a `<Reveal>`: runlevels 0 to 6 and what is left of them (`man runlevel`).
- **Earlier starts:** `journalctl --list-boots` (tried), `journalctl -b -1 -p err`. After a crash that is the first thing to read. A power cut leaves a list whose last lines are missing (tried: the journal of the boot before ends minutes too early, because the last seconds never reached the disk).
- **The table the lesson leads to**, as an exercise: six pictures of a stopped screen, and for each the stage and the next step. `Operating system not found` (firmware), `error: file '/boot/vmlinuz-…' not found.` and `grub>` (GRUB), silence after `Loading initial ramdisk ...` (kernel), `(initramfs)` (19.3), `You are in emergency mode` (a mount, 10.3), a login that nobody can use (19.2). An interactive in the item's folder, or a `<Sort>` with the real lines.
- **No task.** Two `<MachineAnswer>`s: seconds the kernel took this time (tolerance), and the unit that holds up the login longest.
- **Ends on** the thought that whoever stands at this menu can do anything. 19.2 does.

## 19.2 The kernel command line and rescue modes (`rescue-modes`, lab, 15 min)

- **`setup.sh`** runs `usermod -G dialout learner`, as root: the learner was to get access to the serial port, and somebody forgot `-a`. Once only (a mark), and not again when the work is done. The learner's shell keeps its old groups until the next login (5.x), but `sudo` looks them up anew each time.
- **Opens on** `sudo id` (tried): the right password, and `learner is not in the sudoers file.` `id learner`: `dialout`, no `sudo`. The journal has it word for word (tried, `journalctl -t usermod`, which the learner can still read only if they are in `adm`; otherwise show it after the repair): `delete 'learner' from group 'sudo'`. `-G` sets the list, `-aG` adds to it. The most common way to lose a machine, and it has no message.
- **Other ways to the same place,** a table with real messages (all tried): `chmod 666 /etc/sudoers`: `sudo: /etc/sudoers is world writable`; `chown -R` over `/etc`: `is owned by uid 1000, should be 0`; `chmod -R` over `/usr`: `sudo: /usr/bin/sudo must be owned by uid 0 and have the setuid bit set`. A syntax error in a file of `/etc/sudoers.d` prints itself at every `sudo` and does **not** lock out: this sudo (1.9.16) skips the line. `visudo` is still the way.
- **What does not help** (tried): root has no password (`passwd -S root`: `L`), so `su` fails; `systemctl reboot` as a user: `Access denied`; a reload of the page brings back the same machine. On a real server: the console of the provider, a screen and a keyboard, IPMI.
- **The kernel command line:** `cat /proc/cmdline`. A program gets arguments, and so does the kernel; what it does not know it hands on to process 1 (tried: `Unknown kernel command line parameters "…", will be passed to user space`). So three readers share one line: the kernel (`root=`, `ro`, `quiet`, `init=`, `panic=10`), the script in the initramfs (`break=`, `rootdelay=`), systemd (`systemd.unit=`), and modules (`dummy.numdummies=2`, tried). A figure or `<CommandParts>` that marks who reads what.
- **Four ways in**, a table with what each still starts (all tried):

  | On the line | What you get here |
  |---|---|
  | `systemd.unit=rescue.target` or `single` | `You are in rescue mode`, then `Cannot open access to console, the root account is locked.` Useless on Debian and Ubuntu as they are installed. With a password for root it asks for that |
  | `systemd.unit=emergency.target` | The same, with less started and `/` read-only |
  | `init=/bin/bash` | A root shell as process 1, no password. `/` is read-only, no other process |
  | `break=bottom` | The shell of the initramfs, the disk under `/root`; `chroot /root` |

  Predict the first one: who has read 5.1 knows that root is locked.
- **In the shell** (tried): `bash: cannot set terminal process group`, `root@(none):/#`. Why `(none)`? Nobody has set the name yet. `ps ax`: `/bin/bash` is number 1, the rest are threads of the kernel. `touch /root/x`: `Read-only file system`, because of `ro`. `mount -o remount,rw /`. **A message that leads astray** (tried): `usermod -aG sudo learner` says `cannot lock /etc/passwd; try again later.`, and means the read-only disk. Trying again later does not help. `mount -o remount,rw /`, then it works; `id learner`. `systemctl` says `System has not been booted with systemd as init system (PID 1). Can't operate.`
- **How to leave.** `exit`? Predict (tried): `Kernel panic - not syncing: Attempted to kill init!` with a page of addresses; read its first line and laugh about the rest. `exec /sbin/init` goes on with the start as if nothing had been. `reboot -f` restarts at once. **And before a power cut `sync`** (tried with a file that was removed): repair, cut the power one second later, start again: the repair is gone. The journal of ext4 (10.4) kept the filesystem whole, not your last second.
- **What this means for security.** No password was asked. Who can reach the screen or the provider's console has the machine: a password in GRUB (`password_pbkdf2`), a locked room, and in the end only an encrypted disk (10.6's sentence on `cryptsetup`). And the other way round: this is how one gets back into a machine whose password nobody knows any more, `passwd` included.
- **For good:** `/etc/default/grub`, `GRUB_CMDLINE_LINUX_DEFAULT`, `sudo update-grub`, look at the menu. Example with a use: `panic=10`, so that a server far away starts again by itself.
- **Task.** gull is up as always, and `sudo` works for `learner`. **Check:** `sudo -l -U learner` has `(ALL : ALL) ALL`; `learner` is in `sudo` and still in `dialout`; `/proc/1/comm` is systemd and `multi-user.target` active; `/proc/cmdline` without `init=`, `single`, `systemd.unit=` or `break=` (after `exec /sbin/init` it still has `init=/bin/bash`: a note, "restart once more, so that you know it starts by itself"); root still locked, or a note that it is open now. `reference.sh` runs as root through the agent and needs no menu. **Mistakes:** `-G sudo` without `-a`, so `dialout` is gone; a rule `NOPASSWD: ALL` in `sudoers.d` in place of the group (decide and say why); a password for root and nothing else; `learner` with user number 0.
- **Own machine:** hold Shift or Esc at the start until GRUB shows, look, do not change anything. On Fedora and RHEL callout: `rd.break`, `chroot /sysroot`, and `touch /.autorelabel` because of SELinux (20.4).
- **Ends on** a line in the output that nobody has looked at yet: `Loading initial ramdisk ...`

## 19.3 Inside the initramfs (`initramfs`, lab, 13 min)

- **`setup.sh`**: `/boot/initrd.img-6.1.0-59-686` becomes the one from `/var/lib/course/initrd.nodisk`, the good one is beside it as `.bak`, as `backup_initramfs=yes` leaves it; in `/etc/initramfs-tools/modules` the line `ata_piix` is gone. The story: tomas tidied up the list yesterday and ran `update-initramfs`; nothing happened, because nobody restarted gull. Then `sync`. **Nothing breaks until the learner restarts**, and the lesson says so before they do: read first.
- **Opens on** `ls -lh /boot` (tried): kernel 5.5 MB, initramfs 16 MB, three times as large. And two of them, with different sizes. What is in there?
- **Look:** `lsinitramfs /boot/initrd.img-… | less` (tried: 2 to 4 s, 532 names): `bin/busybox`, `init`, `scripts/local`, `usr/lib/modules/…`, 49 modules of the 4,136 that lie in `/lib/modules` (188 MB). `MODULES=list` in `initramfs.conf` and a list of seven; most machines have `MODULES=most`. A small Linux in which everything that is needed to find `/` has a place, and nothing else.
- **Read:** `unmkinitramfs FILE ~/i` (tried: 9 s, 46 MB; remove it afterwards, the disk is small), `less ~/i/init`: a shell script of 342 lines, and the learner can read shell scripts. Give it as a figure with five places marked: `mount … sysfs`, `proc`; the loop over `/proc/cmdline`; `. /scripts/${BOOT}` and `mountroot`; `init-bottom`; the last command, `exec run-init ${rootmnt} ${init}`, and under it `echo "Something went badly wrong in the initramfs."`, which is only reached if `exec` failed (17.x). This is the film's middle part as text, and every line of it is a file on their disk.
- **Then restart** (tried, about 60 s): `Gave up waiting for root file system device.  Common problems:`, `ALERT!  UUID=84001a32-… does not exist.  Dropping to a shell!`, `(initramfs)`. A real shell, `busybox`. Find out what is missing (tried): `ls /dev/sd*` nothing, `cat /proc/partitions` empty, `modprobe ata_piix`: `module ata_piix not found in modules.dep`, `find /lib/modules -name '*ata*'`. The kernel is well, the disk is well, and between them a file of 40 kB is missing.
- **Back in:** `reboot -f` (tried), `e`, and in the line `initrd` the name with `.bak` (tried with another name). gull starts. This is what a second initramfs, or a second kernel in the menu, is for. Never remove the old one before the new one has started once (9.3 has said it about kernels).
- **Why the long number and not `/dev/sda`?** In a `<Reveal>`, and it is a true story of this course (tried): with `root=/dev/sda` on the line, one start in about fifty ended at this same `(initramfs)`, with a good initramfs. The kernel asks its disks side by side, and now and then the second one answered first: `sd 0:0:1:0: [sda] 2097152 512-byte logical blocks: (1.07 GB/1.00 GiB)`, `sd 0:0:0:0: [sdb] 4096000 512-byte logical blocks: (2.10 GB/1.95 GiB)`. The root disk was `sdb` that day. The film of 19.1 has the short form, for want of room. 10.2 said it, `fstab` uses it (10.3), and the boot line needs it as well.
- **What is different?** `diff <(lsinitramfs A) <(lsinitramfs B)`: one line. Where does it come from? `/etc/initramfs-tools/modules`.
- **Repair and prove:** the line again, `sudo update-initramfs -u` (tried: 40 to 60 s; `W: No zstd in /usr/bin:/sbin:/bin, using gzip` is harmless), **`lsinitramfs … | grep ata_piix` before the restart**. That is the habit to take home: look before you restart.
- **A change of your own**, in a `<Reveal>` or as a second task if it fits (tried): a script in `/etc/initramfs-tools/scripts/init-bottom/` with the `prereqs` lines, that writes `echo "root mounted at $(cut -d ' ' -f 1 /proc/uptime) s" > /run/station-initramfs`; `/run` is carried over, so the line is there after the start (tried: `18.62 s`). Or `init-premount`: `Hello from the initramfs, PID 1 is init` between the kernel's lines (tried).
- **Under it all:** the format. An archive like `tar`, `cpio`, and gzip around it; the kernel can unpack it by itself, because otherwise it would need a program for that. Name and history: F-L66, `initrd` for what has not been a disk for twenty years.
- **Task.** gull starts by itself again. **Check:** `/boot/initrd.img-6.1.0-59-686` has `ata_piix.ko` in it; the list has the line, so that the next update keeps it; the running start used an initramfs that has the driver and no edited line (`/proc/cmdline` does not tell about `initrd`; so: the boot is younger than the file, `stat` against `btime` in `/proc/stat`); `reference.sh` ends with `# restart`. **Mistakes:** `.bak` copied over the broken one and the list not touched (gull starts, and the next update of the kernel breaks it again: the message says that); list repaired and not rebuilt; rebuilt and not restarted; `MODULES=most` (right, and allowed, if there is room: 60 MB and more; find out whether it fits).
- **Ends on** a question: this small Linux loaded a driver by name. Who does that afterwards, for the network card?

## 19.4 Kernel modules, sysctl and dmesg (`modules-sysctl-dmesg`, lab, 14 min)

- **Opens on** three questions about a machine that somebody else set up: what is in this kernel, how is it set, and what has it said? One tool each.
- **`dmesg`** (tried): 465 lines. A ring of fixed size: old lines fall out, the journal keeps them (`journalctl -k`). `-T` for clock times (computed, may be off after sleep), `--level=err,warn`, `-x`, `-w`. Levels 0 to 7 as in 8.4: `echo '<3>station: disk smells' | sudo tee /dev/kmsg`, then `dmesg -x | tail -n 1`: `user :err : station: disk smells` (tried). As learner: `Operation not permitted`, `kernel.dmesg_restrict = 1`. Why should a user not read it? Addresses in memory help an attacker. That leads to the settings.
- **Which lines matter?** gull's own (tried), as an exercise in reading: `smpboot: weird, boot CPU (#0) not listed by the BIOS`, `*ERROR* less than 4 MB video memory, ignoring device`, `bochs-drm: probe of 0000:00:12.0 failed with error -12`. -12 is `ENOMEM` (17.1): the driver for the screen gives up, on a server without a screen. Not every ERROR is your problem. What is: `I/O error`, `EXT4-fs error`, `Out of memory`, `segfault`, `link down`.
- **Modules.** `lsmod | head` (tried, 71 of them): size, how many use it, and who. `/lib/modules/6.1.0-59-686`: 4,136 files. In the kernel itself (`=y` in `/boot/config-…`) or as a file (`=m`): count both with `grep -c`. `modinfo loop`: filename, `alias`, `depends`, `parm`, `vermagic`, a signature.
- **Who loads them?** Not you, as a rule. The kernel reports a device with a name like `pci:v00001AF4d00001041sv…` (tried: `cat /sys/bus/pci/devices/*/modalias`), `modules.alias` says which file fits such a name: `modprobe -R 'pci:v00001AF4d00001041sv00001AF4sd00000001bc00sc02i00'`. That answers 19.3's last question, and 19.5 shows who asks. A driver is a table of numbers and the code for them.
- **By hand:** `sudo modprobe -v dummy` (tried): `insmod /lib/modules/…/dummy.ko numdummies=0`. A network card without hardware; `ip link` shows none. **Who says 0?** The learner finds it: `grep -rn dummy /usr/lib/modprobe.d` (tried): `systemd.conf:20:options dummy numdummies=0`. `sudo modprobe -r dummy; sudo modprobe dummy numdummies=1`. `/sys/module/loop/parameters/max_loop`. `rmmod ext4`: `Module ext4 is in use` (tried). `depends` and `modprobe -r` against `rmmod`.
- **Not at all:** `blacklist` stops loading by alias, `install NAME /bin/false` stops it altogether; `modprobe.blacklist=bochs` on the kernel's line (tried: the ERROR line about the screen is gone). When does one do that? A driver with a hole and no use here: `dccp`, `usb-storage` in a locked room.
- **Trust.** A module is kernel code: no gate in between (17.1). Signatures, `/proc/sys/kernel/tainted` (tried: 0), `modules_disabled` (one way, until the next start), and why 8.5's `ProtectKernelModules=` exists.
- **`sysctl`.** 981 settings (tried), and each is a file: `vm.swappiness` is `/proc/sys/vm/swappiness`. Read, `sysctl -w`, and gone after the restart. For good: a file in `/etc/sysctl.d/`, `sudo sysctl --system` prints which files it read in which order (tried). The learner knows some from before: `vm.overcommit_memory` (18.3), `net.ipv4.ip_forward`, `net.core.somaxconn`, `vm.dirty_expire_centisecs` (10.4). A wrong key and a wrong value (tried): `cannot stat /proc/sys/nosuch/key`, `Invalid argument`. Do not copy lists of "best settings" from the web: change one, measure, write down why (22.x).
- **Task.** Pat wants a test address that is there after every start: the module `dummy` is loaded at boot with one card, `dummy0`; and `vm.swappiness` is 10, in force and for good. **Check:** `dummy0` exists; `/etc/modules-load.d/*.conf` names it; the parameter comes from `/etc/modprobe.d/` (predict: does a file in `/etc` win over the one in `/usr/lib` with another name? Both lines are given to `insmod`, the later one counts; the clean way is a file `/etc/modprobe.d/systemd.conf`? No: try what is right and say it); sysctl value and file agree, and no later file overrides it. Without a restart, or with one: both must pass. **Mistakes:** `modprobe` by hand only; `sysctl -w` only; the value in `/etc/sysctl.conf`, which Debian 13 no longer has (tried) nor reads at the start (try it); options in `modules-load.d`; a file without `.conf`.
- **`man`:** `modprobe.d`, `modules-load.d`, `sysctl.d`, `proc_sys_vm`.

## 19.5 Devices and udev (`udev`, lab, 14 min)

- **Opens on** the line `sensor_device = /dev/ttyS1` in `station.conf`. Next month a second adapter gets plugged in, and `ttyS1` may be another device then. 10.2 has shown the same with disks, and what helps there: names in `/dev/disk/by-id`. Who makes those?
- **Three places, one device** (tried): `/dev/ttyS1` (`c`, 4, 65: a door, number of the driver, number of the device), `/sys/class/tty/ttyS1` (its data), `udevadm info /dev/ttyS1` (what udev knows). `mknod` makes a door with the same numbers anywhere (tried: `mknod /tmp/myzero c 1 5`), except that `nodev` on `/tmp` forbids going through it (tried: `Permission denied`, even for root). The nodes themselves come from the kernel (`devtmpfs`); **udev gives them names, owners and modes**, and tells systemd.
- **A device appears, for real.** `sudo modprobe scsi_debug dev_size_mb=8` (tried): the kernel's own test driver, a disk made of memory, as if somebody had plugged one in: `sdc`, 8 MB, vendor `Linux`, model `scsi_debug`, with a serial number. In a second terminal, or before it in the background: `udevadm monitor`. First `KERNEL[…] add …/block/sdc`, then `UDEV […] add …`: the kernel reports, udev applies its rules and reports again. Pull it out and put it back (tried): `echo 1 | sudo tee /sys/block/sdc/device/delete`, and `echo '- - -' | sudo tee /sys/class/scsi_host/host2/scan`. `setup.sh` gives two small scripts, `plug` and `unplug`, readable, that find the right host.
- **A rule** has two halves: conditions with `==`, and what to do with `=` and `+=`. One line for one device. `<CommandParts>` on:

  ```
  SUBSYSTEM=="tty", KERNEL=="ttyS1", SYMLINK+="station-sensor", GROUP="dialout", MODE="0660"
  ```

  Where the conditions come from: `udevadm info -a /dev/ttyS1` (tried), the device and its parents. For a USB adapter one takes `ATTRS{serial}`, never the name `ttyUSB0`: that name is the problem. Honest: gull's sensor has nothing but its port, so the rule matches the port here.
- **Three commands** after writing it (tried): `udevadm verify FILE`, `sudo udevadm control --reload`, `sudo udevadm trigger /dev/ttyS1`. Before `trigger` there is no link: rules run when something happens. `udevadm test` shows which line did what. Quiz with the link that is not there.
- **The classic mistake** (tried, and worth the lesson): a rule for the pluggable disk that begins with `ACTION=="add"`. The link `/dev/travel` appears and is gone half a second later. Why? `udevadm monitor` says it: after `add` comes `change`, udev works out the links again, and this time the rule does not match. `ACTION!="remove"` is right. The learner sees it fail, reads the events, mends it.
- **A program that starts when a disk is plugged in** (tried): not `RUN+=`, which udev kills when it takes long, but `TAG+="systemd", ENV{SYSTEMD_WANTS}+="travel-copy.service"`. Label `travel` on the disk (`mkfs.ext4 -L travel /dev/sdc`), rule on `ENV{ID_FS_LABEL}`, a unit of three lines, unplug, plug: `Starting travel-copy.service - Copy the readings to the disk that was plugged in...`. 8 MB: the daily files of December do not fit (tried: `No space left on device`), so copy only today's.
- **The rules that were there all the time:** `/usr/lib/udev/rules.d`, 60-persistent-storage makes `by-id`; `/etc/udev/rules.d` with the same name replaces one. Network names: `eth0` here because of `net.ifnames=0` on the kernel's line, `enp0s10` otherwise (11.1 has said it).
- **History**, F-L67, two sentences: a directory with a file for everything one might ever own; the kernel's own attempt; then the rules in user space.
- **Task.** `/dev/station-sensor` through a rule in `/etc/udev/rules.d/`, and the collector uses it. **Check:** the link points at `ttyS1`; it is udev's (`udevadm info -q symlink`), not made with `ln`; it comes back after `udevadm trigger` with the link removed (the check may do that: say so); `station.conf` names it; `station-collect` holds the device open (`/proc/PID/fd`) and wrote a reading in the last 20 seconds. **Mistakes:** `ln -s`; rule in `/usr/lib`; `NAME=` for a tty (does nothing; the journal says so); `ACTION=="add"`; configuration changed, service not restarted; `=` in place of `==` in a condition (`verify` finds some of these: try which).
- **Leaves** nothing that later chapters need. 20.x keeps `station.conf` as it finds it.

## 19.6 How the kernel is made (`kernel-development`, article, 15 min)

An article: no machine, `<Article>` with chapters, as 2.x, 9.4 and 14.1. Before writing, research and add facts with sources; what is there: F-L13, F-L21, F-L25, F-L39, F-C01, F-C09, F-C15.

- **Opens on** one real change and its way into the kernel, from a mail to a release: a small one with a story, its discussion on lore.kernel.org, `Signed-off-by` lines, the maintainers' trees, the merge, the stable release, and the Debian package that brought it to gull (`apt changelog linux-image-…` or the changelog in `/usr/share/doc`). Follow that one patch through the whole article.
- **Numbers, all with a source:** commits and people per release, how many are paid for it, size of the source and which part of it is drivers. A chart of our own from one table.
- **Nine weeks:** two of merging, seven of repairing, F-L39, F-C09. A figure of the calendar of 2026.
- **Who decides:** Torvalds, some hundred maintainers, `MAINTAINERS`, trust instead of votes. "We do not break user space" in Torvalds's own words (a mail with a source; the tone of it and the code of conduct of 2018 belong to the story).
- **Git** was made for this, in April 2005 (F-L13).
- **Stable and long-term** kernels, who looks after them, why gull's 6.1 is four years old and up to date at the same time.
- **Rust** since 6.1, as far as sources go to 2026.
- **Build one yourself** (own machine, optional): `apt source`, `make localmodconfig`, `make -j`, `make bindeb-pkg`; how long on a laptop. Not on gull.
- A question or two in between (`<Quiz>`), sources at the end.

---

## A script that drives the menu

```js
import { restore } from "../lab/harness.mjs";
const m = await restore("internals-start", { menu: true });
const from = m.screen().length;
await m.engine.restart(); // restart(true) cuts the power
await m.waitFor(/GNU GRUB/, 90_000, from);
m.engine.send("e");
for (let i = 0; i < 7; i++) m.engine.send("\x1b[B"); // down to the line `linux`
m.engine.send("\x05 init=/bin/bash\x18"); // end of the line, the word, boot
await m.waitFor(/root@\(none\):\/# $/, 90_000, from);
```

Without the agent (in the rescue shell, at the menu) `m.ask` waits until gull is up again; type with `m.engine.send` instead.

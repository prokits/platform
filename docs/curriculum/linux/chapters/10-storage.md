# Chapter 10: Disks, filesystems, LVM and RAID

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Briefs for the seven items of `storage`, and for the interactive that four of them share. Read with
[linux-item.md](../../../authoring/linux-item.md), [linux-lab.md](../../../authoring/linux-lab.md), [facts.md](../facts.md) and the
finished lessons of chapter 8. Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Inodes, links and what `rm` does (3.x), descriptors and `/proc/PID/fd` (4.2, 7.6), scripts, traps and `flock`
(7.x), services, timers and the journal (8.x). 8.4 found that the backups have been empty since 26 December because the disk was full,
and deleted a forgotten test file. That was first aid.

**The thread.** Where the station's data lies. 10.1 ends the full disk for good and finds that the backup job was the dangerous part;
10.2 and 10.3 take a second disk into use and move the old readings there; 10.4 opens a filesystem and mends two broken ones; 10.5 asks
what other filesystems do better; 10.6 makes the archive grow without moving it; 10.7 keeps it alive when a disk dies, and says what
none of this replaces: a backup (chapter 15).

**The machine.** gull, 5 January 2027. `/dev/sda` is the 2 GB root disk, without a partition table. `/dev/sdb` is 1 GB and empty. A
reload of the page empties it again, a `sudo reboot` does not. There is no third disk, so the two halves of the mirror in 10.7 are
partitions of the same disk: 10.7 says so, and that nobody would do it on a real server.

**The second disk's layout**, built up over the chapter: `sdb1` 128 MB (10.3), `sdb2` 384 MB (10.5, then 10.6; XFS refuses less than
300 MB), `sdb3` and `sdb4` 64 MB each (10.7). Partition names `archive`, `pool`, `left`, `right`.

**Lessons build on each other** (linux-lab.md, section 3):

| Item | `# after:` | Leaves (`leaves.sh`) |
|---|---|---|
| 10.1 | writing-a-service, the-journal | At most seven good backups, a backup job that keeps it so |
| 10.2 | writing-a-service, the-journal | nothing |
| 10.3 | writing-a-service, the-journal, timers-and-cron, disk-space | `sdb1`, ext4, at `/srv/archive` through `/etc/fstab`; the monthly archives there, links in their old place |
| 10.4 | writing-a-service, the-journal | nothing |
| 10.5 | as 10.3, and filesystems-and-mounts | nothing |
| 10.6 | as 10.5 | Volume group `data` of `sdb2` and `sdb1`, volume `archive` at `/srv/archive` |
| 10.7 | as 10.5 | nothing |

An item that needs `sdb2`, or `sdb3` and `sdb4`, makes them in the lesson; its `setup.sh` changes nothing that is there. A learner may
have done the lessons before it in the same session: whatever 10.5 left on `sdb2` (Btrfs, mounted) is in the way in 10.6, and the
lesson says how to clear it. `leaves.sh` of 10.3 must accept an `/srv/archive` that is on LVM already.

**Adding a partition to a disk in use** (tried): `echo 'size=384M, name=pool' | sudo sfdisk --append /dev/sdb` refuses while `sdb1` is
mounted ("This disk is currently in use"). With `--no-reread --force` it writes the table and says that the kernel could not read it
again; `sudo partx -u /dev/sdb` tells the kernel. No restart, and `sdb1` stays mounted.

**In checks and interactives:** set `LVM_SUPPRESS_FD_WARNINGS=1`, or every LVM command prints three lines about descriptors that the
agent has open. The learner's own shell does not see them.

Tried on the later machine on 27 December 2026 and true there: everything marked (tried). Print it again for the lesson.

---

## 10.1 Disk space: df, du and a full disk (`disk-space`, lab, 15 min)

- **`setup.sh`** makes the disk full again, in a way 8.4 has not shown: a service `sensor-debug`, "Sensor debug log (tomas)", that has a log of 180 MB open, `/var/log/sensor-debug.log`, which somebody has deleted (tried, with `systemd-run --unit=sensor-debug`, `exec 3>`, `fallocate -l 180M`, `rm`, `sleep infinity`). Only once: a mark in `/var/lib/course`, so that it does not come back when the lesson is opened again after the work is done.
- **Opens on** two tools that contradict each other (tried): `df -h /` says 45 MB free, 98 % used, 1.9 GB in use. `sudo du -xsh /` finds 1.7 GB. Who is wrong? Neither. Let the learner guess before the reason.
- **How `df` knows and how `du` counts:** `df` asks the filesystem for its counters, `du` walks through the names and adds up. What has no name, `du` cannot find. 3.x has said that a file lives as long as it has a name **or** somebody has it open. `sudo lsof +L1` (tried; there are others in the list, look at SIZE): `sleep`, 188743680, `(deleted)`. The unit it belongs to: `systemctl status PID`. Stop the service and the space is back in the same second. For one that must not stop: `: > /proc/PID/fd/3` empties it (tried). For a log of your own: `logrotate` sends `HUP` or uses `copytruncate` for exactly this reason.
- **Where the rest is.** `sudo du -xh --max-depth=1 / | sort -h`, and down from there: `/var/backups/station`, 270 MB (tried). `-x` stays on one filesystem. `find / -xdev -size +15M` for the single large files. `ncdu` waits in the package source; mention, no need to install it.
- **Three more ways to be full**, briefly, each with its proof (tried): no inodes left (`mount -t tmpfs -o size=10M,nr_inodes=20 tmpfs /mnt`, twenty files: `No space left on device`, `df -h` says 0 % and `df -i` 100 %); the reserve for root (`tune2fs -l`: 5120 blocks here), which is why `df` shows less than size minus used; sparse files (`truncate -s 10G`: `ls` 10G, `du` 0).
- **The dangerous part: which backups may go?** Fifteen good ones and eleven empty ones. "Keep the seven newest", by name or date, keeps seven empty files and deletes every backup there is. This is the heart of the lesson: a quiz with that line in it (`ls -t | tail -n +8 | xargs rm`), and the learner says what is left afterwards. Order of work: first a good backup from today, then delete.
- **The job itself** (`cat /usr/local/sbin/station-backup`): an uncompressed copy beside the compressed one, needs the space twice; it writes to the final name, so a failed run leaves an empty file with a good name; it does not look at the result; it never deletes. With 7.5's tools: write to a temporary name, `tar -czf`, look at the status (tar's 1 is "a file changed as I read it", 2 is an error), `gzip -t`, `mv`, and only then delete the oldest. A working version of 12 lines was tried: 9 seconds, 367 MB free, 81 %. Give the learner the parts, not the whole; they change the script with `sudoedit`.
- **Task.** At least 300 MB free, at most seven backups, all good, today's among them; the job keeps it so. **Check**, announced: state first (nobody holds a deleted file over 10 MB; every backup passes `gzip -t`); then it runs the job once (about 10 s) and looks again: today's backup holds today's readings, at most seven, disk under 90 %. Then once more with a full disk: in a mount namespace of its own with small tmpfs filesystems over `/var/tmp` and `/var/backups`, eight little backups in it, and the job cannot write its archive (tried, `unshare -m`): it must end with an error or at least leave the old ones alone. Guard against the old script's `sleep 300`: `timeout`. **Mistakes:** the seven newest by date (all good ones gone); prunes before it writes; writes to the final name, so a failed run leaves an empty one; deletes even if `tar` failed; the held file still there; backups deleted, job unchanged.
- **`leaves.sh`**: such a job, seven good backups, `sensor-debug` stopped. Takes about 10 s if there is no backup from today; say so in a comment.
- **Ends on** the thought that all of this lies on the disk it is meant to protect. gull has a second one that nobody uses.

## 10.2 Block devices and partitions (`block-devices`, lesson, 14 min)

No task; two or three `<MachineAnswer>`s. **Picture:** P22 of media.md, a laptop hard drive, opened (Evan-Amos, CC BY-SA 3.0), beside the paragraph on what a block is. It is stored as `/media/linux/storage/block-devices/laptop-hard-drive.webp` (1280 px wide, white background: look at it in the dark theme).

- **Opens on** `lsblk` (tried): `sda` 2G `/`, `sdb` 1G, nothing. A disk that has been in the machine all the time. `<DiskMap>`.
- **A block device is a file of numbered blocks.** `ls -l /dev/sdb`: `b`, 8, 16: major is the driver, minor which one (tried: `/proc/devices`, 8 `sd`). `sudo head -c 512 /dev/sda | xxd`; group `disk` can read every file on the machine this way, whatever its mode (5.x). Sizes in sectors: `/sys/block/sdb/size` 2097152 times 512.
- **Names.** `sda`, `nvme0n1p2`, `vda`, `mmcblk0`, `loop0`: a table with where one meets them. The letters are given out in the order in which the disks answer, and that may differ at the next start. `/dev/disk/by-id`, `by-uuid`, `by-path` are links that `udev` makes (tried). Which one names the socket, which the device, which the filesystem? 10.7 will show a device that comes back from a restart under another name (tried): `md0` becomes `md127`.
- **Partition tables, on an image file,** so that nothing can break (tried): `truncate -s 64M disk.img`, `sfdisk` with a script of three lines, `losetup -fP --show`, `lsblk`: `loop0p1`, `loop0p2`.
- **Read one with `xxd`** (tried): sector 0 with `55aa` at its end and one entry of type `ee`: a table for old programs that says "all taken". Sector 1: `EFI PART`. Sector 2: the first entry, its type, its own GUID, first and last sector as 8 bytes, the name `o.n.e` in two-byte characters. A small interactive in the item's folder that marks these fields in the bytes of the learner's own image. This is the core: a partition is two numbers in a list.
- **Why GPT.** MBR has room for four entries and counts with 32 bits (F-A62). A file of 3 TB costs nothing, being sparse (tried): `truncate -s 3T`; `sfdisk` with `label: dos` says that it cannot go over 2 TiB and makes the second partition end at sector 4294967294; with `label: gpt` it is 2 TiB. Predict it. The file takes 40 kB.
- **Break it** (tried): zeros over the first 34 sectors of the image. `fdisk -l` finds no partitions; `sgdisk -p` says "invalid main GPT header, but valid backup", and `gdisk` (`r`, `b`, `c`, `w`) writes the first table again from the copy at the end of the disk. The data between them was never touched: losing the table is not losing the files.
- **Alignment and 4096:** partitions begin at sector 2048, 1 MiB. One sentence on why (sectors of 4096 bytes behind a disk that says 512).
- **SSDs in a `<Reveal>`:** no heads, erase blocks, `fstrim.service` is there on Debian and no timer starts it here (tried: `systemctl list-timers`), `rotational` says 1 here because an emulated disk does not say better. Honest: `lsblk -t` believes what the disk tells it.
- **Ends on** the disk still empty: a table is not a filesystem. 10.3.

## 10.3 Filesystems, mounts and fstab (`filesystems-and-mounts`, lab, 15 min)

- **Opens on** `/dev/sdb` with 1 GB, and 18 MB of monthly archives beside the live readings that only take up room there. `<DiskMap>` before and after.
- **Three steps, and what each does:** `sfdisk` or `cfdisk` (the lesson shows one, names the other): GPT, 128 MB, name `archive`. `mkfs.ext4 -L archive /dev/sdb1` (0.4 s, tried). `mount`. After each, `lsblk -f`.
- **What a mount covers** (tried): `ls -ld /srv/archive` before: 4096, root; after: 1024, another directory. The owner that counts is the one in the filesystem: `chown station:station` **after** mounting. What was in the directory before is not gone, only covered. Show it with one file.
- **`/etc/fstab`,** field by field with `<CommandParts>`. UUID, because of 10.2. `nofail`. `systemctl daemon-reload` (8.1 has shown the unit written from it), `findmnt --verify` (tried: "Success, no errors or warnings detected"), `mount /srv/archive` with only the name: that is the test.
- **What happens without `nofail`** when the disk is missing (tried, a real start of this machine; put it in as a transcript, with a warning not to do it here, for nobody could get out of it): 90 seconds of waiting, `Timed out waiting for device`, `Dependency failed for local-fs.target`, `You are in emergency mode`, `Cannot open access to console, the root account is locked.` A server in another town. With `nofail` it starts as always, without the archive. Then `findmnt --verify` before the restart: `[E] unreachable on boot required source`. One command against a night's work.
- **Moving live data.** Copy, compare, and only then replace: `cp -a`, `sha256sum` or `cmp`, links in the old place (tried): `station-collect --archive` appends through the link. The station has no setting for it (`station-collect(8)`: `data_dir` only), so links it is. Also a link for `2027-01.csv.gz`, which does not exist yet (tried: the program makes the file through it).
- **What the backup makes of links.** `tar` stores a link as a link. After the move, tonight's backup would hold their names and no archive (try it: `tar -tvzf`, lines that begin with `l`). So the job of 10.1 needs `/srv/archive` in its list of paths as well. A question first: what is in tomorrow's backup? It belongs into the task and the check, and `leaves.sh` adds it to the job if the job does not have it.
- **And if the disk is not there?** As root, the archive job would write into the empty directory under the mount point and delete the daily file: the data lies hidden once the disk is back (tried). As `station` it fails, because the directory below belongs to root: `cannot create 2026-12.csv.gz: Permission denied`, and the daily file stays (tried). Better still is a line in the unit: `RequiresMountsFor=/srv/archive` in a drop-in for `station-archive.service`; then starting the job mounts the disk first (tried), and without the disk it does not start.
- **`umount: target is busy`:** `fuser -vm` or `lsof +f --` says who (tried: a shell standing in it, `..c..`). Options worth knowing, as a table: `ro`, `noexec`, `nosuid`, `noatime`; `remount`; `--bind` (tried, chapter 21 uses it).
- **Task.** As in the table of leaves. **Check:** `findmnt` (source is a partition or a volume on `sdb`, ext4), the `fstab` line with a `UUID=` and `nofail`, `findmnt --verify` without errors, systemd knows it (`systemctl show srv-archive.mount`), it unmounts and comes back with `mount /srv/archive`; each archive reachable under its old name, content the same as it was (setup keeps the checksums in `/var/lib/course`; December's may have grown), `station` can write there; the archive service succeeds. **Mistakes:** `/dev/sdb1` in `fstab`; no `nofail`; mounted by hand and no line; archives moved, no links; links and root-owned files; copied and nothing removed; mount point `chown`ed before mounting.
- **`leaves.sh`**: with the drop-in.

## 10.4 Inside ext4: inodes, extents and the journal (`ext4-internals`, lab, 15 min)

Everything on image files of 32 MB in `/var/tmp`. Root is needed only to mount them.

- **`setup.sh`** writes `/var/tmp/card.img`, the image of a memory card from the station's first year: it holds one day of readings that exists nowhere else (`2025-11-30.csv`), and it is damaged twice: the first superblock is overwritten, and the root directory's inode is empty (`debugfs -w -R "clri <2>"`). Beside it `card.sha256` with the checksum of the file.
- **Opens on** the card: `mount: wrong fs type, bad option, bad superblock` (tried). To mend it, know how it is built. So first a healthy one of one's own.
- **The parts** (tried): `dumpe2fs`: magic number `0xEF53`, block size 1024, 8192 inodes, groups of 8192 blocks; group 0: superblock, descriptors, two bitmaps, table of inodes, data. Backup superblock in group 1 at 8193. An interactive in the item's folder that draws the groups of a real image from `dumpe2fs`, or `<InodeView>` where it fits. Here is the reason for `df -i`: the number of inodes is fixed by `mkfs`.
- **An inode** (tried): `debugfs -R 'stat <13>'`: mode, owner, links 2, four times, among them `crtime`, and `EXTENTS: (0-447):2360-2807`: 448 blocks in one piece, one line. `filefrag -v` says the same. No name in it (3.3). The short symbolic link has 0 blocks: its text is in the inode. A directory is a file with a list: `debugfs -R 'ls -l'`.
- **The journal, with a power cut that one can look at.** The best experiment of the chapter (tried). Mount an image, write to it, and copy the image file while it is mounted: the copy is what a power cut at that moment would leave.

  | Copy made | In the copy |
  |---|---|
  | after 2 seconds | the new file is not there |
  | after 7 seconds | the file is there, **with 0 bytes** |
  | after some 35 seconds | the file, whole |
  | at once, but after `sync FILE` | the file, whole |

  Write it with a program or `cat … > FILE` (tried: `seq 20000 > new.txt`, 108,894 bytes). A file made with `cp` is whole after 7 seconds already (tried twice; why was not looked into), so do not use it here. **Film:** V15 of media.md, `linux-power-cut`, shows the same run; put it after the learner's own try, once `public/media/video/linux-power-cut.mp4` is there.

  Predict the second row. The names are written every 5 seconds, the content up to 30 seconds later (`vm.dirty_expire_centisecs`, tried: 3000). That is what users of the new ext4 met in March 2009 (F-A63), and why programs write to a new name, call `fsync` and rename; editors do. ext4 has treated `mv` over an old file with care since then (tried: after 7 seconds the new content is there). In the copy: `needs_recovery` among the features, `debugfs -R 'logdump -a'` with descriptor and commit blocks, and at the next mount `EXT4-fs: recovery complete` (tried). `data=ordered` in a sentence, `journal` and `writeback` in a table. What the journal does **not** promise: that your last data are there. Only that the filesystem fits together.
- **Repair.** Never the only copy: `cp card.img work.img`. `e2fsck -n` looks only. `mkfs.ext4 -n` says where the copies of the superblock are, without writing (tried). `e2fsck -b 8193`. Then `Root inode is not a directory. Clear?`, and in the end everything that had lost its name lies in `lost+found` as `#13` (tried): the content knows what it is, `head` and the checksum say so. **Never on a mounted filesystem.** `e2fsck -p` says `clean` and looks at nothing if the superblock says so (tried): `-f`. Exit status 1: mended, 4: not mended (tried).
- **What `rm` leaves** in a `<Reveal>`: after `rm`, `grep -a` still finds the lines in the image (tried). For data that must be gone: encrypt the disk from the start.
- **When to be afraid:** I/O errors in `dmesg` are the disk, not the filesystem. Copy first (`ddrescue`), then repair the copy.
- **Task.** `~/2025-11-30.csv`, whole, and a mended image. **Check:** the checksum; an image under `/var/tmp` or `~` that `e2fsck -fn` finds in order and that has the card's UUID; `card.img` itself unchanged (a hint, not a failure, if it was repaired in place: say what would have been lost). **Mistakes:** `mkfs` on the image; repaired with `-y` and never looked in `lost+found`; file copied under the wrong name; the damage of one kind mended only.

## 10.5 XFS and Btrfs (`xfs-and-btrfs`, lab, 14 min)

- **Opens on** an experiment that ext4 loses (tried). One byte of a file is changed on the disk, behind the filesystem's back, as a tired disk does it: unmount, `dd` with `seek=` to the block that `filefrag` names, mount. `cmp` finds the difference. `e2fsck -fn` says all is well. ext4 has checksums for its own structures (`metadata_csum`), none for your data. Is there anything that would have noticed? `setup.sh` gives a small script `~/flip`, readable, that does this to a file on a filesystem of the learner's, whatever its type; it asks for the mount point, unmounts, changes one byte, mounts again.
- **XFS** on `sdb2` (tried): `mkfs.xfs` in a second (at least 300 MB), `xfs_info`: four allocation groups, so that several programs can write at once; inodes made when needed; `cp --reflink=always`: a copy that takes no room until one of the two changes, `filefrag -v` says `shared`. It grows while mounted (`xfs_growfs`) and cannot shrink (F-A58). `xfs_repair -n`. It does not notice the byte either.
- **Btrfs** on the same partition (`mkfs.btrfs` refuses until `-f`): the same byte: `Input/output error` after 154 lines, `csum failed` in `dmesg`, `btrfs scrub start -B`: `csum=1`, `Uncorrectable: 1` (tried). It would rather give nothing than something wrong. **And with two copies** (`mkfs.btrfs -d dup`, or converted with `balance`): `cmp` finds no difference, `read error corrected` in `dmesg` (tried): it took the other copy and wrote the first anew. That needs checksums **and** redundancy: a RAID 1 of 10.7 has two copies and does not know which one is right.
- **Copy on write,** a small figure or interactive: a changed block goes to a new place, then the tree above it. From this follow snapshots for nothing: `btrfs subvolume create`, `snapshot -r`, delete a file, take it from the snapshot (tried); `btrfs filesystem du -s` for what is shared. A snapshot on the same disk is not a backup.
- **What it costs:** `df` is only half true (`btrfs filesystem df`), databases and images of virtual machines on it are slow without `chattr +C`, RAID 5 and 6 "unstable" (F-A59). ZFS: one paragraph on why it is not in the kernel (its licence), Ubuntu ships it all the same; nothing about who is right.
- **On Fedora and RHEL** callout: XFS is what `mkfs` means at Red Hat, Btrfs on Fedora's desktop. History in two sentences, F-A58, F-A59.
- **Which one?** A table: ext4 when nothing speaks against it; XFS for large files and many writers; Btrfs for snapshots and checksums. Debian's installer takes ext4.
- **Task.** On `sdb2`: Btrfs, mounted at `/srv/pool`, a subvolume `readings` with a copy of the daily files, a read-only snapshot of it `readings-before`, then a file deleted in the first and still in the second. No line in `fstab` needed. **Check** through `btrfs subvolume show`/`list`, `property get … ro`, a scrub without errors. **Mistakes:** a directory in place of a subvolume; a writable snapshot; the file deleted before the snapshot; the snapshot taken of the whole filesystem.

## 10.6 LVM: volumes that can grow (`lvm`, lab, 15 min)

- **Opens on** the archive disk of 128 MB. In chapter 15 backups come there as well. The partition behind it is taken, so it cannot grow. What now: a new, larger partition and copying again? Every two years?
- **Three layers,** with `<DiskMap>`: physical volumes give extents of 4 MB into a group, volumes take them. `pvcreate`, `vgcreate data`, `lvcreate -n archive -L 100M data`. If 10.5 left Btrfs on `sdb2`: `umount`, and `pvcreate` asks before it wipes the old signature (tried; its default answer is no). From here on `data/archive` is a disk like any other: `mkfs`, copy (`rsync -a` or `cp -a`, compare), swap the mount, change the line in `fstab` (`/dev/data/archive` or the UUID; a name that LVM keeps, unlike `sdb1`).
- **Then the point:** the old partition is free: `wipefs -a /dev/sdb1`, `vgextend data /dev/sdb1`, and `lvextend -r -L 420M data/archive` while it is mounted and in use (tried, the whole way: four seconds). `lvs -o name,size,devices` shows one volume on two partitions, `sudo dmsetup table` the two lines of it: `0 778240 linear 8:18 2048`, `778240 81920 linear 8:17 2048` (tried). **That is all LVM is** once it runs: a table in the kernel that turns one number into another. LVM's tools write the table. Read it out with `<CommandParts>`.
- **`-r`:** without it the volume grows and the filesystem does not know: `df` says the old size. `resize2fs` puts it right. Predict what `df` says.
- **Smaller again:** `lvreduce -r` checks, shrinks the filesystem, then the volume, and unmounts and mounts by itself (tried). Without `-r`: the end of the filesystem is cut off. XFS cannot (10.5). So give little and grow: extents nobody has taken are worth more than a large empty volume.
- **Moving off a disk that is dying:** `pvmove`, `vgreduce`, while everything runs (tried with the archives on it: 100 MB, 17 seconds, most of them waiting for its next report; `-i 1` reports every second).
- **Snapshots** (tried): `lvcreate -s -n before -L 40M data/archive`, delete an archive, look at it in the snapshot, `lvconvert --merge` (unmounted): it is back. How it works: before a block is overwritten, the old one is copied into the snapshot's room. If that room is full, the snapshot is dead: 4 MB of it and 20 MB written: `lvs` says `I` and 100.00, `mount: can't read superblock` (tried). So: short-lived, before an update, and watched. Thin pools in one sentence.
- History in one sentence, F-A60. `cryptsetup` uses the same device mapper: one sentence for what encrypts a laptop's disk.
- **Task.** Volume group `data` with both partitions, `archive` of at least 400 MB at `/srv/archive`, the archives whole, `fstab` right. **Check** as in 10.3, with `vgs`, `lvs`, `df` (the filesystem has grown too). **Mistakes:** volume grown, filesystem not; `fstab` still with the old UUID (works until the next start); archives not copied; `sdb1` still mounted beside it; a second volume in place of a larger one.
- **`leaves.sh`**: in order, or `setup` of later chapters would copy everything again. Under 15 s.

## 10.7 Software RAID with mdadm (`raid`, lab, 15 min)

- **Opens on** the arithmetic of 1988 (F-A61): one large disk fails every three years or so; a hundred small ones, one every two weeks. "And Now The Bad News". A small calculator in the item's folder: number of disks, yearly failure rate (F-A64: 1.3 percent), hours to rebuild; out come disks that fail per year, and the chance that a mirror loses both halves. Say what the sum leaves out: disks bought together fail together.
- **Honest first:** both halves lie on `sdb`. It teaches the commands, and protects against nothing.
- **Make it** (tried): partitions `left` and `right`, `mdadm --create /dev/md0 --level=1 --raid-devices=2 /dev/sdb3 /dev/sdb4`, `cat /proc/mdstat`: `[2/2] [UU]`, resync. A filesystem on it, mounted at `/srv/pair`, a copy of the daily readings and their checksums. `<DiskMap>`.
- **Lose one:** `--fail /dev/sdb4`: `[2/1] [U_]`, `(F)`, `mdmonitor` writes to the journal; the files are all there, writing goes on (tried). Predict before: can it still be written to? `--remove`, `--zero-superblock` as for a new disk, `--add`: `recovery = 17.5%`, seconds here, a day for a disk of 20 TB (work it out with 200 MB/s).
- **The bad day is the rebuild:** every block of the last good disk must be read. `mdcheck_start.service` reads everything for that reason, and Debian brings timers for it: look whether one runs here (`systemctl list-timers --all`, `systemctl cat mdcheck_start.timer`). By hand: `echo check > /sys/block/md0/md/sync_action`, `mismatch_cnt` (tried: 0).
- **Other levels** as a table with a figure: 0, 1, 5, 6, 10; how many disks may die, how much room is left. RAID 5's idea in one line that they can check in the shell: XOR, `echo $((0x5A ^ 0x3C))`, take one away and compute it back.
- **After a restart** (tried): the array is there and the mount works, but it is called `/dev/md127`, and `mdmonitor` cannot find `/dev/md0`. The first filesystem of the start, the initramfs, has put it together without knowing its name. `mdadm --detail --scan | sudo tee -a /etc/mdadm/mdadm.conf`, then on a real server `sudo update-initramfs -u`. On gull that changes nothing, because the page hands the kernel its initramfs from outside: say so in one sentence. The mount by UUID did not care: 10.2 pays off.
- **RAID is not a backup.** `rm` on the array: gone from both at once. Quiz with four accidents (disk dies, `rm`, ransomware, the power supply burns both disks) and what helps against each. `<See item="…" />` for chapter 15.
- **Hardware RAID, and where this is used today:** a sentence each; cloud disks are copied elsewhere already.
- **Task.** `/dev/md0` or whatever it is called now: RAID 1 of `sdb3` and `sdb4`, clean, both in, after a disk was lost and replaced; in `mdadm.conf`; `/srv/pair` by UUID with `nofail`. **Check:** `mdadm --detail --export`, `/proc/mdstat`; that a member was replaced, from the array's events or from the journal (`md/raid1:… Disk failure`, in this boot or an earlier one); the check fails `sdb3` itself, announced, reads the files' checksums and puts it back. **Mistakes:** still degraded; added as a spare to an array of one; RAID 0; the array made, never failed; line in `mdadm.conf` with a wrong UUID; mounted by `/dev/md0`.
- **Ends the chapter:** `lsblk` of the whole machine beside that of the beginning.

---

## `<DiskMap>` (shared: 10.2, 10.3, 10.6, 10.7)

**Built** (27 December 2026): `src/components/linux/disk-map.tsx`, props in linux-lab.md, section 2. What follows is what it was built from.

`src/components/linux/disk-map.tsx`, built like `unit-graph.tsx` and `cgroup-tree.tsx` beside it, its reading and its recorded state in `room/` (linux-lab.md, section 6), with a recorded state for when the machine is off.

- **Shows** each disk as a band as long as its size, in it the partitions where they lie, free space hatched or empty, in a colour by what is on it: a filesystem, an LVM volume, a RAID member, nothing. Under the band what stands on it: volume group with its extents and volumes, arrays with their members and state, filesystems with how full they are and where they are mounted. A volume on two partitions, or an array of two, can be followed by eye: select a thing and what it stands on and what stands on it light up. That is the question the drawing answers: **what does this path stand on, down to the disk?**
- **Reads** `lsblk --json -b` (name, path, type, size, start, fstype, label, uuid, mountpoints, pkname, partlabel), `pvs`, `vgs` and `lvs` with `--reportformat json --units b` and `pvs --segments` for who lies where, `/proc/mdstat`, `df`. As root through the agent, `LVM_SUPPRESS_FD_WARNINGS=1`. Every two or three seconds, or after each command, as its neighbours do; a change moves into place.
- **Beside each thing the command that shows it**, and on selection its details: UUID, filesystem, used and free. Leave out `sr0` and unused `loop` devices; show a used one (10.2 needs them).
- **Props:** `disk="sdb"` to show one only, `gate="partition" | "mounted" | "grown" | "degraded"` for the four lessons: passes when the machine is in that state (a partition on sdb or on a loop device; a filesystem of sdb mounted; a volume on two partitions; an array that has lost a member or is rebuilding).
- **Sizes differ by a factor of 30** (64 MB beside 2 GB): small parts need a smallest width that keeps their name readable on a phone. On a phone the bands may stand upright or the parts below each other: decide by trying.
- States to try: the empty `sdb`; four partitions; Btrfs on `sdb2`; LVM over two partitions with a snapshot; a degraded and a rebuilding array; a 3 TB sparse image on a loop device beside a disk of 2 GB; machine off; machine starting.

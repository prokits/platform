#!/bin/bash
# Runs in a privileged container; see image.sh.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive LC_ALL=C
INSTALLED="2027-01-06 07:40:00 UTC"
day=${INSTALLED%% *}

rm -f /etc/apt/sources.list.d/*
printf 'deb http://deb.debian.org/debian trixie main\n' > /etc/apt/sources.list.d/now.list
apt-get update -q > /dev/null && apt-get install -y -q --no-install-recommends zerofree > /dev/null

cp /d/root.img /tmp/root.img
mkdir -p /r && mount -o loop,noatime /tmp/root.img /r
for d in dev proc sys; do mount --bind /$d /r/$d; done
trap 'umount /r/dev /r/proc /r/sys /r 2>/dev/null || true' EXIT
KERNEL=$(ls /r/lib/modules)

# --- Packages: a boot loader's configuration (19), pamtester (20), the program behind containers (21) --------------------
cat /r/etc/resolv.conf > /tmp/resolv.conf && cat /etc/resolv.conf > /r/etc/resolv.conf
mv /r/etc/apt/sources.list.d/course.sources /tmp/
printf 'deb http://deb.debian.org/debian trixie main\ndeb http://deb.debian.org/debian trixie-updates main\ndeb http://security.debian.org/debian-security trixie-security main\n' > /r/etc/apt/sources.list.d/build.list
printf '#!/bin/sh\nexit 101\n' > /r/usr/sbin/policy-rc.d && chmod 755 /r/usr/sbin/policy-rc.d
chroot /r apt-get update -q > /dev/null
chroot /r apt-get install -y -q --no-install-recommends grub2-common grub-common pamtester crun
# 22.4 installs the symbols of gull's own C library from the machine's package source. They must be of exactly that version.
libc=$(chroot /r dpkg-query -W -f '${Version}' libc6)
chroot /r sh -c "cd /srv/mirror/pool && apt-get download -q libc6-dbg=$libc"
rm -f /r/usr/sbin/policy-rc.d /r/etc/apt/sources.list.d/build.list
cp /tmp/course.sources /r/etc/apt/sources.list.d/ && cat /tmp/resolv.conf > /r/etc/resolv.conf

# The package source with its new package, signed anew with a key that is thrown away.
apt-get install -y -q --no-install-recommends apt-utils gnupg > /dev/null
cd /r/srv/mirror
cp Release /tmp/Release.old
rm -f InRelease Release Release.gpg Packages Packages.gz
apt-ftparchive packages pool > Packages && gzip -kn Packages
apt-ftparchive -o APT::FTPArchive::Release::Origin=Course -o APT::FTPArchive::Release::Label=Course \
  -o APT::FTPArchive::Release::Suite=course -o APT::FTPArchive::Release::Codename=course \
  -o APT::FTPArchive::Release::Description='Packages for the Foundations of Linux course' release . > /tmp/Release && mv /tmp/Release Release
export GNUPGHOME=/tmp/gpg && mkdir -m 700 $GNUPGHOME
gpg -q --batch --passphrase '' --quick-gen-key 'Foundations of Linux package source <packages@station.internal>' ed25519 sign never
gpg -q --batch --clearsign -o InRelease Release && gpg -q --batch -abs -o Release.gpg Release
gpg --export > /r/usr/share/keyrings/course-archive.pgp
cd /
rm -rf /r/var/lib/apt/lists/* /r/var/cache/apt/archives/*.deb /r/var/cache/apt/*.bin
chroot /r apt-get update -q

# --- The boot menu -------------------------------------------------------------------------------------------------------
# The page reads grub.cfg and plays GRUB. What it hands the kernel is what these two lines say.
# On a PC the package that writes GRUB on the disk (grub-pc) puts this file there. Here there is no such disk.
cp /r/usr/share/grub/default/grub /r/etc/default/grub
sed -i -E 's/^GRUB_CMDLINE_LINUX_DEFAULT=.*/GRUB_CMDLINE_LINUX_DEFAULT="quiet"/; s/^GRUB_CMDLINE_LINUX=.*/GRUB_CMDLINE_LINUX="console=ttyS0 spectre_v2=off pti=off mitigations=off init_on_free=on net.ifnames=0 random.trust_cpu=on"/' /r/etc/default/grub
# update-grub looks for the disk under /, and there is none in here: it runs on the machine itself, later.
mkdir -p /r/boot/grub
sed -i 's/^backup_initramfs=.*/backup_initramfs=yes/' /r/etc/initramfs-tools/update-initramfs.conf

# --- An initramfs that cannot find the disk, for 19.3 ----------------------------------------------------------------------
cp -a /r/etc/initramfs-tools /r/tmp/without && sed -i '/^ata_piix$/d' /r/tmp/without/modules
mkdir -p /r/var/lib/course
chroot /r mkinitramfs -d /tmp/without -o /var/lib/course/initrd.nodisk "$KERNEL"
rm -rf /r/tmp/without

# --- A slow disk and what makes it work, for 22.3 ----------------------------------------------------------------------------
gcc -O2 -Wall -o /r/usr/local/sbin/hdd /internals/hdd.c -lm
gcc -O2 -Wall -o /r/usr/local/bin/seek /internals/seek.c
ls /r/lib/modules/$KERNEL/kernel/drivers/block/nbd.ko*

# --- Dates ------------------------------------------------------------------------------------------------------------------
setcap cap_net_raw+ep /r/usr/bin/ping
today=$(date -u +%F)
for log in dpkg.log apt/history.log apt/term.log alternatives.log; do [ -f /r/var/log/$log ] && sed -i "s/$today/$day/" /r/var/log/$log; done
find /r -xdev -newermt 2026-12-20 -not -newermt "$INSTALLED" -exec touch -h -d "$INSTALLED" {} +

chroot /r dpkg-query -W grub-common pamtester crun libyajl2 auditd libc6; chroot /r apt-cache madison libc6-dbg; chroot /r systemctl is-enabled auditd || true
grep ^GRUB_CMD /r/etc/default/grub; ls -la /r/var/lib/course /r/boot
df -h /r
umount /r/dev /r/proc /r/sys /r
e2fsck -fn /tmp/root.img | tail -2; zerofree /tmp/root.img
cp /tmp/root.img /d/root.img

# The course's server, gull: Debian 13 programs (32-bit) with Debian 12's 32-bit kernel.
# Built by lab/build-image.sh, which adds the stored readings and turns the result into a disk.
ARG BASE=debian:trixie-slim
FROM --platform=linux/386 ${BASE} AS base
ENV DEBIAN_FRONTEND=noninteractive
# Keep manual pages: the slim image drops them, and a Linux course needs them.
RUN rm -f /etc/dpkg/dpkg.cfg.d/docker
RUN printf 'deb http://deb.debian.org/debian trixie main\ndeb http://deb.debian.org/debian trixie-updates main\ndeb http://security.debian.org/debian-security trixie-security main\n' > /etc/apt/sources.list.d/build.list \
 && rm -f /etc/apt/sources.list.d/debian.sources
# Debian 13 has no 32-bit kernel, so the kernel alone comes from Debian 12.
RUN printf 'deb http://deb.debian.org/debian bookworm main\ndeb http://security.debian.org/debian-security bookworm-security main\n' > /etc/apt/sources.list.d/build-kernel.list \
 && printf 'Package: *\nPin: release n=bookworm*\nPin-Priority: 100\n' > /etc/apt/preferences.d/build-kernel

# A small package source to carry inside the machine, with a signed index.
FROM base AS mirror
RUN apt-get update && apt-get install -y --no-install-recommends apt-utils gnupg
RUN mkdir -p /srv/mirror/pool && cd /srv/mirror/pool && apt-get download cowsay figlet sl ncdu
RUN cd /srv/mirror && apt-ftparchive packages pool > Packages && gzip -kn Packages \
 && apt-ftparchive -o APT::FTPArchive::Release::Origin=Course -o APT::FTPArchive::Release::Label=Course -o APT::FTPArchive::Release::Suite=course release . > /tmp/Release && mv /tmp/Release Release \
 && export GNUPGHOME=/tmp/gpg && mkdir -m 700 $GNUPGHOME \
 && gpg --batch --passphrase '' --quick-gen-key 'Foundations of Linux package source <packages@station.internal>' ed25519 sign never \
 && gpg --batch --clearsign -o InRelease Release && gpg --batch -abs -o Release.gpg Release && gpg --export > /course-archive.pgp

FROM base
RUN apt-get update && apt-get install -y --no-install-recommends \
    linux-image-686 initramfs-tools systemd-sysv dbus libpam-systemd locales ifupdown \
    sudo passwd login procps psmisc iproute2 iputils-ping netcat-openbsd curl wget ca-certificates \
    man-db manpages manpages-dev less nano vim file tree htop bash-completion ncal bc \
    openssh-server openssh-client cron logrotate rsync nftables dnsmasq-base bind9-dnsutils traceroute tcpdump socat \
    e2fsprogs fdisk parted gdisk util-linux util-linux-extra lsof git acl jq tmux strace xxd \
    lvm2 mdadm xfsprogs btrfs-progs sysstat iotop-c stress-ng linux-perf busybox-static \
    gcc make libc6-dev python3-minimal apparmor apparmor-utils auditd libcap2-bin openssl unattended-upgrades
RUN apt-get install -y --no-install-recommends shellcheck
# Bring back the manual pages of packages that were already in the slim image.
RUN for p in $(dpkg-query -W -f '${Package}\n'); do dpkg -V "$p" 2>/dev/null | grep -q 'missing.*/usr/share/man/man' && echo "$p"; true; done > /tmp/without-pages \
 && xargs apt-get install -y --reinstall --no-install-recommends < /tmp/without-pages && rm /tmp/without-pages && man -w 5 passwd
RUN printf 'int main(void){return 0;}' > /tmp/t.c && gcc -o /tmp/t /tmp/t.c && /tmp/t && rm /tmp/t /tmp/t.c
RUN echo 'en_US.UTF-8 UTF-8' > /etc/locale.gen && locale-gen && echo 'LANG=en_US.UTF-8' > /etc/default/locale
RUN rm -f /etc/apt/sources.list.d/build*.list /etc/apt/preferences.d/build-kernel /etc/motd && touch /etc/motd && rm -f /etc/update-motd.d/* \
 && rm -rf /var/lib/apt/lists/* /var/cache/apt/archives/*.deb

COPY --from=mirror /srv/mirror /srv/mirror
COPY --from=mirror /course-archive.pgp /usr/share/keyrings/course-archive.pgp
RUN printf 'Types: deb\nURIs: file:/srv/mirror\nSuites: ./\nSigned-By: /usr/share/keyrings/course-archive.pgp\n' > /etc/apt/sources.list.d/course.sources && apt-get update

RUN useradd -m -s /bin/bash -u 1000 -c 'Learner' -G sudo learner && echo 'learner:gull-lab' | chpasswd \
 && useradd -m -s /bin/bash -u 1001 -c 'Pat' -G dialout pat && echo 'pat:sunshine1' | chpasswd && passwd -l root

COPY image/files/ /tmp/files/
COPY station/ /usr/local/src/station/
COPY agent/ /usr/local/lib/course/
RUN mv /tmp/files/README.course /usr/local/lib/course/README && cp -r /tmp/files/. / && rm -rf /tmp/files \
 && make -C /usr/local/src/station install clean \
 && gcc -O2 -Wall -o /usr/local/lib/course/course-agent /usr/local/lib/course/course-agent.c \
 && mkdir -p /usr/local/lib/course/items /var/lib/station/readings && install -d -m 700 /var/backups/station \
 && chown -R root:root /etc/station /var/www/station /usr/local && chmod 755 /usr/local/sbin/station-backup && chmod 644 /etc/cron.d/station-backup \
 && chown -R pat:pat /home/pat /var/lib/station/readings && chmod 700 /home/pat && chmod 600 /home/pat/.bash_history && chown -R learner:learner /home/learner \
 && printf '@reboot /usr/local/bin/station-collect\n@reboot /usr/local/bin/station-api\n5 0 * * * /usr/local/bin/station-collect --archive\n' | crontab -u pat -

RUN systemctl enable course-agent serial-getty@ttyS0 \
 && systemctl disable apt-daily.timer apt-daily-upgrade.timer dpkg-db-backup.timer man-db.timer auditd mdmonitor lvm2-monitor sysstat unattended-upgrades e2scrub_all.timer fstrim.timer ; \
    systemctl mask getty@tty1 systemd-timesyncd ; true
# The later machine has two disks. The controller finds both at once, and the first one that its driver takes is called sda:
# with the driver there before the controller it is always the same one.
RUN printf '# The controller finds both disks at once, and the driver for them has to be there first: then sda is always sda.\nsoftdep ata_piix pre: sd_mod\n' > /etc/modprobe.d/disks.conf
RUN printf 'virtio\nvirtio_ring\nvirtio_pci\nvirtio_net\nata_piix\nsd_mod\next4\n' >> /etc/initramfs-tools/modules && sed -i 's/^MODULES=.*/MODULES=list/' /etc/initramfs-tools/initramfs.conf && update-initramfs -u
RUN mandb -c >/dev/null 2>&1; man -w station-collect && man -k '^inode$' | head -2

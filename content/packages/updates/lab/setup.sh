# after: systemd/writing-a-service systemd/the-journal
# The rest is on the machine as it was saved: eleven packages that are older than those in the source, and automatic
# updates that are only half set up. The lesson about the journal has to come first because it frees space on the disk.
# With only 8 MB left, the upgrade works, but there is no space for the index of the manual pages.

# "apt changelog sudo" needs the internet. This is the same list, taken from the new package.
if [[ ! -e $HOME_L/sudo-changes.txt ]]; then
  dpkg-deb --fsys-tarfile /srv/mirror/pool/sudo_*.deb |
    tar -xO ./usr/share/doc/sudo/changelog.Debian.gz | zcat | give "$HOME_L/sudo-changes.txt" 644
fi

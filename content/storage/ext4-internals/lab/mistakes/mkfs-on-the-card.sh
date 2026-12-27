# fails at: 2025-11-30.csv is in your home directory, whole
# mount asks for a filesystem, so it gets one.
cd /var/tmp
as learner mkfs.ext4 -q card.img

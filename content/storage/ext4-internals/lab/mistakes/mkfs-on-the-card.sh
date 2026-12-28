# fails at: The readings are in your home directory
# mount asks for a filesystem, so somebody has created a new one on the card.
cd /var/tmp
as learner mkfs.ext4 -q card.img

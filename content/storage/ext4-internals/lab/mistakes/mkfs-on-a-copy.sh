# fails at: 2025-11-30.csv is in your home directory, whole
# The card is safe. The copy is not mended, it is empty.
cd /var/tmp
as learner cp card.img work.img
as learner mkfs.ext4 -q work.img

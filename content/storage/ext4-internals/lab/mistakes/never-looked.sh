# fails at: 2025-11-30.csv is in your home directory, whole
# Yes to everything, and the image mounts. It seems to be empty.
cd /var/tmp
as learner cp card.img work.img
as learner e2fsck -y work.img
true

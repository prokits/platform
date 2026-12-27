# fails at: 2025-11-30.csv is in your home directory, whole
# The file is saved under the name that it had in lost+found.
cd /var/tmp
as learner cp card.img work.img
as learner e2fsck -y work.img
mount work.img /mnt
cp "/mnt/lost+found/#13" /home/learner/
umount /mnt

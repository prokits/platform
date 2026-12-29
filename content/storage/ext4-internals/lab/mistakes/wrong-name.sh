# fails at: The readings are in your home directory
# The file was saved, but it still has the name from lost+found.
cd /var/tmp
as learner cp card.img work.img
as learner e2fsck -y work.img
mount work.img /mnt
cp "/mnt/lost+found/#13" /home/learner/
umount /mnt

# fails at: The readings are in your home directory
# e2fsck has repaired the copy, and it can be mounted. But nobody has looked into lost+found.
cd /var/tmp
as learner cp card.img work.img
as learner e2fsck -y work.img
true

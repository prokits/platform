# fails at: The readings are in your home directory
# The card has not been changed. But the copy was not repaired, it has a new and empty filesystem.
cd /var/tmp
as learner cp card.img work.img
as learner mkfs.ext4 -q work.img

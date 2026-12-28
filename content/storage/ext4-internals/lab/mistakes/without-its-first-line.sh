# fails at: The readings are in your home directory
# grep finds all the readings in the image. But it does not find the first line with the names of the columns.
cd /var/tmp
as learner cp card.img work.img
as learner e2fsck -y work.img
grep -a '^2025-11-30T' card.img > /home/learner/2025-11-30.csv

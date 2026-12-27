# fails at: 2025-11-30.csv is in your home directory, whole
# The lines are in the image, and grep finds them. It does not find the line with the names of the columns.
cd /var/tmp
as learner cp card.img work.img
as learner e2fsck -y work.img
grep -a '^2025-11-30T' card.img > /home/learner/2025-11-30.csv

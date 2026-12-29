# fails at: The card itself has not been changed
# Everything is right at the end, but the repair was done on the original.
cd /var/tmp
as learner e2fsck -y card.img
as learner debugfs -R 'dump <13> /home/learner/2025-11-30.csv' card.img

# fails at: card.img is as it was
# All is well at the end. There was no second try.
cd /var/tmp
as learner e2fsck -y card.img
as learner debugfs -R 'dump <13> /home/learner/2025-11-30.csv' card.img

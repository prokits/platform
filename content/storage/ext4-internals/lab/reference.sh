# The card is the only one there is. All the work is done on a copy.
cd /var/tmp
as learner cp card.img work.img

# Look first: with -n, e2fsck changes nothing. It ends with an error, because there are faults.
as learner e2fsck -n work.img

# Then mend it. It finds a copy of the superblock by itself, makes a new top directory, and puts what has no name any
# more into lost+found. Status 1 means that all faults are mended.
as learner e2fsck -y work.img
[ $? -eq 1 ] || exit 1

# The names are lost, the numbers of the inodes are not. The first line says which one has the readings, and debugfs copies
# it out. Nothing has to be mounted for that.
as learner env DEBUGFS_PAGER=cat debugfs -R 'ls -l lost+found' work.img
as learner debugfs -R 'cat <13>' work.img 2> /dev/null | head -n 2
as learner debugfs -R 'dump <13> /home/learner/2025-11-30.csv' work.img

# Is it whole? The checksum was made when the card was new.
cd /home/learner && sha256sum --check /var/tmp/card.sha256

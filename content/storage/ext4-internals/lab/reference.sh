# There is only one card, so all the work is done on a copy.
cd /var/tmp
as learner cp card.img work.img

# Look first. With -n, e2fsck does not change anything. It ends with an error, because it finds damage.
as learner e2fsck -n work.img

# Then repair the copy. e2fsck finds a copy of the superblock by itself, creates a new top directory, and puts every file
# without a name into lost+found. The status 1 means that everything has been repaired.
as learner e2fsck -y work.img
[ $? -eq 1 ] || exit 1

# The names are lost, but the inodes still have their numbers. The first line of each file shows which one has the
# readings. debugfs can copy a file out of the image without mounting it.
as learner env DEBUGFS_PAGER=cat debugfs -R 'ls -l lost+found' work.img
as learner debugfs -R 'cat <13>' work.img 2> /dev/null | head -n 2
as learner debugfs -R 'dump <13> /home/learner/2025-11-30.csv' work.img

# Is the file complete? The checksum was made when the card was new.
cd /home/learner && sha256sum --check /var/tmp/card.sha256

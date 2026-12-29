# fails at: There is a repaired copy of the card
# The superblock was copied back, and the readings were read by their block numbers. But the top directory is still
# missing.
cd /var/tmp
as learner cp card.img work.img
dd if=card.img of=work.img bs=1024 skip=8193 seek=1 count=1 conv=notrunc status=none
dd if=card.img bs=1024 skip=2360 count=448 status=none | head -c 457981 > /home/learner/2025-11-30.csv

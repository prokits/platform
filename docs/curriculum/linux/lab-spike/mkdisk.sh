set -e; S=$1; IMG=$2; D=$S/disk; cd $D; rm -f root.img
C=$(docker create --platform linux/386 $IMG true); docker export $C -o root.tar; docker rm $C >/dev/null
docker run --rm -v $D:/d --platform linux/386 $IMG bash -c '
set -e; mkdir /r; tar -C /r -xpf /d/root.tar; rm -f /r/.dockerenv
echo gull > /r/etc/hostname; printf "127.0.0.1 localhost\n127.0.1.1 gull\n" > /r/etc/hosts; echo "/dev/sda / ext4 defaults,noatime 0 1" > /r/etc/fstab
cp /r/boot/vmlinuz-* /d/vmlinuz; cp /r/boot/initrd.img-* /d/initrd.img; rm -f /r/boot/initrd.img-*
echo "root MB: $(du -sm /r | cut -f1)"; truncate -s 2000M /d/root.img; mkfs.ext4 -q -F -L gull -m 1 -d /r /d/root.img'
rm -f root.tar; ls -la $D

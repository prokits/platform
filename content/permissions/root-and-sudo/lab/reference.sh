# Run as root. sed -i writes a new file and gives it the owner and the permissions of the old one.
file=/etc/station/station.conf
[[ -e $file.bak ]] || cp -a "$file" "$file.bak"
sed -i 's/^units = imperial$/units = metric/' "$file"
chown root:root "$file"
chmod 644 "$file"

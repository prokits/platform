# These are administrative operations on the system file, not on the draft.
file=/etc/station/station.conf
cp -n "$file" "$file.bak"
sed -i 's/^units = imperial$/units = metric/' "$file"
chown root:root "$file"
chmod 644 "$file"

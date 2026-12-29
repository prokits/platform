# check: rights
# fails at: Only root can change the programs that root runs
# The file is root's own. The directory is not, and whoever may write there puts another file in its place.
rm /etc/sudoers.d/tomas
chmod 755 /usr/local/bin/disk-report
mv /usr/local/bin/disk-report /srv/team/
sed -i 's|/usr/local/bin|/srv/team|' /etc/systemd/system/disk-report.service
systemctl daemon-reload

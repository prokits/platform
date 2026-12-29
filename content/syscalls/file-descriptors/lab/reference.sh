# `exec {out}>&-` closes the descriptor again when the line is written.
sed -i '/^  echo "\$1" >&"\$out"$/a\  exec {out}>\&-' /usr/local/bin/tide-feed
systemctl restart tide-feed

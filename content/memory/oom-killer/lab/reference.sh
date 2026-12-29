# The limits are for this job only. The kernel then looks for a process to end in this service, and nowhere else.
install -d /etc/systemd/system/station-year.service.d
cat > /etc/systemd/system/station-year.service.d/override.conf <<'END'
[Service]
MemoryMax=60M
MemorySwapMax=0
END
systemctl daemon-reload
# The script does not need a table at all. It can add the numbers while it reads them.
cat > /usr/local/bin/station-year <<'END'
#!/bin/bash
# Print the average and the strongest wind of this year in knots.
cat /var/lib/station/readings/2027-*.csv | awk -F, '
  $8 == "ok" {
    n++
    sum += $2
    if ($2 > max) max = $2
  }
  END {
    printf "average %.1f, maximum %.1f, readings %d\n", sum / n, max, n
  }'
END
systemctl start station-year

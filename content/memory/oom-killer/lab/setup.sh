# after: memory/page-cache-and-swap
# Two services. map-cache holds 50 MB and never uses them again, so the kernel chooses it first. station-year is a job with a mistake: it makes a
# table for every second of the year before it reads anything.
install -d /var/lib/course
cat > /usr/local/bin/map-cache <<'END'
#!/usr/bin/perl
# Keep the pictures of the weather map in memory, so that the page
# can show them faster.
$0 = "map-cache";
my $bytes = 50 * 1024 * 1024;
my $pictures = "x" x $bytes;
sleep 3600 while 1;
END
cat > /etc/systemd/system/map-cache.service <<'END'
[Unit]
Description=Pictures of the weather map in memory

[Service]
User=amara
ExecStart=/usr/local/bin/map-cache
END
if [[ ! -e /usr/local/bin/station-year ]]; then
  cat > /usr/local/bin/station-year <<'END'
#!/bin/bash
# Print the average and the strongest wind of this year in knots.
cat /var/lib/station/readings/2027-*.csv | awk -F, '
  BEGIN {
    # one place in the table for each second of the year
    for (second = 1; second <= 365 * 24 * 3600; second++)
      wind[second] = 0
  }
  $8 == "ok" {
    n++
    wind[n] = $2
  }
  END {
    for (i = 1; i <= n; i++) {
      sum += wind[i]
      if (wind[i] > max) max = wind[i]
    }
    printf "average %.1f, maximum %.1f, readings %d\n", sum / n, max, n
  }'
END
  cp /usr/local/bin/station-year /var/lib/course/station-year
  cat > /etc/systemd/system/station-year.service <<'END'
[Unit]
Description=The wind of this year in numbers

[Service]
Type=oneshot
User=station
ExecStart=/usr/local/bin/station-year
END
fi
chmod 755 /usr/local/bin/map-cache /usr/local/bin/station-year /var/lib/course/station-year
systemctl daemon-reload
systemctl reset-failed map-cache 2> /dev/null
systemctl start map-cache
# ~/memory/promise, with its source: asks for memory until the kernel refuses, and uses none of it.
dir=$HOME_L/memory
give "$dir/promise.c" <<'END'
/* Ask for memory again and again, and do not use it. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MB (1024 * 1024)

int main(void) {
    char line[128];
    int pieces = 0;
    FILE *file = fopen("/proc/self/status", "r");
    while (malloc(50 * MB) != NULL)
        pieces++;
    printf("The kernel has promised %d MB.\n", pieces * 50);
    while (fgets(line, sizeof line, file))
        if (strncmp(line, "VmSize", 6) == 0 || strncmp(line, "VmRSS", 5) == 0)
            fputs(line, stdout);
    return 0;
}
END
# Compiled on gull with gcc -O1 and strip. Compiling it here would take ten seconds, because gcc is not in memory yet.
if ! [[ -x $dir/promise ]]; then
  as learner tar -xzf - -C "$dir" < <(base64 -d <<'END'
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
END
  )
fi

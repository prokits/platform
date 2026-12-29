# ~/programs: four programs that somebody has copied to gull, and none of them starts. Each for another reason.
#
#   forecast    asks for a loader that gull does not have
#   report.sh   has Windows line ends, so its interpreter is called "/bin/bash\r"
#   wind        needs libunits.so, which is in the directory lib
#   wind-arm64  is for another processor
#
# wind, forecast and libunits.so were compiled on gull from the sources below, because three runs of gcc take six seconds here:
#   gcc -O1 -s -shared -fPIC -o lib/libunits.so source/units.c
#   gcc -O1 -s -o wind source/wind.c -Llib -lunits
#   gcc -O1 -s -o forecast source/forecast.c -Wl,-dynamic-linker,/lib/ld-linux.so.9
# wind-arm64 is the header of a program for ARM with three instructions behind it.
dir=$HOME_L/programs
if [[ ! -d $dir ]]; then
  install -d -o "$L" -g "$L" "$dir" "$dir/lib" "$dir/source"
  base64 -d <<'END' | tar -xzf - -C "$dir" || exit 1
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
END
  base64 -d > "$dir/wind-arm64" <<'END'
f0VMRgIBAQAAAAAAAAAAAAIAtwABAAAAeABAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAEAAOAABAAAAAAAAAAEAAAAFAAAAAAAAAAAAAAAAAEAAAAAAAAAAQAAAAAAAhAAAAAAAAACE
AAAAAAAAAAAAAQAAAAAAAACAUqgLgFIBAADU
END
  printf '%s\r\n' '#!/bin/bash' '# report.sh: how many readings are there today?' \
    'wc -l < /var/lib/station/readings/$(date +%F).csv' > "$dir/report.sh"
  cat > "$dir/source/wind.c" <<'END'
/* wind: convert a wind speed from metres per second to knots. */
#include <stdio.h>
#include <stdlib.h>

double knots(double metres_per_second);    /* in libunits.so */

int main(int argc, char **argv)
{
    double speed = argc > 1 ? atof(argv[1]) : 10;

    printf("%.1f m/s are %.1f knots\n", speed, knots(speed));
    return 0;
}
END
  cat > "$dir/source/units.c" <<'END'
/* libunits.so: conversions between units. */
double knots(double metres_per_second)
{
    return metres_per_second * 3600 / 1852;
}
END
  cat > "$dir/source/forecast.c" <<'END'
/* forecast: say what the weather will be. */
#include <stdio.h>

int main(void)
{
    puts("Tomorrow will be much like today.");
    return 0;
}
END
  cat > "$dir/source/fake.c" <<'END'
/* fake.so: a library that answers one question wrongly.
 * geteuid() should return the number of the user. */
unsigned int geteuid(void)
{
    return 0;
}
END
  chmod 755 "$dir"/{wind,forecast,wind-arm64,report.sh} "$dir/lib/libunits.so"
  touch -d '2027-01-11 16:20' "$dir"/{wind,forecast,wind-arm64,report.sh} "$dir/lib/libunits.so" "$dir"/source/*
  chown -R "$L:$L" "$dir"
fi

as learner bash <<'SOLUTION'
mkdir -p ~/report
cd ~/report || exit
cat > make-report.sh <<'SCRIPT'
#!/bin/bash
cd -- "$1" || exit

awk -F, '
FNR == 1 && $1 == "time" { next }
NF != 8 || $3 !~ /^[0-9]+([.][0-9]+)?$/ {
    print "bad", FILENAME, FNR
    next
}
{
    # Keep the first time if two gusts tie.
    n++
    if (n == 1 || $3 > peak) {
        peak = $3
        when = $1
    }

    # Convert the date and hour once, not on every line.
    h = substr($1,1,13)
    if (h != hour) {
        hour = h
        gsub(/[-T]/," ",h)
        base = mktime(h " 00 00")
    }
    now = base + 60*substr($1,15,2) + substr($1,18,2)
    if (n > 1 && now-prev > 60)
        print "gap", before, $1, now-prev
    prev = now
    before = $1
}

# Only a gale reading moves the end of a gale.
$8 == "gale" {
    if (first == "" || now-last >= 1800) {
        if (first != "") print "gale", first, final, last-start
        first = $1
        start = now
    }
    final = $1
    last = now
}
END {
    # No later reading will prompt us to print the last gale.
    if (first != "") print "gale", first, final, last-start
    # The input list includes files with no lines.
    print "days", ARGC-1
    print "readings", n+0
    if (n) print "gust", peak, when
}
' ????-??-??.csv
SCRIPT
chmod +x make-report.sh
cat > notes.txt <<'NOTES'
The short gaps start close to 03:00 UTC from 26 December onwards.
I would compare the station logs at that hour on 25 and 26 December.
NOTES
SOLUTION

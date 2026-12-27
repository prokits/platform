# fails at: A full archive filesystem
# check: faults
give "$HOME_L/bin/station-maint" 755 <<'SCRIPT'
#!/bin/bash
cd -- "$1" || exit 1
mkdir -p archive
for f in *.csv; do
  gzip -- "$f" && mv -- "$f.gz" archive/ || exit 1
  echo "archived $f"
done
SCRIPT

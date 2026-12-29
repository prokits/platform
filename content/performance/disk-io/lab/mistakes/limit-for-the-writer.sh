# fails at: Each line is still written to the disk immediately
systemctl set-property gauge-log "IOWriteIOPSMax=/dev/nbd0 20"

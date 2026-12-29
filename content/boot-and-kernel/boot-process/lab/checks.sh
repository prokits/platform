# Seconds until the kernel started the first program. The buffer may be full, so the journal is asked if the line is gone.
answer_init() { { dmesg; journalctl -k -b -o short-monotonic --no-pager; } | sed -nE 's/^\[ *([0-9.]+)\].*Run \/init as init process.*/\1/p' | head -n 1; }

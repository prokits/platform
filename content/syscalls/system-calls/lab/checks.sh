answer_status() { echo 3; }
answer_mkdir() { awk '$2 == "__NR_mkdir" { print $3 }' /usr/include/i386-linux-gnu/asm/unistd_32.h; }
answer_again() { printf '%s\n' -17 17; }

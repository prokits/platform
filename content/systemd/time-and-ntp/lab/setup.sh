# after: systemd/writing-a-service systemd/the-journal systemd/timers-and-cron
# The clock and its client stay as they are: they are what the lesson is about. This is only a program to compile.
give "$HOME_L/last-second.c" <<'C'
/* The last second that a time_t of four bytes can hold, and the next. */
#include <stdio.h>
#include <time.h>

int main(void)
{
    time_t t = 2147483647;

    printf("%zu bytes\n", sizeof t);
    printf("%s", asctime(gmtime(&t)));
    t = (unsigned long)t + 1;
    printf("%s", asctime(gmtime(&t)));
}
C

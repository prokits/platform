# ~/memory/fill, with its source: takes memory, writes into all of it, and reads it again. What the learner has changed in the source stays.
dir=$HOME_L/memory
give "$dir/fill.c" <<'END'
/* Fill memory, and read it again a little later.
   Usage: ./fill MEGABYTES */
#include <stdio.h>
#include <stdlib.h>
#include <time.h>
#include <unistd.h>

static double now(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec + t.tv_nsec / 1e9;
}

int main(int argc, char **argv) {
    size_t bytes = (argc > 1 ? atol(argv[1]) : 60) * 1024 * 1024;
    char *data = malloc(bytes);
    long sum = 0;
    double start = now();
    if (data == NULL) {
        perror("malloc");
        return 1;
    }
    for (size_t i = 0; i < bytes; i += 4096)
        data[i] = 'A';
    printf("wrote every page in %.1f s\n", now() - start);
    sleep(3);
    start = now();
    for (size_t i = 0; i < bytes; i += 4096)
        sum += data[i];
    printf("read every page in %.1f s\n", now() - start);
    return sum == 0;
}
END
# Compiled on gull with gcc -O1 and strip. Compiling it here would take ten seconds, because gcc is not in memory yet.
if ! [[ -x $dir/fill ]]; then
  as learner tar -xzf - -C "$dir" < <(base64 -d <<'END'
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
END
  )
fi

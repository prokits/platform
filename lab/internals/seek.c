/* seek: reads blocks of 4 kB at random places of a file, past the cache, and says how long each took.   seek FILE COUNT */
#define _GNU_SOURCE
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>
#include <unistd.h>

static double now(void)
{
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1e3 + t.tv_nsec / 1e6;
}

int main(int argc, char **argv)
{
    int file, count;
    long blocks;
    void *block;
    double sum = 0, worst = 0;

    if (argc != 3) {
        fprintf(stderr, "usage: seek FILE COUNT\n");
        return 2;
    }
    file = open(argv[1], O_RDONLY | O_DIRECT);
    if (file < 0) {
        perror(argv[1]);
        return 1;
    }
    count = atoi(argv[2]);
    blocks = lseek(file, 0, SEEK_END) / 4096;
    if (blocks < 1 || posix_memalign(&block, 4096, 4096))
        return 1;
    srand(getpid());
    for (int i = 0; i < count; i++) {
        double start = now(), took;
        if (pread(file, block, 4096, (rand() % blocks) * 4096L) < 0) {
            perror(argv[1]);
            return 1;
        }
        took = now() - start;
        sum += took;
        if (took > worst)
            worst = took;
    }
    printf("%d reads, mean %.1f ms, worst %.1f ms\n", count, sum / count, worst);
    return 0;
}

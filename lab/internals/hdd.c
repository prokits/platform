/*
 * hdd: a hard disk for gull. The disks of a machine in a browser are memory, and as fast. This one has an arm and
 * platters that turn, on paper: one request at a time, and a request that does not begin where the last one ended waits
 * for the arm and for the platter.
 *
 *   hdd /dev/nbd0 FILE MEGABYTES
 *
 * The kernel sees an ordinary block device (nbd, the network block device). This program answers its requests.
 */
#include <arpa/inet.h>
#include <endian.h>
#include <fcntl.h>
#include <linux/fs.h>
#include <linux/nbd.h>
#include <math.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/mman.h>
#include <sys/socket.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

#define TURN 8.33e-3        /* one turn at 7200 a minute */
#define ARM_MIN 1.0e-3      /* to the next track */
#define ARM_MAX 12.0e-3     /* all the way across */
#define RATE 120e6          /* bytes a second under the head */

static void die(const char *what) { perror(what); exit(1); }

static void all(int fd, void *to, size_t n)
{
    char *p = to;
    while (n) {
        ssize_t got = read(fd, p, n);
        if (got <= 0) exit(0);
        p += got; n -= got;
    }
}

static void wait_for(double s)
{
    struct timespec t = { (time_t)s, (long)((s - (time_t)s) * 1e9) };
    nanosleep(&t, NULL);
}

int main(int argc, char **argv)
{
    static char data[1 << 20];
    int pair[2], dev, file;
    uint64_t size, head = 0;
    double owed = 0;

    if (argc != 4) { fprintf(stderr, "usage: hdd /dev/nbd0 FILE MEGABYTES\n"); return 2; }
    size = strtoull(argv[3], NULL, 10) << 20;
    if ((file = open(argv[2], O_RDWR | O_CREAT, 0600)) < 0 || ftruncate(file, size)) die(argv[2]);
    if ((dev = open(argv[1], O_RDWR)) < 0) die(argv[1]);
    if (socketpair(AF_UNIX, SOCK_STREAM, 0, pair)) die("socketpair");
    ioctl(dev, NBD_CLEAR_SOCK);
    if (ioctl(dev, NBD_SET_BLKSIZE, 4096UL) || ioctl(dev, NBD_SET_SIZE_BLOCKS, (unsigned long)(size >> 12))) die("size");
    if (ioctl(dev, NBD_SET_FLAGS, NBD_FLAG_HAS_FLAGS | NBD_FLAG_SEND_FLUSH)) die("flags");
    if (ioctl(dev, NBD_SET_SOCK, pair[0])) die("socket");
    if (!fork()) {                       /* the kernel's side stays in here until the disk is taken away */
        close(pair[1]);
        ioctl(dev, NBD_DO_IT);
        ioctl(dev, NBD_CLEAR_QUE);
        ioctl(dev, NBD_CLEAR_SOCK);
        exit(0);
    }
    close(pair[0]);
    argv[0][0] = '@';                    /* systemd stops such a process last of all: man systemd, "storage daemons" */
    mlockall(MCL_CURRENT);

    for (;;) {
        struct nbd_request q;
        struct nbd_reply a = { .magic = htonl(NBD_REPLY_MAGIC) };
        all(pair[1], &q, sizeof q);
        uint32_t type = ntohl(q.type) & 0xffff, len = ntohl(q.len);
        uint64_t from = be64toh(q.from);
        memcpy(a.handle, q.handle, sizeof a.handle);
        if (type == NBD_CMD_DISC) return 0;
        if (type == NBD_CMD_READ || type == NBD_CMD_WRITE) {
            double t = len / RATE;
            if (from != head) {
                double way = from > head ? from - head : head - from;
                t += ARM_MIN + (ARM_MAX - ARM_MIN) * sqrt(way / size) + TURN * (rand() / (double)RAND_MAX);
            }
            head = from + len;
            owed += t;
        }
        if (type == NBD_CMD_WRITE)
            for (uint32_t n = 0; n < len; n += sizeof data) {
                uint32_t part = len - n < sizeof data ? len - n : sizeof data;
                all(pair[1], data, part);
                if (pwrite(file, data, part, from + n) < 0) a.error = htonl(5);
            }
        if (owed > 1e-3) { wait_for(owed); owed = 0; }
        if (write(pair[1], &a, sizeof a) < 0) return 1;
        if (type == NBD_CMD_READ)
            for (uint32_t n = 0; n < len; n += sizeof data) {
                uint32_t part = len - n < sizeof data ? len - n : sizeof data;
                if (pread(file, data, part, from + n) < 0) memset(data, 0, part);
                for (uint32_t w = 0; w < part;) {
                    ssize_t k = write(pair[1], data + w, part - w);
                    if (k <= 0) return 1;
                    w += k;
                }
            }
    }
}

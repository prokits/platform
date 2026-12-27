/*
 * course-agent: how the course page asks this machine questions.
 *
 * It runs as root, listens on a serial port (/dev/ttyS2) and runs the small scripts the page sends: the checks of a
 * lab, the questions an interactive asks, the files a lesson puts in place. It never touches your terminal. Checks are
 * kept in /usr/local/lib/course/items, so you can read what they look at.
 *
 *   request   >ID SECONDS SCRIPTBYTES INPUTBYTES \n  script  input
 *   answer    <ID EXITSTATUS OUTPUTBYTES \n  output
 *
 * After every 8 KiB of a request it sends a "+", so that the page never sends more than the port can hold.
 *
 * A script that runs longer than its limit is killed and answers with exit status 124.
 */
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <poll.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/wait.h>
#include <termios.h>
#include <time.h>
#include <unistd.h>

#define OUTPUT_MAX (12 << 20)
#define INPUT_MAX (12 << 20)

#define WINDOW 8192

static int tty;
static size_t received;

static int read_byte(void)
{
    static unsigned char buffer[4096];
    static ssize_t have, used;

    while (used == have) {
        used = 0;
        have = read(tty, buffer, sizeof buffer);
        if (have < 0 && errno != EINTR)
            exit(1);
        if (have < 0)
            have = 0;
    }
    return buffer[used++];
}

static void write_all(int fd, const char *data, size_t len)
{
    while (len) {
        ssize_t n = write(fd, data, len);
        if (n < 0 && errno == EINTR)
            continue;
        if (n <= 0)
            return;
        data += n;
        len -= n;
    }
}

static int memory_file(size_t len)
{
    int fd = memfd_create("course", 0);
    char chunk[4096];
    size_t used = 0;

    while (len--) {
        chunk[used++] = read_byte();
        if (++received % WINDOW == 0)
            write_all(tty, "+", 1);
        if (used == sizeof chunk || !len) {
            write_all(fd, chunk, used);
            used = 0;
        }
    }
    lseek(fd, 0, SEEK_SET);
    return fd;
}

static long left_ms(const struct timespec *end)
{
    struct timespec now;

    clock_gettime(CLOCK_MONOTONIC, &now);
    return (end->tv_sec - now.tv_sec) * 1000 + (end->tv_nsec - now.tv_nsec) / 1000000;
}

static void run(const char *id, int seconds, int script, int input)
{
    static char *output;
    char path[32], head[96];
    size_t len = 0;
    struct timespec end;
    int out[2], status = 0, late = 0;
    pid_t pid;

    if (!output)
        output = malloc(OUTPUT_MAX);
    if (pipe2(out, O_CLOEXEC) < 0)
        return;
    pid = fork();
    if (pid == 0) {
        static char *const env[] = { "PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin", "LC_ALL=C.UTF-8", "HOME=/root", NULL };
        setsid();
        dup2(input, 0);
        dup2(out[1], 1);
        dup2(out[1], 2);
        dup2(script, 9);
        close_range(10, ~0U, 0);
        if (chdir("/") < 0)
            _exit(126);
        snprintf(path, sizeof path, "/dev/fd/9");
        execle("/bin/bash", "bash", path, NULL, env);
        _exit(127);
    }
    close(out[1]);
    clock_gettime(CLOCK_MONOTONIC, &end);
    end.tv_sec += seconds;
    for (;;) {
        struct pollfd p = { .fd = out[0], .events = POLLIN };
        long ms = left_ms(&end);
        ssize_t n;
        if (ms <= 0 || poll(&p, 1, ms) == 0) {
            late = 1;
            break;
        }
        n = read(out[0], output + len, OUTPUT_MAX - len);
        if (n <= 0)
            break;
        len += n;
    }
    /* The script is over when it exits, not when its last background process lets go of the pipe. */
    if (late)
        kill(-pid, SIGKILL);
    close(out[0]);
    waitpid(pid, &status, 0);
    snprintf(head, sizeof head, "<%s %d %zu\n", id, late ? 124 : WIFEXITED(status) ? WEXITSTATUS(status) : 128 + WTERMSIG(status), len);
    write_all(tty, head, strlen(head));
    write_all(tty, output, len);
}

int main(int argc, char **argv)
{
    struct termios t;
    const char *device = argc > 1 ? argv[1] : "/dev/ttyS2";

    tty = open(device, O_RDWR | O_NOCTTY | O_CLOEXEC);
    if (tty < 0) {
        fprintf(stderr, "course-agent: %s: %s\n", device, strerror(errno));
        return 1;
    }
    tcgetattr(tty, &t);
    cfmakeraw(&t);
    cfsetspeed(&t, B115200);
    tcsetattr(tty, TCSANOW, &t);
    write_all(tty, "<ready 0 0\n", 11);

    for (;;) {
        char head[128], id[32];
        size_t n = 0, script_len, input_len;
        int seconds, script, input, c;

        if (read_byte() != '>')
            continue;
        while ((c = read_byte()) != '\n' && n + 1 < sizeof head)
            head[n++] = c;
        head[n] = '\0';
        if (sscanf(head, "%31s %d %zu %zu", id, &seconds, &script_len, &input_len) != 4 || script_len > INPUT_MAX || input_len > INPUT_MAX)
            continue;
        received = 0;
        script = memory_file(script_len);
        input = memory_file(input_len);
        run(id, seconds, script, input);
        close(script);
        close(input);
    }
}

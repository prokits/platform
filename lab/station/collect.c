/*
 * station-collect: ask the weather sensor for a reading every interval_s seconds and append it to today's file.
 *
 *   station-collect            run until stopped
 *   station-collect --archive  move daily files older than keep_days into their month's archive, then exit
 *
 * See station-collect(8).
 */
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <poll.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <termios.h>
#include <time.h>
#include <unistd.h>
#include "conf.h"

#define HEADER "time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag\n"

static struct conf conf;

static int open_sensor(void)
{
    struct termios t;
    int fd = open(conf.sensor_device, O_RDWR | O_NOCTTY | O_CLOEXEC);

    if (fd < 0)
        return -1;
    if (tcgetattr(fd, &t) == 0) {
        cfmakeraw(&t);
        cfsetspeed(&t, B9600);
        tcsetattr(fd, TCSANOW, &t);
        tcflush(fd, TCIOFLUSH);
    }
    return fd;
}

/* Send one request and wait up to two seconds for one line. Returns its length, or 0 when nothing came. */
static size_t ask(int fd, char *line, size_t size)
{
    size_t len = 0;
    struct pollfd p = { .fd = fd, .events = POLLIN };

    if (write(fd, "R\n", 2) != 2)
        return 0;
    while (len + 1 < size && poll(&p, 1, 2000) > 0) {
        if (read(fd, line + len, 1) != 1)
            return 0;
        if (line[len] == '\n')
            break;
        if (line[len] != '\r')
            len++;
    }
    line[len] = '\0';
    return len;
}

/* Append one reading to the file for its day, creating the file with its header at midnight. */
static void store(time_t when, const char *text)
{
    char path[320], stamp[32], day[16], row[256];
    struct tm tm;
    struct stat st;
    int fd, n;

    gmtime_r(&when, &tm);
    strftime(day, sizeof day, "%Y-%m-%d", &tm);
    strftime(stamp, sizeof stamp, "%Y-%m-%dT%H:%M:%SZ", &tm);
    snprintf(path, sizeof path, "%s/%s.csv", conf.data_dir, day);

    fd = open(path, O_WRONLY | O_APPEND | O_CREAT | O_CLOEXEC, 0644);
    if (fd >= 0) {
        int fresh = fstat(fd, &st) == 0 && st.st_size == 0;
        n = snprintf(row, sizeof row, "%s%s,%s\n", fresh ? HEADER : "", stamp, text);
        if (write(fd, row, n) == n) {
            close(fd);
            return;
        }
    }
    fprintf(stderr, "station-collect: cannot write %s: %s\n", path, strerror(errno));
    if (fd >= 0)
        close(fd);
}

static int collect(void)
{
    char line[256], text[256];
    double wind, gust, temp, pressure, wave;
    int dir, fd = open_sensor();

    if (fd < 0) {
        fprintf(stderr, "station-collect: open %s: %s\n", conf.sensor_device, strerror(errno));
        return 1;
    }
    fprintf(stderr, "station-collect: started, device %s, every %d s\n", conf.sensor_device, conf.interval_s);

    for (;;) {
        /* Readings belong to exact multiples of the interval: 03:12:00, 03:12:10, 03:12:20. */
        time_t last = time(NULL), next = last - last % conf.interval_s + conf.interval_s;
        int retried = 0;

        while (time(NULL) < next) {
            struct timespec nap = { 0, 200000000 };
            nanosleep(&nap, NULL);
        }
        next = time(NULL);
        next -= next % conf.interval_s;

        if (!ask(fd, line, sizeof line)) {
            retried = 1;
            if (!ask(fd, line, sizeof line)) {
                fprintf(stderr, "station-collect: sensor timeout\n");
                continue;
            }
        }
        if (sscanf(line, "$WX,%lf,%lf,%d,%lf,%lf,%lf", &wind, &gust, &dir, &temp, &pressure, &wave) != 6) {
            fprintf(stderr, "station-collect: bad line from sensor: \"%s\"\n", line);
            return 2;
        }
        snprintf(text, sizeof text, "%.1f,%.1f,%d,%.1f,%.1f,%.1f,%s", wind, gust, dir, temp, pressure, wave,
                 gust >= conf.gale_kn ? "gale" : retried ? "retry" : "ok");
        store(next, text);
    }
}

/* Daily files are named 2026-12-29.csv. Their month's archive is 2026-12.csv.gz. */
static int archive(void)
{
    char limit[16], command[1024];
    time_t oldest = time(NULL) - (time_t)(conf.keep_days - 1) * 86400;
    struct dirent **names;
    struct tm tm;
    int i, n, failed = 0;

    gmtime_r(&oldest, &tm);
    strftime(limit, sizeof limit, "%Y-%m-%d", &tm);
    if (chdir(conf.data_dir) < 0 || (n = scandir(".", &names, NULL, alphasort)) < 0) {
        fprintf(stderr, "station-collect: %s: %s\n", conf.data_dir, strerror(errno));
        return 1;
    }
    for (i = 0; i < n; i++) {
        const char *name = names[i]->d_name;
        if (strlen(name) == 14 && !strcmp(name + 10, ".csv") && strspn(name, "0123456789-") == 10 && strncmp(name, limit, 10) < 0) {
            snprintf(command, sizeof command,
                     "{ [ -e %.7s.csv.gz ] && tail -n +2 %s || cat %s; } | gzip -9 >> %.7s.csv.gz && rm %s",
                     name, name, name, name, name);
            if (system(command) != 0)
                failed = 1;
        }
        free(names[i]);
    }
    free(names);
    return failed;
}

int main(int argc, char **argv)
{
    conf_defaults(&conf);
    if (conf_read(&conf, STATION_CONF) < 0) {
        fprintf(stderr, "station-collect: %s: %s\n", STATION_CONF, strerror(errno));
        return 1;
    }
    if (conf.interval_s < 1)
        conf.interval_s = 10;
    if (argc > 1 && !strcmp(argv[1], "--archive"))
        return archive();
    return collect();
}

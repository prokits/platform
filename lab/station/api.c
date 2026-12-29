/*
 * station-api: answer HTTP requests about the readings.
 *
 *   station-api          run until stopped; SIGHUP loads the settings again
 *   station-api --check  load the settings, say whether they are right, and exit
 *
 * One process, one request at a time, one request per connection. See station-api(8).
 */
#define _GNU_SOURCE
#include <arpa/inet.h>
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <time.h>
#include <unistd.h>
#include "conf.h"

static struct conf conf;
static volatile sig_atomic_t reload;

static void on_hup(int sig)
{
    (void)sig;
    reload = 1;
}

static int is_conf(const struct dirent *d)
{
    size_t n = strlen(d->d_name);
    return n > 5 && !strcmp(d->d_name + n - 5, ".conf");
}

/* station.conf first, then every .conf file in api.d in the order of their names. */
static int load(struct conf *out)
{
    struct conf c;
    struct dirent **names;
    char path[512];
    int i, n, failed = 0;

    conf_defaults(&c);
    if (conf_read(&c, STATION_CONF) < 0)
        return -1;
    n = scandir(STATION_API_D, &names, is_conf, alphasort);
    for (i = 0; i < n; i++) {
        snprintf(path, sizeof path, "%s/%s", STATION_API_D, names[i]->d_name);
        if (!failed && conf_read(&c, path) < 0)
            failed = 1;
        free(names[i]);
    }
    if (n >= 0)
        free(names);
    if (failed)
        return -1;
    *out = c;
    return 0;
}

static void reply(int fd, const char *status, const char *type, const char *body)
{
    char head[256];
    size_t len = strlen(body);
    int n = snprintf(head, sizeof head,
                     "HTTP/1.1 %s\r\nServer: station-api\r\nContent-Type: %s\r\nContent-Length: %zu\r\nConnection: close\r\n\r\n",
                     status, type, len);

    if (write(fd, head, n) < 0 || write(fd, body, len) < 0)
        return;
}

struct reading {
    char time[24];
    double wind, gust, temp, pressure, wave;
    int dir;
    char flag[8];
};

static int parse(const char *line, struct reading *r)
{
    return sscanf(line, "%23[^,],%lf,%lf,%d,%lf,%lf,%lf,%7[a-z]", r->time, &r->wind, &r->gust, &r->dir, &r->temp,
                  &r->pressure, &r->wave, r->flag) == 8;
}

/* The last whole line of today's file, read from its last 1 KiB. */
static void latest(int client)
{
    char path[320], day[16], tail[1025], body[512], *line;
    time_t now = time(NULL);
    struct reading r;
    struct stat st;
    struct tm tm;
    ssize_t n = -1;
    int fd;

    gmtime_r(&now, &tm);
    strftime(day, sizeof day, "%Y-%m-%d", &tm);
    snprintf(path, sizeof path, "%s/%s.csv", conf.data_dir, day);
    fd = open(path, O_RDONLY | O_CLOEXEC);
    if (fd >= 0) {
        if (fstat(fd, &st) == 0 && st.st_size > 1024)
            lseek(fd, -1024, SEEK_END);
        n = read(fd, tail, sizeof tail - 1);
        close(fd);
    }
    if (n <= 0) {
        reply(client, "503 Service Unavailable", "text/plain", "no reading for today\n");
        return;
    }
    tail[n] = '\0';
    if (tail[n - 1] == '\n')
        tail[n - 1] = '\0';
    line = strrchr(tail, '\n');
    if (!parse(line ? line + 1 : tail, &r)) {
        reply(client, "503 Service Unavailable", "text/plain", "no reading for today\n");
        return;
    }
    if (conf.metric)
        snprintf(body, sizeof body,
                 "{\"time\":\"%s\",\"wind_kn\":%.1f,\"gust_kn\":%.1f,\"dir_deg\":%d,\"temp_c\":%.1f,\"pressure_hpa\":%.1f,\"wave_m\":%.1f,\"flag\":\"%s\"}\n",
                 r.time, r.wind, r.gust, r.dir, r.temp, r.pressure, r.wave, r.flag);
    else
        snprintf(body, sizeof body,
                 "{\"time\":\"%s\",\"wind_mph\":%.1f,\"gust_mph\":%.1f,\"dir_deg\":%d,\"temp_f\":%.1f,\"pressure_hpa\":%.1f,\"wave_m\":%.1f,\"flag\":\"%s\"}\n",
                 r.time, r.wind * 1.15078, r.gust * 1.15078, r.dir, r.temp * 9 / 5 + 32, r.pressure, r.wave, r.flag);
    reply(client, "200 OK", "application/json", body);
}

static time_t seconds_of(const char *stamp)
{
    struct tm tm = { 0 };
    return strptime(stamp, "%Y-%m-%dT%H:%M:%SZ", &tm) ? timegm(&tm) : 0;
}

/* Count a day's lines and find its highest wind, its gales, its retries and its gaps of more than a minute. */
static void day(int client, const char *name)
{
    char path[320], line[256], body[512];
    double wind = 0, gust = 0;
    int lines = 0, gale = 0, retry = 0, gaps = 0;
    time_t last = 0;
    struct reading r;
    FILE *f;

    if (strlen(name) != 10 || strspn(name, "0123456789-") != 10) {
        reply(client, "404 Not Found", "text/plain", "not found\n");
        return;
    }
    snprintf(path, sizeof path, "%s/%s.csv", conf.data_dir, name);
    f = fopen(path, "r");
    if (!f) {
        reply(client, "404 Not Found", "text/plain", "no readings for that day\n");
        return;
    }
    while (fgets(line, sizeof line, f)) {
        time_t t;
        if (!parse(line, &r))
            continue;
        t = seconds_of(r.time);
        if (last && t - last > 60)
            gaps++;
        last = t;
        lines++;
        if (r.wind > wind) wind = r.wind;
        if (r.gust > gust) gust = r.gust;
        gale += !strcmp(r.flag, "gale");
        retry += !strcmp(r.flag, "retry");
    }
    fclose(f);
    snprintf(body, sizeof body,
             "{\"day\":\"%s\",\"lines\":%d,\"max_wind_kn\":%.1f,\"max_gust_kn\":%.1f,\"gale\":%d,\"retry\":%d,\"gaps\":%d}\n",
             name, lines, wind, gust, gale, retry, gaps);
    reply(client, "200 OK", "application/json", body);
}

static void answer(int client)
{
    char request[2048], path[256];
    ssize_t n = read(client, request, sizeof request - 1);

    if (n <= 0)
        return;
    request[n] = '\0';
    if (sscanf(request, "GET %255s", path) != 1) reply(client, "405 Method Not Allowed", "text/plain", "only GET\n");
    else if (!strcmp(path, "/latest")) latest(client);
    else if (!strcmp(path, "/health")) reply(client, "200 OK", "text/plain", "ok\n");
    else if (!strncmp(path, "/day/", 5)) day(client, path + 5);
    else reply(client, "404 Not Found", "text/plain", "not found\n");
}

int main(int argc, char **argv)
{
    struct sockaddr_in addr = { .sin_family = AF_INET };
    struct sigaction hup = { .sa_handler = on_hup };
    int listener, on = 1;

    if (load(&conf) < 0) {
        fprintf(stderr, "station-api: cannot load configuration\n");
        return 1;
    }
    if (argc > 1 && !strcmp(argv[1], "--check")) {
        fprintf(stderr, "station-api: configuration OK\n");
        return 0;
    }
    signal(SIGPIPE, SIG_IGN);
    sigaction(SIGHUP, &hup, NULL);

    listener = socket(AF_INET, SOCK_STREAM | SOCK_CLOEXEC, 0);
    setsockopt(listener, SOL_SOCKET, SO_REUSEADDR, &on, sizeof on);
    addr.sin_port = htons(conf.api_port);
    inet_pton(AF_INET, conf.api_address, &addr.sin_addr);
    if (bind(listener, (struct sockaddr *)&addr, sizeof addr) < 0 || listen(listener, 16) < 0) {
        fprintf(stderr, "station-api: listen on %s:%d: %s\n", conf.api_address, conf.api_port, strerror(errno));
        return 1;
    }
    fprintf(stderr, "station-api: listening on %s:%d\n", conf.api_address, conf.api_port);

    for (;;) {
        int client = accept4(listener, NULL, NULL, SOCK_CLOEXEC);
        if (reload) {
            reload = 0;
            fprintf(stderr, load(&conf) == 0 ? "station-api: configuration reloaded\n"
                                             : "station-api: cannot load configuration, keeping the old one\n");
        }
        if (client < 0)
            continue;
        answer(client);
        close(client);
    }
}

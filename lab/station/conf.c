/* Reads "name = value" lines. A line that starts with # is a comment. */
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "conf.h"

void conf_defaults(struct conf *c)
{
    memset(c, 0, sizeof *c);
    strcpy(c->station_name, "station");
    strcpy(c->sensor_device, "/dev/ttyS1");
    strcpy(c->data_dir, "/var/lib/station/readings");
    strcpy(c->api_address, "127.0.0.1");
    c->api_port = 8080;
    c->interval_s = 10;
    c->keep_days = 30;
    c->cache_s = 0;
    c->gale_kn = 34;
    c->metric = 1;
}

static char *trim(char *s)
{
    char *end;

    while (*s == ' ' || *s == '\t')
        s++;
    end = s + strlen(s);
    while (end > s && strchr(" \t\r\n", end[-1]))
        *--end = '\0';
    return s;
}

static void copy(char *to, size_t size, const char *from)
{
    snprintf(to, size, "%s", from);
}

static int set(struct conf *c, const char *name, const char *value)
{
    if (!strcmp(name, "station_name")) copy(c->station_name, sizeof c->station_name, value);
    else if (!strcmp(name, "sensor_device")) copy(c->sensor_device, sizeof c->sensor_device, value);
    else if (!strcmp(name, "sensor_baud")) return atoi(value) == 9600 ? 0 : -1;
    else if (!strcmp(name, "interval_s")) c->interval_s = atoi(value);
    else if (!strcmp(name, "data_dir")) copy(c->data_dir, sizeof c->data_dir, value);
    else if (!strcmp(name, "keep_days")) c->keep_days = atoi(value);
    else if (!strcmp(name, "gale_kn")) c->gale_kn = atof(value);
    else if (!strcmp(name, "cache_s")) c->cache_s = atoi(value);
    else if (!strcmp(name, "alert_url")) copy(c->alert_url, sizeof c->alert_url, value);
    else if (!strcmp(name, "alert_token")) copy(c->alert_token, sizeof c->alert_token, value);
    else if (!strcmp(name, "units")) {
        if (!strcmp(value, "metric")) c->metric = 1;
        else if (!strcmp(value, "imperial")) c->metric = 0;
        else return -1;
    } else if (!strcmp(name, "api_listen")) {
        const char *colon = strrchr(value, ':');
        if (!colon || (size_t)(colon - value) >= sizeof c->api_address)
            return -1;
        memcpy(c->api_address, value, colon - value);
        c->api_address[colon - value] = '\0';
        c->api_port = atoi(colon + 1);
    } else return -1;
    return 0;
}

int conf_read(struct conf *c, const char *path)
{
    char line[512];
    FILE *f = fopen(path, "r");

    if (!f)
        return -1;
    while (fgets(line, sizeof line, f)) {
        char *name = trim(line), *eq;
        if (*name == '\0' || *name == '#')
            continue;
        eq = strchr(name, '=');
        if (!eq) {
            fclose(f);
            errno = EINVAL;
            return -1;
        }
        *eq = '\0';
        if (set(c, trim(name), trim(eq + 1)) < 0) {
            fclose(f);
            errno = EINVAL;
            return -1;
        }
    }
    fclose(f);
    return 0;
}

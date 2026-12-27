/* Settings shared by station-collect and station-api. */
#ifndef STATION_CONF_H
#define STATION_CONF_H

#define STATION_CONF "/etc/station/station.conf"
#define STATION_API_D "/etc/station/api.d"

struct conf {
    char station_name[64];
    char sensor_device[128];
    char data_dir[256];
    char api_address[64];
    char alert_url[256];
    char alert_token[128];
    int api_port;
    int interval_s;
    int keep_days;
    int cache_s;
    double gale_kn;
    int metric;
};

/* Fill in the built-in values. */
void conf_defaults(struct conf *c);

/* Read one file of "name = value" lines over what is already there. Returns 0, or -1 with errno set. */
int conf_read(struct conf *c, const char *path);

#endif

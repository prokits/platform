# Builds the two station programs. "make install" puts them in /usr/local/bin.
CC = gcc
CFLAGS = -O2 -g -Wall -Wextra -D_FILE_OFFSET_BITS=64 -D_TIME_BITS=64
PREFIX = /usr/local

all: station-collect station-api

station-collect: collect.o conf.o
	$(CC) $(CFLAGS) -o $@ $^

station-api: api.o conf.o
	$(CC) $(CFLAGS) -o $@ $^

%.o: %.c conf.h
	$(CC) $(CFLAGS) -c -o $@ $<

install: all
	install -D -m 755 station-collect $(PREFIX)/bin/station-collect
	install -D -m 755 station-api $(PREFIX)/bin/station-api
	install -D -m 644 station-collect.8 $(PREFIX)/share/man/man8/station-collect.8
	install -D -m 644 station-api.8 $(PREFIX)/share/man/man8/station-api.8

clean:
	rm -f *.o station-collect station-api

.PHONY: all install clean

# after: boot-and-kernel/rescue-modes
# The source of a slow program, and the readings of one day.
give "$HOME_L/gusts.c" <<'END'
/* gusts: print the highest gust of each day.
 * Usage: gusts FILE... */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>

/* Read a whole file into memory, and put a zero at its end. */
static char *load(const char *path)
{
    struct stat st;
    char *text;
    FILE *f = fopen(path, "r");

    if (!f || fstat(fileno(f), &st)) {
        perror(path);
        exit(1);
    }
    text = malloc(st.st_size + 1);
    text[fread(text, 1, st.st_size, f)] = '\0';
    fclose(f);
    return text;
}

/* Find the highest gust in the text of one day. */
static double highest(char *line)
{
    double wind, gust, top = 0;
    char *end;

    /* Go from line to line. "end" is the end of the current line. */
    while ((end = strchr(line, '\n'))) {
        if (sscanf(line, "%*[^,],%lf,%lf", &wind, &gust) == 2 && gust > top)
            top = gust;
        line = end + 1;
    }
    return top;
}

int main(int argc, char **argv)
{
    for (int i = 1; i < argc; i++)
        printf("%s %.1f\n", argv[i], highest(load(argv[i])));
    return 0;
}
END
give "$HOME_L/day.csv" < "$READINGS/2026-12-25.csv"

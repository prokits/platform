/* gusts: the highest gust of each day.   gusts FILE... */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>

/* The whole file in memory, with a zero at its end. */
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

static double highest(char *line)
{
    double wind, gust, top = 0;
    char *end;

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

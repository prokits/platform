# ~/memory: three small programs with their sources. Each of them prints what it has found out about itself, so that the lesson needs only one
# terminal. What the learner has changed in a source stays.
dir=$HOME_L/memory
give "$dir/same.c" <<'END'
/* One variable, two processes. */
#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

int wind = 12;

int main(void) {
    if (fork() == 0) {              /* only the child runs this part */
        wind = 40;
        printf("child:  wind is %d, at the address %p\n", wind, (void *)&wind);
        return 0;
    }
    wait(NULL);                     /* the parent waits for the child */
    printf("parent: wind is %d, at the address %p\n", wind, (void *)&wind);
    return 0;
}
END
give "$dir/report.c" <<'END'
/* Ask for memory first, and write into it later.
   Usage: ./report MEGABYTES */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/resource.h>

static long status(const char *name) {  /* a line of /proc/self/status */
    char line[128];
    long value = 0;
    FILE *file = fopen("/proc/self/status", "r");
    while (fgets(line, sizeof line, file))
        if (strncmp(line, name, strlen(name)) == 0)
            value = atol(line + strlen(name));
    fclose(file);
    return value;
}

static void show(const char *when) {
    struct rusage used;
    long size = status("VmSize:"), rss = status("VmRSS:");
    getrusage(RUSAGE_SELF, &used);
    printf("%-14s %8ld kB %8ld kB %8ld\n", when, size, rss, used.ru_minflt);
}

int main(int argc, char **argv) {
    size_t bytes = (argc > 1 ? atol(argv[1]) : 60) * 1024 * 1024;
    printf("%-14s %11s %11s %8s\n", "", "VmSize", "VmRSS", "faults");
    show("at the start");
    char *data = malloc(bytes);
    if (data == NULL) {
        perror("malloc");
        return 1;
    }
    show("after malloc");
    for (size_t i = 0; i < bytes; i += 4096)
        data[i] = 'A';                  /* one byte in each page */
    show("after writing");
    printf("Press Enter to end the program. ");
    getchar();
    return 0;
}
END
give "$dir/family.c" <<'END'
/* A process of 20 MB makes a copy of itself, and the copy writes. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

#define MB (1024 * 1024)

static void show(const char *who) {
    char line[128];
    long shared = 0, own = 0, value;
    FILE *file = fopen("/proc/self/smaps_rollup", "r");
    while (fgets(line, sizeof line, file)) {
        if (sscanf(line, "Shared_%*[^:]: %ld", &value) == 1 && !strstr(line, "Huge"))
            shared += value;
        if (sscanf(line, "Private_%*[^:]: %ld", &value) == 1 && !strstr(line, "Huge"))
            own += value;
    }
    fclose(file);
    printf("%-28s %6ld kB %6ld kB\n", who, shared, own);
}

static void fill(volatile char *data, size_t bytes, char letter) {
    for (size_t i = 0; i < bytes; i += 4096)
        data[i] = letter;               /* one byte in each page */
}

int main(void) {
    char *data = malloc(20 * MB);
    fill(data, 20 * MB, 'A');
    printf("%-28s %9s %9s\n", "", "shared", "own");
    show("parent before fork");
    fflush(stdout);
    if (fork() == 0) {
        show("child after fork");
        fill(data, 10 * MB, 'B');
        show("child after writing 10 MB");
        return 0;
    }
    wait(NULL);
    return 0;
}
END
# Compiled on gull with gcc -O1 and strip. Compiling them here would take ten seconds, because gcc is not in memory yet.
if ! [[ -x $dir/same && -x $dir/report && -x $dir/family ]]; then
  as learner tar -xzf - -C "$dir" < <(base64 -d <<'END'
H4sIAAAAAAACA+2df3gTx5nHZyX5B8YIQZyEC06ylxOJk9qyDAYM4UksI/MjNY3B5kdLEiEsyRKVJUVaBcO5F0CkF59PLfSuuTx3fe6SJ30aevRSnuCk5GmvMXViaC/PE9rnes1zxx/unduTH5zGSUgeciHee9+ZWXu1li2TAIU88/XzanZm3p2ZnR0tmtn9sAlvh59cYTlBy5cupSHIEC5ZvGyxk9QsXVKzvGb5kqXLlhFnjbN2qZPITnIVlEwo3rgsk3g0qkznly//OtXjjU1rJEkaj5vhD2P7bITU4rmrYem1RCalpIKUk4WkkLA8zfZJzCyEmRnsLWnCbiDMME/ipleZhRnmExvPt01YvYlZgT5fnrCHJGb6/TMOsPuY1UJCHVghz4eiyCjkj97HjTArJBPH0CtNmJ0ws+hs1Z9OmNYULa/5d4pvGyRoVkmYafkbIT/XuSjkh7wJ8vXtXyAx0/oPwzLez2u/tJksuOulr9w493tf+83zb2w5+WJ04e1/89FQdTi0szrsqwqHIslORyLqWMyOexYvo4D1ITabpv3LF/+nz9ieW3Tb88E6dHHc8V5D/o2GeKUufgdYt2F/m8H/aUM+PVaZHe88MpcQz/oHPQnFF4p4kgm/jwSi8a+S3d6QQjweONw2D36VFU+HNxSBlLZOrycQinjDob1+EouHIkqAoBd2xjKytml9w2rPYkeNY8n4tnN8a0kt1NW6wePzx/3toYTij7duWB2ORvyt3p1hPxTe3hGN8Oo8zDWnI/a5RL9TFhpKfPybSYPu+BO3h2bhUTZpQz4UmoNndxuP9x5+qhBL2sn9cUwUQziihfezsKyehYMQL4STPYQhnOgMhlDCKIboAH5FOJ4whEFUjCF0cimGRURISEhISEhISEhI6HOqltRIceZ52Njff66akJ7UeVVVn+hTTOqZ1GvF2/vV4zj7Up8r5v7qc6XwGcTN4UFwVZ/DGUoQs4fP0DjOTIOYONxH4wswjh/Dx2h8FD4Ch7T6a95+pPu3qaHR5tZNmQW0GT5oxi7427hFPX4BfDPd8HG+p9zeHzgUOKSF2l9mEHf6WTXslP6rCthOH8DPFaeVW3sOjLBjuWFz9+9SI2Ub8ZBsP+93pJU7SX+69046l3qG7v8OTLfBq0VfRmrEcvfp7v6TmdtPfmyS3vrlBaWs51sXschfKSXQbc0b1V9BgT0PX8QyWXGHsJDMVnDa3/8PDlrGvh9X0HWmu3pSo6w981IjpepxnOFm3h5TVSgjsxRyBlLoKGWXN7wdcnrK7P3pJrsF+kl99CJWsTHz/hjWsRyXCZ4eo8XWQbG7SGYvLbI0ncIli2b1OAbp1Co4Wc2ZL7HqTmDRaf+FL29/OO292H+KuvJD5vvtqkinyug+t7B9zv2CjZU/p/W+WgXOOD7EN0hISEhISEhISEhISOj6EN5DloiJtAVDYd9KWd4divjkUEJe5KuUvYqsBP2y1+eL+xOQFCshJOaN+yPKyrx+0kLzvTijxNWD0++oagzCBTD//VucaULohnDju6p6hLB72Shp7yYidRVLC0stlielomJcRCgHOwv7a/eSc/uy+8Xo2wy+zehgLV5jLX1g7mzF0knuv+Xeexbb78Dy6sG6wEdbz8DnF1rBnoU2HcAEd6lE1tsKTEnSMNec7Cy0mU3JLtOakpOQ7up3vb4aKnTNpvvisdkIu0+N9+G1/jSJYSUkJCQkJCQkJCQkJPRH0zPzYG44j83V8NlbvIuNk7c5EFTOJ+RPCHuudiGf1+Gzz/h8bTmPfzCmRkck9tz0D0zsWe1SCGGqS14Em83ngjfq5tXn72dzQZnPW6F6cjOmm9l2r5k994xzUnw+HuekH6tqFDfHIFQgX4UQ2wzT0+gjEP8/CC2fsg++P4+F+My7pmXQ6DVgW8AC/IFkfI4Y+2ft6tUr5Qq3f2fIG5Frah2LHc6qmhV3801CHIlgQokr3p3EEYkqfkd7JOnYmQyFfVUhH3GEIoo/HiM0NehNBInDtyeS2NPBQiXOch7zxxOhaCQr4oG8uD+MfmwjFlawvBB8wqajPQobir8TPgOQCj5Rn1fxEoc/6AnEvR1+T9AXn4jx1rka1lcp3nZWkMcbj3v3sP21bajO2xFqI1g+q5KVujORII62aEeHPzJzAgTHQxFfC9BzBJq0c3gbXz9APz0voUljJfBpgA/h3KMfjsMRaYI50MpDc/K6TXx8oj1D2LiVdGsWdbq1ChzPaC/mqBfHpsrrxfGHVqar18RtA9gY98Nxi1ZvqBf1EGG8gYmP/17upz8O/B74uV8D/76gacd7s84vwsvX2A40OUc/h3R+so1Zs87Pxn0VnV/MxqxY51fM7Ws6P2Rl0I5K2eWhUjo/vM6gleVoX7duHGhAydYcfod1fnq+xOj3Tzq/gzKzEzn8vq8bp3qexej3I1xS42OGcimOiTz9+MMHQuZyP7x+jkzh9ybvEzO/HlEeh48X/Tjo5MeBfsg1DFZP7j+0t3R+eN09X82u3Ua/3+r8bDDwbE7+b4HheP+X149+5eBX7sw+Du1Uj/BtjVVDv9sNfpKuTk33gt8HOcq72or7Y9H4FQbb8vJ/S2sN/B8CgIL/uxqaiv/DHyi4Nt50Ffi/bQXMpuL/fBZmU/F/Z0zM9PsPwfVk6D5mrZCwzcD/4XWJXp8+Jf937I4J05qi5/9+AgmarSLMLoX/07e/XGI2Ff/3yuG7y3764UPP/9sLe/7Cnfgo3nD4vZ6p+L/5ZDL/h2m5+L8Num30eUUXxx2ThnwjzxcxxD26OPKA5Yb8NYb4rw31LTXk36SL40/bakP+kGH/LkP+KkP8zwzxCkM8L4/Y7lcShCaQmD8ej8YJpLQR/JEcDZNANOaPYCQMAWTEkwlvu590eMPhaFt+hDHQFo4mxklGKCbS1hHLQzTWXCW2sYBfNyZIRzNPkSB+kBhZxwLyDZ42j7KOFvL3JJt9/C7JZh9f4PsPceYxY2Afa+tZeJazj4OceaQM5CzOQM7mDOQcMj0DWcB+GyALiXOhIih4AYYl7LdAEfxgkDGEH0R2DGEoVGAIDa7EcJ6YbwsJCQkJCQkJCV2bokzXXdIE/zd6pfk/nPUFcTo2/AyN42YQp1rDh2gcZ9pBXPoZ3kfjmBXE5erhGI3jamcQl4yHd9A4ugbXYbyZxnFFIohLu8P1NI67BvG/Uhl20vhIHv4QZ95Z/OGsGfCHP3Qgf4gPNaYP4CfjDzMz5g+j4/zhRBmflT9cqPGHbrrOdVdPakTPH2IXGvhDdJyKP2SHe2jz1i0t+0dwdpZ5l5KAL1UR0n2Kw4Lp1E2UGVwDWd1u+wIo+pTbTtdX02G7DVqjKvbS4D6Ib8788hNaNzRoOTRoa0Zi4GL3QPPWzZmyMZ6Z/AXstatkF0m7a8ubM5Ws5HIkEo/hcSj2sszfQUk9kLj/tR9Aydsf8Tzcj+1MjTyUaaKNtGEjB9KpCmhdZgUcEbbYiZFKjLwOvZl2223Nu0jmKG0VtrMWykinltMDupGmdtGis0hMqGYjfoWGPsF6jsDg7HFZfkpInzm1Qpr7zRP0PJamUy2se77Cgh0s2MSCdlrFixexCjmd6sJ2rYJ2wY5bMv91EVtLu2LuwSewI1Pd6LAQz+WHSjld1NdOV+DQgKXIVYAz5xWj8ffTqafQdXSMlpVOfZdWtJ5WZGGor+rM/PyiHgod/TIeJGKhvN/VmCXzMricHCzrHgC/4UqVF/dNWtw9fHdcHTn3Kr2e/OYi5V+/IBhRISEhISEhISEhoWtKGv8XJ9WxeLStOuEPB6oTildJJsiWjpbQXv9KCDe1tKwki6pqahPyorqwT/5qQ1ZYQgLeZFhJME++n+ZfU6N91CVKCGcF6e1F4g0o/rjMb4CyyO54SAlF2kkzRQkb8RlCWYnK/oiP7gdtbI97Oxy4aEAZQ5zd431z3zuqitPK2lFVxdmpG0Lk+pR3VRVnNuXvqWoTTFF2Q3hEys8cZi6BOTz7B1U9gw7TMIdP6phDXHzAtvWOMv6RuKzFT5hc1tK/NLustq9bXNayVMEa6wmp1foTaa21T2qyHpMetPZKbkhrhDQXpK2DtLXj273SashzZeX1Sg2Q1gBpjbwM3NcN2w9ay1z9VptrwFrqOmUtdr1uteACSQbsNLRp+1RtWm2N7bJ2Nlq7Gqz7oJIuNwQu60GwJ8H+Guo8BMmTysZlBTf01yko+1acJk4wlu655mSs0FZkSnbZCk3JTqQtFdObGm054DqVRVwK5lJISEhISEhISEhIaHrJ8wk5w9k/fBZVz/41lzH2b8jA/mWmYP9WmbPZvzEyPfu3g2SzfxcsbPuYhT1TjDeuc7F/OyzZ7N9Ky2dj/1BLOFg2Mg3/9xjY18GeAvse2MtgA2D/AfZ7/hAvPmsr2MDPBxvolKZnA3G8o43lqBfXNTQ2EMcn2p1kejYQxzUaPqAxHRuI3w+0dWR6NhC/T2g7yOVlA8/o/HKxgaM2ZvnYQPplR/bYnF0eSs8G4nUIbaZs4Cs5/PRsoJ49Mfrp2cALMrMT0mQ/PRuoZ12Mfno2kDIrM2ADp2MI9WygxhDmYwPxuf+z1YQsyFFeLjZwVQ4/PRvorEduLfv85mID68CvboZsYN0M2cCtV5ENDMBlLbznyv77m5//c07i/5zLBf93NTQV/zfK3/+37hrg/5wWZlPxf0+bmE3F/zVLjAG8nPxf5x0TpjVFz//1QYJmWj9dKf7v463Kfw8//+tTh72PdzT+/r7bKiteum0q/m8emcz/YVou/s/IvzUY4vodsKBdhvybDHEjH9hmiBv5vVZdHHlB4/sGzxrqf9SQf6shXquL4zEbeb9zhvJmxvsFAuEk/IJldB99JSH8gMXfsPTNhOAeTSqfEvLzeEKJaNuKFZ5Eos0byfX6wuV5sL8ltToC8DJhfzCOzPSeIf5ZwAooCVhIt03j7zgsIPt15/xmyvUVkh6epnGA3ybZHOCzRM/9mclRoucCTeRlXt5UHCD+uz3OAZo5BziLc4CzOQdo5Rwgvzk3zgGapuAACzkHWMQ5wGLOAZZwDrCUc4BzOAc4V8y5hYSEhISEhISErk1RXufmzzP/l4/3O2/k/e6eAe/3KuX9sBXpA/h5qbzf4+O830QZn5X3+4LG+9XTdS0j74crngbeDx1nxPv1knHe73VE6dz2MgPxpyCXN8B4PzpWIKTrMekfO8AhfdQ1iNSYZQuF/9Jue2VzZnQcANyLLx502+XmrSznJtbM1AVJqdey0qk1tELq8MEnmkPyn6FrNrNUj1Zg8ts9TfZyqclefK5nIrt+PPtoTytkt9ot556lkN1jkKMq9gXc7BzUyziQ6nvtDcKhwhzkX1nmPyn590Il/VbUS5kHPkFgr3sgfQijUJ/Wt3QcDBCO551Jnk+nHmVdmGRBjAVdtOrjcObTqR7k9zrHsoG9I5CVuWG8825j73382RQYXzr1j1jIEjx7p/A/g8xuT2HD/gHaoLHk++nUD9EVb0Ce+xG/NnxMWb43BcsnJCQkJCQkJCQkdP0rN//X4Y0lPPFoOJyMkZagN+73eRbds/2RlQ+vlBeFfWRdst1PmuOhx7yKPytjUdXiuoS8aBlHA1lYQqK7IyRBi9E8VlAr4a8TlHf6A9G4X6Z3T+mbCGVGA05K4HigXOOUN9Db0cgA4goA3s/e8Y6q4jNB8qiqfgdCJ4RNmP6uqh6DsOM9VQ1Ll/d9g4N/UNU+dJjh+wZxeob3tY9A2+bgjdLc7N9paYv1DWmt9Yz0gLVP8lhfk1yQ1ghpjZC2DtLWQlojpLl0aet42tqstGyfjZPib0D8jLTe+u+S2/oW2FnYf1D6Ym6OzwZt/gja/jYeTD6O7zuC4xMSEhISEhISEhISurqyzSekj/N/+Eyqnv8rv0T+r9LA/xVI0/N/20g2/4eF4PaJPPzfNgP/t/gy8H9Vn5H/Q+HztYL9+3ywf3Ie9g/HOlqBNLleXNfQ2D8cm2h2Mj37h2N6G2f1pmP/8LtxYgbsHy2kgH3HLif716e/dpDJ7N+gjVk+9k9jBO/Jw/7hNaj8Eti/f83hp2f/9NyJ0U/P/p2XmR3Mw/7pORej3/XI/tXl8NOzf/gOn8oZsH/IQdfOkP2rnSH713KNvBdQSEhISEhISEhISEhISEhISEhISEhISEhISEhISEhI6PrR/wMxXYKEAMgAAA==
END
  )
fi

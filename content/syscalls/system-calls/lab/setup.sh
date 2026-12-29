# ~/gate: four small programs with their sources. Three are in assembler, so that nothing stands between the reader and the kernel, and
# the fourth makes any system call that is typed after its name. What the learner has changed stays.
dir=$HOME_L/gate
give "$dir/halt.s" <<'END'
# Stop the processor until something happens.
.globl _start
_start:
    hlt
END
give "$dir/hi.s" <<'END'
# Ask the kernel to write three bytes, then end.
.globl _start
_start:
    mov $4, %eax        # system call 4: write
    mov $1, %ebx        # where to: file descriptor 1
    mov $text, %ecx     # address of the bytes
    mov $3, %edx        # how many bytes
    int $0x80           # ask the kernel

    mov %eax, %ebx      # exit status: what write returned
    mov $1, %eax        # system call 1: exit
    int $0x80           # ask the kernel

text:
    .ascii "hi\n"
END
give "$dir/shadow.s" <<'END'
# Ask the kernel to open /etc/shadow for reading, then end.
.globl _start
_start:
    mov $5, %eax        # system call 5: open
    mov $name, %ebx     # address of the file name
    mov $0, %ecx        # 0: only for reading
    int $0x80           # ask the kernel

    neg %eax            # turn -13 into 13
    mov %eax, %ebx      # exit status: this number
    mov $1, %eax        # system call 1: exit
    int $0x80           # ask the kernel

name:
    .asciz "/etc/shadow"
END
give "$dir/call.c" <<'END'
/* call NUMBER [ARGUMENT ...]
 * Make one system call, and print what the kernel returns.
 * An argument that is not a number is passed as text. */
#include <stdio.h>
#include <stdlib.h>

int main(int argc, char **argv)
{
    long r[6] = { 0 }, result;

    for (int i = 1; i < argc && i <= 6; i++) {
        char *end;
        long number = strtol(argv[i], &end, 0);
        r[i - 1] = *end ? (long)argv[i] : number;
    }
    asm volatile ("int $0x80" : "=a"(result)
                  : "0"(r[0]), "b"(r[1]), "c"(r[2]),
                    "d"(r[3]), "S"(r[4]), "D"(r[5])
                  : "memory");
    printf("%ld\n", result);
    return 0;
}
END
cd "$dir" || exit 1
for name in halt hi shadow; do
  [[ -x $name ]] || { as "$L" /usr/bin/as -o "$name.o" "$name.s" && as "$L" ld -o "$name" "$name.o" && rm -f "$name.o"; } || exit 1
done
[[ -x call ]] || as "$L" gcc -O1 -o call call.c || exit 1

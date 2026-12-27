# Lesson 1.3: kernel, userland and distribution.

answer_kernel_version() { uname -v | grep -o 'Debian [0-9.]*' | cut -d ' ' -f 2; uname -v | grep -o 'Debian [0-9.-]*' | cut -d ' ' -f 2; }

answer_package_of_ps() { dpkg -S /usr/bin/ps | cut -d : -f 1; }

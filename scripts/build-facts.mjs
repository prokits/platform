#!/usr/bin/env node
/**
 * Writes content/linux-facts.ts from docs/curriculum/linux/facts.md, so that the articles' source lists, the history
 * timeline and the document share one set of facts.
 *
 *   node scripts/build-facts.mjs           write the file
 *   node scripts/build-facts.mjs --check   only say whether it is up to date (exit status 1 when it is not)
 *
 * It reads each entry's id, date, confidence, claim and sources ("as F-L01" is followed to the entry it names). A web
 * address says little to a reader, so every source has a title here: Wikipedia's are taken from the address, the rest
 * are in TITLES below. An entry the script cannot read, and a source with no title, stop it.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FROM = join(ROOT, "docs/curriculum/linux/facts.md");
const TO = join(ROOT, "content/linux-facts.ts");

/** What each source is, and who wrote or published it. */
const TITLES = {
  // Linux today
  "https://www.chiark.greenend.org.uk/~sgtatham/bugs.html": ["How to Report Bugs Effectively", "Simon Tatham, 1999"],
  "https://man7.org/linux/man-pages/man2/uname.2.html": ["uname(2)", "Linux manual page"],
  "https://www.zdnet.com/article/to-the-space-station-and-beyond-with-linux/": ["To the space station and beyond with Linux", "Steven Vaughan-Nichols, ZDNET, 6 May 2013"],
  "https://man7.org/tlpi/": ["The Linux Programming Interface", "Michael Kerrisk, No Starch Press, 2010"],
  "https://store.steampowered.com/hwsurvey/": ["Steam Hardware & Software Survey: November 2026", "Valve"],
  "https://www.redhat.com/en/services/training/ex200-red-hat-certified-system-administrator-rhcsa-exam": ["Red Hat Certified System Administrator exam", "Red Hat"],
  "https://training.linuxfoundation.org/certification/linux-foundation-certified-sysadmin-lfcs/": ["Linux Foundation Certified System Administrator", "The Linux Foundation"],
  "https://www.lpi.org/our-certifications/lpic-1-overview/": ["LPIC-1 Linux Administrator", "Linux Professional Institute"],
  // Incidents
  "https://sre.google/sre-book/effective-troubleshooting/": ["Site Reliability Engineering, chapter 12: Effective Troubleshooting", "Google, 2016"],
  "https://sre.google/sre-book/postmortem-culture/": ["Site Reliability Engineering, chapter 15: Postmortem Culture", "Google, 2016"],
  "https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/": ["Details of the Cloudflare outage on July 2, 2019", "John Graham-Cumming, Cloudflare, 12 July 2019"],
  // Access control
  "https://github.com/torvalds/linux/commit/91562895f8030cb9a0470b1db49de79346a69f91": ["ext4: properly sync file size update after O_SYNC direct IO", "Jan Kara's change, 13 October 2023"],
  "https://github.com/torvalds/linux/commit/936e114a245b6e38e0dbf706a67e7611fc993da1": ["iomap: update ki_pos a little later in iomap_dio_complete", "Christoph Hellwig's change, 1 June 2023"],
  "https://cdn.kernel.org/pub/linux/kernel/v6.x/ChangeLog-6.1.64": ["ChangeLog-6.1.64", "kernel.org, 28 November 2023"],
  "https://cdn.kernel.org/pub/linux/kernel/v6.x/ChangeLog-6.1.66": ["ChangeLog-6.1.66", "kernel.org, 8 December 2023"],
  "https://lwn.net/Articles/954285/": ["Ext4 data corruption in stable kernels", "LWN.net, December 2023, with its readers' comments"],
  "https://micronews.debian.org/2023/": ["Debian micronews, 2023", "Debian's short announcements"],
  "https://snapshot.debian.org/binary/linux-image-6.1.0-14-686-unsigned/": ["linux-image-6.1.0-14-686-unsigned", "Debian's archive of old packages; the trial was made by us"],
  "https://github.com/torvalds/linux": ["The source of Linux", "Torvalds's repository; counted by us with git"],
  "https://github.com/gregkh/linux": ["Linux, stable releases", "a copy of the stable repository; counted by us with git"],
  "https://lwn.net/Articles/1100241/": ["Development statistics for the 7.3 kernel", "Jonathan Corbet, LWN.net, 19 October 2026"],
  "https://cdn.kernel.org/pub/linux/kernel/v7.x/": ["Linux 7.4", "the source on kernel.org; counted and built by us"],
  "https://github.com/torvalds/linux/blob/v7.4/MAINTAINERS": ["MAINTAINERS", "in the source of Linux 7.4"],
  "https://lkml.iu.edu/hypermail/linux/kernel/1212.2/03058.html": ["Re: [Regression w/ patch] Media commit causes user space to misbehave", "Linus Torvalds on the kernel's mailing list, 23 December 2012"],
  "https://lkml.iu.edu/hypermail/linux/kernel/1809.2/00117.html": ["Linux 4.19-rc4 released, an apology, and a maintainership note", "Linus Torvalds on the kernel's mailing list, 16 September 2018"],
  "https://www.kernel.org/doc/html/latest/process/stable-kernel-rules.html": ["Everything you ever wanted to know about Linux -stable releases", "the kernel's documentation"],
  "https://www.kernel.org/doc/html/latest/process/conclave.html": ["Linux kernel project continuity", "the kernel's documentation"],
  "https://www.kernel.org/doc/html/latest/process/coding-assistants.html": ["AI Coding Assistants", "the kernel's documentation"],
  "https://lwn.net/Articles/910762/": ["A first look at Rust in the 6.1 kernel", "Jonathan Corbet, LWN.net, October 2022"],
  "https://lwn.net/Articles/1049831/": ["The (successful) end of the kernel Rust experiment", "LWN.net, December 2025"],
  "https://www.kernel.org/category/releases.html": ["Active kernel releases", "kernel.org"],
  "https://dl.fedoraproject.org/pub/fedora/linux/releases/45/Cloud/aarch64/images/": ["Fedora Cloud 45", "the image that the trials were made on, by us"],
  "https://github.com/fedora-selinux/selinux-policy": ["The SELinux policy of Fedora", "its source on GitHub; the rules of Fedora 45 were counted by us"],
  "https://man7.org/linux/man-pages/man2/clone.2.html": ["clone(2)", "Linux man-pages"],
  "https://man7.org/linux/man-pages/man2/unshare.2.html": ["unshare(2)", "Linux man-pages"],
  "https://man7.org/linux/man-pages/man7/pid_namespaces.7.html": ["pid_namespaces(7)", "Linux man-pages"],
  "https://man7.org/linux/man-pages/man7/cgroups.7.html": ["cgroups(7)", "Linux man-pages"],
  "https://packages.debian.org/trixie/docker.io": ["docker.io", "Debian's package of Docker; the trial was made by us"],
  "https://www.docker.com/blog/docker-0-9-introducing-execution-drivers-and-libcontainer/": ["Docker 0.9: introducing execution drivers and libcontainer", "Docker's blog, 10 March 2014"],
  "https://opencontainers.org/about/overview/": ["About the Open Container Initiative", "opencontainers.org"],
  "https://speakerdeck.com/jbeda/containers-at-scale": ["Containers At Scale", "Joe Beda's slides for GlueCon, May 2014"],
  "https://www.theregister.com/2014/05/23/google_containerization_two_billion/": ["Google: 'EVERYTHING at Google runs in a container'", "The Register, 23 May 2014"],
  "https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/": ["Large-scale cluster management at Google with Borg", "Google, EuroSys 2015"],
  "https://kubernetes.io/blog/2024/06/06/10-years-of-kubernetes/": ["10 years of Kubernetes", "the Kubernetes blog, 6 June 2024"],
  "https://kubernetes.io/docs/concepts/workloads/pods/": ["Pods", "Kubernetes documentation"],
  "https://kubernetes.io/blog/2022/05/03/dockershim-historical-context/": ["Dockershim: the historical context", "the Kubernetes blog, 3 May 2022"],
  "https://docs.docker.com/engine/network/packet-filtering-firewalls/": ["Packet filtering and firewalls", "Docker documentation"],
  "https://docs.docker.com/engine/security/": ["Docker Engine security", "Docker documentation"],
  "https://docs.docker.com/engine/security/seccomp/": ["Seccomp security profiles for Docker", "Docker documentation"],
  "https://docs.docker.com/reference/cli/docker/container/stop/": ["docker container stop", "Docker documentation"],
  "https://docs.docker.com/engine/logging/drivers/json-file/": ["JSON File logging driver", "Docker documentation"],
  "https://docs.kernel.org/scheduler/sched-eevdf.html": ["EEVDF Scheduler", "the kernel's documentation"],
  "https://man7.org/linux/man-pages/man7/sched.7.html": ["sched(7)", "Linux man-pages"],
  "https://docs.kernel.org/accounting/psi.html": ["PSI: Pressure Stall Information", "the kernel's documentation"],
  "https://lwn.net/Articles/759781/": ["Tracking pressure-stall information", "Jonathan Corbet, LWN.net, July 2018"],
  "https://kernelnewbies.org/Linux_4.20": ["Linux 4.20", "Kernel Newbies, December 2018"],
  "https://www.brendangregg.com/FlameGraphs/cpuflamegraphs.html": ["CPU Flame Graphs", "Brendan Gregg"],
  "https://www.brendangregg.com/flamegraphs.html": ["Flame Graphs", "Brendan Gregg"],
  "https://nee.lv/2021/02/28/How-I-cut-GTA-Online-loading-times-by-70/": ["How I cut GTA Online loading times by 70%", "t0st, 28 February 2021"],
  "https://github.com/torvalds/linux/blob/v6.1/include/linux/jiffies.h": ["include/linux/jiffies.h", "Linux 6.1, the source"],
  "https://github.com/torvalds/linux/blob/v6.1/block/blk-core.c": ["block/blk-core.c", "Linux 6.1, the source"],
  "https://fedoraproject.org/wiki/Changes/fno-omit-frame-pointer": ["Changes/fno-omit-frame-pointer", "Fedora Project"],
  "https://ubuntu.com/blog/ubuntu-performance-engineering-with-frame-pointers-by-default": ["Performance engineering on Ubuntu leaps forward with frame pointers by default", "Canonical"],
  "https://www.brendangregg.com/Articles/Netflix_Linux_Perf_Analysis_60s.pdf": ["Linux Performance Analysis in 60,000 Milliseconds", "Netflix, 30 November 2015"],
  "https://openzfs.github.io/openzfs-docs/License.html": ["License", "OpenZFS documentation"],
  "https://docs.podman.io/en/latest/": ["What is Podman?", "Podman documentation"],
  "https://www.docker.com/blog/docker-11-year-anniversary/": ["Docker’s 11-year anniversary", "Docker's blog, March 2024"],
  "https://kubernetes.io/docs/concepts/overview/": ["Overview", "Kubernetes documentation"],
  "https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/": ["Resource Management for Pods and Containers", "Kubernetes documentation"],
  "https://github.com/opencontainers/runc/security/advisories/GHSA-xr7r-f8xq-vfvv": ["Several container breakouts due to internally leaked fds", "runc's security advisory, January 2024"],
  "https://github.com/p8952/bocker": ["Bocker", "Docker implemented in around 100 lines of bash"],
  "https://endoflife.date/kubernetes": ["Kubernetes: release and support dates", "endoflife.date"],
  "https://endoflife.date/docker-engine": ["Docker Engine: release and support dates", "endoflife.date"],
  "https://endoflife.date/podman": ["Podman: release and support dates", "endoflife.date"],
  "https://www.cncf.io/reports/the-cncf-annual-cloud-native-survey/": ["The CNCF Annual Cloud Native Survey", "Cloud Native Computing Foundation, 20 January 2026"],
  "https://man7.org/linux/man-pages/man7/capabilities.7.html": ["capabilities(7)", "Linux man-pages"],
  "https://lwn.net/Articles/486306/": ["CAP_SYS_ADMIN: the new root", "Michael Kerrisk, LWN.net, 14 March 2012"],
  "https://source.android.com/docs/security/features/selinux": ["Security-Enhanced Linux in Android", "Android Open Source Project"],
  "https://www.redhat.com/en/blog/latest-container-exploit-runc-can-be-blocked-selinux": ["Latest container exploit (runc) can be blocked by SELinux", "Dan Walsh, Red Hat, 28 February 2019"],
  // SSH and the web
  "https://www.openssh.org/history.html": ["Project history", "OpenSSH"],
  "https://www.openssh.org/pq.html": ["OpenSSH: post-quantum cryptography", "OpenSSH"],
  "https://www.openssh.org/txt/release-10.0": ["OpenSSH 10.0 release notes", "9 April 2025"],
  "https://www.openssh.org/txt/release-9.0": ["OpenSSH 9.0 release notes", "8 April 2022"],
  "https://www.rfc-editor.org/rfc/rfc4252.txt": ["RFC 4252: The Secure Shell (SSH) Authentication Protocol", "T. Ylonen and C. Lonvick, January 2006"],
  "https://rsync.samba.org/tech_report/": ["The rsync algorithm", "Andrew Tridgell and Paul Mackerras, Australian National University"],
  "https://www.w3.org/Protocols/HTTP/AsImplemented.html": ["The Original HTTP as defined in 1991", "Tim Berners-Lee, W3C"],
  "http://www.kegel.com/c10k.html": ["The C10K problem", "Dan Kegel"],
  "https://letsencrypt.org/about/": ["About Let's Encrypt", "Internet Security Research Group"],
  "https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/": ["Ballot SC-081v3: a schedule of reducing validity", "CA/Browser Forum, 11 April 2025"],
  "https://cabforum.org/working-groups/server/baseline-requirements/requirements/": ["Baseline Requirements for TLS Server Certificates", "CA/Browser Forum"],
  "https://www.w3.org/People/Berners-Lee/FAQ.html": ["Frequently asked questions", "Tim Berners-Lee, W3C"],
  // Security and backups
  "https://www.mit.edu/~eichin/virus/chronology.html": ["With Microscope and Tweezers: Chronology", "Mark W. Eichin and Jon A. Rochlis, MIT, 1989"],
  "https://www.mit.edu/~eichin/virus/strategies.html": ["With Microscope and Tweezers: Strategies", "Mark W. Eichin and Jon A. Rochlis, MIT, 1989"],
  "https://www.mit.edu/~eichin/virus/program.html": ["With Microscope and Tweezers: The Program", "Mark W. Eichin and Jon A. Rochlis, MIT, 1989"],
  "https://www.mit.edu/~eichin/virus/dict.html": ["With Microscope and Tweezers: Built-in Dictionary", "Mark W. Eichin and Jon A. Rochlis, MIT, 1989"],
  "https://www.mit.edu/~eichin/virus/conclusion.html": ["With Microscope and Tweezers: Conclusion", "Mark W. Eichin and Jon A. Rochlis, MIT, 1989"],
  "https://law.resource.org/pub/us/case/reporter/F2/928/928.F2d.504.90-1336.774.html": ["United States v. Morris, 928 F.2d 504", "United States Court of Appeals, Second Circuit, 7 March 1991"],
  "https://www.gao.gov/assets/imtec-89-57.pdf": ["Virus Highlights Need for Improved Internet Management", "US General Accounting Office, June 1989"],
  "https://www.rfc-editor.org/rfc/rfc1135.txt": ["RFC 1135: The Helminthiasis of the Internet", "Joyce K. Reynolds, December 1989"],
  "https://lwn.net/Articles/324251/": ["nftables announced", "Patrick McHardy, 18 March 2009, on LWN"],
  "https://kernelnewbies.org/Linux_3.13": ["Linux 3.13", "Kernel Newbies"],
  "https://wiki.debian.org/nftables": ["nftables", "Debian wiki"],
  "https://www.openssh.org/txt/release-9.8": ["OpenSSH 9.8 release notes", "1 July 2024"],
  "https://security-tracker.debian.org/tracker/CVE-2024-6387": ["CVE-2024-6387", "Debian security tracker"],
  "https://web.mit.edu/Saltzer/www/publications/protection/Basic.html": ["The Protection of Information in Computer Systems", "Jerome H. Saltzer and Michael D. Schroeder, 1975"],
  "https://www.cisa.gov/sites/default/files/publications/data_backup_options.pdf": ["Data Backup Options", "Paul Ruggiero and Matthew A. Heckathorn, US-CERT, 2012"],
  "https://about.gitlab.com/blog/2017/02/01/gitlab-dot-com-database-incident/": ["GitLab.com database incident", "GitLab, 1 February 2017"],
  "https://thenextweb.com/news/how-pixars-toy-story-2-was-deleted-twice-once-by-technology-and-again-for-its-own-good": ["How Pixar's Toy Story 2 was deleted twice", "The Next Web, with Oren Jacob, 21 May 2012"],
  "https://www.blocksandfiles.com/data-protection/2023/03/23/ovhcloud-must-pay-damages-for-lost-backup-data/1594496": ["OVHcloud must pay damages for lost backup data", "Blocks and Files, 23 March 2023"],
  "https://www.infoworld.com/article/2608076/murder-in-the-amazon-cloud.html": ["Murder in the Amazon cloud", "Paul Venezia, InfoWorld, 23 June 2014"],
  "https://ko.wikipedia.org/wiki/%EA%B5%AD%EA%B0%80%EC%A0%95%EB%B3%B4%EC%9E%90%EC%9B%90%EA%B4%80%EB%A6%AC%EC%9B%90_%ED%99%94%EC%9E%AC": ["The fire at the National Information Resources Service (in Korean)", "Wikipedia"],
  "https://en.yna.co.kr/view/AEN20250926011751315": ["Fire at a state data centre in Daejeon", "Yonhap, 26 September 2025"],
  "https://restic.readthedocs.io/en/stable/100_references.html": ["References: the design of restic", "restic documentation"],
  "https://groups.google.com/g/ansible-project/c/djZklLE2wIE": ["AnsibleWorks is now Ansible", "Michael DeHaan, Ansible mailing list, January 2014"],
  // Networking
  "https://www.rfc-editor.org/rfc/rfc826.txt": ["RFC 826: An Ethernet Address Resolution Protocol", "David C. Plummer, November 1982"],
  "https://www.rfc-editor.org/rfc/rfc801.txt": ["RFC 801: NCP/TCP Transition Plan", "J. Postel, November 1981"],
  "https://www.rfc-editor.org/rfc/rfc793.txt": ["RFC 793: Transmission Control Protocol", "September 1981"],
  "https://www.rfc-editor.org/rfc/rfc1918.txt": ["RFC 1918: Address Allocation for Private Internets", "February 1996"],
  "https://www.rfc-editor.org/rfc/rfc5737.txt": ["RFC 5737: IPv4 Address Blocks Reserved for Documentation", "January 2010"],
  "https://www.nro.net/ipv4-free-pool-depleted/": ["Free Pool of IPv4 Address Space Depleted", "Number Resource Organization, 3 February 2011"],
  "https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/": ["More details about the October 4 outage", "Santosh Janardhan, Engineering at Meta, 5 October 2021"],
  "https://www.iana.org/domains/root/servers": ["Root Servers", "IANA"],
  // Storage
  "https://btrfs.readthedocs.io/en/latest/Status.html": ["Status", "Btrfs documentation"],
  "https://www.cs.cmu.edu/~garth/RAIDpaper/Patterson88.pdf": ["A Case for Redundant Arrays of Inexpensive Disks (RAID)", "D. A. Patterson, G. Gibson and R. H. Katz, SIGMOD 1988"],
  "https://lwn.net/Articles/322823/": ["ext4 and data loss", "Jonathan Corbet, LWN.net, 11 March 2009"],
  "https://docs.kernel.org/filesystems/ramfs-rootfs-initramfs.html": ["Ramfs, rootfs and initramfs", "The Linux kernel documentation"],
  "https://docs.kernel.org/filesystems/ext4/journal.html": ["Journal (jbd2)", "The Linux kernel documentation"],
  "https://www.backblaze.com/cloud-storage/resources/hard-drive-test-data": ["Hard drive data and stats", "Backblaze"],
  // Time
  "https://www.debian.org/releases/trixie/release-notes/whats-new.en.html": ["What's new in Debian 13", "Debian release notes"],
  "https://www.rfc-editor.org/rfc/rfc958.txt": ["RFC 958: Network Time Protocol (NTP)", "D. L. Mills, September 1985"],
  "https://www.rfc-editor.org/rfc/rfc5905.txt": ["RFC 5905: Network Time Protocol Version 4", "D. Mills and others, June 2010"],
  "https://en.wikipedia.org/wiki/David_L._Mills": ["David L. Mills", "Wikipedia"],
  "https://www.bipm.org/en/cgpm-2022/resolution-4": ["Resolution 4: On the use and future development of UTC", "General Conference on Weights and Measures, 2022"],
  "https://www.bipm.org/en/cgpm-2026/resolution-5": ["Resolution 5: On the technical actions needed to ensure the continuity of UTC", "General Conference on Weights and Measures, 2026"],
  "https://en.wikipedia.org/wiki/Leap_second": ["Leap second", "Wikipedia"],
  // Unix
  "https://www.nokia.com/bell-labs/about/dennis-m-ritchie/hist.html": ["The Evolution of the Unix Time-sharing System", "Dennis M. Ritchie, 1979"],
  "https://www.nokia.com/bell-labs/about/dennis-m-ritchie/1stEdman.html": ["A note on the first edition Unix manual", "Dennis M. Ritchie"],
  "https://www.nokia.com/bell-labs/about/dennis-m-ritchie/mdmpipe.html": ["The 1964 memo that asked for pipes, with a scan", "Doug McIlroy, kept by Dennis M. Ritchie"],
  "https://www.nokia.com/bell-labs/about/dennis-m-ritchie/chist.html": ["The Development of the C Language", "Dennis M. Ritchie, 1993"],
  "https://swtch.com/~rsc/regexp/regexp1.html": ["Regular Expression Matching Can Be Simple And Fast", "Russ Cox, January 2007"],
  "https://www.nokia.com/bell-labs/about/dennis-m-ritchie/cacm.html": ["The UNIX Time-Sharing System", "Dennis M. Ritchie and Ken Thompson, CACM, July 1974"],
  "https://9p.io/who/dmr/mdmpipe.pdf": ["The 1964 memo that asked for pipes: the scan", "Doug McIlroy, 11 October 1964"],
  "https://multicians.org/fjcc1.html": ["Introduction and Overview of the Multics System", "F. J. Corbató and V. A. Vyssotsky, 1965"],
  "https://multicians.org/history.html": ["Multics history", "multicians.org"],
  "https://multicians.org/chrono.html": ["Multics chronology", "multicians.org"],
  "https://multicians.org/unix.html": ["Unix and Multics", "Tom Van Vleck, multicians.org"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=PDP7-Unix/sys/s3.s": ["sys/s3.s, the kernel of PDP-7 Unix", "about 1970, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=V3/man/man2/pipe.2": ["pipe, in the Third Edition Unix manual", "15 January 1973, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=V3/man/man1/sh.1": ["sh, in the Third Edition Unix manual", "1973, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=V4/usr/sys/dmr/pipe.c": ["dmr/pipe.c, the Fourth Edition Unix kernel", "1973, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=V6/usr/sys/ken/pipe.c": ["ken/pipe.c, the Sixth Edition Unix kernel", "1975, The Unix Heritage Society"],
  "https://people.eecs.berkeley.edu/~brewer/cs262/unix.pdf": ["The UNIX Time-Sharing System, as first printed", "Dennis M. Ritchie and Ken Thompson, CACM, July 1974"],
  "https://doc.cat-v.org/unix/pipes/": ["The 1964 memo on pipes, retyped", "Doug McIlroy, copy at cat-v.org"],
  "https://www.cs.dartmouth.edu/~doug/reader.pdf": ["A Research UNIX Reader", "M. D. McIlroy, 1987"],
  "https://lists.busybox.net/pipermail/busybox/2010-December/074114.html": ["Understanding the bin, sbin, usr/bin, usr/sbin split", "Rob Landley, BusyBox mailing list, 2010"],
  "https://notes.zachmanson.com/rob-pikes-lesson-in-shortcuts/": ["A lesson in shortcuts", "Rob Pike, 2012, a copy"],
  "https://patents.google.com/patent/US4135240A/en": ["US patent 4,135,240, Protection of data file contents", "Dennis M. Ritchie, filed 9 July 1973"],
  "https://9p.io/7thEdMan/vol2/password": ["Password Security: A Case History", "Robert Morris and Ken Thompson, 1978, in the Seventh Edition manual"],
  "https://rist.tech.cornell.edu/6431papers/MorrisThompson1979.pdf": ["Password Security: A Case History", "Robert Morris and Ken Thompson, CACM, November 1979"],
  "https://github.com/openssl/openssl/commit/4817504d069b4c5082161b02a22116ad75f822b1": ["Support for TLS/DTLS heartbeats, a commit to OpenSSL", "31 December 2011"],
  "https://www.rfc-editor.org/rfc/rfc6520.txt": ["RFC 6520, TLS and DTLS Heartbeat Extension", "R. Seggelmann, M. Tuexen and M. Williams, February 2012"],
  "http://veridicalsystems.com/blog/of-money-responsibility-and-pride/": ["Of Money, Responsibility, and Pride", "Steve Marquess, 12 April 2014"],
  "https://www.mail-archive.com/xz-devel@tukaani.org/msg00567.html": ["Re: [xz-devel] XZ for Java", "Lasse Collin, 8 June 2022"],
  "https://metadata.ftp-master.debian.org/changelogs//main/x/xz-utils/xz-utils_5.8.1-1+deb13u2_changelog": ["Changelog of Debian's xz-utils", "The Debian Project"],
  "https://metadata.ftp-master.debian.org/changelogs//main/o/openssl/openssl_3.5.9-1~deb13u1_changelog": ["Changelog of Debian's openssl", "The Debian Project"],
  "https://nvd.nist.gov/vuln/detail/CVE-2008-0166": ["CVE-2008-0166", "National Vulnerability Database"],
  "https://reproducible-builds.org/docs/definition/": ["When is a build reproducible?", "reproducible-builds.org"],
  "https://reproducible-builds.org/citests/": ["Continuous tests", "reproducible-builds.org"],
  "https://openssf.org/blog/2024/04/15/open-source-security-openssf-and-openjs-foundations-issue-alert-for-social-engineering-takeovers-of-open-source-projects/": ["Alert for social engineering takeovers of open source projects", "OpenSSF and OpenJS Foundations, 15 April 2024"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=V1/init.s": ["init.s, First Edition Unix", "1971, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=V7/usr/src/cmd/init.c": ["init.c, Seventh Edition Unix", "1979, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=V7/etc/rc": ["/etc/rc, Seventh Edition Unix", "1979, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=SysIII/etc/inittab": ["/etc/inittab, Unix System III", "June 1980, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=SysIII/etc/rc": ["/etc/rc, Unix System III", "June 1980, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=4.3BSD/usr/src/etc/fingerd.c": ["fingerd.c, 4.3BSD", "1985, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=4.3BSD-Reno/src/libexec/fingerd/fingerd.c": ["fingerd.c, 4.3BSD-Reno", "1990, The Unix Heritage Society"],
  "https://man7.org/linux/man-pages/man3/gets.3.html": ["gets(3)", "Linux man-pages"],
  "https://www.debian.org/vote/2019/vote_002": ["General Resolution: Init systems and systemd", "The Debian Project, December 2019"],
  "https://www.alpinelinux.org/about/": ["About Alpine Linux", "Alpine Linux"],
  "https://voidlinux.org/": ["Void Linux", "Void Linux"],
  "https://packages.debian.org/trixie/cron": ["cron in Debian 13: /etc/init.d/cron and cron.service", "The Debian Project"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=V1/man/man2/write.2": ["write, in the First Edition Unix manual", "3 November 1971, The Unix Heritage Society"],
  "https://web.archive.org/web/2012/http://web.cecs.pdx.edu/~kirkenda/joy84.html": ["Interview with Bill Joy", "Unix Review, August 1984, a copy"],
  "https://stackoverflow.blog/2017/05/23/stack-overflow-helping-one-million-developers-exit-vim/": ["Helping One Million Developers Exit Vim", "Stack Overflow, 23 May 2017"],
  "https://law.justia.com/cases/federal/district-courts/FSupp/552/131/1525975/": ["United States v. AT&T, 552 F. Supp. 131", "United States District Court, District of Columbia, 1982"],
  "https://www.oreilly.com/openbook/opensources/book/kirkmck.html": ["Twenty Years of Berkeley Unix", "Marshall Kirk McKusick, in Open Sources, O'Reilly, 1999"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=4.2BSD/usr/src/ucb/whois.c": ["whois.c, 4.2BSD", "10 June 1983, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=4.2BSD/usr/man/man2/socket.2": ["socket, in the 4.2BSD manual", "18 July 1983, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=4.2BSD/etc/services": ["/etc/services, 4.2BSD", "1983, The Unix Heritage Society"],
  "https://www.rfc-editor.org/rfc/rfc954.txt": ["RFC 954, NICNAME/WHOIS", "K. Harrenstien, M. Stahl and E. Feinler, October 1985"],
  "https://9p.io/who/dmr/bsdi/920420.complaint.txt": ["USL v. BSDI: the first complaint", "Unix System Laboratories, 20 April 1992, kept by Dennis M. Ritchie"],
  "https://9p.io/who/dmr/bsdi/920724.complaint.txt": ["USL v. BSDI and the University of California: the amended complaint", "Unix System Laboratories, 24 July 1992, kept by Dennis M. Ritchie"],
  "https://9p.io/who/dmr/bsdi/920714.release.txt": ["Press release on the lawsuit", "Berkeley Software Design, Inc., 14 July 1992, kept by Dennis M. Ritchie"],
  "https://9p.io/who/dmr/bsdi/930303.ruling.txt": ["USL v. BSDI: the ruling on a preliminary injunction", "Judge Dickinson R. Debevoise, 3 March 1993, kept by Dennis M. Ritchie"],
  "https://9p.io/who/dmr/bsdi/930119.mckusick.decl.2.txt": ["Second declaration of Kirk McKusick", "January 1993, kept by Dennis M. Ritchie"],
  "https://9p.io/who/dmr/bsdi/930120.oppose.2.txt": ["BSDI's reply brief", "January 1993, kept by Dennis M. Ritchie"],
  "https://9p.io/who/dmr/bsdi/USLsettlement.pdf": ["The settlement between USL and the University of California", "4 February 1994, a scan kept by Dennis M. Ritchie"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=Net2/usr/src/usr.bin/whois/whois.c": ["whois.c, Networking Release 2", "1991, The Unix Heritage Society"],
  "https://www.gnu.org/licenses/bsd.html": ["The BSD License Problem", "Richard Stallman, GNU project"],
  "https://www.freebsd.org/copyright/license/": ["The 4.4BSD copyright, with the change of 1999", "the FreeBSD project"],
  "https://man7.org/linux/man-pages/man1/ps.1.html": ["ps(1)", "the Linux manual pages"],
  "http://gondwanaland.com/meta/history/interview.html": ["The Choice of a GNU Generation: an interview with Linus Torvalds", "Mike Linksvayer, Meta, November 1993"],
  // GNU
  "https://www.gnu.org/gnu/initial-announcement.en.html": ["The first announcement of GNU", "Richard Stallman, 27 September 1983"],
  "https://www.gnu.org/gnu/linux-and-gnu.en.html": ["Linux and the GNU System", "Richard Stallman, GNU project"],
  "https://www.gnu.org/gnu/thegnuproject.en.html": ["The GNU Project", "Richard Stallman, first published in Open Sources, O'Reilly, 1999"],
  "https://www.oreilly.com/openbook/freedom/ch01.html": ["Free as in Freedom, chapter 1: For Want of a Printer", "Sam Williams, O'Reilly, 2002"],
  "https://www.gnu.org/philosophy/free-sw.en.html": ["What is Free Software?", "GNU project"],
  "https://www.gnu.org/licenses/old-licenses/gpl-2.0.txt": ["GNU General Public License, version 2", "Free Software Foundation, June 1991"],
  "https://www.free-soft.org/gpl_history/emacs_gpl.html": ["GNU Emacs General Public License", "Free Software Foundation, 1988, a copy"],
  "https://www.gnu.org/licenses/gpl-faq.html": ["Frequently asked questions about the GNU licences", "GNU project"],
  "https://www.gnu.org/licenses/why-affero-gpl.html": ["Why the Affero GPL", "GNU project"],
  "https://www.gnu.org/bulletins/bull11.html": ["GNU's Bulletin, volume 1, number 11", "Free Software Foundation, June 1991"],
  "https://www.gnu.org/software/hurd/history.html": ["History of the Hurd", "GNU project"],
  "https://www.gnu.org/philosophy/pragmatic.en.html": ["Copyleft: Pragmatic Idealism", "Richard Stallman, GNU project"],
  "https://groups.google.com/group/comp.os.linux.misc/msg/7781d4221fceedb2": ["Lignux, what's the matter with you people?", "Linus Torvalds, comp.os.linux.misc, 3 June 1996, in Google's archive"],
  "http://www.catb.org/jargon/html/C/copycenter.html": ["copycenter", "The Jargon File"],
  // Distributions
  "http://www.slackware.com/announce/1.0.php": ["ANNOUNCE: Slackware Linux 1.00", "Patrick Volkerding, comp.os.linux, 16 July 1993"],
  "https://www.ibiblio.org/pub/historic-linux/distributions/sls-1.03/ChangeLog": ["ChangeLog of SLS 1.03", "Peter MacDonald, 1992 to 1993, ibiblio"],
  "https://www.ibiblio.org/pub/historic-linux/distributions/sls-1.03/read.me": ["read.me of SLS 1.03", "Softlanding Software, 1993, ibiblio"],
  "https://www.ibiblio.org/pub/historic-linux/distributions/sls-1.03/notice": ["notice of SLS 1.03", "Softlanding Software, 1993, ibiblio"],
  "https://www.linuxjournal.com/article/2750": ["Interview with Patrick Volkerding", "Phil Hughes, Linux Journal, 1 April 1994"],
  "https://groups.google.com/g/comp.os.linux.development/c/Md3Modzg5TU": ["New release under development; suggestions requested", "Ian Murdock, comp.os.linux.development, 16 August 1993"],
  "https://www.debian.org/doc/manuals/project-history/manifesto.en.html": ["The Debian Manifesto", "Ian Murdock, revised 6 January 1994"],
  "https://www.ibiblio.org/pub/historic-linux/distributions/slackware-1.1.2/xap1/diskxap1": ["diskxap1, the list of a Slackware floppy", "Slackware 1.1.2, 1994, ibiblio"],
  "https://www.ibiblio.org/pub/historic-linux/distributions/slackware-1.1.2/xap1/": ["Slackware 1.1.2, series XAP, disk 1", "1994, ibiblio"],
  "https://www.ibiblio.org/pub/historic-linux/distributions/debian-0.91/debian-0.91/CHANGES-0.91": ["CHANGES-0.91", "Debian 0.91, January 1994, ibiblio"],
  "https://www.ibiblio.org/pub/historic-linux/distributions/debian-0.91/debian-0.91/RELEASE-0.91": ["RELEASE-0.91", "Debian 0.91, January 1994, ibiblio"],
  "https://www.ibiblio.org/pub/historic-linux/distributions/debian-0.91/ChangeLog": ["ChangeLog, with the dates of the first releases", "Debian 0.91, January 1994, ibiblio"],
  "https://packages.debian.org/trixie/jq": ["Package: jq", "Debian 13"],
  "https://fedoraproject.org/wiki/History_of_Red_Hat_Linux": ["History of Red Hat Linux", "Fedora Project"],
  "https://www.ibiblio.org/pub/historic-linux/distributions/redhat-mothers-day-1.1/RedHat-FAQ": ["Red Hat Commercial Linux FAQ, version 1.38", "Donnie Barnes, July 1995, ibiblio"],
  "https://lwn.net/Articles/56947/": ["Red Hat Linux ends - now what?", "Joe Brockmeier, LWN.net, 5 November 2003"],
  "https://blog.centos.org/2020/12/future-is-centos-stream/": ["CentOS Project shifts focus to CentOS Stream", "CentOS Project, 8 December 2020"],
  "https://www.redhat.com/en/blog/furthering-evolution-centos-stream": ["Furthering the evolution of CentOS Stream", "Mike McGrath, Red Hat, 21 June 2023"],
  "https://www.redhat.com/en/blog/red-hats-commitment-open-source-response-gitcentosorg-changes": ["Red Hat's commitment to open source: A response to the git.centos.org changes", "Mike McGrath, Red Hat, 26 June 2023"],
  "https://rockylinux.org/news/keeping-open-source-open": ["Keeping Open Source Open", "Rocky Enterprise Software Foundation, 29 June 2023"],
  "https://sfconservancy.org/blog/2023/jun/23/rhel-gpl-analysis/": ["A Comprehensive Analysis of the GPL Issues With the Red Hat Enterprise Linux (RHEL) Business Model", "Bradley M. Kühn, Software Freedom Conservancy, 23 June 2023"],
  "https://almalinux.org/blog/future-of-almalinux/": ["The Future of AlmaLinux is Bright", "benny Vasquez, AlmaLinux OS Foundation, 13 July 2023"],
  "https://lists.ubuntu.com/archives/ubuntu-announce/2004-October/000003.html": ["Announcing Ubuntu 4.10 “The Warty Warthog Release”", "Mark Shuttleworth, ubuntu-announce, 20 October 2004"],
  "https://www.freedesktop.org/software/systemd/man/latest/os-release.html": ["os-release(5)", "systemd's manual"],
  "https://github.com/which-distro/os-release": ["A collection of os-release files", "which-distro"],
  "https://www.debian.org/social_contract.1.0": ["Debian Social Contract, version 1.0", "Debian Project, 5 July 1997"],
  "https://metadata.ftp-master.debian.org/changelogs//main/j/jq/jq_1.7.1-6+deb13u4_changelog": ["Debian's change log of jq", "Debian Project, 23 September 2026"],
  "https://www.debian.org/doc/debian-policy/ch-controlfields.html": ["Debian Policy Manual, chapter 5: control files and their fields", "Debian Project"],
  "https://www.debian.org/doc/manuals/developers-reference/pkgs.en.html": ["Debian Developer's Reference, chapter 5: managing packages", "Debian Project"],
  "https://github.com/jqlang/jq/releases": ["jq's releases", "jqlang, GitHub"],
  "https://www.debian.org/News/2025/20250809": ["Debian 13 “trixie” released", "Debian Project, 9 August 2025"],
  // Linux
  "https://groups.google.com/g/comp.os.minix/c/dlNtH7RRrGA/m/SwRavCzVE7gJ": ["What would you like to see most in minix?", "Linus Torvalds, comp.os.minix, August 1991, in Google's archive"],
  "https://www.cs.cmu.edu/~awb/linux.history.html": ["LINUX's History", "Linus Torvalds, 31 July 1992: his early posts, with his comments"],
  "https://mirrors.edge.kernel.org/pub/linux/kernel/Historic/linux-0.01.tar.gz": ["The source of Linux 0.01", "September 1991, kernel.org"],
  "https://mirrors.edge.kernel.org/pub/linux/kernel/Historic/old-versions/RELNOTES-0.01": ["Notes for linux release 0.01", "Linus Torvalds, September 1991, kernel.org"],
  "https://mirrors.edge.kernel.org/pub/linux/kernel/Historic/old-versions/RELNOTES-0.12": ["Release notes for Linux v0.12", "Linus Torvalds, January 1992, kernel.org"],
  "https://www.oreilly.com/openbook/opensources/book/appa.html": ["The Tanenbaum-Torvalds Debate", "the thread of January 1992, in Open Sources, O'Reilly, 1999, appendix A"],
  "https://www.cs.vu.nl/~ast/brown/": ["Some Notes on the \"Who wrote Linux\" Kerfuffle", "Andrew S. Tanenbaum, 2004"],
  "https://www.cs.vu.nl/~ast/intel/": ["An Open Letter to Intel", "Andrew S. Tanenbaum, 2017"],
  "https://spectrum.ieee.org/nasa-designed-perseverance-helicopter-rover-fly-autonomously-mars": ["How NASA Designed a Helicopter That Could Fly Autonomously on Mars", "Evan Ackerman, IEEE Spectrum, 17 February 2021"],
  "https://www.kernel.org/doc/html/latest/process/license-rules.html": ["Linux kernel licensing rules", "the kernel's documentation"],
  "https://github.com/torvalds/linux/blob/master/COPYING": ["COPYING", "the Linux kernel source"],
  "https://github.com/torvalds/linux/blob/master/LICENSES/exceptions/Linux-syscall-note": ["LICENSES/exceptions/Linux-syscall-note", "the Linux kernel source"],
  "https://www.kernel.org/doc/html/latest/process/2.Process.html": ["How the development process works", "the kernel's documentation"],
  "https://github.com/torvalds/linux/blob/master/arch/x86/entry/syscalls/syscall_32.tbl": ["arch/x86/entry/syscalls/syscall_32.tbl", "the Linux kernel source"],
  "https://github.com/torvalds/linux/blob/master/arch/x86/entry/syscalls/syscall_64.tbl": ["arch/x86/entry/syscalls/syscall_64.tbl", "the Linux kernel source"],
  "https://www.kernel.org/releases.json": ["Kernel releases", "kernel.org"],
  "https://www.kernel.org/doc/html/latest/admin-guide/LSM/Yama.html": ["Yama", "the kernel's documentation"],
  // Distributions
  "https://www.debian.org/doc/manuals/project-history/intro.en.html": ["A Brief History of Debian: introduction", "the Debian project"],
  "https://www.debian.org/doc/manuals/project-history/detailed.en.html": ["A Brief History of Debian: a detailed history", "the Debian project"],
  "https://www.debian.org/devel/tech-ctte": ["Decisions of the technical committee", "the Debian project"],
  "https://wiki.ubuntu.com/Releases": ["Ubuntu releases", "Ubuntu wiki"],
  "https://www.debian.org/releases/": ["Debian releases", "the Debian project"],
  "https://www.debian.org/releases/trixie/release-notes/issues.en.html": ["Release notes for Debian 13: issues to be aware of", "the Debian project"],
  "https://www.debian.org/releases/stretch/amd64/release-notes.en.txt": ["Release notes for Debian 9", "the Debian project, 2017"],
  "https://endoflife.date/": ["Release and support dates", "endoflife.date"],
  "https://endoflife.date/ubuntu": ["Ubuntu: release and support dates", "endoflife.date"],
  "https://endoflife.date/debian": ["Debian: release and support dates", "endoflife.date"],
  "https://endoflife.date/linux": ["Linux kernel: release and support dates", "endoflife.date"],
  // Administration
  "https://www.sudo.ws/about/history/": ["A Brief History of Sudo", "Todd C. Miller, sudo.ws"],
  "https://github.com/sudo-project/sudo/blob/main/plugins/sudoers/check.c": ["plugins/sudoers/check.c", "the sudo source"],
  "http://0pointer.de/blog/projects/systemd.html": ["Rethinking PID 1", "Lennart Poettering, April 2010"],
  "https://www.in-ulm.de/~mascheck/various/shebang/": ["The #! magic", "Sven Mascheck"],
  "https://www.rfc-editor.org/rfc/rfc882.txt": ["RFC 882: Domain Names, Concepts and Facilities", "P. Mockapetris, November 1983"],
  "https://www.ssh.com/academy/ssh/port": ["How SSH got port number 22", "Tatu Ylönen, ssh.com"],
  "https://www.openwall.com/lists/oss-security/2024/03/29/4": ["Backdoor in upstream xz/liblzma leading to ssh server compromise", "Andres Freund, oss-security, 29 March 2024"],
  "https://about.gitlab.com/blog/2017/02/10/postmortem-of-database-outage-of-january-31/": ["Postmortem of database outage of January 31", "GitLab, 10 February 2017"],
  "https://man7.org/linux/man-pages/man1/strace.1.html": ["strace(1)", "Linux manual page"],
  "https://github.com/strace/strace/blob/master/NEWS": ["NEWS", "the strace source"],
  "https://www.rfc-editor.org/rfc/rfc8446.txt": ["RFC 8446: The Transport Layer Security Protocol Version 1.3", "E. Rescorla, August 2018"],
  "https://www.rfc-editor.org/rfc/rfc5246.txt": ["RFC 5246: The Transport Layer Security Protocol Version 1.2", "T. Dierks and E. Rescorla, August 2008"],
  "https://www.rfc-editor.org/rfc/rfc9113.html": ["RFC 9113: HTTP/2", "M. Thomson and C. Benfield, June 2022"],
  "https://www.rfc-editor.org/rfc/rfc9114.html": ["RFC 9114: HTTP/3", "M. Bishop, June 2022"],
  "https://www.rfc-editor.org/rfc/rfc9000": ["RFC 9000: QUIC, A UDP-Based Multiplexed and Secure Transport", "J. Iyengar and M. Thomson, May 2021"],
  "https://http2.github.io/faq/": ["HTTP/2 Frequently Asked Questions", "The HTTP working group"],
  "https://letsencrypt.org/docs/challenge-types/": ["Challenge Types", "Let's Encrypt"],
  "https://eff-certbot.readthedocs.io/en/stable/using.html": ["Certbot user guide", "Electronic Frontier Foundation"],
  "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security": ["Strict-Transport-Security header", "MDN Web Docs"],
  "https://github.com/openssl/openssl/commit/96db9023b881d7cd9f379b0c154650d6c108e9a3": ["Add heartbeat extension bounds check", "Stephen Henson, OpenSSL commit, April 2014"],
  "https://www.brendangregg.com/usemethod.html": ["The USE Method", "Brendan Gregg"],
  "https://www.brendangregg.com/blog/2017-08-08/linux-load-averages.html": ["Linux Load Averages: Solving the Mystery", "Brendan Gregg, August 2017"],
  "https://github.com/MrMEEE/bumblebee-Old-and-abbandoned/issues/123": ["install script does rm -rf /usr for ubuntu", "Bumblebee, issue 123, May 2011"],
  "https://github.com/MrMEEE/bumblebee-Old-and-abbandoned/commit/a047be85247755cdbe0acce6f1dafc8beb84f2ac": ["The commit that takes out the space", "Bumblebee, May 2011"],
  "https://github.com/ValveSoftware/steam-for-linux/issues/3671": ["Moved ~/.local/share/steam. Ran steam. It deleted everything on system owned by user.", "Steam for Linux, issue 3671, January 2015"],
  // Figures of today
  "https://raw.githubusercontent.com/ros-infrastructure/rep/master/rep-2000.rst": ["REP 2000: ROS 2 releases and target platforms", "Open Robotics"],
  "https://web.archive.org/web/20031203013303/http://www.caldera.com/scosource/complaint3.06.03.html": ["SCO v. IBM: the complaint", "Caldera Systems, doing business as The SCO Group, 6 March 2003, a copy"],
  "https://web.archive.org/web/20031004032623/http://www.caldera.com/scosource/ExhibitC.qxd.pdf": ["Side letter to the Unix licence", "AT&T to IBM, 1 February 1985, a scan published by SCO"],
  "https://web.archive.org/web/20060219193607/http://www.novell.com/licensing/indemnity/pdf/08_1985_echo.pdf": ["$ echo, the newsletter for Unix licensees", "AT&T, August 1985, a scan published by Novell"],
  "https://web.archive.org/web/20030820130649/http://ir.sco.com/ReleaseDetail.cfm?ReleaseID=115995": ["Final termination of Sequent’s contract", "The SCO Group, press release, 13 August 2003, a copy"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=V4/usr/sys/dmr/malloc.c": ["dmr/malloc.c, the Fourth Edition Unix kernel", "1973, The Unix Heritage Society"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=V7/usr/sys/sys/malloc.c": ["sys/malloc.c, the Seventh Edition Unix kernel", "1979, The Unix Heritage Society"],
  "https://cdn.kernel.org/pub/linux/kernel/v2.4/linux-2.4.21.tar.xz": ["Linux 2.4.21, the source", "June 2003, The Linux Kernel Archives"],
  "https://www.tuhs.org/Archive/Caldera-license.pdf": ["“Dear UNIX enthusiasts”, the licence for the old Unixes", "Caldera International, 23 January 2002"],
  "https://web.archive.org/web/20041229093610/http://www.perens.com/SCO/SCOSlideShow.html": ["Analysis of SCO’s Las Vegas Slide Show", "Bruce Perens, August 2003, a copy"],
  "http://www.catb.org/~esr/writings/smoking-fizzle.html": ["SCO’s Evidence: This Smoking Gun Fizzles Out", "Eric S. Raymond, 2003"],
  "https://web.archive.org/web/20041208175955/http://www.oss.sgi.com/letter_100103.txt": ["To the Linux Community", "SGI, 1 October 2003, a copy"],
  "https://web.archive.org/web/20170705004453/http://www.groklaw.net/article.php?story=20060628203537917": ["SCO v. IBM: the order limiting SCO’s claims", "Magistrate Judge Brooke C. Wells, 28 June 2006, a copy at Groklaw"],
  "https://web.archive.org/web/20061215055249/http://www.groklaw.net/article.php?story=20061129165103775": ["SCO v. IBM: the order affirmed", "Judge Dale A. Kimball, 29 November 2006, a copy at Groklaw"],
  "https://web.archive.org/web/20031204202356/http://www.novell.com/news/press/archive/2003/05/pr03033.html": ["Novell Challenges SCO Position", "Novell, press release with the letter to SCO, 28 May 2003, a copy"],
  "https://web.archive.org/web/20100505040244/http://www.groklaw.net/article.php?story=20070810165237718": ["SCO v. Novell: the ruling on the copyrights", "Judge Dale A. Kimball, 10 August 2007, a copy at Groklaw"],
  "https://web.archive.org/web/20100505134708/http://www.groklaw.net/pdf/AppealRuling.pdf": ["SCO v. Novell: the first appeal", "United States Court of Appeals, Tenth Circuit, 24 August 2009"],
  "https://web.archive.org/web/20110108065437/http://www.groklaw.net/article.php?story=20100330152829622": ["SCO v. Novell: the jury’s verdict", "Groklaw, 30 March 2010, a report from the court"],
  "https://web.archive.org/web/20110926220558/http://www.groklaw.net/pdf3/SCOvNovell10-4122.pdf": ["SCO v. Novell: the second appeal", "United States Court of Appeals, Tenth Circuit, 30 August 2011"],
  "https://web.archive.org/web/20180711130454/https://www.ca10.uscourts.gov/opinions/16/16-4040.pdf": ["SCO v. IBM: the appeal", "United States Court of Appeals, Tenth Circuit, 2 January 2018"],
  "https://www.zdnet.com/article/last-of-original-sco-v-ibm-linux-lawsuit-settled/": ["Last of original SCO v IBM Linux lawsuit settled", "Steven J. Vaughan-Nichols, ZDNet, 2021"],
  "https://web.archive.org/web/20021216081213/http://news.com.com/2100-1001-249750.html": ["IBM to spend $1 billion on Linux in 2001", "Joe Wilcox, CNET News.com, 12 December 2000, a copy"],
  "https://lwn.net/Articles/222773/": ["Who wrote 2.6.20?", "LWN.net, February 2007"],
  "https://web.archive.org/web/20200209013803/https://www.redhat.com/en/about/press-releases/ibm-closes-landmark-acquisition-red-hat-34-billion-defines-open-hybrid-cloud-future": ["IBM Closes Landmark Acquisition of Red Hat", "Red Hat, press release, 9 July 2019, a copy"],
  "https://www.law.cornell.edu/uscode/text/17/101": ["17 U.S. Code § 101, Definitions", "United States copyright law, Cornell Law School"],
  "https://www.gnu.org/licenses/old-licenses/gpl-2.0-faq.html": ["Frequently Asked Questions about the GNU GPL v2.0", "Free Software Foundation"],
  "https://www.top500.org/statistics/details/osfam/1/": ["Operating system family: Linux", "TOP500"],
  "https://w3techs.com/technologies/overview/operating_system": ["Usage statistics of operating systems for websites", "W3Techs"],
  "https://w3techs.com/technologies/details/os-linux": ["Usage statistics of Linux for websites", "W3Techs"],
  "https://gs.statcounter.com/os-market-share/desktop/worldwide": ["Desktop operating system market share worldwide", "StatCounter"],
  "https://gs.statcounter.com/os-market-share/all/worldwide": ["Operating system market share worldwide", "StatCounter"],
};

const problems = [];

/** A source named in print, with no address to open. */
const PRINT = { "Stalking the Wily Hacker": ["Stalking the Wily Hacker", "Clifford Stoll, CACM, May 1988"] };

function titleOf(url, id) {
  const known = TITLES[url];
  if (known) return { title: known[0], by: known[1] };
  const wiki = /^https:\/\/en\.wikipedia\.org\/wiki\/(.+)$/.exec(url);
  if (wiki) return { title: decodeURIComponent(wiki[1]).replaceAll("_", " "), by: "Wikipedia" };
  problems.push(`${id}: no title for ${url}. Add one to TITLES in scripts/build-facts.mjs`);
  return { title: url, by: "" };
}

const text = readFileSync(FROM, "utf8");
const checkedOn = /All sources were read on \*\*([^*]+)\*\*/.exec(text)?.[1];
if (!checkedOn) problems.push("facts.md no longer says on which day its sources were read");

/** @type {Map<string, { date: string; confidence: string; claim: string; cited: string }>} */
const entries = new Map();
for (const line of text.split("\n")) {
  const id = /^- \*\*(F-[A-Z]\d+)\*\*/.exec(line)?.[1];
  if (!id) continue;
  if (entries.has(id)) problems.push(`${id} is there twice`);
  const entry = /^- \*\*F-[A-Z]\d+\*\* \(((?:[^()]|\([^()]*\))*)\)\. (.+)$/.exec(line);
  const cut = entry ? [...entry[2].matchAll(/ Sources?: /g)].pop()?.index : undefined;
  if (!entry || cut === undefined) {
    problems.push(`${id}: expected "- **ID** (date, confidence). Claim. Source: <address>. Used in 2.4."`);
    continue;
  }
  // "(29 January 1992, 12:12:50 GMT, high)": the confidence comes last, and a current fact may have no date.
  const [, date, confidence] = /^(?:(.*?)[,;] )?((?:high|medium-high|medium)\b.*)$/.exec(entry[1]) ?? [];
  if (!confidence) problems.push(`${id}: no confidence in "(${entry[1]})"`);
  entries.set(id, { date: date ?? "", confidence: confidence ?? "", claim: entry[2].slice(0, cut), cited: entry[2].slice(cut).replace(/ Used in .*$/, "") });
}

/** The addresses an entry cites, those of the entries it leans on included, in the order it names them. */
function sourcesOf(id, trail = []) {
  if (trail.includes(id)) return [];
  const entry = entries.get(id);
  if (!entry) {
    problems.push(`${trail.at(-1)} cites ${id}, which is not in facts.md`);
    return [];
  }
  const found = [];
  for (const [, url, other] of entry.cited.matchAll(/<(https?:[^>]+)>|\bas (F-[A-Z]\d+)/g)) found.push(...(url ? [url] : sourcesOf(other, [...trail, id])));
  // An archived copy of something already listed is not a second source.
  const own = [...new Set(found)].filter((url) => !found.some((one) => one !== url && url.startsWith("https://web.archive.org/") && url.endsWith(one)));
  for (const name of Object.keys(PRINT)) if (entry.cited.includes(name)) own.push(`print:${name}`);
  if (own.length === 0) problems.push(`${id} has no source`);
  return own;
}

const facts = {};
const sources = {};
for (const [id, { date, confidence, claim }] of entries) {
  const urls = sourcesOf(id);
  facts[id] = { date, confidence, claim, sources: urls };
  for (const url of urls) {
    const print = url.startsWith("print:") ? PRINT[url.slice(6)] : null;
    sources[url] ??= print ? { title: print[0], by: print[1] } : titleOf(url, id);
  }
}
for (const url of Object.keys(TITLES)) if (!sources[url]) problems.push(`TITLES has ${url}, which no fact cites`);

if (problems.length) {
  console.error(problems.map((p) => `error  ${p}`).join("\n"));
  process.exit(1);
}

const lines = (record) =>
  Object.entries(record)
    .map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},`)
    .join("\n");

const out = `/**
 * The Linux course's sourced facts, for the articles' source lists and the history timeline.
 *
 * GENERATED from docs/curriculum/linux/facts.md by scripts/build-facts.mjs. Edit the document and run the script;
 * do not edit this file by hand. Import it in server components only: a page sends the browser the facts it shows.
 */

export type Fact = {
  /** When it happened, as the document has it: "25 August 1991", "1968 to 1969". Empty for some current facts. */
  date: string;
  /** "high", "medium-high" or "medium", sometimes with a remark. */
  confidence: string;
  /** The claim with its quotes, in the document's Markdown. Written for lesson writers, not for the page. */
  claim: string;
  /** Keys of \`factSources\`. */
  sources: string[];
};

export type FactSource = { title: string; by: string };

/** The day every source was read. */
export const factsCheckedOn = ${JSON.stringify(checkedOn)};

export const facts: Record<string, Fact> = {
${lines(facts)}
};

/** By web address, or "print:<title>" for one that is only on paper. */
export const factSources: Record<string, FactSource> = {
${lines(sources)}
};
`;

let before = "";
try {
  before = readFileSync(TO, "utf8");
} catch {
  // Not written yet.
}
if (process.argv.includes("--check")) {
  if (before !== out) {
    console.error("content/linux-facts.ts is out of date. Run: node scripts/build-facts.mjs");
    process.exit(1);
  }
} else if (before !== out) writeFileSync(TO, out);
console.log(`${entries.size} facts, ${Object.keys(sources).length} sources${before === out ? ", up to date" : " written to content/linux-facts.ts"}`);

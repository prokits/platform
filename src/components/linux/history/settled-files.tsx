import { factSources } from "@content/linux-facts";
import { cn } from "@/lib/cn";

/** Exhibit A of the settlement of 4 February 1994, in its order. F-U58 */
const RESTRICTED: Record<string, string[]> = {
  "sys/kern": ["init_main.c", "kern_clock.c", "kern_exec.c", "kern_exit.c", "kern_physio.c", "kern_sig.c", "kern_synch.c", "subr_rmap.c", "sys_generic.c", "sys_process.c", "sysv_shm.c", "tty.c", "tty_subr.c", "vfs_bio.c", "vfs_syscalls.c"],
  "sys/sys": ["buf.h", "proc.h", "shm.h", "tty.h"],
  "sys/ufs": ["dinode.h", "inode.h", "ufs_bmap.c", "ufs_disksubr.c", "ufs_inode.c", "ufs_vnops.c"],
  "usr.bin/cpio": ["cpio.c"],
};
/** The ones Exhibit B names no replacement for. */
const GONE = ["sysv_shm.c", "shm.h", "cpio.c"];
const SOURCE = "https://9p.io/who/dmr/bsdi/USLsettlement.pdf";

/** What the lawsuit came down to: every file the University agreed to stop giving away. */
export function SettledFiles() {
  return (
    <figure className="not-prose">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="flex flex-col gap-5 px-4 py-5 sm:px-7 sm:py-6">
          {Object.entries(RESTRICTED).map(([folder, files]) => (
            <div key={folder}>
              <p className="font-mono text-sm font-semibold text-ink-3">{folder}/</p>
              <ul className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-[0.8125rem] sm:grid-cols-4 sm:text-sm">
                {files.map((file) => (
                  <li key={file} className={cn("rounded-sm px-2.5 py-1.5", GONE.includes(file) ? "bg-orange-soft font-semibold text-orange" : "bg-sunken")}>
                    {file}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <ul className="grid gap-x-8 gap-y-2 border-t-2 border-line px-4 py-5 text-[0.9375rem] leading-relaxed text-ink-2 sm:grid-cols-2 sm:px-7">
          <li className="flex gap-3">
            <span className="mt-1.5 size-3.5 shrink-0 rounded-xs border-2 border-line-strong bg-sunken" aria-hidden />
            <span>For these 23 files, Berkeley had written new versions with the same names. They are in 4.4BSD-Lite.</span>
          </li>
          <li className="flex gap-3">
            <span className="mt-1.5 size-3.5 shrink-0 rounded-xs bg-orange" aria-hidden />
            <span>For these 3 files there was no new version. Two of them belong to a feature of System V, shared memory. The third is the program cpio, which packs files into an archive.</span>
          </li>
        </ul>
      </div>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">
        These are the 26 files of Net/2 that the university was not allowed to give away any more, sorted by directory. Source:{" "}
        <a href={SOURCE} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-ink-2">
          {factSources[SOURCE].title}
        </a>
        , {factSources[SOURCE].by}.
      </figcaption>
    </figure>
  );
}

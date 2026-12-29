/** Where the loader looks for libunits.so, in its order. The learner decides where a copy of the library is. */
export type Switch = "variable" | "runpath" | "copied" | "ldconfig" | "setuid";
export type Set_ = ReadonlySet<Switch>;

export const switches: { id: Switch; name: string; about: string }[] = [
  { id: "variable", name: "LD_LIBRARY_PATH=lib", about: "The variable is set when the program starts." },
  { id: "runpath", name: "-Wl,-rpath,'$ORIGIN/lib'", about: "The program was built with this option." },
  { id: "copied", name: "sudo cp lib/libunits.so /usr/local/lib/", about: "A copy of the library is in a directory of the system." },
  { id: "ldconfig", name: "sudo ldconfig", about: "The list of the libraries was made again after that." },
  { id: "setuid", name: "setuid root", about: "The program belongs to root and has the setuid bit." },
];

export type Stop = { id: string; where: string; state: "found" | "missing" | "skipped" | "unused"; says: string };

export function search(on: Set_): Stop[] {
  const cached = on.has("copied") && on.has("ldconfig");
  const stops: Omit<Stop, "state">[] = [
    { id: "variable", where: "The directories in LD_LIBRARY_PATH", says: "" },
    { id: "runpath", where: "The path inside of the program", says: "" },
    { id: "cache", where: "The list /etc/ld.so.cache", says: "" },
    { id: "default", where: "The directories /lib and /usr/lib", says: "" },
  ];
  let done = false;
  return stops.map((stop) => {
    const give = (state: Stop["state"], says: string): Stop => {
      if (state === "found") done = true;
      return { ...stop, state, says };
    };
    if (done) return give("unused", "The loader does not look here any more.");
    if (stop.id === "variable") {
      if (!on.has("variable")) return give("skipped", "The variable is not set.");
      return on.has("setuid") ? give("skipped", "The loader ignores the variable, because the program runs with the rights of root.") : give("found", "lib/libunits.so");
    }
    if (stop.id === "runpath") {
      if (!on.has("runpath")) return give("skipped", "The program does not contain a path.");
      return on.has("setuid") ? give("skipped", "The loader ignores this path, because the learner could write to the directory, and the program runs with the rights of root.") : give("found", "~/programs/lib/libunits.so");
    }
    if (stop.id === "cache") return cached ? give("found", "/usr/local/lib/libunits.so") : give("missing", on.has("copied") ? "The copy in /usr/local/lib is newer than the list, so it is not in it yet." : "libunits.so is not in the list.");
    return give("missing", "There is no libunits.so in these directories.");
  });
}

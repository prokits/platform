// node --import ./scripts/ts-hooks.mjs scripts/test-linux-permissions.mjs
import assert from "node:assert/strict";
import { restore } from "../lab/harness.mjs";
import { decide, letters, parseLetters, permissionQuery, readPermissions } from "@/components/linux/room/permissions";

// Not in /tmp, which is a file system of its own and ignores setuid. Use a private directory on the disk.
// Each child drops to one identity for the whole sweep. X_OK tests permission
// to execute, independently of whether the contents form a valid program.
const probe = String.raw`
import os, subprocess, sys, tempfile
with tempfile.TemporaryDirectory(dir='/srv') as tmp:
    os.chdir(tmp)
    os.chmod('.', 0o711)
    paths = []
    for mode in range(4096):
        path = 'f%d' % mode
        paths.append(path)
        open(path, 'xb').close()
        os.chown(path, 1000, 1001)
        os.chmod(path, mode)
        if mode < 512:
            path = 'd%d' % mode
            os.mkdir(path)
            os.chown(path, 1000, 1001)
            os.chmod(path, mode)
    subprocess.run(['stat', '-c', '%A', *paths], check=True)
    for uid in [1000, 1001, 65534, 0]:
        pid = os.fork()
        if pid:
            assert os.waitpid(pid, 0)[1] == 0
            continue
        os.setgroups([1001] if uid == 1000 else [])
        os.setgid(uid)
        os.setuid(uid)
        def attempt(fn, *args):
            try:
                fn(*args)
                return '1'
            except PermissionError:
                return '0'
        def change(path):
            open(path + '/test', 'xb').close()
            os.unlink(path + '/test')
        def enter(path):
            os.chdir(path)
            os.chdir('..')
        for mode in range(512):
            f, d = 'f%d' % mode, 'd%d' % mode
            print(attempt(open, f, 'rb') + attempt(open, f, 'ab') + str(int(os.access(f, os.X_OK))) +
                  attempt(os.listdir, d) + attempt(change, d) + attempt(enter, d))
        sys.stdout.flush()
        os._exit(0)
`;

const guest = await restore();
try {
  const path = "/home/learner/.bashrc";
  const data = await guest.ask(permissionQuery, { input: [path, "learner", "pat", "absent", "root", ""].join("\0") });
  const { file, people, missing } = readPermissions(path, data);
  assert.equal(file.owner, "learner");
  assert.deepEqual(missing, ["absent"]);
  assert.ok(people[1].groups.includes("dialout"));
  const lines = (await guest.ask("python3 -", { input: probe, seconds: 180 })).trimEnd().split("\n");
  assert.equal(lines.length, 4096 + 4 * 512, lines.at(-1));
  for (let mode = 0; mode < 4096; mode++) {
    assert.equal(letters(mode), lines[mode], mode.toString(8));
    assert.equal(parseLetters(lines[mode]), mode);
  }
  const users = [{ name: "learner", groups: ["pat"] }, people[1], { name: "nobody", groups: [] }, people[2]];
  let i = 4096;
  for (const person of users) {
    for (let mode = 0; mode < 512; mode++) {
      const results = [false, true].flatMap((directory) =>
        ["read", "write", "execute"].map((action) => Number(decide({ ...file, mode, group: "pat", directory }, person, action).allowed)),
      );
      assert.equal(results.join(""), lines[i++], `${person.name} ${mode.toString(8)}`);
    }
  }
  console.log("All 4096 modes match stat. All 12288 file and directory decisions match Linux.");
} finally {
  await guest.stop();
}

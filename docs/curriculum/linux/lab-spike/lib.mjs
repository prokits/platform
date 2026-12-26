import { boot, ab, ROOT, join, writeFileSync } from "./vm.mjs";
import { zstdCompressSync, zstdDecompressSync, constants } from "node:zlib";
import { readFileSync, statSync } from "node:fs";
export { ROOT, join, writeFileSync, readFileSync, zstdCompressSync, zstdDecompressSync, constants, statSync };
const D = join(ROOT, "disk");
export const machine = (extra = {}, mem = 256) => boot({ mem, v86: {
  bzimage: { buffer: ab(join(D, "vmlinuz")) }, initrd: { buffer: ab(join(D, "initrd.img")) },
  hda: { url: join(D, "root.img"), async: true, size: statSync(join(D, "root.img")).size },
  cmdline: "root=/dev/sda rw console=ttyS0 spectre_v2=off pti=off mitigations=off init_on_free=on net.ifnames=0 random.trust_cpu=on",
  net_device: { type: "virtio", relay_url: "inbrowser" }, ...extra } });
export const guard = (m) => process.on("uncaughtException", (e) => { console.log("STOPPED:", e.message.slice(0, 200), "\n", m.clean().slice(-2500)); process.exit(1); });
export const show = async (m, list, ms = 120000) => { for (const c of list) { const r = await m.run(c, ms); console.log(`$ ${c}\n[${r.ms} ms, exit ${r.code}]\n${r.out}\n`); } };

# Machine room

Import from `../../kit` in a film. The components draw SVG inside `MachineRoom`, which supplies the canvas, tinted stage and title strip. Use screen pixels at 1920 × 1080. The header ends at y 164. Keep shadows above y 896. Draw `CaptionBand` last with the current frame and the film's caption JSON. Use a newline for a second line and pass an array of exact words in `code` for monospace.

Use `enter` or `ramp` for 0 to 1 progress. Placed objects rise 18 px as they appear. A cord's progress traces its length. Set `cut` from 0 to 1 to release the ends and adjust `recoil` for clearance. Restore `cut` to zero and animate progress again to reconnect. For movement along a cable, `cordPoint(a, b, t, sag)` returns the same position as its drawing tip. The midpoint hangs `sag` pixels below the straight line.

## Storage

- `Directory` takes local children. The three name centres in V4 are at y 185, 311 and 437. Each `NameLabel` starts at its left edge and vertical centre. Its socket is 394 px to the right, or 42 px with the `left` prop. Set `size` for a longer file name.
- `FileCard` takes local children, including `InodeTag`. The tag socket is at (44, 79) or (44, 43) for a compact tag without a number. Change `links` halfway through a `turn`. Keep the path text on a symbolic link's card separate from the name in the directory.
- `Disk` is centred on its top. Supply nine block heights from 0 to 1 in row order.
- `OpenDisk` takes local children on a 1760 by 290 px top with an 83 px front edge. In V15 the books, journal and blocks sit at (340, 93), (880, 93) and (1410, 93).
- Centre a `Ledger` on the spot where an entry lands. Set `journal` for the ring binding and animate `committed` from 0 to 1 for the green seal. `JournalEntry` pairs a `name` label with the inode's size in `bytes`. Move the pair, not the contents, when replaying the journal.
- `FileTiles` uses `layer="memory"` or `layer="disk"` for empty seats. Place `layer="data"` at the same centre for a full batch. The six tiles represent the file's contents, not a count of pages or blocks. Move a copy to disk during writeback and remove only the memory copy at power loss.

## Keypress

Use `Terminal` with the full prompt. `typed` is a fraction and `output` is an array of lines. Set `cursorRow` to 0 for the command or 1 for the first output line. Blank output lines reserve height. While cat reads in canonical mode, the line discipline echoes input and holds it until Enter. At the Bash prompt, Readline turns off kernel echo and canonical mode and redraws the input itself.

For a slow byte, move a group along `cordPoint` and reverse t for the echo. Move `CallToken` through the slab and change its state from request to success or error. Move `SignalFlag` to the process for SIGINT. The line discipline, byte buffer and hatch belong to the film.

## Pipeline

The default block is 310 × 176 before its edge. Increase width for a longer name plate. Tabs 0, 1 and 2 appear automatically. Pass `tabs={[{fd: 0, side: "left", row: 1}]}` to move standard input opposite standard output. Use `tabPoint` for the digit centre and land cables 33 px further out. Place a `Pipe` with its y 31 px above the tab centre. Use `beadWidth` to distinguish the input rows from the shorter results. Beads represent batches of data. Set bead positions individually from 0 to 1, hold them when full and raise `closed` to 1 when the reader exits. Use `SignalFlag` for SIGPIPE. The film controls queue timing and process exits.

## Fork and exec

Pass `image={{}}` to `ProcessBlock` for a split plate and a violet memory strip extending 62 px above it. The tiles show matching contents, not physical copies of pages. Set `image={{ replaceWith: "ls", progress }}` to roll the name and memory together from 0 to 1 without moving the PID or tabs. V6 uses width 400, size 52 and the space below the plate for a role or sleep indicator.

Place `ZombieEntry` on the kernel slab after the process closes its descriptors. Its recess is 560 × 234. Centre a separate `CallToken` at (280, 151) locally so the parent can take the status before the entry disappears.

## System calls

Centre `RegisterGate` on the top edge of `Kernel`. Allow 544 px either side, 326 above and 304 below. Set `open` from 0 to 1 before moving `travel` from 0 (user mode) to 1 (kernel mode). Close the shutter after the drawers pass. Set `selected` to pick out the fixed entry. Children sit behind the drawers.

Supply `registers` in `eax`, `ebx`, `ecx`, `edx` order, with a `label`, `value` and optional `loaded` fraction for each. Set `result` before reversing the movement. The first drawer holds a `CallToken`. The others hold arguments, never file contents. V11 keeps the six-row table and byte strips local. The descriptor check uses `ProcessBlock` tab 3 and its `Cord` to the open `FileCard`. Each cyan tile in the page cache has a matching seat in the violet buffer.

## Page faults

- `PageStrip` reveals four sample pages above a `ProcessBlock`. Its origin is between the middle tiles and the label. Set `progress` from 0 to 1 to extend the strip and `selected` to the page number. For a process with no recorded PID, omit `pid` and put the role at y 151. A replaceable `image` still needs its PID.
- Centre a `PageEntry` on each row. Allow 512 by 68 px plus the edge. The violet `page` stays fixed. Omit `frame` for an empty seat, set `readOnly` for a protected mapping and `selected` for the processor's lookup. `reverse` puts the frame number on the left for a second table facing the first.
- `PageFrame` is 360 by 58 px, centred on its case. Omit `data` for a free frame. Use an empty string for a reserved seat while a `FrameData` tile travels into it at local (55, 0). The tile is a sample of the contents. A `Cord` runs from the frame end of the entry to the case, not to the data tile.
- Use `RegisterGate` without drawers for a fault. Leave the paused instruction above the shutter and pass the fault through it. `ProcessorMode` is the same 420 by 65 px switch, positioned by its top left for the wider view. V12 keeps the write, pause mark and memory counters local.

## Boot

- Centre `FirmwareChip` on the board. Allow 270 px either side and 175 above and below for the pins. Set `active` while the processor runs the firmware. Use `compact` for the small BIOS chip in the closing line.
- `DriverTile` has a raised key. Use `empty` for its matching seat in the kernel. Allow 180 px either side, 72 above and 66 below. Move a copy from the unpacked files in memory, not from the inaccessible disk.
- Place `UnitPlate` by its top left and allow 104 px plus the edge. Set `code` for a unit name, `started` from 0 to 1 for its green `BootSeal`. A separate `BootSeal` takes `stop` for the red mark at the end of a blocked cord.
- V13 uses `FileTiles` seats for RAM before the kernel starts, and a `ProcessBlock` with `image` to keep PID 1 fixed through `exec`. The GRUB menu and moving root label are local to the film.

## Namespaces

- Centre `NamespaceTable` horizontally on the top of its violet tab. Its recess extends from y 33 to `height`. Place a single value at y 132 or use children for rows. Cords from several process blocks may land on the same tab.
- `NetworkCard` is centred on its name plate. Allow 145 px each side and 86 below for the contacts. Pass `socket="left"` or `"right"` to connect a `Cord` at x -145 or 145, y 0. Omit the socket for loopback.
- `LimitStop` starts at the left end of a track. Set `progress` from 0 to 1 to seat the yellow stop at `limit` (a fraction of the track). Set `used` on the same scale. In V14 memory is measured against the limit, processor time against a whole processor.
- Centre `VirtualHardware` below a guest `Kernel`. Allow 388 px either side and 88 below the centre for the pins. A container has neither this plate nor a guest slab.

## Network

- `ServerCase` is centred on its face, 462 px wide. Allow 147 px above the centre for the vents and 130 px below for the shadow. Pass `name` and `address`, `active` for the blue case and `receiving` for the yellow lamp. Omit `address` for a machine with no known address.
- Draw `NetworkTrack` behind the cases. Its `y` is the travel line. `sockets` holds the local x coordinates from left to right and `rise` takes the leads up behind the cases. Use two tracks ending under opposite sides of a router for separate networks.
- `EthernetFrame` is a 952 by 356 px orange tray. Supply the next machine's short `name` and `mac`, or `name="next hop"` without `mac` if the address is unknown. Put `IpPacket` at (0, 0) inside it. Move both by moving the tray.
- `IpPacket` takes the final `name`, `address` and initial `ttl`. Put a payload label at (-405, 79), aligned to the start, to the left of the counter. Animate `decrement` from 0 to 1 to roll the counter down once. For a frame change, draw the packet after the tray at the same origin and move only the tray. The colours match the course's live wire view.

## Netfilter

- Centre `HookPlate` above a channel in the kernel. It is 90 px high before the edge. Set `selected` when the packet reaches the hook.
- Hang `RuleSheet` by its top left. The two rings extend 25 px above it. Each rule takes an array of lines, up to 29 characters on the first and 28 on the second. The sheet is 1140 px wide. Allow 127 px plus 75 per rule and 56 per extra line, including the separate policy recess.
- Move `cursor` from one zero-based row to the next. Stop on the deciding row and set `accepted`, or move to `rules.length` to drop by policy. Use `-1` for an untouched sheet. V10 keeps the packet, lookup, log and waiting clock local to the film.

## Encrypted connections and signatures

- Centre `SealedConnection` over `NetworkTrack`. Its `width` is the distance between the collar centres. Allow another 30 px at either end and 130 px below the travel line. Animate `seal` from 0 to 1, then draw messages on top, as if looking through a cutaway.
- `KeyPlate` is a 462 by 108 px public card. Use `privateKey` for the fixed plate on the signing machine. Pass the same `pattern` (four bar heights, up to 62 px) to both halves and to their `Signature`. Use different patterns for different signers. For a host key, V8 uses `label="Host key"` and `[26, 60, 60, 26]`.
- `Signature` is a 456 by 164 px ticket. Give it a short `label` identifying the signer or signed data. Use `stamped={false}` to show the request before signing. Optional `notches` are the x centres of 60 by 32 px cuts along its top edge, from left to right. V8 fits them to tabs on a session tag. A copied ticket keeps its original cuts. The label and cuts show what the signature covers, not bytes extracted from it.
- In V8 the session tags and login shutters belong to the film. The shutters cover the address on `gull` and slide apart to reveal `learner` after verification.
- `KeyShare` centres a 224 by 94 px exchange plate. Use a short machine `name` and the `pattern` of its private part. These are not the signing keys. In V9 the two secret plates have a third, identical pattern and never travel.
- `CertificateCard` starts at its top left and measures 890 by 636 px before the edge. Give it `name`, `issuer`, `expires` and `keyType`. Match `subjectPattern` to the server's private signing plate and `issuerPattern` to the trust store's public plate. Set `field` to `issuer`, `name`, `date` or `key` to pick out one row.
- `TranscriptTag` takes an ordered list of `messages` and the `tabs` for a `Signature`'s notches. Its origin is the bottom centre before the tabs. Seat the signature 82 px below it.
- Centre `TlsMessage` on the sealed track. Pass the handshake `name` and `bytes` for a white ticket. Omit `bytes` for an orange request. V9 uses expanded tickets on the bare track for the hellos. From the listener's side the sleeve has no cutaway. The closing strip counts full out-and-back runs before the first request.

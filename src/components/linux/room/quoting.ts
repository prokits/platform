// No part of the editor goes to gull. Only read small, regular text files
// from the lesson directory, as learner. Other names still take part in *.
export const quotingQuery = String.raw`
runuser -u learner -- env LC_ALL=en_US.UTF-8 python3 -I - <<'PY'
import json, locale, os
locale.setlocale(locale.LC_ALL, '')
try:
    os.chdir('/home/learner/quoting')
except OSError:
    print('null')
    raise SystemExit
files = {}
left = 8192
for entry in os.scandir('.'):
    if len(files) == 64:
        print('false')
        raise SystemExit
    files[entry.name] = None
    try:
        if entry.is_file(follow_symlinks=False):
            fd = os.open(entry.name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
            with os.fdopen(fd, 'rb') as f:
                data = f.read(1025)
            if len(data) <= min(1024, left) and b'\0' not in data:
                files[entry.name] = data.decode()
                left -= len(data)
    except (OSError, UnicodeError):
        pass
print(json.dumps(sorted(files.items(), key=lambda item: locale.strxfrm(item[0]))))
PY
`;

export function readDirectory(text?: string) {
  if (!text) return null;
  const entries = JSON.parse(text) as [string, string | null][] | null | false;
  return entries && new Map(entries);
}

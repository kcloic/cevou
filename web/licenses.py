import json
import re
import subprocess
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARGET = "wasm32-unknown-unknown"
LICENSE_FILE = re.compile(r"(licen[cs]e|copying|notice|copyright|unlicense)", re.IGNORECASE)


def cargo(*args):
    return subprocess.check_output(["cargo", *args, "--locked"], text=True, cwd=ROOT)


def rust_packages():
    metadata = json.loads(cargo("metadata", "--format-version", "1", "--filter-platform", TARGET))
    tree = cargo("tree", "-p", "cv-wasm", "-e", "normal", "--target", TARGET, "--prefix", "none", "-f", "{p}")
    embedded = {tuple(line.split()[:2]) for line in tree.splitlines() if line}
    for package in metadata["packages"]:
        if package["source"] and (package["name"], f"v{package['version']}") in embedded:
            yield package, Path(package["manifest_path"]).parent


def web_packages():
    svelte = (ROOT / "web/node_modules/svelte").resolve()
    for folder in (svelte, svelte.parent / "clsx", svelte.parent / "esm-env"):
        yield json.loads((folder / "package.json").read_text(encoding="utf-8")), folder


def normalized(path):
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    return "\n".join(line.rstrip() for line in lines).strip()


users = defaultdict(list)
listing = []
for package, folder in [*rust_packages(), *web_packages()]:
    label = f"{package['name']} {package['version']}"
    listing.append(f"{label} : {package['license']}")
    for path in folder.iterdir():
        if path.is_file() and LICENSE_FILE.match(path.name):
            users[normalized(path)].append(label)
for path in (ROOT / "assets/fonts").glob("LICENSE-*"):
    font = path.stem.removeprefix("LICENSE-")
    listing.append(f"{font} (police) : OFL-1.1")
    users[normalized(path)].append(font)

parts = ["Bibliothèques et polices incluses dans Cévou, avec leurs licences.", "\n".join(sorted(listing))]
for text, names in sorted(users.items(), key=lambda item: (sorted(item[1]), item[0])):
    parts.append("=" * 80 + "\n" + ", ".join(sorted(set(names))) + "\n" + "=" * 80 + "\n\n" + text)
(ROOT / "web/public/licences.txt").write_text("\n\n".join(parts) + "\n", encoding="utf-8")

#!/usr/bin/env python3
"""Install or refresh this checkout's pinned ROGP context kit."""
import argparse
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

SUPPORT = Path(__file__).resolve().parent
SOURCE = "https://github.com/rodolfopeixoto/rogp-templates.git"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="preview changes (exit 2 when pending)")
    args = parser.parse_args()
    try:
        lock = json.loads((SUPPORT / "context-kit.json").read_text(encoding="utf-8"))
        pin = lock["revision"]
        profiles = lock["profiles"]
        ref = lock["ref"]
        if not re.fullmatch(r"refs/heads/pins/[a-z0-9][a-z0-9-]*", ref):
            raise ValueError("Expected a published producer pin ref.")
        if lock.get("schema") != 1 or not re.fullmatch(r"[a-f0-9]{40}", pin):
            raise ValueError("Expected a complete immutable producer revision.")
        if not isinstance(profiles, list) or not all(re.fullmatch(r"[a-z0-9-]+", item) for item in profiles):
            raise ValueError("Invalid producer profiles.")
        with tempfile.TemporaryDirectory(prefix="rogp-pinned-kit-") as directory:
            source = Path(directory)
            subprocess.run(["git", "init", "-q", directory], check=True)
            subprocess.run(["git", "-C", directory, "fetch", "-q", "--depth=1", "--no-tags",
                            SOURCE, ref], check=True)
            resolved = subprocess.check_output(
                ["git", "-C", directory, "rev-parse", "FETCH_HEAD"], text=True
            ).strip()
            if resolved != pin:
                raise ValueError(f"Producer ref resolved to {resolved}, expected {pin}.")
            subprocess.run(["git", "-C", directory, "checkout", "-q", "--detach", pin], check=True)
            installer = source / "catalog/install_consumer.py"
            if not installer.is_file():
                raise ValueError("The pinned producer does not provide catalog/install_consumer.py.")
            invocation = [sys.executable, "-B", str(installer), str(SUPPORT.parent),
                          "--pin", pin, "--profile", *profiles]
            if args.check:
                invocation.append("--check")
            return subprocess.run(invocation).returncode
    except (OSError,ValueError,TypeError,KeyError,subprocess.CalledProcessError) as error:
        print(error, file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

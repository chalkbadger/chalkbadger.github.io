"""Offline comparison. Run with python3 check.py and stay-safe on PATH."""
import json
import os
from pathlib import Path
import subprocess
import tempfile

marker = "demo734TEST"
cases = [
    ("curl literal", f"curl -u user:{marker} https://example.invalid", True),
    ("curl variable", "curl -u user:$DEMO_KEY https://example.invalid", False),
    ("curl prefix", "curl:*", False),
    ("MySQL literal", "mysql -p" + marker, True),
    ("MySQL prompt", "mysql -p", False),
    ("SSH port", "ssh -p 2222 example.invalid", False),
    ("token assignment", f"TOKEN={marker} ./demo", True),
]


def require(condition, label):
    if not condition:
        raise RuntimeError(label)


def leaked(output):
    return marker in output


def compare(root):
    main = root / "main"
    main.mkdir()
    env = dict(HOME=str(root), PATH=os.environ["PATH"], LC_ALL="C",
               GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1")
    path = Path(".claude/settings.local.json")
    cfg = main / path
    cfg.parent.mkdir()

    def git(*args):
        return subprocess.run(["git", *args], env=env, cwd=main,
                              check=True, capture_output=True, text=True).stdout

    def scan(fmt, explicit=True):
        before = cfg.read_bytes()
        args = ["stay-safe", "--agent", "claude", "--format", fmt]
        if explicit:
            args += ["--config", str(cfg)]
        result = subprocess.run(args, env=env, cwd=main, capture_output=True, text=True)
        require(not leaked(result.stdout + result.stderr), "marker in report or diagnostics")
        require(cfg.read_bytes() == before, "input changed")
        require(result.stdout.strip(), "empty report")
        if fmt != "markdown":
            report = json.loads(result.stdout)
            if fmt == "json":
                revision = report["provenance"]["source_revision"]
                require(revision == "dd2f8ee26629067e70a8bcf6119dae9154532c9a",
                        "different Stay Safe source revision")
            else:
                require(report["runs"], "missing SARIF run")
        if not explicit and result.returncode == 2:
            require("settings.local.json is present and was not inspected" in result.stdout,
                    "different discovery limitation")
            print("Discovery incomplete (exit 2): local settings present but not inspected")
        else:
            require(result.returncode == 0, f"scan exit {result.returncode}")
        return "may contain a credential" in result.stdout

    print(git("version").strip())
    git("init", "-q")
    git("-c", "user.name=Test", "-c", "user.email=test@example.invalid",
        "commit", "--allow-empty", "-qm", "baseline")
    git("worktree", "add", "-q", "--detach", "../trial", "HEAD")
    require(leaked("mock report " + marker), "missed planted leak")
    print("Control: planted marker detected")
    print("Credential warning in Markdown / JSON / SARIF")
    for label, rule, expected in cases:
        cfg.write_text(json.dumps({"permissions": {"defaultMode": "default",
                                                    "allow": ["Bash(" + rule + ")"]}}))
        seen = [scan(fmt) for fmt in ("markdown", "json", "sarif")]
        print(label, *seen)
        require(seen == [expected] * 3, "unexpected result for " + label)
        if label == "curl literal":
            original = cfg.read_bytes()
    print("21 reports: no literal marker in output or diagnostics")
    cfg.write_bytes(original)
    require(marker.encode() in original, "missing marker")
    # Supply a known permission mode in the ordinary discovery input.
    (cfg.parent / "settings.json").write_text('{"permissions":{"defaultMode":"default"}}')
    (root / ".claude").mkdir()
    (root / ".claude/settings.json").write_text("{}")
    discovered = scan("json", explicit=False)
    selected = scan("json")
    print("Credential warning before removal: discovery", discovered, "explicit", selected)
    require(not discovered and selected, "unexpected discovery comparison")
    trial = root / "trial"
    (main / ".git/info/exclude").write_text("/.claude/settings.local.json\n")
    (trial / path).parent.mkdir()
    (trial / path).write_bytes(original)
    require((trial / path).read_bytes() == cfg.read_bytes(), "different input")
    git("-C", "../trial", "check-ignore", "-q", str(path))
    git("worktree", "remove", "../trial")
    require(not trial.exists() and cfg.read_bytes() == original, "unexpected persistence")
    require(scan("json"), "missing post-cleanup warning")
    print("Linked copy gone, main copy unchanged, explicit warning still present")


with tempfile.TemporaryDirectory() as directory:
    compare(Path(directory))

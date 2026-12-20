"""Run with python3 check.py. All Git writes stay inside a temporary directory."""
import os
from pathlib import Path
import subprocess
import tempfile

data = b"synthetic checkpoint\n"


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def matches(path):
    return path.is_file() and path.read_bytes() == data


def run(case, folder):
    home = Path(folder)
    main = home / "main"
    main.mkdir()
    trial = home / "trial"
    model = trial / "runs/model"
    copy = home / "copy"
    env = dict(PATH=os.environ["PATH"], HOME=folder, GIT_CONFIG_NOSYSTEM="1",
               GIT_CONFIG_GLOBAL=os.devnull, LC_ALL="C")

    def git(*args, cwd=main, check=True):
        return subprocess.run(["git", *args], cwd=cwd, env=env,
                              capture_output=True, check=check)

    if case == "A":
        print(git("version").stdout.decode().strip())
        copy.write_bytes(data[:-1])
        require(not matches(copy), "corruption missed")
        copy.unlink()
        print("Control: truncated copy rejected")
    git("init", "-q")
    git("config", "user.email", "test@example.invalid")
    git("config", "user.name", "Test")
    git("commit", "--allow-empty", "-qm", "baseline")
    git("worktree", "add", "-q", "--detach", "../trial", "HEAD")
    if case != "A":
        (main / ".git/info/exclude").write_text("/runs/model\n")
    model.parent.mkdir()
    model.write_bytes(data)
    if case == "C":
        copy.write_bytes(model.read_bytes())
        require(matches(copy), "bad copy")
    if case == "D":
        git("switch", "-qc", "saved", cwd=trial)
        git("add", "-f", "runs/model", cwd=trial)
        git("commit", "-qm", "save checkpoint", cwd=trial)
    require(matches(model), "missing input")
    status = git("status", "--porcelain", "--untracked-files=all", cwd=trial).stdout
    ignored = git("ls-files", "--others", "--ignored", "--exclude-standard", cwd=trial).stdout
    result = git("worktree", "remove", "../trial", check=False)
    ref = "saved" if case == "D" else "HEAD"
    obj = git("show", ref + ":runs/model", check=False)
    recovered = obj.returncode == 0 and obj.stdout == data
    print(case, "status=" + (status.decode().strip() or "clean"),
          "ignored=" + (ignored.decode().strip() or "-"), "exit=", result.returncode,
          "tree=", trial.exists(), "original=", matches(model),
          "external=", matches(copy), ref + "=", recovered)
    require(status == (b"?? runs/model\n" if case == "A" else b""), "status")
    require(ignored == (b"runs/model\n" if case in ("B", "C") else b""), "inventory")
    require((result.returncode != 0) == (case == "A"), "removal")
    if case == "A":
        require(b"modified or untracked" in result.stderr, "unexpected refusal")
    require(trial.exists() == matches(model) == (case == "A"), "original")
    require(matches(copy) == (case == "C"), "external")
    require(recovered == (case == "D"), "committed bytes")
    if case != "D":
        require(b"does not exist" in obj.stderr, "unexpected lookup error")


for label in "ABCD":
    with tempfile.TemporaryDirectory() as directory:
        run(label, directory)

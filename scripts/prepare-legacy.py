"""Prepare a private, consistent Windows snapshot; never modify the source DB."""
import argparse
import json
import pathlib
import sqlite3

parser = argparse.ArgumentParser()
parser.add_argument("database", type=pathlib.Path)
args = parser.parse_args()
source_path = args.database.resolve(strict=True)
artifacts = pathlib.Path("artifacts")
artifacts.mkdir(exist_ok=True)
with sqlite3.connect(source_path.as_uri() + "?mode=ro", uri=True) as source:
    with sqlite3.connect(artifacts / "windows-source-snapshot.db") as target:
        source.backup(target)
with sqlite3.connect(artifacts / "windows-source-snapshot.db") as snapshot:
    raw = snapshot.execute("SELECT body FROM state WHERE id=1").fetchone()
if not raw:
    raise SystemExit("Windows state is empty")
state = json.loads(raw[0])
if state.get("Version") != 1:
    raise SystemExit("Unsupported Windows data version")
encoded = json.dumps(state, ensure_ascii=True, separators=(",", ":"))
(artifacts / "windows-source.json").write_text(encoded, encoding="utf-8")
output = pathlib.Path("apps-script/DuLieuCu.secret.gs")
output.write_text(
    "// Private migration snapshot. Excluded from Git. Source SQLite is unchanged.\n"
    "function legacySnapshotDMG_() { return " + encoded + "; }\n",
    encoding="utf-8",
)
projects = state["Projects"]
print(json.dumps({
    "projects": len(projects),
    "tasks": sum(len(p["Tasks"]) for p in projects),
    "taskHistory": sum(len(t["Reviews"]) for p in projects for t in p["Tasks"]),
    "projectReviews": sum(len(p["Reviews"]) for p in projects),
    "privateSnapshotPrepared": True,
}))

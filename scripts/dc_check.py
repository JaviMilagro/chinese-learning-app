"""Run each DC screen's renderVals() in node; report errors, template holes with no value, and unused keys."""

import re, sys, subprocess, tempfile, os, json

for f in sys.argv[1:]:
    s = open(f, encoding="utf-8").read()
    m = re.search(r'<script type="text/x-dc" data-dc-script[^>]*>(.*?)</script>', s, re.S)
    if not m:
        print(f, "NO SCRIPT")
        continue
    js = (
        "class DCLogic{constructor(p){this.props=p||{};this.state={}}setState(u){Object.assign(this.state,typeof u=='function'?u(this.state):u)}}\n"
        + m.group(1)
        + "\nconsole.log(JSON.stringify(Object.keys(new Component({}).renderVals())));"
    )
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as t:
        t.write(js)
        name = t.name
    r = subprocess.run(["node", name], capture_output=True, text=True)
    os.unlink(name)
    if r.returncode:
        print(f, "ERR", (r.stderr.strip().splitlines() or [""])[-1][:200])
        continue
    keys = set(json.loads(r.stdout.strip().splitlines()[-1]))
    tpl = s[: m.start()]
    loopvars = set(re.findall(r'<sc-for[^>]*\bas="(\w+)"', tpl)) | set(
        re.findall(r'<sc-for[^>]*\bitem="(\w+)"', tpl)
    )
    holes = set(re.findall(r"\{\{\s*([A-Za-z_$][\w$]*)", tpl)) - {"true", "false", "null"}
    missing = sorted(h for h in holes - keys - loopvars)
    unused = sorted(k for k in keys - holes)
    print(
        f,
        "ok",
        ("MISSING " + ",".join(missing)) if missing else "",
        ("UNUSED " + ",".join(unused)) if unused else "",
    )

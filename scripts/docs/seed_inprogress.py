"""One-off: seed an in-progress demo hackathon for manual screenshots.

Run on host (backend at localhost:8000):
    python scripts/docs/seed_inprogress.py

Creates:
1. marek@local.dev (fresh user, verified) - for the registration form screenshot.
2. 'Hackathon w trakcie' (started yesterday, ends tomorrow, teams enabled)
   with anna accepted + team 'Live Squad' and one task with criteria.
Idempotent: skips parts that already exist.
"""
import json
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

BASE = "http://localhost:8000"
NOW = datetime.now(timezone.utc)


def call(method, path, token=None, data=None, form=None):
    headers = {}
    body = None
    if form is not None:
        body = urllib.parse.urlencode(form).encode()
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    elif data is not None:
        body = json.dumps(data).encode()
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(
        f"{BASE}{path}", data=body, headers=headers, method=method
    )
    try:
        with urllib.request.urlopen(req) as response:
            raw = response.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as error:
        print(f"  {method} {path} -> {error.code} {error.read()[:120]}")
        return None


def login(email, password):
    result = call("POST", "/api/auth/login", form={"username": email, "password": password})
    if not result:
        sys.exit(f"login failed for {email}")
    return result["access_token"]


def psql(sql):
    proc = subprocess.run(
        [
            "docker", "compose", "exec", "-T", "postgres",
            "psql", "-U", "hackathon", "-d", "hackathon_manager", "-v", "ON_ERROR_STOP=1",
            "-c", sql,
        ],
        capture_output=True, text=True,
    )
    if proc.returncode != 0:
        print(proc.stdout)
        print(proc.stderr)
        sys.exit("psql failed")


print("1. Creating marek@local.dev...")
call("POST", "/api/auth/register", data={
    "email": "marek@local.dev", "name": "Marek Kandydat", "password": "Participant123!",
})
psql("UPDATE users SET email_verified_at = now() WHERE email = 'marek@local.dev' AND email_verified_at IS NULL;")

print("2. Creating in-progress hackathon...")
admin = login("admin@local.dev", "Admin123!")
hackathons = call("GET", "/api/hackathons?limit=50", admin)
inprogress = next(
    (h for h in hackathons["items"] if h["name"] == "Hackathon w trakcie"), None
)
if inprogress is None:
    created = call("POST", "/api/hackathons", admin, {
        "name": "Hackathon w trakcie",
        "description": "Wydarzenie demonstracyjne w trakcie trwania — sesje check-in i zadania.",
        "start_date": (NOW - timedelta(days=1)).isoformat(),
        "end_date": (NOW + timedelta(days=1)).isoformat(),
        "registration_opens_at": (NOW - timedelta(days=14)).isoformat(),
        "capacity": 100,
        "max_team_size": 4,
        "teams_enabled": True,
        "questions": [
            {"content": "Opisz krótko swoje doświadczenie w AI.", "is_required": True},
        ],
    })
    if not created:
        sys.exit("hackathon create failed")
    inprogress = created
hid = inprogress["public_id"]
print(f"  id: {hid}")

print("3. Registering anna with a team...")
anna = login("anna@local.dev", "Participant123!")
existing = call("GET", f"/api/hackathons/{hid}/registrations/me", anna)
if existing is None:
    # Registration window must close before start_date, so temporarily push
    # the event to the future, register + accept, then restore in-progress dates.
    call("PATCH", f"/api/hackathons/{hid}", admin, {
        "start_date": (NOW + timedelta(days=20)).isoformat(),
        "end_date": (NOW + timedelta(days=22)).isoformat(),
        "registration_opens_at": (NOW - timedelta(days=1)).isoformat(),
        "registration_deadline": (NOW + timedelta(days=19)).isoformat(),
    })
    questions = call("GET", f"/api/hackathons/{hid}/questions", admin) or []
    if isinstance(questions, dict):
        questions = questions.get("items", [])
    answers = [
        {"question_public_id": q["public_id"], "content": "Trzy lata w projektach ML."}
        for q in questions
    ]
    reg = call("POST", f"/api/hackathons/{hid}/registrations", anna, {
        "team": {"action": "create", "name": "Live Squad"},
        "answers": answers,
    })
    if not reg:
        sys.exit("anna registration failed")
    call("PATCH", f"/api/registrations/{reg['public_id']}/status", admin, {"status": "accepted"})
    call("PATCH", f"/api/hackathons/{hid}", admin, {
        "start_date": (NOW - timedelta(days=1)).isoformat(),
        "end_date": (NOW + timedelta(days=1)).isoformat(),
        "registration_opens_at": (NOW - timedelta(days=14)).isoformat(),
        "registration_deadline": (NOW - timedelta(days=2)).isoformat(),
    })
    print("  registered + accepted, dates restored")
else:
    print("  already registered")

print("4. Creating a task...")
tasks = call("GET", f"/api/hackathons/{hid}/tasks", admin) or []
if isinstance(tasks, dict):
    tasks = tasks.get("items", [])
if not tasks:
    result = call("POST", f"/api/hackathons/{hid}/tasks", admin, {
        "title": "Aplikacja wspomagająca organizację wydarzeń",
        "description": "Zbuduj prototyp aplikacji, która pomaga organizatorom śledzić zgłoszenia i frekwencję w czasie rzeczywistym.",
        "criteria": [
            {"name": "Pomysł", "description": "Wartość biznesowa i oryginalność.", "max_points": 10},
            {"name": "Wykonanie", "description": "Jakość i kompletność prototypu.", "max_points": 10},
        ],
    })
    print(f"  task: {'ok' if result else 'FAILED'}")
else:
    print("  task already exists")

print("All done.")

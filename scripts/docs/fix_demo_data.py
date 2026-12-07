"""One-off: fix demo data issues found during screenshot QA.

Run on host (backend at localhost:8000):
    python scripts/docs/fix_demo_data.py

Steps:
1. SQL: hard-delete leftover 'E2E Hackathon %' hackathons and children.
2. Register juror@local.dev, invite as juror on Hackathon Demo, assign category.
3. Assign a 'Demo API keys' resource item to anna (individual distribution).
4. Withdraw ola's Seed Squad application + workshop signup (so capture can redo in UI).
5. Anna answers the Hackathon Demo survey.
"""
import json
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request

BASE = "http://localhost:8000"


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


print("1. Cleaning E2E leftover hackathons...")
psql(
    """
DO $$
DECLARE eids int[];
BEGIN
  SELECT array_agg(id) INTO eids FROM hackathons WHERE name LIKE 'E2E %';
  IF eids IS NOT NULL THEN
    DELETE FROM survey_responses WHERE survey_id IN (SELECT id FROM surveys WHERE hackathon_id = ANY(eids));
    DELETE FROM surveys WHERE hackathon_id = ANY(eids);
    DELETE FROM competition_votes WHERE category_id IN (SELECT id FROM competition_categories WHERE hackathon_id = ANY(eids));
    DELETE FROM competition_entries WHERE category_id IN (SELECT id FROM competition_categories WHERE hackathon_id = ANY(eids));
    DELETE FROM juror_assignments WHERE category_id IN (SELECT id FROM competition_categories WHERE hackathon_id = ANY(eids));
    DELETE FROM competition_categories WHERE hackathon_id = ANY(eids);
    DELETE FROM schedule_signups WHERE item_id IN (SELECT id FROM schedule_items WHERE hackathon_id = ANY(eids));
    DELETE FROM schedule_items WHERE hackathon_id = ANY(eids);
    DELETE FROM articles WHERE hackathon_id = ANY(eids);
    DELETE FROM team_applications WHERE team_id IN (SELECT id FROM teams WHERE hackathon_id = ANY(eids));
    UPDATE registrations SET team_id = NULL WHERE team_id IN (SELECT id FROM teams WHERE hackathon_id = ANY(eids));
    DELETE FROM teams WHERE hackathon_id = ANY(eids);
    DELETE FROM task_submissions WHERE task_id IN (SELECT id FROM hackathon_tasks WHERE hackathon_id = ANY(eids));
    DELETE FROM hackathon_tasks WHERE hackathon_id = ANY(eids);
    DELETE FROM resource_assignments WHERE resource_item_id IN (SELECT id FROM resource_items WHERE resource_id IN (SELECT id FROM resources WHERE hackathon_id = ANY(eids)));
    DELETE FROM resource_audit_logs WHERE resource_id IN (SELECT id FROM resources WHERE hackathon_id = ANY(eids));
    DELETE FROM resource_items WHERE resource_id IN (SELECT id FROM resources WHERE hackathon_id = ANY(eids));
    DELETE FROM resources WHERE hackathon_id = ANY(eids);
    DELETE FROM certificates WHERE hackathon_id = ANY(eids);
    DELETE FROM check_ins WHERE check_in_session_id IN (SELECT id FROM check_in_sessions WHERE hackathon_id = ANY(eids));
    DELETE FROM check_in_sessions WHERE hackathon_id = ANY(eids);
    DELETE FROM registrations WHERE hackathon_id = ANY(eids);
    DELETE FROM hackathon_co_organizers WHERE hackathon_id = ANY(eids);
    DELETE FROM hackathons WHERE id = ANY(eids);
  END IF;
END $$;
"""
)
print("  done")

print("2. Setting up juror...")
admin = login("admin@local.dev", "Admin123!")
call("POST", "/api/auth/register", data={
    "email": "juror@local.dev", "name": "Jan Juror", "password": "Juror123!",
})
psql("UPDATE users SET email_verified_at = now() WHERE email = 'juror@local.dev' AND email_verified_at IS NULL;")
juror = login("juror@local.dev", "Juror123!")
call("PATCH", "/api/auth/me", juror, {"language": "pl"})

hackathons = call("GET", "/api/hackathons?limit=50", admin)
demo = next(h for h in hackathons["items"] if h["name"] == "Hackathon Demo")
hid = demo["public_id"]

def jury_emails(payload):
    items = payload.get("items", payload if isinstance(payload, list) else [])
    return [j.get("email") or (j.get("user") or {}).get("email") for j in items]


jury = call("GET", f"/api/hackathons/{hid}/jury", admin) or {"items": []}
juror_entry = next(
    (j for j in (jury.get("items", jury if isinstance(jury, list) else []))
     if (j.get("email") or (j.get("user") or {}).get("email")) == "juror@local.dev"),
    None,
)
if juror_entry is None:
    created = call("POST", f"/api/hackathons/{hid}/jury", admin, {"email": "juror@local.dev"})
    jury = call("GET", f"/api/hackathons/{hid}/jury", admin) or {"items": []}
    juror_entry = next(
        (j for j in (jury.get("items", jury if isinstance(jury, list) else []))
         if (j.get("email") or (j.get("user") or {}).get("email")) == "juror@local.dev"),
        None,
    )
if juror_entry:
    categories = call("GET", f"/api/hackathons/{hid}/competition-categories", admin) or []
    if isinstance(categories, dict):
        categories = categories.get("items", [])
    if categories:
        call(
            "POST",
            f"/api/hackathons/{hid}/jury/{juror_entry['public_id']}/assignments",
            admin,
            {"category_public_id": categories[0]["public_id"]},
        )
        print(f"  juror assigned to {categories[0]['name']}")
    else:
        print("  WARNING: no categories found")
else:
    print("  WARNING: juror invite failed")

print("3. Assigning resource item to anna...")
resources = call("GET", f"/api/hackathons/{hid}/resources", admin) or []
resource = next((r for r in resources if r["name"] == "Demo API keys"), None)
anna = login("anna@local.dev", "Participant123!")
anna_reg = call("GET", f"/api/hackathons/{hid}/registrations/me", anna)
if resource and anna_reg:
    items = call("GET", f"/api/hackathons/{hid}/resources/{resource['public_id']}/items", admin)
    if isinstance(items, dict):
        items = items.get("items", [])
    if items:
        result = call(
            "POST",
            f"/api/hackathons/{hid}/resources/{resource['public_id']}/assignments",
            admin,
            {
                "resource_item_public_id": items[0]["public_id"],
                "registration_public_id": anna_reg["public_id"],
            },
        )
        print(f"  assignment: {'ok' if result else 'FAILED'}")
    else:
        print("  WARNING: no resource items")
else:
    print("  WARNING: resource or anna registration missing")

print("4. Withdrawing ola's application + workshop signup (for UI recapture)...")
ola = login("ola@local.dev", "Participant123!")
teams = call("GET", f"/api/hackathons/{hid}/teams", admin) or {"items": []}
team_items = teams.get("items", [])
squad = next((t for t in team_items if t["name"] == "Seed Squad"), None)
if squad:
    call("DELETE", f"/api/hackathons/{hid}/teams/{squad['public_id']}/applications/mine", ola)
schedule = call("GET", f"/api/hackathons/{hid}/schedule", ola) or []
if isinstance(schedule, dict):
    schedule = schedule.get("items", [])
workshop = next(
    (i for i in schedule if i.get("capacity") is not None and i["capacity"] <= 2),
    None,
)
if workshop:
    call("DELETE", f"/api/hackathons/{hid}/schedule/{workshop['public_id']}/signup", ola)
    print(f"  workshop signup withdrawn: {workshop['title']}")
else:
    print("  WARNING: workshop item not found")

print("5. Anna answers the Demo survey...")
surveys = call("GET", f"/api/hackathons/{hid}/surveys", admin) or {"items": []}
survey_items = surveys.get("items", surveys if isinstance(surveys, list) else [])
survey = next((s for s in survey_items if s["title"] == "Jak oceniasz wydarzenie?"), None)
if survey:
    answered = False
    my_surveys = call("GET", "/api/me/surveys", anna) or []
    for mine in my_surveys if isinstance(my_surveys, list) else my_surveys.get("items", []):
        if mine["public_id"] == survey["public_id"] and mine.get("answered"):
            answered = True
    if not answered:
        result = call(
            "POST",
            f"/api/surveys/{survey['public_id']}/responses",
            anna,
            {"answers": [{"answer": 5}, {"answer": "Świetne warsztaty i atmosfera."}]},
        )
        print(f"  response: {'ok' if result is not None else 'FAILED'}")
    else:
        print("  already answered")
else:
    print("  WARNING: demo survey not found")

print("All done.")

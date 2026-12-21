"""N2 · Main-thread integration: the app with ?provider=live drives the real proxy and adapter against a fake local
OpenAI-compatible upstream (tests/integration/stack.mjs). No key, no live model, separate budget file.
Run after `npx vite build`. Proves: browser → proxy (CORS 4341, envelope stripped) → engine checks → board; a refused
live reply leaves the board unchanged; the footer shows the live label; the proxy log carries no secret."""
import json
import subprocess
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[2]
shots = root / "judge" / "N2" / "after"
shots.mkdir(parents=True, exist_ok=True)
stack = subprocess.Popen(["node", "tests/integration/stack.mjs"], cwd=root, stdout=subprocess.PIPE, text=True)
assert stack.stdout.readline().strip() == "READY", "stack did not start"
errors = []
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto("http://127.0.0.1:4341/?provider=live&model=fake-compat&via=openai-compat")
        page.evaluate("localStorage.clear()")
        page.reload()
        page.set_default_timeout(8000)
        find = page.locator
        expect(page.get_by_text("live · fake-compat", exact=True)).to_be_visible()

        def ask(cap, specimen):
            find(".sug").filter(has_text=cap).click()
            expect(find(f'.po[data-specimen="{specimen}"]')).to_have_count(1)
            expect(find(".po.lift")).to_have_count(0)
            expect(find(".slip.lifting")).to_have_count(0)
            print("live turn:", cap, "→", specimen)

        ask("options", "comparison")
        board = find('.po[data-specimen="comparison"]')
        board.get_by_label("TEACH", exact=True).press("End")
        board.get_by_role("button", name="Lumen 80", exact=True).click()
        expect(find(".ctx")).to_contain_text("Selected Lumen")
        ask("against", "evidence")
        ask("deadline", "timeline")
        expect(find(".timeline .big").first).to_have_text("30 Aug")
        # pilot +4 by keyboard (a human assumption), then turns 4 and 5 through the live path
        shift = page.get_by_label("Pilot shift in weeks", exact=True)
        for _ in range(4):
            shift.press("ArrowRight")
        expect(find(".timeline .big").first).to_have_text("27 Sep")
        ask("compensate", "decisions")
        expect(find(".timeline .prop")).to_have_count(2)
        page.get_by_label("Accept Run Training in parallel with Migration", exact=True).click()
        expect(find(".timeline .big").first).to_have_text("6 Sep")
        ask("project plan", "tasks")
        assert find(".tasks .kcard").count() >= 5
        # sixth question: the vendor report becomes a proposed fact + an inert duration proposal; the date does not move
        page.get_by_label("Question", exact=True).fill("The Lumen vendor says the pilot takes 2 weeks")
        page.get_by_label("Question", exact=True).press("Enter")
        expect(find(".turn.a")).to_have_count(6)
        expect(find(".timeline .big").first).to_have_text("6 Sep")
        STORED = "JSON.parse(JSON.parse(localStorage.getItem(Object.keys(localStorage)[0])).state)"
        page.wait_for_function(f"() => {STORED}.events.some(e => e.type === 'fact-proposed')")  # the save is a command: wait for it
        print("live turns 4–6: decisions accepted (6 Sep), project drafted, vendor report proposed; accepted date unchanged")

        stored = lambda: json.loads(json.loads(page.evaluate("localStorage.getItem(Object.keys(localStorage)[0])"))["state"])
        before = stored()
        page.get_by_label("Question", exact=True).fill("Can you invent a new option for me?")
        page.get_by_label("Question", exact=True).press("Enter")
        refused = find(".turn").filter(has_text="not applied").last
        expect(refused).to_be_visible()
        page.wait_for_function(f"() => {STORED}.events.at(-1).type === 'reply-rejected'")
        after = stored()
        for k in ("atoms", "accepted", "scenarios", "views"):
            assert after.get(k) == before.get(k), f"live rejection changed {k}"
        assert after["events"][: len(before["events"])] == before["events"], "event prefix rewritten"
        assert [e["type"] for e in after["events"][len(before["events"]):]] == ["reply-rejected"]
        page.screenshot(path=str(shots / "live-proxy-1440.png"))
        print("live rejection: refused at the host, board unchanged")
        browser.close()
finally:
    stack.terminate()
    out = stack.communicate(timeout=10)[0]
print(out.strip().splitlines()[0])
log = out
assert "fake-compat" in log and "capability=structured" in log, "proxy log shows the capability it chose"
assert "authorization" not in log.lower() or "[REDACTED]" in log
budget = json.loads((root / "judge" / "integration-budget.json").read_text())
print("integration budget file:", budget)
assert not errors, errors
print("Live-proxy integration OK · 0 page errors")

#!/usr/bin/env python3
"""Records independent iCalendar expansions for tests/fixtures/ical/*.ics.

Uses Python's icalendar and recurring-ical-events (pinned in
tests/fixtures/ical/requirements.txt) to list every occurrence overlapping the
March 2027 month grid (2027-03-01 to 2027-04-12), in America/Chicago local time.
tests/unit/ical.test.js checks Calendars' own expansion against these files.

    python scripts/ical-reference.py          # write expected JSON
    python scripts/ical-reference.py --check  # fail if any file differs
"""
import datetime as dt, json, pathlib, sys
from zoneinfo import ZoneInfo
import icalendar, recurring_ical_events

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'tests' / 'fixtures' / 'ical'
ZONE = ZoneInfo('America/Chicago')
START, END = dt.date(2027, 3, 1), dt.date(2027, 4, 12)

def local(value):
    if isinstance(value, dt.datetime):
        if value.tzinfo is not None:
            value = value.astimezone(ZONE)
        return value.strftime('%Y-%m-%dT%H:%M')
    return value.isoformat()

def expected(path):
    calendar = icalendar.Calendar.from_ical(path.read_bytes())
    rows = []
    for event in recurring_ical_events.of(calendar).between(START, END):
        start = event['DTSTART'].dt
        end = event['DTEND'].dt if 'DTEND' in event else (start + event['DURATION'].dt if 'DURATION' in event else (start + dt.timedelta(days=1) if not isinstance(start, dt.datetime) else start))
        rows.append([local(start), local(end), str(event.get('SUMMARY', ''))])
    return sorted(rows)

def main():
    check, failed = '--check' in sys.argv, False
    for path in sorted(ROOT.glob('*.ics')):
        target = path.with_suffix('.expected.json')
        text = json.dumps({'zone': 'America/Chicago', 'from': START.isoformat(), 'to': END.isoformat(), 'occurrences': expected(path)}, indent=1) + '\n'
        if check:
            if not target.exists() or target.read_text() != text:
                print(f'{target.name} differs from the reference expansion', file=sys.stderr); failed = True
        else:
            target.write_text(text)
    if failed: sys.exit(1)
    print('iCalendar reference expansions ' + ('match.' if check else 'written.'))

main()

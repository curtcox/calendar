// Gallery catalog. Each example pins its anchor month so renders and covers are
// deterministic. Later phases add basic/typical/edge/error/images per format.
const doc = (src, calendar) => ({ src, calendar: { format: 'auto', layout: 'month', anchor: '2027-03', weekStart: 1, ...calendar } });
export const examples = [
  { id: 'markwhen-basic', title: 'Markwhen in four lines', tags: ['markwhen', 'basic'], useCases: ['start a simple calendar in plain text', 'note a trip or a deadline quickly'], cover: 'covers/markwhen-basic.png',
    description: 'A date, a range, a time and a tag: the smallest useful Markwhen.',
    document: doc(`2027-03-03: Dentist
2027-03-10/2027-03-12: Visit Grandma
2027-03-18 6pm: Concert
2027-03-25: Taxes due #deadline
`) },
  { id: 'markwhen-edge', title: 'Markwhen date forms and relative dates', tags: ['markwhen', 'relative dates', 'edge cases'], useCases: ['plan events relative to other events', 'write dates the way people say them'], cover: 'covers/markwhen-edge.png',
    description: 'Casual and American dates, events placed after other events, a repeat with an end and New York times.',
    document: doc(`---
title: Edge cases
timezone: America/New_York
---
// Comments are ignored.
March 1 2027: A casual date
03/03/2027: An American date
2027-03-05: Kickoff
  id: kickoff
after !kickoff 2 weeks: Phase one (starts when kickoff ends)
  id: one
!one 3 days: Review (after phase one)
2027-03-08 every 3 days until 2027-03-20: Every third day
2027-03-24 10:30am / 2027-03-24 11am: A New York half hour
`) },
  { id: 'markwhen-project', title: 'A garden year in Markwhen', tags: ['markwhen', 'timeline', 'sections'], useCases: ['plan a project or a season on a timeline', 'group work into phases'], cover: 'covers/markwhen-project.png',
    description: 'Sections, colored tags, dates relative to other events and picture marks on a year-long timeline.',
    document: doc(`---
title: Garden year
#planning: blue
#growing: green
#harvest: orange
---

# Spring
2027-01-10/2027-02-14: Plan beds and order seeds #planning
  id: plan
2027-03-01/2027-04-10: Start seedlings indoors #growing
  id: seedlings
!seedlings 2 weeks: Harden off seedlings #growing
2027-04-20: Last frost (expected) ![snowflake](https://upload.wikimedia.org/wikipedia/commons/thumb/d/d7/Snowflake_macro_photography_1.jpg/330px-Snowflake_macro_photography_1.jpg)

# Summer
2027-05-01/2027-05-07: Transplant #growing
2027-06-01 every 2 weeks x8: Feed the tomatoes #growing
2027-07-15/2027-09-30: Tomato harvest #harvest
2027-08-20: Sunflowers peak ![sunflower](https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/Sunflower_from_Silesia2.jpg/330px-Sunflower_from_Silesia2.jpg)

# Autumn
2027-10-01/2027-10-31: Put beds to sleep #planning
2027-11-15: Order next year's catalogs #planning
`, { layout: 'timeline' }) },
  { id: 'markwhen-month', title: 'A busy month in Markwhen', tags: ['markwhen', 'recurring', 'time zones'], useCases: ['plan a busy personal month', 'weekly classes and rehearsals', 'calls across time zones'], cover: 'covers/markwhen-month.png',
    description: 'Times, weekly repeats, a Tokyo call written in Tokyo time and locations, shown as a month.',
    document: doc(`---
title: March plans
#work: blue
#home: green
---

2027-03-01 9am every weekday for 23 times: Write for an hour #work
2027-03-02 7pm every week for 5 weeks: Choir rehearsal #home
  location: St. Mark's hall
2027-03-10 9am / 2027-03-10 10am: Call with the Tokyo office #work
  timezone: Asia/Tokyo
2027-03-12/2027-03-14: Cabin weekend #home
  location: Lake cabin
2027-03-20: Spring equinox ![full moon](https://upload.wikimedia.org/wikipedia/commons/thumb/d/dd/Full_Moon_Luc_Viatour.jpg/330px-Full_Moon_Luc_Viatour.jpg)
2027-03-26 3pm / 2027-03-26 4:30pm: Book club [reading list](https://example.com/books) #home
`) },
  { id: 'markwhen-problems', title: 'Markwhen problems, explained', tags: ['markwhen', 'diagnostics'], useCases: ['learn why a Markwhen line does not show', 'fix a broken date'], cover: 'covers/markwhen-problems.png',
    description: 'An unreadable date, an unknown time zone and an insecure image become clickable messages.',
    document: doc(`---
title: Problems
---

2027-03-03: This one is fine
2027-13-40: A month that does not exist
2027-03-10 9am every week for 3 weeks: A zone nobody knows
  timezone: Mars/Olympus_Mons
2027-03-17: An image over plain http ![x](http://example.com/picture.png)
`) },
  { id: 'remind-basic', title: 'Remind in four lines', tags: ['remind', 'basic'], useCases: ['start a Remind file', 'weekly chores and monthly bills'], cover: 'covers/remind-basic.png',
    description: 'Weekly, monthly, yearly and one-off reminders.',
    document: doc(`REM Mon MSG Weekly team meeting
REM 15 MSG Mid-month budget check
REM 17 Mar MSG St. Patrick's Day
REM 2027-03-27 AT 18:30 MSG Dinner with friends
`) },
  { id: 'remind-holidays', title: 'Holidays computed by Remind', tags: ['remind', 'timeline', 'holidays'], useCases: ['compute holidays like Easter and Thanksgiving', 'floating holidays every year'], cover: 'covers/remind-holidays.png',
    description: 'US holidays as Remind rules ("the first Monday on or after 1 September"), on a year timeline.',
    document: doc(`# US federal holidays, computed the Remind way.
REM 1 Jan SPECIAL COLOR 200 40 40 New Year's Day
REM Mon 15 Jan MSG Martin Luther King Jr. Day
REM Mon 15 Feb MSG Presidents' Day
REM Mon 1 Jun --7 MSG Memorial Day (last Monday in May)
REM 19 Jun MSG Juneteenth
REM 4 Jul SPECIAL COLOR 200 40 40 Independence Day
REM Mon 1 Sep MSG Labor Day
REM Mon 8 Oct MSG Indigenous Peoples' Day
REM 11 Nov MSG Veterans Day
REM Thu 22 Nov MSG Thanksgiving (fourth Thursday)
REM 25 Dec SPECIAL COLOR 200 40 40 Christmas Day
`, { layout: 'timeline' }) },
  { id: 'remind-household', title: 'Household reminders in Remind', tags: ['remind', 'recurring', 'images'], useCases: ['bin day, rent and book club reminders', 'birthdays with a picture'], cover: 'covers/remind-household.png',
    description: 'Weekly, monthly and yearly reminders, the way remind(1) reads them, with a picture on a birthday.',
    document: doc(`# Household reminders
REM Mon AT 19:00 MSG Take out the recycling
REM Thu 1 MSG Book club (first Thursday)
REM 1 MSG Pay rent
REM Mon 1 --7 MSG Water softener salt (last Monday)
REM 15 Mar MSG Spring cleaning weekend
REM Mar 20 2027 MSG First day of spring
REM 2027-03-06 *14 MSG Farmers market
REM 24 Mar SPECIAL COLOR 200 60 120 Grandma's birthday
REM 24 Mar SPECIAL IMAGE https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Birthday_cake.jpg/330px-Birthday_cake.jpg Birthday cake
`) },
  { id: 'remind-work', title: 'A work month in Remind', tags: ['remind', 'omit', 'holidays'], useCases: ['work schedule that skips holidays', 'paydays and deadlines that move off weekends'], cover: 'covers/remind-work.png',
    description: 'Holidays with OMIT, payday moved before weekends, reports due three working days early, and timed meetings.',
    document: doc(`# Holidays are omitted days: reminders can skip them or move around them.
OMIT 26 Mar 2027
OMIT Sat Sun

SET team "Field guide"
REM Mon Tue Wed Thu Fri AT 9:15 DURATION 0:15 SKIP MSG [team] standup
REM 15 BEFORE SPECIAL COLOR 30 130 60 Payday
REM 1 Apr -3 MSG Quarterly report due (three working days before April)
REM 2027-03-10 AT 13:00 DURATION 2:00 TAG review MSG Design review
REM 2027-03-17 *7 UNTIL 2027-03-31 AT 16:00 MSG Office hours
REM 26 Mar 2027 MSG %"Company holiday%" (office closed)
REM Fri 22 Mar 2027 AFTER MSG Sprint ends (first working Friday from the 22nd)
`, { layout: 'agenda' }) },
  { id: 'remind-problems', title: 'Remind problems, explained', tags: ['remind', 'diagnostics'], useCases: ['learn why a Remind line is refused', 'fix a reminder that never fires'], cover: 'covers/remind-problems.png',
    description: 'Includes and programs are refused; unsupported parts and mistakes become clickable messages.',
    document: doc(`REM 3 Mar MSG This one is fine
INCLUDE /home/someone/.reminders
REM 10 Mar RUN backup.sh
REM 32 MSG There is no 32nd
REM Tue *2 MSG A repeat needs a full date
REM 12 Mar AT 7pm MSG Times need minutes: 7:00pm
REM 17 Mar SPECIAL MOON 0
FSET double(x) x * 2
REM 19 Mar MSG Twice four is [double(4)]
`) },
  { id: 'calendartxt-week', title: 'A week in Calendar.txt', tags: ['calendar.txt', 'plain text'], useCases: ['plan one week as plain text', 'a simple daily log'], cover: 'covers/calendartxt-week.png',
    description: 'One line per day, grep-friendly, with ISO weeks.',
    document: doc(`2027-03-01 w09  Settle into the new office
2027-03-01 w09 Mon  9 Team standup. 13-14 lunch with Sam
2027-03-02 w09 Tue  
2027-03-03 w09 Wed  18:30-20 Choir practice
2027-03-04 w09 Thu  
2027-03-05 w09 Fri  14 Dentist
2027-03-06 w09 Sat  Hike, Eagle Ridge
2027-03-07 w09 Sun  
`, { layout: 'agenda' }) },
  { id: 'calendartxt-month', title: 'A working month in Calendar.txt', tags: ['calendar.txt', 'goals', 'tags'], useCases: ['plan a working month with goals', 'track tagged work by day'], cover: 'covers/calendartxt-month.png',
    description: 'Month and week goals, +project tags, @contexts and several events a day.',
    document: doc(`2027  Ship the field guide
2027-03  Draft chapters 4 and 5 +guide
2027-03-01 w09  Chapter 4 week
2027-03-01 w09 Mon  8-12 +guide chapter 4 outline. 13 @W planning meeting
2027-03-02 w09 Tue  9-11 +guide interviews. 15:30 dentist
2027-03-03 w09 Wed  8-1345 +guide writing; 14-16 +ops on call
2027-03-04 w09 Thu  10 @W review with Ana. 17 run
2027-03-05 w09 Fri  +guide chapter 4 draft due
2027-03-08 w10  Chapter 5 week
2027-03-08 w10 Mon  9-12 +guide chapter 5 outline
2027-03-10 w10 Wed  0600Z call with the Tokyo office. 19 book club
2027-03-12 w10 Fri  22-02 +ops night shift
2027-03-15 w11 Mon  Spring break. +family
2027-03-16 w11 Tue  Spring break
2027-03-17 w11 Wed  Spring break
2027-03-22 w12 Mon  9-17 +guide editing day
2027-03-26 w12 Fri  +guide chapter 5 draft due
`) },
  { id: 'calendartxt-images', title: 'Marking days with pictures', tags: ['calendar.txt', 'images'], useCases: ['mark special days with pictures', 'a photo calendar'], cover: 'covers/calendartxt-images.png',
    description: 'Image links mark days: ![alt](https://…) or img:https://…',
    document: doc(`2027-03  A month of small celebrations
2027-03-06 w09 Sat  Garden planting day ![Sunflower](https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/Sunflower_from_Silesia2.jpg/330px-Sunflower_from_Silesia2.jpg)
2027-03-11 w10 Thu  Last snow walk img:https://upload.wikimedia.org/wikipedia/commons/thumb/d/d7/Snowflake_macro_photography_1.jpg/330px-Snowflake_macro_photography_1.jpg
2027-03-18 w11 Thu  19 Mia's birthday dinner ![Birthday cake](https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Birthday_cake.jpg/330px-Birthday_cake.jpg)
2027-03-25 w12 Thu  21 Moon-watching night ![The Moon](https://upload.wikimedia.org/wikipedia/commons/thumb/d/dd/Full_Moon_Luc_Viatour.jpg/330px-Full_Moon_Luc_Viatour.jpg)
`) },
  { id: 'calendartxt-problems', title: 'Calendar.txt problems, explained', tags: ['calendar.txt', 'diagnostics'], useCases: ['learn why a Calendar.txt line is wrong', 'fix a weekday that does not match'], cover: 'covers/calendartxt-problems.png',
    description: 'Wrong weekdays and week numbers, duplicates and invalid dates become clickable warnings.',
    document: doc(`2027-03-01 w09 Mon  9 All good here
2027-03-02 w09 Wed  The 2nd is a Tuesday
2027-03-03 w10 Wed  Week 9, not 10
2027-03-03 w09 Wed  A second line for the 3rd
2027-02-30 w09 Tue  February has no 30th
2027-03-05 w09 Fri  25 hours is not a time
Notes to self: not a Calendar.txt line
`) },
  { id: 'ical-meetup', title: 'A monthly meetup in iCalendar', tags: ['icalendar', 'rrule', 'images'], useCases: ['a monthly meetup or club night', 'an event with a poster picture'], cover: 'covers/ical-meetup.png',
    description: 'An RFC 5545 event on the first Thursday of each month, marked with an RFC 7986 IMAGE.',
    document: doc(`BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//calendars//example//EN
BEGIN:VEVENT
UID:meetup-1@example.invalid
DTSTAMP:20270101T000000Z
DTSTART:20270304T180000
DURATION:PT2H
RRULE:FREQ=MONTHLY;BYDAY=1TH
SUMMARY:Text-calendar meetup
LOCATION:Public library, room 2
IMAGE;VALUE=URI;DISPLAY=BADGE:https://upload.wikimedia.org/wikipedia/commons/thumb/d/dd/Full_Moon_Luc_Viatour.jpg/330px-Full_Moon_Luc_Viatour.jpg
END:VEVENT
END:VCALENDAR
`) },
  { id: 'ical-team', title: 'A team across time zones', tags: ['icalendar', 'time zones', 'overrides'], useCases: ['team standups across time zones', 'meetings with moved or cancelled instances'], cover: 'covers/ical-team.png',
    description: 'Tokyo, Berlin and Chicago times shown in your zone; a moved standup, a skipped one, a conference and a to-do.',
    document: doc(`BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//calendars//example//EN
NAME:Field guide team
BEGIN:VEVENT
UID:standup@example.invalid
DTSTAMP:20270101T000000Z
DTSTART;TZID=America/Chicago:20270301T091500
DURATION:PT15M
RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR
EXDATE;TZID=America/Chicago:20270317T091500
SUMMARY:Standup
CATEGORIES:team
END:VEVENT
BEGIN:VEVENT
UID:standup@example.invalid
DTSTAMP:20270101T000000Z
RECURRENCE-ID;TZID=America/Chicago:20270310T091500
DTSTART;TZID=America/Chicago:20270310T130000
DURATION:PT15M
SUMMARY:Standup (afternoon)
END:VEVENT
BEGIN:VEVENT
UID:tokyo@example.invalid
DTSTAMP:20270101T000000Z
DTSTART;TZID=Asia/Tokyo:20270309T090000
DTEND;TZID=Asia/Tokyo:20270309T100000
RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3
SUMMARY:Call with the Tokyo office
END:VEVENT
BEGIN:VEVENT
UID:berlin@example.invalid
DTSTAMP:20270101T000000Z
DTSTART;TZID=Europe/Berlin:20270324T160000
DTEND;TZID=Europe/Berlin:20270324T170000
SUMMARY:Berlin design review
END:VEVENT
BEGIN:VEVENT
UID:conf@example.invalid
DTSTAMP:20270101T000000Z
DTSTART;VALUE=DATE:20270316
DTEND;VALUE=DATE:20270319
SUMMARY:Writers' conference
LOCATION:Minneapolis
COLOR:teal
CATEGORIES:travel
END:VEVENT
BEGIN:VTODO
UID:draft@example.invalid
DTSTAMP:20270101T000000Z
DUE;VALUE=DATE:20270326
SUMMARY:Chapter 5 draft
END:VTODO
END:VCALENDAR
`) },
  { id: 'ical-holidays', title: 'Holidays as iCalendar rules', tags: ['icalendar', 'rrule', 'timeline', 'holidays'], useCases: ['public holidays as rules', 'import into other calendar apps'], cover: 'covers/ical-holidays.png',
    description: 'The same US holidays as yearly RRULEs (BYDAY=-1MO, 4TH, …), plus a spring break range, on a year timeline.',
    document: doc(`BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//calendars//example//EN
NAME:US holidays and school breaks
BEGIN:VEVENT
UID:mlk@example.invalid
DTSTAMP:20270101T000000Z
DTSTART;VALUE=DATE:20270118
RRULE:FREQ=YEARLY;BYMONTH=1;BYDAY=3MO
SUMMARY:Martin Luther King Jr. Day
END:VEVENT
BEGIN:VEVENT
UID:memorial@example.invalid
DTSTAMP:20270101T000000Z
DTSTART;VALUE=DATE:20270531
RRULE:FREQ=YEARLY;BYMONTH=5;BYDAY=-1MO
SUMMARY:Memorial Day
END:VEVENT
BEGIN:VEVENT
UID:independence@example.invalid
DTSTAMP:20270101T000000Z
DTSTART;VALUE=DATE:20270704
RRULE:FREQ=YEARLY
SUMMARY:Independence Day
COLOR:firebrick
END:VEVENT
BEGIN:VEVENT
UID:labor@example.invalid
DTSTAMP:20270101T000000Z
DTSTART;VALUE=DATE:20270906
RRULE:FREQ=YEARLY;BYMONTH=9;BYDAY=1MO
SUMMARY:Labor Day
END:VEVENT
BEGIN:VEVENT
UID:thanksgiving@example.invalid
DTSTAMP:20270101T000000Z
DTSTART;VALUE=DATE:20271125
DTEND;VALUE=DATE:20271127
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=4TH
SUMMARY:Thanksgiving break
IMAGE;VALUE=URI;DISPLAY=BADGE:https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/Sunflower_from_Silesia2.jpg/330px-Sunflower_from_Silesia2.jpg
END:VEVENT
BEGIN:VEVENT
UID:spring-break@example.invalid
DTSTAMP:20270101T000000Z
DTSTART;VALUE=DATE:20270315
DTEND;VALUE=DATE:20270320
SUMMARY:Spring break
COLOR:teal
END:VEVENT
BEGIN:VEVENT
UID:winter-break@example.invalid
DTSTAMP:20270101T000000Z
DTSTART;VALUE=DATE:20271220
DTEND;VALUE=DATE:20280104
SUMMARY:Winter break
COLOR:teal
END:VEVENT
END:VCALENDAR
`, { layout: 'timeline' }) },
  { id: 'ical-problems', title: 'iCalendar problems, explained', tags: ['icalendar', 'diagnostics'], useCases: ['learn why an .ics file does not import', 'fix a broken iCalendar file'], cover: 'covers/ical-problems.png',
    description: 'A missing DTSTART, an unknown time zone and an insecure image become clickable messages.',
    document: doc(`BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//calendars//example//EN
BEGIN:VEVENT
UID:no-start@example.invalid
SUMMARY:An event with no DTSTART
END:VEVENT
BEGIN:VEVENT
UID:mars@example.invalid
DTSTART;TZID=Mars/Olympus_Mons:20270310T100000
SUMMARY:A time zone nobody knows
END:VEVENT
BEGIN:VEVENT
UID:http@example.invalid
DTSTART;VALUE=DATE:20270312
SUMMARY:An image over plain http
IMAGE;VALUE=URI:http://example.com/picture.png
END:VEVENT
BEGIN:VJOURNAL
UID:journal@example.invalid
SUMMARY:A journal entry
END:VJOURNAL
END:VCALENDAR
`) },
];

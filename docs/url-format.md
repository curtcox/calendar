# Links and the URL format

A Calendars link carries the whole calendar: nothing is stored on a server
unless you choose **Save** to HashBin. Links are made by Fragment Kit's URL
state (`vendor/fragment-kit-v0.12.1`, see its `docs/contracts.md`).

## Shape

```
https://curtcox.github.io/calendar/?view=calendar#v1.N4IgzgTgxiBcICUCiBZABCg9…
└──────────── app ───────────────┘ └── query ──┘ └──────── fragment ─────────┘
```

The fragment never reaches a web server. The query holds only presentation
flags.

## The fragment: `#v1.<payload>`

The payload is [lz-string](https://github.com/pieroxy/lz-string)
`compressToEncodedURIComponent` of JSON. Its contents depend on the document:

- **Only text:** when every setting is at its default (format Auto, Month
  layout, no anchor, weeks starting Monday), the payload is just the source
  text as a JSON string:

  ```json
  "REM Mon MSG Bins"
  ```

- **Otherwise:** the payload is the whole document in a versioned envelope:

  ```json
  {"src":"REM Mon MSG Bins",
   "calendar":{"format":"auto","layout":"agenda","anchor":"2027-03","weekStart":1},
   "format":"hashbin-diagram","version":1,"type":"calendar"}
  ```

### The `calendar` settings

| Key | Values | Meaning |
| --- | --- | --- |
| `format` | `auto`, `markwhen`, `remind`, `calendartxt`, `ical` | The calendar language. `auto` detects it. |
| `layout` | `month`, `agenda`, `timeline` (`year`, `week` planned) | How the calendar is drawn. |
| `anchor` | `YYYY-MM` or `null` | The month on screen (Timeline shows its year). `null` follows today. |
| `weekStart` | `1` (Monday) or `0` (Sunday) | First column of the month grid. |

Unknown keys are dropped and invalid values are reported, never guessed.

## Other link forms

| Form | Example | Notes |
| --- | --- | --- |
| HashBin | `#bafkrei…` | A content ID saved with **Save**; the text is fetched from HashBin. |
| Example | `?example=remind-work` | Opens a gallery example; the address is then replaced with its `#v1.` link. |
| Plain text | `#REM%20Mon%20MSG%20Bins` | Percent-encoded source text. Handy for links written by hand or by scripts. |
| Plain document | `#%7B%22src%22%3A…%7D` | A percent-encoded JSON document `{"src": …, "calendar": {…}}`. |
| Compressed | `?doc=<lz-string>` or `#src=<lz-string>` | Older forms, still read. |

## Query flags

| Flag | Meaning |
| --- | --- |
| `view=source` / `calendar` / `ask` | Which panel fills the workspace: the text, the rendered calendar, or Ask (AI). Without it both panels show side by side (Split). |
| `run=0` | Open without rendering until asked. |

## Size

Links stay modest for typical calendars: the household Remind example is
about 700 characters, the time-zone iCalendar example about 1,300. Very
large documents still work as links but are easier to share with **Save**
(HashBin) or **Download document**.

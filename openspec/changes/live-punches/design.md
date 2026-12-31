# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- **The foundation is there:** settings, API with one error format, events with `seq` and `resync`, a connector that knows whether the database is available, and tests with a real PostgreSQL for each one. The baseline migration has no tables.
- **There is no real terminal.** The protocol was read on 2026-12-28 in the source of two servers: [saifulcoder](https://github.com/saifulcoder/adms-server-ZKTeco/blob/main/app/Http/Controllers/iclockController.php), tested with an X100-C, and [Vibhav-Aggarwal](https://github.com/Vibhav-Aggarwal/zkteco-adms-server/blob/main/server.py), tested with a K40 Pro, SpeedFace-V5L and others. They disagree in several details (decision 4).
- **There is no login.** The API trusts the programs of this PC.
- **The screens were drawn by the user** in the canvas, after this document. They were read on 2026-12-31: every screen and state of proposal.md is there.

## Goals / Non-Goals

**Goals:**
- Never answer `OK` for something that isn't saved.
- Keep everything that is a guess about the terminal in one place, easy to correct with the real one.
- Leave conventions for the next changes: tables, queries, endpoints that change something, screens with data.

**Non-Goals:**
- Commands to the terminal. `getrequest` always answers `OK`.
- A time zone for each terminal. The instant is saved with each punch, so adding one later changes nothing already saved.
- Paging inside a day.

## Decisions

### 1. Layout

```
server/
  build.rs                      builds again when a migration is added
  migrations/0002_terminals_and_punches.sql
  src/settings/terminals_address.rs
  src/receiver/                 everything about the terminal's protocol
    mod.rs                      the routes of port 8081
    caller.rs                   serial number, last contact, approved or refused
    options.rs                  the answer to a terminal that introduces itself
    attendance.rs               reads the lines of an upload. No database
    upload.rs                   saves an upload, publishes it and answers
    refusal.rs                  errors in plain text
    listener.rs                 serves the port, with a limit of time for the headers too
  src/terminals/{mod,terminal,name,store,watcher}.rs
  src/punches/{mod,punch,codes,store}.rs
  src/api/{terminals,punches}.rs
  tests/server/{receiver,uploads,terminals,punches}.rs
simulator/                      Node, no dependencies
src/
  lib/{dates,useNow,terminals,punches,usePunches,serverReload}.ts
  lib/{Feed,PunchesFeed,TerminalsFeed}.ts   what is on screen, and keeping it up to date
  components/AppData.tsx        health and terminals, loaded once for every section
  components/Navigation.tsx
  components/punches/, components/terminals/
  components/ui/                button, dialog, input and table of shadcn/ui
  motion.css                    every movement, and the glass of the dialogs
```

`receiver` knows ZKTeco's protocol and nothing else does. `terminals` and `punches` have the rules and the queries, and don't know about HTTP. `api` and `receiver` only translate.

### 2. Tables

```sql
terminals (
  id, serial_number UNIQUE, name, status,        -- pending | approved | blocked
  first_contact_at, last_contact_at
)
punches (
  id, terminal_id, employee_number text,
  local_time timestamp, instant timestamptz,
  status smallint, method smallint,              -- as sent, or null if missing
  received_at
)
unreadable_lines ( id, terminal_id, line, received_at )
```

- **Repeats:** a unique index on `(terminal_id, employee_number, local_time, COALESCE(status, -1))`, and `ON CONFLICT DO NOTHING`. The database decides, so two uploads at once can't save the same punch twice.
- **Never altered:** a trigger raises an error before `UPDATE` or `DELETE` of a row, and another before `TRUNCATE`.
- **Names:** a unique index on `lower(name)`, only for approved terminals, so a replacement can take the name of the blocked one. An approved terminal must have a name.
- `employee_number` is text because the terminal may send zeros at the start.
- `instant` is `local_time AT TIME ZONE 'America/La_Paz'`, calculated by PostgreSQL. The zone is one constant.
- **A day** is `local_time::date`, with an index on `local_time`. *Today* is decided by the server.

**`build.rs`:** `sqlx::migrate!` doesn't notice a new file by itself. Its documentation asks for a build script with `cargo:rerun-if-changed=migrations`.

### 3. Queries checked by tests, not when compiling

The foundation left this decision to the first real queries. They use `sqlx::query` and `query_as`, each one covered by a test with a real PostgreSQL.

- **Alternative:** `sqlx::query!`, which checks them while compiling. Rejected: every build would need a database, or a folder of generated files that has to be updated with each query. The tests already run against a real database.
- An upload is saved with one `INSERT … SELECT FROM unnest(…)`, in one transaction. 2,000 punches are one statement.

### 4. What the terminal is told

| Point | What the sources do | What we do |
|---|---|---|
| Paths | One uses `/iclock/cdata`, the other `/iclock/cdata.aspx` | Both |
| Options | Different names: `Stamp` or `ATTLOGStamp`, and other values | Those of the second one, tested with more models |
| `TransFlag` | Everything, including users being enrolled | Only `TransData AttLog` |
| `TimeZone` | `5.5` for India, or left out | `-4`, for Bolivia |
| Lines of an upload | One also splits at commas | Only at line breaks |
| Fields | Tabs: number, time, status, method, more | The same. The rest is ignored |
| Answer to an upload | `OK: ` and a count | The same, counting every line that isn't empty |
| Answer to an error | One says `ERROR: ` with status 200, the other nothing | `ERROR` with status 4xx or 5xx |
| `ping` | Only one has it | `OK`. docs/design.md §8 doesn't list it, and it is added there |

The options are in `options.rs` and nowhere else.

**Refused from the first message.** A pending terminal gets 403 instead of its options. Giving it the options and then refusing its punches was the alternative. It was rejected because nobody knows what a terminal does with punches that were refused: it may drop them. One that never got its options should still be asking for them.

### 5. The path of an upload

```
POST /iclock/cdata?SN=…&table=ATTLOG
  caller      serial number valid? ── no ──▶ 400
              save the contact, publish terminal.changed
              approved? ── no ──▶ 403
  table       not ATTLOG? ──▶ read and throw away as it arrives ──▶ 200 OK
  attendance  text ──▶ punches + unreadable lines
  upload      one transaction: save both ── fails ──▶ 503 or 500
              publish punches.added if any was new
              200 OK: n
```

- What isn't `ATTLOG` never becomes a value in memory: its body is read in pieces and dropped. That is what keeps fingerprints out of any log or error.
- The log has the serial number, the kind of message and the counts. An upload over the limit is an error in it, because the terminal would send it again forever and nobody would notice.
- **Limits:** 5 MB for an upload of punches, which is around 100,000 lines, and 30 seconds for any message.
  - The size is checked while reading the body. The kind of message is in the query, so a `tower-http` layer can't tell punches from the rest.
  - The time has two parts: a layer for the body, and the port's own listener for the headers. `axum::serve` sets no timer, so a device that sends its headers slowly would never be cut. The listener uses `hyper-util`, which axum already brings.
- **A failed save makes the connector check the database at once**, instead of waiting up to 5 seconds. The foundation's design left that for this change. `Database` gets a `check_now`, which wakes the connector's wait.

### 6. Terminals: contact and connection

- Every message runs one `UPDATE … SET last_contact_at = now() … RETURNING`. Only when it finds nothing is the terminal added, holding a lock so that the limit of 20 is exact.
- Whether it is connected is calculated with each query: approved, and less than 5 minutes since the last contact. It isn't stored, so it can't be wrong after a restart.
- Nothing arrives when a terminal goes silent. `watcher.rs` looks every 15 seconds and publishes `terminal.changed` for those that stopped being connected. Without a database it skips the turn.
- `terminal.changed` is published on every contact, around every 10 seconds for each terminal. It is small, and it keeps *hace 12 s* correct.

### 7. API

| Endpoint | What it does |
|---|---|
| `GET /api/terminals` | All of them, pending first |
| `POST /api/terminals/{id}/approve` | `{ "name": "…" }`. Answers with the terminal |
| `POST /api/terminals/{id}/block` | Answers with the terminal |
| `GET /api/punches` | Today: `{ day, punches }`, newest first |
| `GET /api/punches?day=2026-12-28` | That day |
| `GET /api/punches?before=2026-12-28` | The last day before it that has punches, or `day: null` |

- A punch has `id`, `employeeNumber`, `localTime`, `kind`, `method` and `terminalName`. The server turns ZKTeco's codes into names (`entry`, `exit`, `break_out`, `break_in`, `overtime_in`, `overtime_out`; `password`, `fingerprint`, `card`, `face`) and anything else into `other`, so the page doesn't know them.
- New error codes: `invalid_name` (400), `name_taken` (409) and `terminal_status_changed` (409). They and the names above go in `shared/server-codes.json`, which already makes the tests of both sides agree.
- A change of state is one `UPDATE … WHERE status IN (…)`. If it changes nothing, someone else was first.

**The event has only the days, not the punches.** The page asks again for the days it shows that are in the event.
- It gets order, repeats and count right without its own logic, also when an old punch arrives late.
- An upload of 2,000 punches is one small message.
- **Alternative:** sending the punches in the event. Rejected: the page would have to insert them in order, and a first connection could send thousands.

### 8. Page

- **Sections** are a value in the state of `App`, not addresses. **Alternative:** a router. Rejected for three sections in a window without an address bar.
- **`AppData` keeps the health and the terminals for every section.** Today `useHealth` lives in the status screen and learns the state from `hello`. If that screen is opened later, `hello` has already passed and it would show *Conectando…* for ever.
- **`usePunches`** keeps a list of days. *Ver marcaciones anteriores* adds one. While one request is running, further events only mark that another is needed, so many events don't mean many requests.
- **New ones** are those whose `id` wasn't in the previous answer for that day. The first answer marks none.
- **`serverReload`** says when to ask for the data again: with every `hello` and `resync`, and when the database returns. `onReloadNeeded` isn't enough, because it doesn't fire on the first connection, and the application can be opened before the server.
- **While the server or the database can't be reached**, the state of each terminal is *Desconocido* and its last contact is a time, in both sections. The canvas draws it only in *Marcaciones*.
- **Only blocked terminals and no punches today** isn't drawn. It says *Todavía no hay marcaciones hoy*, without promising that they will appear.
- **`useNow`** gives the time every second to whatever shows *hace 12 s*, and tells `usePunches` when the day has changed.
- **`dates.ts`** has every format. `localTime` is shown as text, without going through a `Date`, so the PC's time zone can't move it. Real instants, such as the last contact, use `America/La_Paz`.
- **The style is the one in DESIGN.md** (Plain/Neutral), brought up to date with the live design system before writing the screens. Components: `Button`, `Table`, `Tag`, `Dialog`, `Field`, `Message`, `EmptyState` and the navigation.

### 9. Look and motion

Decided by the user on 2026-12-31, from the canvas:

- **Navigation:** the side menu. Under 900px only its icons stay.
- **One look in every section:** the one of the *Punches* boards, with a dark menu, striped tables, and 32px for the page's title and the count of the day. The other boards still had the earlier look, and are brought up to date with it.
- **Focus in the menu** uses the menu's mark, `#5cc4b8`. The usual ring has a contrast of 2.4:1 on the dark background, under the 3:1 it needs.
- **Motion**, from the board *Motion and glass*:

| What moves | How |
|---|---|
| Dialog | Glass. In 320 ms, out 200 ms |
| Mark of the menu | Slides to the open section in 350 ms |
| Section | Appears in 250 ms |
| List, when it first appears | Its rows rise in 300 ms, 40 ms apart, and all from the ninth on at once |
| New punch | Only its row moves, in 500 ms. *Nueva* stays 4 seconds |

- With reduced motion nothing moves. With reduced transparency, or where the background can't be blurred, the dialog is solid.
- **The page behind a dialog is blurred itself**, with `filter`. The canvas only blurs the glass, with `backdrop-filter`. WebKit ignores that without graphics acceleration, although it says that it supports it, and then the text behind shows through and the dialog can't be read.

### 10. Simulator

`npm run simulator`, in Node, with the serial number and what to do as options:

| Option | What it does |
|---|---|
| `--serial SIM0001` | Its serial number |
| `--every 20` | Seconds between punches |
| `--days 3` | First sends punches of the 3 days before |
| `--repeat` | Sends each upload twice |

- It keeps the punches that weren't answered with `OK` and sends them again.
- docs/design.md §10.1 only says that it lives in `simulator/`. **Alternative:** Rust, like the server. Rejected: it would add a program to every build, and Node already runs the other scripts on both systems.
- The server's own tests don't use it. They send the messages directly, so that each case is exact.
- `npm start` doesn't start it.

### 11. Settings

```toml
[terminals]
listen = "0.0.0.0:8081"
```

- It is required, without a default. Opening a port to the network should be written down by someone.
- In development it is `127.0.0.1:8081`, which is enough for the simulator. `db:start` adds the section to a file that doesn't have it.
- Both ports are opened before anything else, so that a port in use stops the start with a clear error.

## Risks / Trade-offs

- **[The protocol isn't verified, and the simulator copies the same sources]** → a passing test proves that the server does what we decided, not that a real terminal works with it. The list below is checked before milestone 3.
- **[A terminal that is refused may stop trying, or drop its punches]** → decision 4 chooses the option that seems safer. The approval should be done as soon as it is installed.
- **[A wrong `TimeZone` could set the terminal's clock wrong]** → it is the first thing to look at with the real one. A punch keeps the time as it was sent.
- **[A terminal with the wrong date sends punches that don't appear today]** → they are saved in the day it says. Setting its clock is in milestone 3.
- **[A device on the network can pretend to be the terminal by using its serial number]** → known since docs/design.md §9.3: the terminal goes in a separate part of the network.
- **[Any program on this PC can approve a terminal]** → accepted until milestone 2, with no real data.
- **[Windows' firewall may block port 8081]** → development uses `127.0.0.1`. The installer opens it in milestone 6.
- **[A line that couldn't be read is seen only in the log and the database]** → nothing is lost, but nobody is told. To be decided with *Sin asignar*, in milestone 3.

**To check with the real terminal**, besides docs/design.md §8:

| What we assume | Where it is |
|---|---|
| It keeps asking for its options after a 403 | `receiver/caller.rs` |
| It sends its older punches after being approved | `receiver/options.rs`, `ATTLOGStamp` |
| `TransFlag` with only `AttLog` stops it from sending anything else | `receiver/options.rs` |
| It sends an upload again after a 503 | `receiver/refusal.rs` |
| It accepts a count that includes repeated and unreadable lines | `receiver/upload.rs` |
| Its uploads are under 5 MB | `receiver/mod.rs` |

## Migration Plan

Migration `0002` only adds tables. No installation exists. A server from before this change refuses the new database and says that it is newer, as already specified. To go back in development, run `npm run db:delete`.

## Open Questions

None. The navigation and the look were decided in the canvas (decision 9).

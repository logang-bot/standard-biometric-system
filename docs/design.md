# Attendance System: Design

> Status: draft, 2026-12-28. This is the source document for the OpenSpec project context and every proposal.
> Items marked *(Builder call)* were decided while writing this and can be changed if they don't fit.
> Items marked **(open)** are listed in [§12 Open questions](#12-open-questions).

---

## 1. Purpose

One company needs to know, for each employee, when they worked. Employees clock in and out on a wall-mounted ZKTeco terminal with their fingerprint, face or another method. This system receives those punches, compares them with each employee's schedule, and gives HR the hours and incidents of the month.

**What success looks like**
- Every punch made on the terminal reaches the database, once.
- HR sees at a glance who is late, absent or has a missing punch.
- A mistake can be corrected without hiding what originally happened.
- At the end of the month, HR exports a report that whoever runs payroll can use as it is.
- Moving to a dedicated server later doesn't mean rewriting the app.

**(open)** How the company tracks hours today, and what goes wrong with it. This section should name those problems once we know them.

## 2. Scope

**In scope**
- Receiving punches from ZKTeco terminals
- Employees, schedules, holidays and leave
- Worked hours, lateness, absences, missing punches and overtime
- Corrections with a history, and closing a month
- Reports in Excel and PDF
- Users with roles, on one PC
- Installation and backups

**Designed for, built later**
- A **dedicated server**, with the Tauri app installed on several PCs ([§10.2](#102-moving-to-a-dedicated-server))
- A **web page** with the same screens ([§10.3](#103-adding-a-web-page))
- Employees viewing their own hours

**Out of scope for now**
- Payroll: salaries, deductions, bonuses, payslips. It would be a separate project that starts from this system's reports
- Several companies in one installation
- Terminals of other brands
- Opening doors or controlling access
- A mobile app

## 3. Main features

Status is **Planned**, **In progress** or **Built**. It is updated when an OpenSpec change starts and when it is archived.

| # | Feature | What it does | Milestone | Status |
|---|---|---|---|---|
| F1 | **Live punches** | Receives each punch and shows it immediately | 1 | Built |
| F2 | **Users and roles** | First-time setup, login, and admin / HR / read-only access | 2 | In progress |
| F3 | **Activity history** | Who changed what, and when | 2 | In progress |
| F4 | **Employees** | Their records, terminal numbers, and whether they still work here | 3 | Planned |
| F5 | **Terminals** | Approval, connection status, Ministry authorisation and expiry warning | 3 | Planned |
| F6 | **Unassigned punches** | Punches with an unknown number, for HR to assign | 3 | Planned |
| F7 | **Schedules** | Weekly schedules by date range, night shifts, holidays | 4 | Planned |
| F8 | **Leave** | Vacation, sick leave and permissions | 4 | Planned |
| F9 | **Hours and incidents** | Worked hours, lateness, absences, missing punches, overtime | 4 | Planned |
| F10 | **Corrections** | Add or void a punch with a reason; the original stays | 5 | Planned |
| F11 | **Month closing** | Freezes a reviewed month so its reports don't change | 5 | Planned |
| F12 | **Reports** | Excel and PDF, by employee and by month | 5 | Planned |
| F13 | **Installation** | Installers for Windows and Linux, and automatic start | 6 | Planned |
| F14 | **Backups** | Automatic copies kept off the PC, and restore | 6 | Planned |

**F1 is built, but not proven with a real terminal.** That, and the checks by hand on Windows, are in [`pending-checks.md`](pending-checks.md).

**Milestone 0, the foundation** (status: Built. It passes every automatic check on Windows and Linux; the check by hand on Windows is in [`pending-checks.md`](pending-checks.md)), comes before all of them. It adds no features: it creates the Tauri project, the server and the database connection that the rest is built on ([§13](#13-mapping-to-openspec)).

**The design project in Claude** (status: In progress) comes between milestones 0 and 1. It adds no features either: the style, the components and the screens are decided there before they are coded ([§10.5](#105-visual-design)).

Milestone 1 includes a basic version of approving a terminal, because F1 needs it. F5 completes it.

**Two limits on use**
- No real employee data goes in before milestone 2, because until then there is no login.
- The company doesn't rely on the app before milestone 6, because until then there are no backups.

## 4. Users and roles

*(Builder call)* Three roles:

| | Admin | HR | Read-only |
|---|:-:|:-:|:-:|
| See punches, hours and reports, and export them | ✓ | ✓ | ✓ |
| Manage employees, schedules, holidays and leave | ✓ | ✓ | |
| Assign unknown numbers and correct punches | ✓ | ✓ | |
| Close a month | ✓ | ✓ | |
| Reopen a closed month | ✓ | | |
| Approve terminals and enter their authorisation | ✓ | | |
| Manage users, rules, settings and backups | ✓ | | |
| See the activity history | ✓ | | |

- **Users aren't employees.** An employee clocks in on the terminal and doesn't need to log in here.
- *(Builder call)* **Username and password**, not the 4-digit PIN of the restaurant system. This app holds personal data and will later be reached over a network.
- **Login each time the application opens**, and again after 15 minutes without use. So *Marcaciones* can't be left on a screen all day without anyone touching it.
- *(Builder call)* Any session ends after 12 hours. After 5 wrong passwords in a row, that username waits 30 seconds.
- **Temporary passwords:** an admin gives one to a new user, or to one who forgot theirs, and the user has to choose their own at the next login. The admin never knows the password they end up with, so the history can be trusted.
- *(Builder call)* **Lost admin password:** first-time setup gives a one-time recovery code, as in the restaurant system. For when the code is lost too, there is a [guide](lost-password.md).
- Nobody can deactivate or demote the last active admin.

## 5. Domain entities

Everything below is stored in PostgreSQL. Nothing is hard-deleted: records are deactivated, voided or ended.

### Employee
| Field | Notes |
|---|---|
| full name | Required |
| identity document (CI) | Required, unique |
| area / position | Optional |
| hired on / left on | Absences are only counted between these dates |

### Employee number
The number the terminal sends with each punch. It is created on the terminal when the employee is enrolled.

- A number belongs to one employee **forever**. It is never given to someone else, because old punches refer to it.
- *(Builder call)* An employee can have more than one number. That is how a number typed wrongly at enrolment is fixed without touching any punch.

### Terminal
| Field | Notes |
|---|---|
| serial number | Unique. Identifies the terminal in every message |
| name / location | For example *Entrada principal* |
| status | **Pending**, **approved** or **blocked**. Only approved terminals can add punches |
| last contact | Used to show whether it is connected |
| authorisation | Ministry resolution number, issue date and expiry date ([§11](#11-legal-requirements)) |

### Punch
| Field | Notes |
|---|---|
| terminal | Which one sent it |
| employee number | As sent, even if nobody has that number |
| local time | Exactly as the terminal sent it |
| instant | The same moment with its time zone, used for calculations |
| status | What the terminal says: entry, exit, break or overtime. For reference only |
| method | Fingerprint, face, card, password |
| received at | When the server saved it |

**Punches are never changed or deleted.** A database trigger blocks it, so not even a bug in the app can do it.

### Correction
| Field | Notes |
|---|---|
| kind | **Add** a missing punch, or **void** a wrong one |
| employee, time | For an added punch |
| punch or earlier correction | For a voided one |
| reason | Required |
| made by / made at | Always recorded |

Corrections can't be edited either. A wrong correction is voided by another one.

### Schedule
A named week, for example *Oficina*. Each weekday has zero or more **blocks** with a start and an end time.

- Blocks cover split days such as 08:30–12:30 and 14:30–18:30.
- A block whose end is earlier than its start finishes the next day.
- A schedule is assigned to an employee **from a date**, and optionally until another. Changing someone's schedule starts a new assignment, so past months keep the old one.
- *(Builder call)* Rotating shifts are entered as consecutive assignments. If the company rotates often, a repeating pattern can be added. **(open)**

### Holiday
Date and name. No absence is counted on a holiday.

### Leave
Employee, type (vacation, sick leave, permission), dates or hours, and an optional note. **(open)** Which types the company uses, and which are paid.

### Closed month
Month, who closed it and when, and a **copy of the calculated results**. Reports for that month use the copy, so a later change to a rule or a schedule doesn't alter it.

### User
Username, name, role, password (stored with a slow hash, Argon2), whether the password is temporary, and whether the user is active.

- A username is never given to someone else, even if its user is deactivated.
- A **session** belongs to a user. Only the hash of its key is stored, so reading the database or a backup doesn't let anyone in.

### Company
Its name, and the hash of the current recovery code. There is only one.

### Activity record
Who, what, when, and the values before and after. It covers employees, schedules, leave, corrections, terminals, users, rules, the company and month closings.

- **It can't be altered**, like the punches: a database trigger blocks it. A change and its record are saved together, or neither is.
- It never has a password, a code, or anything calculated from them.
- Logging in and out isn't in it, because it changes nothing. That is in the server's log.

### Rules
The values used in [§7](#7-calculating-hours), such as tolerance and overtime. Each value applies **from a date**, so changing one never alters earlier days.

## 6. Flows

### 6.1 First-time setup
Shown while there is no active admin: enter the company name and create the first admin, in one form that is saved at once, and then write down the recovery code. From milestone 6 it also asks for the backup folder.

### 6.2 Connecting a terminal
1. On the terminal, someone enters this PC's address and port `8081` in its cloud server (ADMS) settings.
2. The terminal contacts the server and appears as **Pendiente** with its serial number. It is refused from its first message, before it gets its options, so that it has no reason to send punches yet. At most 20 can be waiting, because any device on the network can present itself.
3. An admin compares the serial number with the label on the device, gives it a name, and approves it.
4. From then on its punches are accepted.

### 6.3 Receiving a punch
```
Terminal            Server                 Database        Tauri app
   │── punch ──────────▶│                       │               │
   │                    │── approved? ─────────▶│               │
   │                    │── save, skip repeats ▶│               │
   │◀── OK ─────────────│◀──────── saved ───────│               │
   │                    │── live event ────────────────────────▶│
```
- The terminal gets its **OK** only after the punch is saved. If saving fails it gets an error, so that it sends the punch again.
- A line that can't be read doesn't stop the others. It is kept apart, so that nothing is lost and the terminal doesn't send the same upload forever.
- A punch that arrives twice is saved once. It is the same punch when the terminal, number, time and status match.
- All this happens whether or not the Tauri app is open.

### 6.4 Unassigned punches
A punch whose number nobody has is saved and listed under **Sin asignar**. HR either creates the employee with that number or adds the number to an existing one. All earlier punches with that number are then theirs at once.

### 6.5 Reviewing and correcting
1. HR opens the month and sees the days with incidents first.
2. For a missing or wrong punch, they add or void one with a reason.
3. The day is recalculated. Its detail shows the original punches and the corrections side by side.

### 6.6 Closing a month
1. The app lists what is still unresolved: missing punches, unassigned numbers and days a terminal was disconnected.
2. HR confirms, and the results are copied and frozen.
3. Corrections and leave for that month are blocked. Only an admin can reopen it, with a reason.

### 6.7 Reports
- **By employee:** each day with its punches, hours, incidents and corrections.
- **By month:** one row per employee with the totals, for payroll.
- Both in Excel and PDF. A month that isn't closed is marked *Provisional*.

**(open)** The columns and format that whoever runs payroll needs.

## 7. Calculating hours

The terminal's own entry/exit status isn't used, because people press the wrong key or none. In and out come from the order of the punches. *(Builder call)*

1. **Match punches to a shift.** A shift takes the punches from some time before it starts until some time after it ends. A shift that passes midnight belongs to the day it started.
2. **Drop accidental repeats.** A punch within 2 minutes of the previous one is ignored in the calculation, but still shown.
3. **Pair them in time order:** in, out, in, out.
4. **An odd number of punches is an incident.** The day is marked *Falta una marcación* and the missing time is never guessed.
5. **Lateness:** the first entry of a block compared with its start, after the tolerance.
6. **Absence:** a scheduled day with no punches, no leave and no holiday.
7. **Overtime:** time worked outside the schedule, above a minimum.

**Example.** Schedule 08:30–12:30 and 14:30–18:30, tolerance 5 minutes. Punches at 08:41, 12:32, 14:28 and 19:35.

| | Result |
|---|---|
| First block | 08:41 to 12:32 = 3 h 51 min |
| Second block | 14:28 to 19:35 = 5 h 07 min |
| Time present | 8 h 58 min |
| Lateness | 11 min, because it is over the tolerance |
| Time after the schedule | 1 h 05 min, possible overtime |

**(open)** These rules change people's pay, so the company and its accountant must confirm them **before milestone 4**. They are stored as settings and never fixed in code:
- The tolerance, and whether going over it counts all the minutes or only the excess (11 or 6 in the example).
- Whether arriving early counts as worked time.
- When overtime starts, whether someone must approve it, and how it is rounded.
- Night, Sunday and holiday work.

## 8. Terminal connection

The terminal sends its data to us over HTTP. ZKTeco calls this **ADMS** or *push*. We chose it over reading the terminal on port 4370, which some newer firmware disables.

**What we know so far.** It comes from two open-source servers, not from ZKTeco: [saifulcoder/adms-server-ZKTeco](https://github.com/saifulcoder/adms-server-ZKTeco) and [Vibhav-Aggarwal/zkteco-adms-server](https://github.com/Vibhav-Aggarwal/zkteco-adms-server).

| Message | Purpose |
|---|---|
| `GET /iclock/cdata` | The terminal introduces itself and receives its options |
| `POST /iclock/cdata?table=ATTLOG` | Punches, one per line: number, time, status, method, work code |
| `POST /iclock/cdata?table=OPERLOG` | The terminal's own log, and changes to its users |
| `GET /iclock/getrequest` | The terminal asks whether we have a command for it |
| `/iclock/devicecmd` | The result of a command |
| `GET /iclock/ping` | The terminal only says that it is still there. Only one of the sources has it |

- The terminal is asked only for punches, never for fingerprints, faces, photos or users. If it sends them anyway, they are thrown away as they arrive ([§9](#9-data-safety-and-privacy)).
- Some terminals add `.aspx` to these paths, so both forms are accepted.
- Status codes: 0 entry, 1 exit, 2 break out, 3 break in, 4 overtime in, 5 overtime out.
- Method codes: 0 password, 1 fingerprint, 4 card, 15 face. An unknown code is saved as it came.
- Times have no time zone. The server applies the terminal's, `America/La_Paz` by default.

**Outages.** The app shows *Sin conexión desde…* when a terminal hasn't made contact for 5 minutes *(Builder call)*. After an outage, the server can ask it to send a range of dates again. Repeats are harmless.

**To test on the real terminal.** The sources disagree or say nothing about these. **Buy one returnable unit before milestone 3.**
1. The exact options and message format of that model and firmware.
2. Whether it keeps punches while the server is off, how many, and whether it resends them by itself.
3. Whether it resends after an error answer, which approval depends on.
4. Asking for a range of dates again.
5. Setting its clock from the server.
6. Creating and removing employees from the server. Until this works, they are enrolled on the terminal.
7. Whether HTTPS works. One setup guide says it must be off.

## 9. Data safety and privacy

1. **No fingerprints or faces.** They stay on the terminal. If it sends any, the server discards them and never writes their content to a log.
2. **Punches and corrections can't be altered** ([§5](#5-domain-entities)).
3. **Only approved terminals are accepted.** The sources describe no authentication, so a device on the same network could pretend to be the terminal by using its serial number. Until HTTPS is proven, the terminal belongs on a separate, trusted part of the network.
4. **The terminal's port serves nothing else.** Employee data can't be read through it.
5. **The database accepts connections only from the same PC.**
6. **Backups** *(Builder call)*: daily and before each update, kept for 30 days, in a folder **off the PC**. The app warns when the last one is over 2 days old. A backup contains personal data, so that folder needs restricted access.
7. **The PC stays on** during working hours, with sleep disabled and ideally on a UPS.

**(open)** How many years of punches the company must keep. Until that is answered, nothing is removed.

## 10. Architecture

### 10.1 One PC
```
              ┌────────────── the one PC ───────────────┐
ZKTeco ─push─▶│ attendance-server ──▶ PostgreSQL        │
     :8081    │   (background service)                  │
              │        ▲ HTTP + live events  :8080      │
              │   Tauri app                             │
              └─────────────────────────────────────────┘
```

| Part | Folder | What it does |
|---|---|---|
| Server | `server/` | Rust, `axum`, `sqlx`. Receives punches, holds all business rules, and is the only part that touches the database |
| Desktop app | `src-tauri/` | Tauri 2. Opens the window and tells the UI where the server is |
| UI | `src/` | React, TypeScript, Tailwind CSS, shadcn/ui |
| Simulator | `simulator/` | Pretends to be a ZKTeco terminal, for development and tests |

- **The server is a background service, separate from the app.** If the app saved the punches, nothing would be recorded while its window was closed.
- **PostgreSQL** was chosen because it handles several users at once and can move to another machine unchanged.
- **The server starts even if PostgreSQL isn't ready**, and keeps trying. When the PC boots, the database can take longer than the server.
- The API listens on `127.0.0.1:8080`, so only this PC can reach it. The server refuses to start with an address that other PCs could reach. It also refuses web pages other than the application's own, including one that makes its domain point to this PC. The terminal's port, `8081`, is open to the local network and answers only `/iclock/*`.
- **The API needs a session**, except to know how the server is, for the setup, to log in and to use the recovery code. The server checks the role in every request, whatever the application shows. The terminals' port doesn't use sessions.
- Runs on **Windows and Linux**, because the PC's system isn't known yet.
- All user-facing text is Spanish (es-BO) and lives in `src/strings/es.ts`, which joins the parts in `src/strings/es/`.

### 10.2 Moving to a dedicated server
1. Install the service and PostgreSQL on the new machine and restore a backup.
2. Turn on HTTPS and let the API accept connections from the network. Both the server and the app refuse this today, on purpose.
3. Point the terminal at the new address.
4. Install the Tauri app on each PC and enter the server's address.

No business rules change. This works because users log in with their own account from milestone 2, and the server's address is a setting from the start.

### 10.3 Adding a web page
The server can serve the same UI to a browser. TypeScript helps, but what makes it possible is that **the UI only talks to the server over HTTP**. To keep it that way, only `src/lib/platform.ts` may use Tauri, and the linter rejects it anywhere else. HTTPS is required first, as in §10.2.

### 10.4 Structures considered

| Structure | Why it wasn't chosen |
|---|---|
| **Separate service, database and Tauri app** | **Chosen.** Receives punches at all times, and can be split across machines later |
| Everything inside the Tauri app, as in the restaurant system | Nothing receives punches while the window is closed, and moving to a server would mean taking it apart |
| Server and web page, without Tauri | The company wants a desktop app now. §10.3 keeps this possible |

### 10.5 Visual design
**The source of truth for the design is the project in Claude:** the [design system](https://claude.ai/artifact/FwRjBx7aEoiWvaTmuw2Ha4) and the [screens](https://claude.ai/artifact/CsFEZ1Xa13eBkF5vBZVETb). The style, the components and the screens are decided there, and coded afterwards. [`DESIGN.md`](../DESIGN.md#where-it-is-designed) is the copy of those decisions in the repository.

- **Before the code:** a milestone's screens are drawn there in all their states, with invented data. The code doesn't wait for an approval: if a screen changes there later, the app follows in a normal change.
- **Back to the app:** a change made in Claude never reaches the app by itself. `DESIGN.md` is updated first. Then `src/index.css` and the components follow it, inside a normal OpenSpec change.
- **Only drawings:** they show how the app looks. How it behaves is in this document and in the specs.

## 11. Legal requirements

From the regulation approved by [RM 1443/23](https://bolivia.infoleyes.com/norma/8210/reglamento-para-la-autorizacio-n-de-sistemas-de-control-de-asistencia-en-la-jornada-laboral-rascajl-rm-1443-23), in its original text of September 2023. **The company should check for later amendments.** This is a reading of the text, not legal advice.

| Article | What it requires | What we do |
|---|---|---|
| 5 I | Prevent records from being altered, damaged or lost | Punches that can't be changed, corrections kept apart, backups |
| 5 III | Certainty about who clocked in and when | Method and time saved with each punch |
| 5 IV | Another method for people the device can't recognise | Buy a terminal with card or password; the app accepts any method |
| 5 V | Display the schedule, meal break and tolerance where staff can see them | The company does this. *(Builder call)* The app could print it later |
| 5 II, 6, 8 | Authorisation from the Ministry of Labour, applied for separately at each location | The company applies. F5 stores the resolution |
| 10 II, 11 | It is valid for three years, then must be renewed | *(Builder call)* F5 warns 60 days before it expires |
| 12 | Changing or moving the equipment needs a new application | F5 shows a reminder when a terminal is replaced or its location changes |
| 13 | Give the records to the Ministry if there is a complaint about working hours | F12, report by employee |

The text gives no retention period and no rules about protecting biometric data.

## 12. Open questions

None of these block milestones 0 and 1.

### 12.1 For the company

| # | Question | Needed before |
|---|---|---|
| 1 | How are hours tracked today, and what goes wrong? | Milestone 3 |
| 2 | How many employees, and how many locations? | Milestone 3 |
| 3 | Who handles the Ministry authorisation? Is there one already? | Installing the terminal |
| 4 | Do employees clock out and in for lunch? | Milestone 4 |
| 5 | Are there night or rotating shifts? | Milestone 4 |
| 6 | The rules listed in [§7](#7-calculating-hours): tolerance, overtime, nights, Sundays and holidays | Milestone 4 |
| 7 | Which types of leave are used, and which are paid? | Milestone 4 |
| 8 | What format does whoever runs payroll need? | Milestone 5 |
| 9 | How many years of records must be kept? | Milestone 6 |
| 10 | Which operating system and how much memory does the PC have? | Milestone 6 |

### 12.2 For the terminal seller
Get the answers in writing, for the exact model and firmware:
1. Can we enter **our own server address** in its ADMS or cloud server settings?
2. Does it send punches to **third-party software**, not only ZKTeco's?
3. Which other methods does it have: card, password?
4. How many punches does it keep while it has no connection?
5. Can it be returned if any of this turns out not to work?

## 13. Mapping to OpenSpec

**Project context** (shared by every proposal): §2 Scope, §4 Users and roles, §9 Data safety, §10 Architecture.

**Proposals, in order.** The number is the milestone.

0. `app-foundation`: the skeleton, with no features.
   - The git repository, with a `.gitignore` that keeps out builds, passwords, database copies and any real attendance data, and a test that checks it.
   - The Tauri 2 app, with React, Tailwind CSS, shadcn/ui and the visual style in `DESIGN.md`.
   - The server as a separate program, with its settings, its connection to PostgreSQL and the migrations setup.
   - The live event channel between the server and the UI.
   - A first window that shows whether the server and the database are connected, and says what to do if they aren't.
   - A script that creates, starts and stops the development database.
   - The Spanish strings file, the test setup, and CI on Windows and Linux.

**Then the design project in Claude** *(not an OpenSpec change: it touches no app code)*: a design system with the colours, type and spacing of `DESIGN.md` and the shared components, and a canvas with the screens of `live-punches` in all their states. `live-punches` doesn't wait for them to be approved. Every later proposal with screens draws them there first ([§10.5](#105-visual-design)).

1. `live-punches` (F1): the terminals and punches tables, the ZKTeco receiver, the simulator, and a screen with the punches and the terminal's status.
2. `users-and-access` (F2, F3): first-time setup, login, roles, recovery code, activity history.
3. `employees-and-terminals` (F4, F5, F6): employees and their numbers, terminals with their authorisation, unassigned punches. Needs the real terminal.
4. `schedules-and-incidents` (F7, F8, F9): schedules, holidays, leave, rules, and the calculation in §7. Needs the company's answers.
5. `corrections-and-reports` (F10, F11, F12): corrections, closing a month, Excel and PDF.
6. `install-and-backups` (F13, F14): installers, automatic start, backups, restore, and a guide for §10.2.

**Later, without a set order:** dedicated server, web page, employees viewing their own hours.

*(Changed 2026-12-28)* `app-foundation` was split out of `live-punches`, so that the project setup is reviewed on its own.

*(Changed 2026-12-28)* The design project in Claude was added before `live-punches`. It has no number, so that the milestones keep theirs.

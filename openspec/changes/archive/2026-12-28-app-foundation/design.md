# Design

## Context

The repository has only docs/design.md, the OpenSpec setup, `.gitignore` and `.gitattributes`. See proposal.md for why the skeleton comes first. The structure is fixed by docs/design.md §10: a Rust server that is separate from the Tauri app and is the only part that touches PostgreSQL.

`../StandardRestaurantSystem` has a working version of several pieces. It differs in three ways that matter here: its backend lives inside the app, it uses SQLite, and it protects the API with a token made at each launch. None of those fit a server that runs on its own.

Development happens on Linux, with the project on an NTFS drive. PostgreSQL 18 is the version available there.

## Goals / Non-Goals

**Goals:**
- A server that can be tested with `cargo test`, without a window.
- The same code when the server moves to another machine: only settings change.
- Conventions that later changes copy: settings, errors, events, migrations, strings, tests.
- Source files under 250 lines, functions up to 10 lines and 3 parameters.

**Non-Goals:**
- Endpoints other than health, or events other than `hello`, `database.changed` and `resync`.
- Choosing between runtime and compile-time checked SQL. `live-punches` decides it, with the first real queries.
- Running as a Windows or Linux service.

## Decisions

### 1. Layout

```
Cargo.toml                    workspace: server, src-tauri
server/
  migrations/0001_baseline.sql
  server.example.toml         committed example of the settings
  src/main.rs                 reads --config, starts, waits for the stop signal
  src/startup.rs              opens the API, then connects to the database
  src/logging.rs
  src/settings/{mod,database_url,api_address}.rs
  src/database/{mod,connector,migrations,problem,status,timing}.rs
  src/events/{mod,envelope}.rs
  src/api/{mod,access,error,events_ws,health}.rs
  tests/server/               one test program, so that it builds quickly
shared/server-codes.json      codes that the server and the UI must agree on
src-tauri/src/{main,app_settings}.rs
src/
  lib/{api,backend,events,systemStatus,useHealth}.ts
  components/{Header,ConnectionProvider,SystemStatus,StatusRow,StateText,SettingsError}.tsx
  components/ui/              shadcn/ui
  strings/es.ts
scripts/                      Node scripts, the same on Windows and Linux
```

The server crate knows nothing about Tauri, and the Tauri crate doesn't depend on the server crate. That is what keeps them separable.

### 2. Settings: one TOML file, given by `--config`

```toml
[database]
url = "postgres://attendance:password@127.0.0.1:5433/attendance"

[api]
listen = "127.0.0.1:8080"

[logs]
folder = "logs"
```

- A relative folder starts at the settings file, not at the current folder, which for a Windows service would be a system one.

- In development the file is `.dev-data/server.toml`, written by the database script. Where an installed server keeps it is decided in `install-and-backups`.
- `DatabaseUrl` is its own type. Its `Debug` and `Display` leave out the password, so it can't be logged by accident.
- `ApiAddress` only accepts a loopback address. The check lives in that type, so the change that adds a dedicated server has one place to edit.
- **Alternative:** environment variables. Rejected: they are awkward to set for a Windows service, and easy to leak in process lists.

### 3. The API starts first, then the database

`startup` opens the API and then starts one background task, the `connector`, that owns the connection:

```
connecting ──▶ connected ◀──▶ unavailable
     │
     ├──▶ too_new            stays until the server restarts
     └──▶ migration_failed   stays until the server restarts
```

- The first attempt is immediate. After a failure it waits 1, 2, 4, 8 and then 10 seconds.
- While connected, it runs `SELECT 1` every 5 seconds with a 3-second limit. That meets the 10 seconds in the spec.
- The state is kept in a `tokio::sync::watch` channel. Health reads it, and each change is published as `database.changed`.
- `too_new` and `migration_failed` don't retry, because trying again can't fix them.
- **Alternative:** stop when the database isn't there and let the operating system restart the server. Rejected: the app would show the server as down when the database is the problem.

### 4. PostgreSQL through `sqlx`

- `sqlx` is asynchronous, has a connection pool and needs no PostgreSQL client library installed. Pool of up to 10 connections.
- Its migrator does what the spec asks. This was checked in the source of version 0.9.1: each migration runs in one transaction together with its record, a lock stops two servers from migrating at once, and a changed or unknown migration is an error.
- `VersionMissing` becomes `too_new`. Any other migration error becomes `migration_failed`. A lost connection during a migration becomes `unavailable`, and is tried again.
- **Alternative:** the restaurant's own migration runner. Rejected: it was written because `rusqlite` had nothing that met its spec, and that isn't the case here.

### 5. Access until there is login

Milestone 2 adds login. Until then, the API is protected by:
1. Listening only on this PC.
2. Refusing web pages from other origins. The allowed ones are `tauri://localhost` (Linux), `http://tauri.localhost` (Windows) and, in debug builds, `http://localhost:1420`.
3. Refusing requests sent to any name other than `localhost` or this PC's own address. A web page can make its own domain point to `127.0.0.1`, and its requests then carry no origin, but they do carry that domain. The restaurant app doesn't need this, because its token already stops them.

Another program on the same PC could still call it. That is acceptable because this change only exposes versions and the database's state. **`live-punches` shows employee numbers and times, so no real data goes in before milestone 2**, as docs/design.md §3 already says.

The restaurant's per-launch token isn't used: the app doesn't start the server, so there is nobody to hand it over.

### 6. Events

Taken from the restaurant's `events.rs` and `events_ws.rs`: a broadcast channel of 256 events, `seq` increased under a lock, `resync` when a client falls behind, and a ping every 20 seconds. `seq` starts again when the server restarts. That is harmless, because the app loads everything again after reconnecting.

### 7. Desktop app

- `app_settings.rs` reads `settings.json` in the app's configuration folder. If it isn't there, it uses `http://127.0.0.1:8080`.
- The window is created with `window.__BACKEND__ = { baseUrl }`, or `{ settingsError: { file, problem } }`.
- The content security policy only allows connections to `127.0.0.1`. The dedicated-server change will widen it.
- The single-instance plugin is registered first, as in the restaurant app.
- Proposed name **Asistencia** and identifier `bo.asistencia.escritorio`. The identifier decides the settings folder, so it must be final before the first installation.

### 8. UI

- `src/lib/platform.ts` is the only file that may import `@tauri-apps/*`, and ESLint enforces it. This change needs nothing from Tauri in the page, so the file is created when something does.
- `events.ts` and `ConnectionProvider.tsx` come from the restaurant app almost unchanged. `api.ts` comes without its PIN parts.
- `systemStatus.ts` turns the connection and the database's state into what the screen shows, so that logic is tested without rendering.

```
┌──────────────────────────────────────────────┐
│ Asistencia                      ● Conectado  │
├──────────────────────────────────────────────┤
│ Estado del sistema                           │
│                                              │
│ Servidor        ● Conectado      v0.1.0      │
│ Base de datos   ● Sin conexión,              │
│                   reintentando…              │
│                                              │
│   PostgreSQL no responde. Revisa que esté    │
│   iniciado. La conexión se recupera sola.    │
└──────────────────────────────────────────────┘
```

**Style.** Personality Plain/Neutral, from the restaurant's *Nítido*:

| Token | Value |
|---|---|
| Typeface | Inter, one family, weights 400, 600 and 700 |
| Type scale | 12 14 16 18 20 24 28, body 16 |
| Spacing | 2 4 8 12 16 24 32 40 48 |
| Colour | Teal `#0d6e66`, greys from `#16202a` to `#f3f5f7`, red `#c4302b`, amber `#c27a00`, green `#1f9d57` |
| Radius, shadows | 4 / 8 / 12, and very light shadows on cards only |
| Icons | Lucide |

A state is always written as text as well as shown by its colour. Only the light theme is included; the tokens leave room for a dark one.

### 9. Development database

`npm run db:start`, `db:stop` and `db:delete`, in `scripts/dev-db/`:

- The data goes in `~/.local/share/attendance-dev/` on Linux and `%LOCALAPPDATA%\attendance-dev\` on Windows. It can't be in the project, because PostgreSQL refuses a data folder whose permissions it can't restrict, and the NTFS drive doesn't keep them.
- It listens on `127.0.0.1:5433`, so it doesn't clash with a PostgreSQL already using 5432.
- Unix sockets are turned off. Their default folder belongs to the system service on Arch, and the start would fail without administrator rights.
- The password is random and made when the database is created. It is kept next to the database, in the home folder, and copied to `.dev-data/server.toml`. If `.dev-data` is deleted, or there is a second copy of the project, `db:start` writes the settings again.
- PostgreSQL's programs are looked for in `PG_BIN`, then in the `PATH`, then in the usual folders of each system.
- `db:delete` asks for confirmation, and only deletes a folder that this script created.
- **Alternative:** Docker. Rejected: it isn't installed, and it is heavy on Windows for one database.

### 10. Commands

| Command | What it does |
|---|---|
| `npm start` | Database, server and app together. Stops what it started |
| `npm run dev:server` | Only the server |
| `npm run tauri dev` | Only the app |
| `npm test` | Every check |

`npm test` starts the development database if needed, and gives its address to the Rust tests. `sqlx::test` creates a separate database for each test and removes it afterwards.

To test losing the database, the tests connect through a small TCP relay that they can cut and restore. That way they never stop the PostgreSQL that other tests are using.

### 11. Ignore rules

`.gitignore` was added with the first commit, so that nothing unwanted could get in. `scripts/ignored-files.test.mjs` keeps it correct: it gives two lists of paths to `git check-ignore`, those that must be ignored and those that must not. It uses Node's own test runner, and `npm test` includes it.

### 12. CI

GitHub Actions on `ubuntu-latest` and `windows-latest`, based on the restaurant's workflow. Both use `npm run db:start` with the PostgreSQL of the runner, so the script is tested on both systems. If a runner doesn't have a suitable version, the workflow installs 18.

## Risks / Trade-offs

- **[Which PostgreSQL version the CI runners have isn't checked yet]** → the workflow prints it, and installs 18 if needed. Task 9.1.
- **[PostgreSQL refuses to run as administrator on Windows, and CI runners are administrators]** → `pg_ctl` and `initdb` should drop those rights by themselves, but this isn't checked yet. CI will show it.
- **[Windows can't be tested on this PC]** → CI builds and tests it. The window itself needs one check by hand on a Windows PC, task 10.2.
- **[WebKitGTK shows a blank window with some graphics drivers]** → the README has the workaround from the restaurant app.
- **[Up to 8 seconds pass before a lost database is noticed]** → from `live-punches` on, a failed save also marks it at once.
- **[Building on the NTFS drive]** → the restaurant project already builds there without problems.

## Migration Plan

Nothing exists yet, so there is nothing to migrate. To undo the change, delete the branch and run `npm run db:delete`.

## Open Questions

- The app's final name and identifier. They are in one place each, and can change until the first installation.

# Asistencia: attendance system

Receives the clock-ins of a ZKTeco terminal and turns them into worked hours, lateness and absences. It runs on **Windows and Linux**.

- Product design and the state of each feature: [`docs/design.md`](docs/design.md)
- Checks still to do by hand: [`docs/pending-checks.md`](docs/pending-checks.md)
- Design, source of truth: the project in Claude, with its [design system](https://claude.ai/artifact/FwRjBx7aEoiWvaTmuw2Ha4) and its [screens](https://claude.ai/artifact/CsFEZ1Xa13eBkF5vBZVETb). [`DESIGN.md`](DESIGN.md) is its copy here
- Planned and finished changes: [`openspec/`](openspec/)

## How it fits together

| Part | Folder | What it does |
|---|---|---|
| Server | `server/` | Rust. Runs on its own, holds the business rules, and is the only part that touches PostgreSQL |
| Desktop app | `src-tauri/` | Tauri 2. Opens the window and tells the page where the server is |
| Page | `src/` | React and TypeScript. Only talks to the server over HTTP and live events |
| Scripts | `scripts/` | Node. The commands below, the same on both systems |

All text shown to users is Spanish and lives in [`src/strings/es.ts`](src/strings/es.ts).

## What to install

Both systems need [Node.js](https://nodejs.org) 22 or newer, [Rust](https://rustup.rs) (stable) and PostgreSQL. We develop with version 18. **PostgreSQL's own service doesn't have to run**: the project uses a private database.

**Arch and CachyOS**

```sh
sudo pacman -S postgresql webkit2gtk-4.1 libsoup3 base-devel
```

**Debian and Ubuntu**

```sh
sudo apt install postgresql build-essential libwebkit2gtk-4.1-dev libsoup-3.0-dev \
  libayatana-appindicator3-dev librsvg2-dev libxdo-dev libssl-dev
```

**Windows**

- [PostgreSQL](https://www.postgresql.org/download/windows/), with its installer.
- Microsoft C++ Build Tools, with "Desktop development with C++".
- WebView2, which Windows 10 and 11 already have.

Then, in the project's folder:

```sh
npm install
```

## Commands

| Command | What it does |
|---|---|
| `npm start` | Starts the database, the server and the app. Closing the window stops what it started |
| `npm test` | Runs every check: Rust tests, types, linter, page tests and script tests |
| `npm run db:start` / `db:stop` | Starts or stops the development database |
| `npm run db:delete` | Deletes the development database and its data, after asking |
| `npm run dev:server` | Only the server. It needs `db:start` first |
| `npm run tauri dev` | Only the app |
| `npm run dev` | Only the page, for a browser at <http://localhost:1420>. It needs the server |

## Settings and data

| What | Where |
|---|---|
| Development settings of the server | `.dev-data/server.toml`, written by `npm run db:start` |
| Development log | `.dev-data/logs/`, one file a day, the last 14 |
| Development database, Linux | `~/.local/share/attendance-dev/`, on port 5433 |
| Development database, Windows | `%LOCALAPPDATA%\attendance-dev\`, on port 5433 |
| Settings of the app, optional | Linux: `~/.config/bo.asistencia.escritorio/settings.json`<br>Windows: `%APPDATA%\bo.asistencia.escritorio\settings.json` |

[`server/server.example.toml`](server/server.example.toml) explains each setting of the server. The app needs no settings unless the server uses another port:

```json
{ "serverUrl": "http://127.0.0.1:9000" }
```

Git ignores passwords, local settings, database copies and everything in `.dev-data/`. **Never put real attendance data anywhere else in the project.**

## When something fails

**Blank window on Linux.** Some graphics drivers don't work with WebKitGTK's renderer:

```sh
WEBKIT_DISABLE_DMABUF_RENDERER=1 npm start
```

**"PostgreSQL was not found".** If it is installed, tell the scripts where. For example, on Windows PowerShell:

```powershell
$env:PG_BIN = "C:\Program Files\PostgreSQL\18\bin"
```

**The database doesn't start.** Another program may be using port 5433. The message shows the last lines of PostgreSQL's log.

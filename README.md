# Asistencia: attendance system

Receives the clock-ins of a ZKTeco terminal and turns them into worked hours, lateness and absences. It runs on **Windows and Linux**.

- Product design and the state of each feature: [`docs/design.md`](docs/design.md)
- Checks still to do by hand: [`docs/pending-checks.md`](docs/pending-checks.md)
- What to do when a password is lost: [`docs/lost-password.md`](docs/lost-password.md)
- Design, source of truth: the project in Claude, with its [design system](https://claude.ai/artifact/FwRjBx7aEoiWvaTmuw2Ha4) and its [screens](https://claude.ai/artifact/CsFEZ1Xa13eBkF5vBZVETb). [`DESIGN.md`](DESIGN.md) is its copy here
- Planned and finished changes: [`openspec/`](openspec/)

## How it fits together

| Part | Folder | What it does |
|---|---|---|
| Server | `server/` | Rust. Runs on its own, holds the business rules, and is the only part that touches PostgreSQL |
| Desktop app | `src-tauri/` | Tauri 2. Opens the window and tells the page where the server is |
| Page | `src/` | React and TypeScript. Only talks to the server over HTTP and live events |
| Simulator | `simulator/` | Node. Pretends to be a ZKTeco terminal, for development |
| Scripts | `scripts/` | Node. The commands below, the same on both systems |

All text shown to users is Spanish and lives in [`src/strings/es.ts`](src/strings/es.ts), which joins the parts in `src/strings/es/`.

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
| `npm run simulator` | Pretends to be a terminal that sends punches. See [below](#simulating-a-terminal) |
| `npm run dev:server` | Only the server. It needs `db:start` first |
| `npm run tauri dev` | Only the app |
| `npm run dev` | Only the page, for a browser at <http://localhost:1420>. It needs the server |

## The first start

The first time, the application asks for the **setup**: the company's name and the first admin. Then it shows a recovery code, only once. In development, use an invented name and password.

After that it asks for the login each time it opens, and again after 15 minutes without use. The admin adds the other users in *Usuarios*.

If you forget the password of the development database, `npm run db:delete` starts over, or follow [`docs/lost-password.md`](docs/lost-password.md) to keep the data.

## Simulating a terminal

There is no real terminal yet, so a program takes its place. With `npm start` running, in another console:

```sh
npm run simulator
```

It appears in *Terminales* as *Pendiente*. Once an admin approves it there, it sends an invented punch every 20 seconds, and they appear in *Marcaciones*. Ctrl+C stops it, and 5 minutes later the app shows it as disconnected.

| Option | What it does |
|---|---|
| `--serial SIM0002` | Its serial number. Use a different one for each copy that runs at once |
| `--every 5` | Seconds between punches |
| `--days 3` | First sends the punches of the 3 days before |
| `--repeat` | Sends each upload twice, to see that nothing is repeated |

Options go after `--`:

```sh
npm run simulator -- --serial SIM0002 --every 5 --days 3
```

While the server is stopped it keeps its punches, and sends them when it returns.

**It isn't proof that a real terminal works.** It follows the same two open-source servers as ours. What has to be checked with a real one is in [`docs/pending-checks.md`](docs/pending-checks.md).

## Settings and data

The server opens two ports. **8080** is the API, which only this PC can reach. **8081** is for the terminals, and answers nothing else. In development only this PC reaches it too. In a real installation it has to be `0.0.0.0:8081`, so that the terminals of the local network can reach it.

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

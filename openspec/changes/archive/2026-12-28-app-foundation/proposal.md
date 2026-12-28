# Proposal

## Why

Every feature of the attendance system needs the same things running first: a desktop app, a server that keeps working when the app is closed, and a PostgreSQL database that only the server touches. Building that skeleton with no features means these decisions are made and reviewed once, and `live-punches` only has to add attendance.

This change implements milestone 0 of docs/design.md:
- §10.1 One PC: the server as a background program separate from the app, PostgreSQL, the API on `127.0.0.1:8080`, Windows and Linux.
- §10.2 and §10.3: the server's address as a setting from the start, and a UI that only talks HTTP.
- §9.5: the database accepts connections only from the same PC.
- §13 proposal 0, `app-foundation`.

It implements none of the features F1 to F14, so none changes status. Milestone 0's own status, in §3, does.

## What Changes

- A Rust **server** that runs on its own, reads its settings from a file, and keeps running and retrying while the database is unavailable.
- A **PostgreSQL connection** with numbered migrations applied automatically, and one baseline migration with no tables.
- An **HTTP API** with a health endpoint, one error format, and access limited to this PC and to the app's own window.
- A **live event channel** from the server to the UI, which reconnects by itself.
- A **Tauri 2 desktop app** with one window, which shows whether the server and the database are connected and what to do if they aren't.
- **Spanish text** in a single file, and the visual style in `DESIGN.md`, based on the restaurant system's *Nítido*.
- A **development setup**: one command to start everything, a script that creates, starts and stops a private PostgreSQL database, and one command that runs every check.
- A **`.gitignore`** that keeps builds, passwords, certificates, database copies and real attendance data out of the repository, and a test that fails if it stops doing so.
- **CI** on Windows and Linux.

### Additions to docs/design.md

1. **The server refuses to listen beyond this PC.** Until login exists (`users-and-access`), a mistaken setting could expose the API to the network. The change that adds a dedicated server will lift this.
2. **The server starts even if the database isn't available.** When the PC boots, PostgreSQL may take longer to start than the server. It retries instead of stopping.

### Out of scope

- Any attendance data: terminals, punches, employees. The terminal port `8081` isn't opened yet (`live-punches`).
- Login, users and roles (`users-and-access`).
- Installers, running as a Windows or Linux service, and backups (`install-and-backups`). For now the server is started by a command.
- Accepting connections from other PCs, HTTPS, and a screen to change the server's address.
- Date, time and number formats. They arrive with the first screen that shows them.

### Open questions this depends on

None of docs/design.md §12 has to be answered first. Question 10 (the PC's operating system) is still open, so everything here works on both.

## Capabilities

### New Capabilities

- `desktop-shell`: the desktop app itself: platforms, one window, one running copy, the server's address, the system status screen, and reduced motion.
- `server-api`: how the server is configured and reached: settings, who may call it, the health endpoint and the error format.
- `database-connection`: connecting to PostgreSQL, recovering when it goes away, and applying migrations safely.
- `live-events`: the channel through which the server tells the UI that something changed.
- `localization`: Spanish-only text kept in one place.
- `development-setup`: what a developer can rely on: files kept out of the repository, the development database, and the single commands to start and to check everything.

### Modified Capabilities

None. There are no specs yet.

## Impact

- **New code:** a Cargo workspace with `server/` and `src-tauri/`, a Vite and React app in `src/`, and Node scripts in `scripts/`.
- **New dependencies:** Rust: `axum`, `tokio`, `sqlx`, `serde`, `toml`, `tracing`, `tauri`. UI: React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Vitest, ESLint.
- **Developer machines:** PostgreSQL must be installed. Its system service doesn't have to run.
- **Repository:** `.gitignore` and `.gitattributes` were added with the first commit. This change adds the test for them, a README and a GitHub Actions workflow.
- **User data:** none.

# Tasks

Each task is finished when what it says after "verify" has been done. Source files stay under 250 lines, functions up to 10 lines and 3 parameters.

## 1. Repository and projects

- [x] 1.1 Set milestone 0 to **In progress** in docs/design.md §3; verify the text shows it
- [x] 1.2 Create the Cargo workspace with an empty `server` crate, and the `src-tauri` crate (Tauri 2, name *Asistencia*, identifier `bo.asistencia.escritorio`, no window in its configuration); verify `cargo build --workspace` succeeds
- [x] 1.3 Create the Vite + React + TypeScript (strict) app with `index.html` in `es-BO`, Tailwind CSS and shadcn/ui; verify `npm run build` succeeds
- [x] 1.4 Add Vitest with React Testing Library, and ESLint with the rules against text in components and against importing `@tauri-apps/*` outside `src/lib/platform.ts`; verify that a temporary file breaking each rule fails the linter, then remove it
- [x] 1.5 Add `scripts/test-all.mjs` as `npm test`: Rust tests, type check, linter, UI tests, script tests; verify it runs them all and names the one that fails when each is broken on purpose
- [x] 1.6 Add `scripts/ignored-files.test.mjs` with the paths that git must ignore and must not; verify it passes, and that removing the `server.toml` rule makes it fail and name the path

## 2. Development database (`development-setup`)

- [x] 2.1 Find PostgreSQL's programs (`PG_BIN`, `PATH`, usual folders of Windows and Linux); verify with script tests, including the message on how to install it when it isn't found
- [x] 2.2 Add `npm run db:start`: create the database outside the project with a random password, start it on `127.0.0.1:5433` without Unix sockets, and write `.dev-data/server.toml`; verify that it works without `sudo`, that a second run changes nothing, and that git doesn't show the settings file
- [x] 2.3 Add `npm run db:stop` and `npm run db:delete`, which asks first and only deletes a folder made by this script; verify that it refuses a folder without its mark
- [x] 2.4 Make `npm test` start the database when needed and pass its address to the Rust tests; verify `npm test` works right after `npm run db:stop`

## 3. Server settings and log (`server-api`)

- [x] 3.1 Read and check the settings file (`DatabaseUrl`, `ApiAddress`, log folder) and add `server/server.example.toml`; verify with Rust tests: valid file, missing file, port `99999` and address `0.0.0.0`, each error naming the file or the setting, and that the example file is valid
- [x] 3.2 Leave the password out of `Debug`, `Display` and every error of `DatabaseUrl`; verify with a Rust test that looks for the password in all of them
- [x] 3.3 Write the log to the console and to one file a day, keeping 14; verify with a Rust test that a fifteenth file removes the oldest

## 4. HTTP API (`server-api`)

- [x] 4.1 Add the error format with `not_found`, `forbidden_origin`, `database_unavailable` and `internal`; verify with Rust tests the status and code of each, and that `internal` contains no details while the log does
- [x] 4.2 Accept only the allowed origins; verify with Rust tests: the window on Linux and on Windows, another web page (403), and the development page in debug and release
- [x] 4.3 Add `GET /api/health` with the version, the database's state and the schema version; verify with a Rust test for each state
- [x] 4.4 Start with `--config`, and stop cleanly with Ctrl+C or the system's stop signal; verify with Rust tests that a request in progress is answered, and that a port in use gives an error with the address

## 5. Database connection (`database-connection`)

- [x] 5.1 Add the baseline migration and apply migrations when connecting; verify with Rust tests: empty database, up-to-date database, and one that is two migrations behind and keeps its data
- [x] 5.2 Turn migration errors into states; verify with Rust tests: the second of two failing leaves the first applied and gives `migration_failed`, a changed migration gives `migration_failed`, and an unknown one gives `too_new` without changing the database
- [x] 5.3 Verify with a Rust test that two connectors on the same new database apply each migration once
- [x] 5.4 Add the `connector` task, with its waits of 1, 2, 4, 8 and 10 seconds and its check every 5 seconds; verify with Rust tests through the TCP relay: database ready after the server, lost and recovered, and wrong password with no password in the log

## 6. Live events (`live-events`)

- [x] 6.1 Add the event channel and `/api/events`, with `hello` first; verify with Rust tests over a real connection: `hello` first, origin not allowed, order and `seq`, two clients, and a late client
- [x] 6.2 Send `resync` to a client that falls behind, and a ping every 20 seconds; verify with Rust tests using a small channel and a short interval
- [x] 6.3 Publish `database.changed` on each change of state; verify with a Rust test through the TCP relay

## 7. Desktop app (`desktop-shell`)

- [x] 7.1 Read the server's address from `settings.json`, or use the default; verify with Rust tests: no file, another port, damaged file, and the address of another PC
- [ ] 7.2 Open the window with that address, or with the settings error, and add the single-instance plugin; verify by hand on Linux that a second launch focuses the minimized window
- [x] 7.3 Restrict the window's connections to `127.0.0.1`; verify by hand that the window reaches the server and a request to another address is blocked

## 8. Screen (`desktop-shell`, `localization`, `live-events`)

- [x] 8.1 Write `DESIGN.md` with the style in design.md §8, and put its tokens in `src/index.css`; verify with a UI test that texts have a contrast of at least 4.5:1
- [x] 8.2 Write `src/strings/es.ts` with the states, the help for each one and the error texts; verify with a UI test that every server code and state has a text, and that an unknown code gives the general one
- [x] 8.3 Bring `api.ts`, `events.ts` and `ConnectionProvider.tsx` from the restaurant app, with their tests; verify the tests pass: reconnecting, growing waits up to 10 seconds, and loading again after `resync`
- [x] 8.4 Add `systemStatus.ts`; verify with UI tests every combination of connection and database state, including *Desconocido*
- [x] 8.5 Build the header, the status screen and the settings error screen; verify with UI tests each state and its help, and that a change arrives without reloading
- [x] 8.6 Turn off transitions with reduced motion; verify with a UI test that the rule exists, and by hand with the system's setting

## 9. Starting everything, CI and README (`development-setup`)

- [x] 9.1 Add the GitHub Actions workflow for Windows and Linux: database, `npm ci`, `npm test`, and building the app without installers; verify both pass once the branch is on GitHub, **which needs your permission to push**
- [x] 9.2 Add `npm start`; verify that database, server and app start, that closing the window stops all three, and that a database that was already running stays running
- [x] 9.3 Write `README.md`: what to install on each system, the commands, where the settings and logs are, and the fix for a blank window; verify by following it from a clean copy on Linux

## 10. Final check

- [x] 10.1 On Linux, with everything running: stop PostgreSQL and start it again, then stop the server and start it again; verify that the window shows each change by itself within 10 seconds, and that closing the window leaves the server running
- [ ] 10.2 On Windows: repeat 10.1 with the app built by CI; verify the same results. **This needs someone with a Windows PC**
- [x] 10.3 In a clean copy, install, build and run everything; verify `git status` shows nothing new
- [x] 10.4 Run `npm test` and `openspec validate app-foundation --strict`; verify both pass

## Workflow follow-up

- When archiving, set milestone 0 to **Built** in docs/design.md §3.
- Archived with 7.2, 9.1 and 10.2 open. They continue in docs/pending-checks.md. 9.1 passed afterwards, on 2026-12-28.

# Tasks

Each task is finished when what it says after "verify" has been done. Source files stay under 250 lines, functions up to 10 lines and 3 parameters.

Groups 1 to 7 don't need the drawings, so the server can be built while the screens are being designed. Groups 9 to 11 do.

## 1. Preparation and tables (`punches`, `terminals`)

- [x] 1.1 Set F1 to **In progress** in docs/design.md §3; verify the table shows it, and that F5 is still *Planned*
- [x] 1.2 Add `server/build.rs` so that a new migration is noticed, and `chrono` to `sqlx`; verify that adding an empty migration builds the server again, then remove it
- [x] 1.3 Add migration `0002` with `terminals`, `punches` and `unreadable_lines`, their indexes and the triggers, and take the schema version of the existing tests from `MIGRATIONS` instead of writing 1; verify with Rust tests that changing a punch, deleting one and emptying the table are refused, and that `npm test` passes

## 2. Terminals (`terminals`)

- [x] 2.1 Save the contact of a terminal and add the unknown ones as pending, up to 20; verify with Rust tests: first contact, second contact, 20 and one more, room again after blocking one, and two first contacts at once
- [x] 2.2 Approve with a name, and block; verify with Rust tests: pending, blocked, already approved, empty name, only spaces, 60 and 61 characters, name used with other capitals, and the name of a blocked one
- [x] 2.3 Calculate whether an approved terminal is connected; verify with Rust tests just before and just after 5 minutes, and after the server was off for an hour

## 3. Punches (`punches`)

- [x] 3.1 Save an upload in one transaction, saying how many were new and of which days; verify with Rust tests: values as sent, `0017`, unknown codes, unknown number, the instant in Bolivia's time zone, repeated, twice in one upload, two seconds apart, same time on two terminals, and 2,000 at once
- [x] 3.2 Give the punches of today, of a day, and of the last day before another; verify with Rust tests: order, `23:58` and `00:03`, days without punches, a late punch, and none left

## 4. The terminals' port (`terminal-connection`, `server-api`)

- [x] 4.1 Add the `[terminals]` setting to the server and to `server.example.toml`, and make `db:start` add it to a development file that doesn't have it; verify with Rust tests that a missing or invalid value is named, and with a script test that the rest of an existing file stays the same
- [x] 4.2 Open the second port, with only `/iclock/*`, and stop both ports cleanly; verify with Rust tests: `/api/punches` there is 404, `/iclock/cdata` on the API's port is 404, a port in use is named, and an upload in progress is answered before stopping
- [x] 4.3 Identify who calls: serial number, contact, and refusing what isn't approved; verify with Rust tests: no serial number, one that isn't valid, pending, blocked, approved after being refused, and paths with `.aspx`
- [x] 4.4 Answer the introduction with the options, and `getrequest`, `devicecmd` and `ping` with `OK`; verify with Rust tests that the options ask only for attendance and have Bolivia's time zone

## 5. Receiving punches (`terminal-connection`)

- [x] 5.1 Read the lines of an upload into punches and unreadable lines, without a database; verify with Rust tests: line breaks of both systems, missing status and method, extra fields, date `2026-13-45`, no tabs, and over 200 characters
- [x] 5.2 Save the upload and answer `OK: n` only afterwards; verify with Rust tests: three punches, a damaged line, a failure in the middle that saves none, and the database lost and recovered through the TCP relay
- [x] 5.3 Throw away everything that isn't a punch as it arrives; verify with a Rust test that sends an invented fingerprint and `OPERLOG`, and looks for their content in the log and in every table
- [x] 5.4 Write only the serial number and the counts to the log; verify with a Rust test that looks for an employee number and a time in it
- [x] 5.5 Limit uploads to 5 MB and messages to 30 seconds, headers included; verify with Rust tests, using a short limit of time, that a slow body and slow headers are both cut, and that the server keeps answering another terminal
- [x] 5.6 Make a failed save check the database at once; verify with a Rust test that `unavailable` arrives without waiting for the next check

## 6. API and events (`terminals`, `punches`, `live-events`)

- [x] 6.1 Add `GET /api/terminals`, `approve` and `block`, with the new error codes in `shared/server-codes.json`; verify with Rust tests the answer and code of each case, and that another web page can't approve
- [x] 6.2 Add `GET /api/punches` with `day` and `before`; verify with Rust tests: today, a day, one that isn't valid (400), none left, and 503 without a database
- [x] 6.3 Publish `punches.added` and `terminal.changed`; verify with Rust tests: one event for each upload, none for only repeated punches, the days of a large one, no employee number in it, and a new terminal
- [x] 6.4 Add the watcher that notices when a terminal goes silent; verify with Rust tests, using short times, that it publishes once, and that it goes on after losing the database

## 7. Simulator (`development-setup`)

- [x] 7.1 Add `npm run simulator` with `--serial`, `--every`, `--days` and `--repeat`, and include `simulator/` in the linter and the script tests; verify with script tests against a small HTTP server: waits while it is refused, sends after being approved, keeps what wasn't answered with `OK`, and sends twice with `--repeat`
- [x] 7.2 Verify it against the real server on Linux, approving it with a direct request: its punches are saved once, also after stopping the server for a minute
- [ ] 7.3 Explain the simulator, the new port and the new setting in `README.md`, and add `ping` and the additions of proposal.md to docs/design.md; verify by following the README from a stopped system

## 8. Screens in the design project

- [x] 8.1 Have in the canvas *Asistencia screens*, page *Milestone 1*, a drawing for each screen and state listed in proposal.md, with the same names, and which navigation was chosen. **The user is drawing them.** If one is missing when group 9 starts, ask whether to wait for it or draw it; what is drawn doesn't wait for an approval. Verify by reading the live canvas and comparing it with the list
- [x] 8.2 Bring the design system in Claude up to date with the look and the motion of design.md, decision 9, and then the boards of *Milestone 1* that still have the earlier look (the user did these themselves on 2026-12-31). The pages *Layout*, *Type options* and *Gray options* stay as they are. Verify by reading both projects again, and by looking at an image of each changed board

## 9. Base of the page (`desktop-shell`, `localization`)

- [x] 9.1 Read the live design system, and bring `DESIGN.md` and then `src/index.css` up to date with it; verify that `src/theme.test.ts` checks the contrast of the new colours
- [x] 9.2 Add `dates.ts` and `useNow.ts`; verify with UI tests each example of the `localization` spec, with the PC in UTC and in Bolivia
- [x] 9.3 Add `post` to `api.ts`, and the texts of the new codes, kinds and methods to `es.ts`; verify with the test that compares them with `shared/server-codes.json`
- [x] 9.4 Add `AppData`, with the health and the terminals for every section; verify with UI tests that *Estado del sistema* is right when it is opened late, that `terminal.changed` updates one terminal, and that everything loads again after reconnecting
- [x] 9.5 Build the navigation as drawn, with the number of pending terminals; verify with UI tests: opens in *Marcaciones*, changes with the keyboard, marks the open one, and the number appears and goes away. Verify by hand at 1100 × 720 and at 720 × 480
- [x] 9.6 Add the motion of decision 9 to `src/motion.css`; verify with UI tests that only a new punch's row moves on an update, and that with reduced motion or reduced transparency there is no movement and no glass

## 10. Terminals, Approve terminal and Block terminal (`terminals`)

- [x] 10.1 Build the section with its states; verify with UI tests: loading, empty, pending, connected, disconnected today and on another day, blocked, could not load and try again, and a new one that appears by itself
- [x] 10.2 Build the dialog to approve; verify with UI tests: shows the serial number, name missing, name used, state already changed, could not save, and that the focus returns when it closes
- [x] 10.3 Build the dialog to block; verify with UI tests: confirm, cancel, and could not save

## 11. Punches (`punches`)

- [x] 11.1 Add `punches.ts` and `usePunches.ts`; verify with UI tests: only the days in the event are asked for again, many events make few requests, an older answer doesn't replace a newer one, and the day changes at midnight
- [x] 11.2 Build the list, with the state of each terminal; verify with UI tests: order and count, *Nueva* appears and goes away, none is new when opening, *Otro* for unknown codes, and two terminals with different states
- [x] 11.3 Bring earlier punches one day at a time; verify with UI tests: the day before with punches, and no more
- [x] 11.4 Build the states without a list and with problems; verify with UI tests: no terminal, waiting for approval and its link, nobody yet, first load failed, and the warning that appears when the server stops and goes away when it returns

## 12. Final check

- [ ] 12.1 On Linux with `npm start` and two simulators: approve them, watch punches arrive, block one, stop the other and wait for it to be disconnected, and stop and start the server and then PostgreSQL; verify that every punch is there once and that the page updated by itself
- [ ] 12.2 Leave *Marcaciones* open while a simulator sends 3 earlier days and repeats each upload; verify that the page keeps responding and today's list is right
- [ ] 12.3 Compare the built screens with the canvas at the three sizes, and run the web-design audit on `src/`; verify there are no differences left without a reason
- [ ] 12.4 Add to docs/pending-checks.md the checks on Windows (the simulator, both ports, the firewall's question with `0.0.0.0`) and the list of design.md for the real terminal; verify they can be followed without reading this change
- [ ] 12.5 Run `npm test` and `openspec validate live-punches --strict`; verify both pass

## Workflow follow-up

- When archiving, set F1 to **Built** in docs/design.md §3, and move what wasn't checked to docs/pending-checks.md.

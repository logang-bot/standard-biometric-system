# Tasks

Each task is finished when what it says after "verify" has been done. Source files stay under 250 lines, functions up to 10 lines and 3 parameters.

Groups 1 to 7 don't need the drawings, so the server can be built while the screens are being designed. Groups 9 to 13 do. From group 5 until group 10 the application can't use the server, but the tests of each side pass.

## 1. Preparation and tables

- [x] 1.1 Set F2 and F3 to **In progress** in docs/design.md §3; verify the table shows it
- [x] 1.2 Add `argon2`, `getrandom` and `sha2` to the server, with `opt-level = 3` for `argon2` and `blake2` in development; verify that `cargo build` works and that hashing one password in a test takes under 200 ms
- [x] 1.3 Add migration `0003` with `installation`, `users`, `sessions` and `activity`, their checks and the triggers of `activity`; verify with Rust tests that changing a record, deleting one and emptying the table are refused, that a second row in `installation` is refused, and that a database with terminals and punches keeps them

## 2. Secrets (`access-control`)

- [x] 2.1 Add `Password`, with its limits and its reading from JSON; verify with Rust tests: 7, 8, 128 and 129 characters, spaces at the ends, accents, and that neither its `Debug` nor the error of a wrong type has the value
- [x] 2.2 Add `RecoveryCode`: creating, reading and grouping; verify with Rust tests: 1,000 different ones, none with 0, O, 1, I, L, U or V, and the same code in lower case, without dashes and with spaces
- [x] 2.3 Add the hashing on a blocking thread, one at a time; verify with Rust tests that the same password gives two different hashes that both match, and that a damaged hash matches nothing
- [x] 2.4 Add the wrong attempts in a row; verify with Rust tests, using a short wait: the fifth, the right one meanwhile, after the wait, not in a row, another name, the code apart, 20 at once, and more than 1,000 names

## 3. Users and sessions (`users`, `access-control`)

- [x] 3.1 Add usernames and names of people; verify with Rust tests: capitals, spaces at the ends, `ana rojas`, `ñato`, 2, 3, 30 and 31 characters, and names of 0, 1, 60 and 61
- [x] 3.2 Open, find and end sessions; verify with Rust tests: an invented key, after ending it, just before and after 12 hours, a deactivated user, two of the same user, and that the table doesn't have the key
- [x] 3.3 Log in; verify with Rust tests: right, wrong password, deactivated, username that doesn't exist, the same answer for the three, and that the hash is checked in the three
- [x] 3.4 Change one's own password; verify with Rust tests: wrong current one, the same again, the other sessions end and this one doesn't, and a temporary one without writing it again

## 4. Activity history (`activity-history`)

- [x] 4.1 Add `activity::record`, and reading it 50 at a time from a record backwards; verify with Rust tests: 120 records, one added between two pages, who was renamed or deactivated later, and only the fields that changed
- [x] 4.2 Create, edit, deactivate and reactivate users, and give a temporary password, each one with its record in the same transaction; verify with Rust tests: each action, nothing changed, a username that is used or was used, sessions that end, and no hash in any record
- [x] 4.3 Protect the last active admin; verify with Rust tests: deactivating and changing the role of the only one, with another one deactivated, and two admins who deactivate each other at once
- [x] 4.4 Make approving and blocking a terminal say who does it, and record it; verify with Rust tests the values before and after, and that a record that fails leaves the terminal as it was
- [x] 4.5 Add the setup: company, first admin, code and record, in one transaction; verify with Rust tests: complete, two at once, already done, a failure in the middle, no active admin left, and the username of an earlier user
- [x] 4.6 Use the recovery code, create another one, and change the company's name; verify with Rust tests: used once, not an active admin, wrong code with any username, the earlier one after creating another, and names of 0, 1, 100 and 101 characters

## 5. API (`access-control`, `server-api`)

- [x] 5.1 Add the session and role of each request, with the three groups of routes, and make the test helpers have an admin; verify that the tests that already exist pass, and with one Rust test that goes through every endpoint with no session, with a temporary password and with each role
- [x] 5.2 Add the endpoints of the setup, the session and the recovery, and their codes in `shared/server-codes.json`; verify with Rust tests the answer and code of each case, and 503 instead of 401 without a database
- [x] 5.3 Add the endpoints of users, activity, company and recovery code; verify with Rust tests the answer and code of each case, and that no answer has a hash
- [x] 5.4 Log who logs in and out by their number, and a refused login without what was written; verify with a Rust test that goes through every endpoint and looks for the passwords, the code, the key and an unknown username in the log and in every table

## 6. Live channel (`live-events`)

- [x] 6.1 Give each event its audience; verify with Rust tests that a client without a session gets only `hello` and `database.changed`, that one of HR doesn't get `users.changed`, and that an admin does
- [x] 6.2 Start a session in the channel with the first message; verify with Rust tests: open, ended and invented keys, a text that isn't valid, one over 4 KB, and the database stopped and back
- [x] 6.3 Tell a client when its session changes or ends; verify with Rust tests: logged out, deactivated, temporary password, new role, new name, 12 hours, and a client that fell behind while its session ended

## 7. Guides

- [x] 7.1 Write `docs/lost-password.md`: a forgotten password of a user, of an admin with the code, and with neither; verify by following the last one on Linux with the development database, and that the setup appears and the earlier users are kept
- [x] 7.2 Bring docs/design.md up to date with the additions of proposal.md (§4, §5, §6.1 and §10.1), and say in `README.md` that the first start asks for the setup; verify by reading both against the specs

## 8. Screens in the design project

- [x] 8.1 Have in the canvas *Asistencia screens*, page *Milestone 2*, a drawing for each screen and state listed in proposal.md, with the same names. **The user draws them.** If one is missing when group 9 starts, ask whether to wait for it or draw it; what is drawn doesn't wait for an approval. Verify by reading the live canvas and comparing it with the list
- [x] 8.2 Read the live design system, and bring `DESIGN.md` and then `src/index.css` up to date with it; verify that `src/theme.test.ts` checks the contrast of any new colour

## 9. Base of the page (`access-control`, `live-events`)

- [x] 9.1 Add the key, `put`, `patch` and `delete` to `api.ts`, and the texts of the new codes, roles and actions to `es.ts`; verify with UI tests that each request has the key, that a 204 is accepted, and with the test that compares the texts with `shared/server-codes.json`
- [x] 9.2 Make the channel send the key, and load the data with `session.started`; verify with UI tests: after logging in, after reconnecting, and after the database returns
- [x] 9.3 Add `ServerHealth` and `SessionProvider`, which decide what is shown; verify with UI tests: setup, login, choose password and the application, that `session_required` and `session.ended` go to the login with their text, and that 503 doesn't
- [x] 9.4 Close the session after 15 minutes; verify with UI tests: punches that arrive don't count, a key at 14 minutes, the PC asleep, the same user back in their section, another user in *Marcaciones*, and not while the code is on screen
- [x] 9.5 Share `Field`, `PasswordFields` and the treatment of errors between forms, using them in *Aprobar terminal*; verify that its tests pass without changes

## 10. Before the application (`first-time-setup`, `access-control`)

- [x] 10.1 Build the setup and the recovery code; verify with UI tests: complete, fields missing, different passwords, could not save, already done, no database, and that only *Ya lo anoté* closes the code
- [x] 10.2 Build the login; verify with UI tests: right, wrong with the focus on the password, waiting, closed by inactivity, session ended, and the server and the database stopped with something written
- [x] 10.3 Build choosing the password and the recovery with the code; verify with UI tests: too short, different, the same as the temporary one, wrong code, not an admin, waiting, and the new code before the application
- [x] 10.4 Build the user in the header, with *Cambiar contraseña* and *Cerrar sesión*; verify with UI tests: name and role, with the keyboard, wrong current password, changed, and logging out with the server stopped

## 11. Users (`users`)

- [x] 11.1 Build the section with its states; verify with UI tests: order, *Desactivado*, *Tú*, loading, could not load, and `users.changed`
- [x] 11.2 Build creating and editing; verify with UI tests: each field with an error, no role, username taken, last admin, could not save, and one's own role
- [x] 11.3 Build the temporary password, deactivating and reactivating; verify with UI tests: not in one's own row, confirm, cancel, last admin, and could not save

## 12. History and Settings (`activity-history`, `company-settings`)

- [x] 12.1 Build *Historial*, with a sentence for each action and the values before and after; verify with UI tests: each action has its text, dates of today and of another year, earlier ones, no more, loading, could not load, and that an action that isn't known has a general text
- [x] 12.2 Build *Ajustes*, with the company's name and the button for another code; verify with UI tests: loaded, saved, empty, could not save, could not load, wrong password, and the new code

## 13. What each role sees (`desktop-shell`, `terminals`, `punches`)

- [x] 13.1 Show the sections of each role in the navigation, and the number of pending terminals only to admins; verify with UI tests with each role, and when the role changes in an open window. Verify by hand at 1100 × 720 and at 720 × 480
- [x] 13.2 Take the buttons of *Terminales* away from who isn't an admin, and say there and in *Marcaciones* that an admin has to approve; verify with UI tests with each role

## 14. Final check

- [x] 14.1 On Linux with `npm start`, a database from before this change and a simulator: do the setup, create one user of each role, log in as each one, approve and block the terminal, and look at the history; verify that each change is there with its name, and that punches kept arriving while nobody was logged in
- [x] 14.2 With two windows, deactivate a user who has *Marcaciones* open, and stop and start the server and then PostgreSQL; verify that the first window closes and that the other one goes on without asking for the login
- [x] 14.3 Compare the built screens with the canvas at the three sizes, and run the web-design audit on `src/`; verify there are no differences left without a reason
- [x] 14.4 Add to docs/pending-checks.md the checks on Windows: the setup, the login, the 15 minutes with the PC asleep, and the guide for a lost password; verify they can be followed without reading this change
- [x] 14.5 Run `npm test` and `openspec validate users-and-access --strict`; verify both pass

## 15. What the audit of the access screens found (`access-control`, `first-time-setup`)

- [x] 15.1 Say the wait of 30 seconds only while it lasts, and in *Cambiar contraseña* and *Crear otro código* too; verify with UI tests: the text goes away by itself in the four places, and nothing is sent meanwhile
- [x] 15.2 Take the focus to the first error each time a form is sent with one; verify with UI tests: one of two corrected, sent again with nothing changed, and not while writing
- [x] 15.3 Make the login check empty fields, keep the password when it wasn't refused, say why the session closed only once, and keep the username and the wait after visiting the recovery; verify with UI tests of each one
- [x] 15.4 Say that a recovery code replaces another, and which paper to look for; verify with UI tests: after the setup, after the recovery and from *Ajustes*
- [x] 15.5 Say that the password changed even if its dialog was closed, return the focus to the same field of the setup after a cut, ask again whether the setup is needed, and show the title of what is wrong with the server; verify with UI tests of each one
- [x] 15.6 Send a form only once while the server answers, even if someone goes on writing; verify with a UI test
- [x] 15.7 Bring the drawings and the design system up to date: spacing of the card, distance of an error, edge of an outlined button, and thicker glass over the menu; verify that `src/theme.test.ts` checks text on glass, and by looking at each state at 1100 × 720, 720 × 480 and 1366 × 768

## Workflow follow-up

- When archiving, set F2 and F3 to **Built** in docs/design.md §3, and take away the limit on real employee data, which was only until this milestone. The one about backups stays.

# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- **The API trusts every program of this PC.** `api/access.rs` only checks the origin and the host. All routes are in one `Router`, in `api/mod.rs`. CORS already allows the `Authorization` header.
- **The live channel is open to everyone.** `EventBus` sends each event to every subscriber, and the page learns the server's state from `hello`.
- **The page loads its data with `hello`.** `AppData` keeps the health and the terminals for every section, and `serverReload.ts` says when to ask again.
- **The current specs require the application to go on by itself** after the server or the database restarts.
- **The restaurant system has a recovery code, hashing and a wait after wrong attempts**, in `backend/src/secrets.rs` and `backend/src/access.rs`. Its ideas are reused. Its 4-digit PINs and its sessions in memory aren't.
- **The screens are drawn** in the canvas, page *Milestone 2*. Two things weren't, and the user decided them on 2026-12-31: decision 10 has them.

## Goals / Non-Goals

**Goals:**
- An endpoint added later is protected by where it is registered, not by remembering a check.
- A change can't be saved without its record in the history.
- One place decides which events each client may see.
- Nothing here has to be redone for the dedicated server of docs/design.md §10.2.

**Non-Goals:**
- Stopping someone who can open the database or its files. They can already read everything.
- Permissions for each user, or roles that the company defines.
- Protecting the password on its way to the server. It doesn't leave this PC. HTTPS comes with §10.2.

## Decisions

### 1. Layout

```
server/
  migrations/0003_users_and_activity.sql
  src/name.rs                 a name without spaces at its ends, of a terminal, a person or the company
  src/access/                 who is calling, and secrets. No HTTP
    mod.rs
    password.rs               as it was written, and once chosen: 8 to 128 characters. Its Debug prints ***
    recovery_code.rs          creates, reads and groups a code
    hashing.rs                Argon2id, on a blocking thread
    session.rs                opens, finds and ends sessions
    attempts.rs               wrong attempts in a row
    login.rs                  username and password to session
    own_password.rs           changing one's own, and another recovery code
    recovery.rs               recovery code to session
    setup.rs                  company, first admin and code, in one transaction
  src/users/{mod,user,username,error,store,change,passwords}.rs
  src/activity/{mod,entry,store}.rs
  src/installation.rs         the company's name and the code's hash
  src/events/topic.rs         each event with its audience
  src/api/
    code.rs                   every reason to refuse a request, in one table
    guard.rs                  session and role of each request
    sent.rs                   a body that can have a secret, never quoted
    origin.rs                 from where the API can be called, before access.rs
    {setup,session,recovery,users,activity,company}.rs
    events_ws/                the channel, now with a session: client, listener and audience
  tests/server/               setup, login, sessions, attempts, recovery, users, roles, activity,
                              secrets, company, leaks, channel_sessions, api_access, api_admin
src/
  lib/{SessionFeed,useSessionChannel,useIdle,sections,checks,users,activity,ActivityFeed,WholeFeed}.ts
  components/SessionProvider.tsx, useSession.ts, ServerHealth.tsx, UserMenu.tsx, Notice.tsx
  components/access/          setup, login, choose and recover the password, code
  components/users/, components/history/, components/settings/
  components/forms/           Field, PasswordFields, and how every form checks, sends and says what is wrong
  components/ui/dropdown-menu.tsx
  strings/es.ts               the only one that components import
  strings/es/                 its parts: access, users, history, settings
```

`access`, `users` and `activity` have the rules and the queries, and don't know about HTTP, as `terminals` and `punches` already do.

### 2. Tables

```sql
installation ( only_row boolean PRIMARY KEY DEFAULT true CHECK (only_row),
               company_name, recovery_code_hash )
users        ( id, username UNIQUE, name, role, password_hash,
               password_is_temporary, active, created_at )
sessions     ( id, user_id, key_hash bytea UNIQUE, opened_at, expires_at, ended_at )
activity     ( id, happened_at, user_id, action, subject, before jsonb, after jsonb )
```

- **Usernames** are saved in lower case, with a `CHECK` of their characters, so `UNIQUE` is enough. No collation is needed because only `a` to `z` are allowed.
- **`activity`** has triggers like those of `punches`: before `UPDATE` or `DELETE` of a row, and before `TRUNCATE`.
- **Sessions are ended, not deleted**, as everything else. They are around ten small rows a day.
- `subject` is the name that the changed thing had at that moment. `before` and `after` have only the fields that changed.

### 3. Sessions in the database

A session is a random key of 32 bytes. The page gets it once and sends it as `Authorization: Bearer`. The table keeps only its SHA-256, so reading the database or a backup doesn't give a key that works. A slow hash isn't needed: nobody can guess 32 random bytes.

- Each request finds the session and its user in one query: not ended, not over 12 hours, and the user active. The role is never cached, so a change applies at once.
- **Alternative:** in memory, as in the restaurant system. Rejected: restarting the server would log everyone out, against the current specs.
- **Alternative:** a signed token (JWT). Rejected: it can't be ended before it expires, and deactivating a user has to work at once.
- **Alternative:** a cookie. Rejected: the page comes from `tauri://localhost` and the API is at `http://127.0.0.1`, so it would be a third-party cookie, which each system's web view treats differently.

**Without a database the answer is 503, never 401.** The page goes back to the login only with `session_required` or `session.ended`, so an outage doesn't log anyone out.

### 4. Passwords and the code

- **Argon2id with the defaults of the `argon2` crate**, saved as text with its own salt.
- It takes tens of milliseconds and 19 MB on purpose. It runs on a blocking thread, one at a time, and never inside a transaction.
- `argon2` and `blake2` get `opt-level = 3` in development. Without it every test that logs in is slow.
- **A username that doesn't exist is checked against a fixed hash**, so that it takes the same time as one that does.
- `Password` and `RecoveryCode` have their own reading from JSON. serde's error for a wrong type quotes the value, and it would end in the answer.
- **The code:** 12 characters without 0, O, 1, I, L, U and V, close to 60 bits. It is compared in upper case and without dashes or spaces.

### 5. Wrong attempts

A map in memory, from what is being tried (a username, or the recovery code) to how many in a row and until when it waits. The time comes from a monotonic clock, so changing the PC's time doesn't shorten it.

- One lock is held while a password is checked. Without it, many requests at once would try more than 5 before the first is counted.
- The current password asked in *Cambiar contraseña* and for another code counts for that username too. Otherwise an open window would allow trying without limit.
- It remembers 1,000 names at most, and forgets the oldest first, so that inventing names can't fill the memory.
- A restart clears it. Restarting takes about as long as waiting.

### 6. What needs a session

`api/mod.rs` has three groups of routes, each with its own layer:

| Group | Endpoints |
|---|---|
| Open | `GET /api/health`, `GET /api/events`, `GET /api/setup`, `POST /api/setup`, `POST /api/session`, `POST /api/recovery` |
| Any user | `DELETE /api/session`, `PUT /api/session/password`, `GET /api/punches`, `GET /api/terminals` |
| Admin | `POST /api/terminals/{id}/approve` and `/block`, everything of `/api/users`, `GET /api/activity`, `GET` and `PUT /api/company`, `POST /api/recovery-code` |

- The layer leaves a `CurrentUser` in the request. A handler that needs to know who is acting asks for it, and doesn't build without it.
- The first two of *Any user* also work with a temporary password. The rest answer `password_change_required`.
- The check of origin and host stays before all of them.
- **Alternative:** each handler checks the role. Rejected: a forgotten line would expose data, and no test would notice.

### 7. API

| Endpoint | Sends | Gets |
|---|---|---|
| `GET /api/setup` | | `{ needed }` |
| `POST /api/setup` | `companyName`, `name`, `username`, `password` | `{ key, user, recoveryCode }` |
| `POST /api/session` | `username`, `password` | `{ key, user }` |
| `DELETE /api/session` | | 204 |
| `PUT /api/session/password` | `currentPassword`, `newPassword` | `user` |
| `POST /api/recovery` | `code`, `username`, `newPassword` | `{ key, user, recoveryCode }` |
| `GET /api/users` | | every user |
| `POST /api/users` | `name`, `username`, `role`, `password` | the user |
| `PATCH /api/users/{id}` | any of `name`, `username`, `role`, `active` | the user |
| `PUT /api/users/{id}/password` | `password` | the user |
| `GET /api/activity?before=812` | | `{ entries, hasEarlier }`, up to 50 |
| `GET`, `PUT /api/company` | `name` | `{ name }` |
| `POST /api/recovery-code` | `currentPassword` | `{ recoveryCode }` |

- `currentPassword` isn't needed while the password is temporary: the user has just written it.
- A user is `id`, `username`, `name`, `role` (`admin`, `hr`, `read_only`), `active` and `passwordIsTemporary`. The hash never leaves `users/store.rs`.

| New code | Status |
|---|---|
| `invalid_username`, `invalid_password`, `same_password` | 400 |
| `session_required`, `wrong_credentials` | 401 |
| `forbidden_role`, `password_change_required`, `wrong_password`, `wrong_recovery_code` | 403 |
| `username_taken`, `last_admin`, `setup_done`, `not_an_admin` | 409 |
| `too_many_attempts` | 429 |

They, the roles and the names of the actions go in `shared/server-codes.json`, which makes the tests of both sides agree. `invalid_name` is used for terminals, people and the company. Each form has its own text for it.

### 8. A change and its record

`activity::record` takes a connection that is already in a transaction, so it can't be called outside one. Each change opens the transaction, reads the row with `FOR UPDATE`, changes it, records it, and only then commits and publishes.

- `terminals::approve` and `block` get who is acting. Reading first gives the values before.
- If nothing changed, it neither records nor publishes.
- **Last admin, and only one first admin:** the setup and every change to a user take the same lock first, `pg_advisory_xact_lock`, as adding a pending terminal does. Two admins who deactivate each other then go one after the other.
- **Alternative:** triggers that record every change by themselves. Rejected: the database doesn't know who is logged in, and a trigger would also copy password hashes.
- **Alternative:** recording after the change. Rejected: a failure in between leaves a change that nobody made.

### 9. The live channel

A browser can't add a header to a WebSocket. The page sends its key as the first message instead: `{ "type": "session", "key": "…" }`.

- **Alternative:** the key in the address. Rejected: addresses end up in logs.
- **Alternative:** no channel before the login, and asking for the health every few seconds. Rejected: the header needs the server's state at all times, and there would be two ways to know it.

Each event has an audience, which isn't sent:

| Audience | Events |
|---|---|
| Everyone | `database.changed` |
| Any user with a session | `punches.added`, `terminal.changed` |
| Admins | `users.changed` |
| One user | A notice to look at their session again. The client gets `session.changed` or `session.ended` |

- The notice to one user is published after a change to them. Their channels read the session again from the database, so there is one rule for every reason to end it.
- **A client that fell behind reads its session again** before anything else, because the notice may be among what it missed.
- If the session can't be read because the database is stopped, the channel sends nothing that needs one. It keeps the key, and starts the session by itself when the database returns.
- The 12 hours are a timer of each channel.
- A message of a client has at most 4 KB. Nothing longer is expected.

### 10. Page

```
ConnectionProvider        the only connection. Now also adds the key to each request
  ServerHealth            the health, moved up from AppData
    SessionProvider       what to show
      setup | login | choose password | recovery code
      AppData             only with a session: terminals
        Window
```

- **`AppData` exists only while there is a session.** When it ends, everything loaded goes with it, so the next user can't see a moment of the previous one.
- **The key is only in the memory of `SessionFeed`.** Reloading the page asks for the login. Nothing goes to `localStorage` or to Tauri.
- **Data is loaded when its part of the page opens, and again with `session.started`, not with `hello`.** The session can start in the channel before the application is on screen, for example while the recovery code is. The rest of `serverReload.ts` stays.
- **The recovery code is kept apart from the session**, so it stays on screen even if the session ends. The same full screen is used after the setup, the recovery and *Crear otro código*, and in the last case *Ya lo anoté* returns to *Ajustes*. After the last two it says that it replaces another. After a setup that follows losing every admin it doesn't, because the server doesn't tell the page: the guide does.
- **Before the first answer of the server** the page can't know whether to show the setup or the login. It shows a card with only the warning of *Estado del sistema*. If only that question fails, the card asks it again every 5 seconds.
- **Going back to the section** after 15 minutes: `SessionFeed` remembers who it was and where. Someone else gets *Marcaciones*.
- **`useIdle`** compares the time of the last click, key or scroll with now, every 10 seconds and before counting a new one. Counting first would let the click that wakes the PC keep the session.
- **Forms** share `Field`, `PasswordFields` and the way `ApproveDialog` already treats errors: those of a field below it, and the rest above the buttons. Each time that one is sent with something wrong, the focus goes to the first field with an error.
- **The wait of 30 seconds is in `useSave`**, so every form that can be told to wait does it in the same way. The one of the login, and what was written in it, are kept by `LoginScreen`, so that they survive a visit to the recovery.
- **Closing a dialog doesn't stop what was sent.** *Cancelar* stays enabled while it saves, because a request has no time limit and nobody should be trapped. In *Cambiar contraseña* the notice appears even if the dialog was closed, since nothing else on screen would show it. In the rest, the list does.
- **Three roles are chosen with radio buttons**, each with a line that says what it allows. A list would hide those lines.

### 11. Tests

- `ApiPort::open` creates an admin and sends their key, so the tests that exist stay as they are. `ApiPort::as_role` gives one of each role, and `without_session` one that has none.
- One test goes through every endpoint of decision 6 with no session, with a temporary password and with each role.
- `openConnectedApp` logs in as an admin through the login screen. `FakeSocket` learns to receive messages from the page.

### 12. When everything is lost

`docs/lost-password.md` explains it for whoever looks after the PC. With the recovery code, it is the screen. Without it, someone with access to PostgreSQL deactivates the admins with one statement, and the setup appears again. That change isn't in the history, because it isn't made by the application, and the guide says so.

## Risks / Trade-offs

- **[The first person to open the application becomes the admin]** → only from this PC, and only while there is none. The installation guide of milestone 6 does the setup right after installing.
- **[*Marcaciones* can't stay on a screen without use]** → decided by the user. If the company wants a screen for that, it would be a session with its own role, in another change.
- **[Another program of this PC could read the key from the page's memory]** → accepted. A program that can do that can also read the keyboard.
- **[Someone can make a user wait on purpose, by writing wrong passwords for them]** → 30 seconds each time, and it needs to be at this PC. To be looked at again with §10.2.
- **[An admin gives a weak temporary password]** → it only works until the user chooses theirs.
- **[Every request asks the database for the session]** → one query by a unique index. There are a few requests a minute.
- **[Whoever can change the database can also remove the triggers of the history]** → accepted, as with the punches. They protect from mistakes in the application, not from who administers the database.
- **[Between groups 5 and 10 of the tasks the application doesn't work with the server]** → the tests of each side still pass. Nobody uses it yet.

## Migration Plan

Migration `0003` only adds tables. The terminals and punches of a development database stay, and the application asks for the setup the first time. A server from before this change refuses the new database and says that it is newer, as already specified. To go back in development, run `npm run db:delete`.

## Open Questions

None. How each screen looks is decided in the canvas.

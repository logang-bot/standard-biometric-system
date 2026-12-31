# Proposal

## Why

Today any program on this PC can read every punch and approve or block a terminal, and nothing says who did it. This change adds login, roles and a history of changes. It comes now because docs/design.md §3 allows no real employee data before it, and milestone 3 starts with employees.

It implements features **F2, Users and roles**, and **F3, Activity history**, which are milestone 2 of docs/design.md:
- §4: the three roles, username and password, the recovery code, and the last active admin.
- §5: the user and the activity record.
- §6.1: first-time setup, except the backup folder.
- §10.2: login with an account of one's own, which moving to a dedicated server needs.
- §13 proposal 2, `users-and-access`.

## What Changes

- **First-time setup**: while there is no active admin, the application asks for the company's name and the first admin, and then shows a recovery code once.
- **Login** with username and password each time the application opens, and again after 15 minutes without use.
- **Three roles**: admin, HR and read-only. The server checks them in every request.
- **Temporary passwords**: an admin gives one to a new user or to one who forgot theirs, and the user has to choose their own at the next login.
- **Recovery code**: resets the password of an admin when no other admin can.
- **Three new sections, only for admins**: *Usuarios*, *Historial* and *Ajustes*.
- **Activity history**: who changed what, when, and the values before and after. It can't be altered, like the punches.
- **BREAKING**: the API needs a session. Only the application uses it, and both are updated together. The terminals' port doesn't change.

### What each role can do

HR and read-only can do the same until milestone 3 brings employees.

| | Admin | HR | Read-only |
|---|:-:|:-:|:-:|
| See *Marcaciones*, *Terminales* and *Estado del sistema* | ✓ | ✓ | ✓ |
| Change their own password | ✓ | ✓ | ✓ |
| Approve and block terminals, and see how many are pending | ✓ | | |
| *Usuarios*, *Historial* and *Ajustes* | ✓ | | |

### Screens

They are designed in the project in Claude, canvas [Asistencia screens](https://claude.ai/artifact/CsFEZ1Xa13eBkF5vBZVETb), page **Milestone 2**. It has a section for each screen and a note for each state, with these same names. The user drew all of them on 2026-12-31.

| Screen | On screen | States |
|---|---|---|
| **First-time setup** | *Configuración inicial* | normal, field errors, could not save, no database |
| **Recovery code** | *Código de recuperación* | normal, replaces another |
| **Login** | *Iniciar sesión* | normal, wrong username or password, wait 30 seconds, closed by inactivity, session ended, no server or database |
| **Choose password** | *Elige tu contraseña* | normal, field errors, could not save |
| **Forgot password** | *Olvidé mi contraseña* | normal, wrong code, not an active admin, wait 30 seconds, field errors |
| **Header** | | user, menu open |
| **Change password** (dialog) | *Cambiar contraseña* | normal, field errors, could not save |
| **Navigation** | | admin, HR and read-only, smallest window |
| **Users** | *Usuarios* | list, loading, could not load |
| **New user** (dialog) | *Nuevo usuario* | normal, field errors, username taken, could not save |
| **Edit user** (dialog) | *Editar usuario* | normal, field errors, username taken, last admin, could not save |
| **New password** (dialog) | *Nueva contraseña temporal* | normal, field errors, could not save |
| **Deactivate user** (dialog) | *Desactivar usuario* | normal, last admin, could not save |
| **History** | *Historial* | list, earlier changes, loading, could not load |
| **Settings** | *Ajustes* | normal, saved, field errors, could not save, generate code |
| **Terminals and Punches, without admin** | *Terminales*, *Marcaciones* | list without actions, waiting for an admin's approval |

### Additions to docs/design.md

The first three were decided by the user on 2026-12-31. The rest are *(Builder call)*.

1. **A session doesn't outlive the window**, and it closes after 15 minutes without use. *Marcaciones* can therefore no longer be left on screen all day without anyone touching it.
2. **Temporary passwords.** The admin never knows the password a user ends up with, so the history can be trusted.
3. **Only admins see the history.** §4 didn't say.
4. **The company's name is asked before the recovery code**, in the same form as the first admin. §6.1 has it after. This way everything is saved at once, and the setup can't be left half done.
5. **The section *Ajustes***, with the company's name and the button to generate another recovery code. The rules of milestone 4 and the backups of milestone 6 go there later.
6. **The history can't be altered**, and the database enforces it. Logins aren't in it, because they change nothing. They are in the server's log.
7. **Any session ends after 12 hours**, even in use, and after 5 wrong passwords in a row that username waits 30 seconds.

### Out of scope

- Searching, filtering or exporting the history.
- Choosing how many minutes close the session.
- A second step to log in, and sending passwords by email.
- Linking a user to an employee (docs/design.md §4: users aren't employees).
- HTTPS and access from other PCs. The API still answers only this PC (docs/design.md §10.2).
- The backup folder of the setup (`install-and-backups`).

### Open questions this depends on

None of docs/design.md §12 has to be answered first.

## Capabilities

### New Capabilities

- `access-control`: who is using the application and what they may do: login, sessions, roles, passwords and the recovery code.
- `first-time-setup`: what happens while there is no active admin.
- `users`: the people who can log in: creating, editing, deactivating and giving them a temporary password.
- `activity-history`: who changed what and when, and showing it.
- `company-settings`: the section *Ajustes* and the company's name.

### Modified Capabilities

- `server-api`: the health endpoint is one of the few that need no session.
- `live-events`: the channel says who is listening, and sends each event only to who may see it.
- `desktop-shell`: the sections depend on the role, and the server's state is also shown before the login.
- `terminals`: only an admin approves, blocks and sees how many are pending.
- `punches`: what is said to someone who can't approve a terminal, and midnight now needs someone using the application.
- `localization`: the one strings file can be made of parts, because the texts of this change don't fit in one of 250 lines.

## Impact

- **Database:** migration `0003`, with four new tables. Nothing existing changes, and terminals and punches are kept.
- **Server:** new modules for access, users and activity, their endpoints, and a check of session and role before each request. Approving and blocking a terminal now record who did it.
- **UI:** what is shown before the window, three sections, six dialogs, and a menu for the user in the header.
- **New dependencies:** `argon2`, `getrandom` and `sha2` in the server, and the dropdown menu of shadcn/ui, which uses Radix.
- **Tests:** the helpers of both sides log in as an admin first.
- **Documents:** `docs/lost-password.md`, for when both the password and the recovery code are lost.
- **User data:** names and usernames of the people who log in. Passwords are kept only as a slow hash.

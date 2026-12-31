# Proposal

## Why

The system is only useful once the punches of the terminal reach it. This change receives them, saves each one once and shows it immediately, so that everything after it (employees, hours, reports) has real data to start from. It comes now because the foundation is built and this is the part with the most unknowns: what we know of the ZKTeco protocol comes from two open-source servers, not from ZKTeco.

It implements feature **F1, Live punches**, which is milestone 1 of docs/design.md:
- §5: the terminal and the punch.
- §6.2 and §6.3: connecting a terminal and receiving a punch.
- §8: the connection with the terminal.
- §9.1 to §9.4: no fingerprints or faces, punches that can't be altered, only approved terminals, and a port that serves nothing else.
- §13 proposal 1, `live-punches`.

It also brings the basic approval of a terminal, which F1 needs. F5 completes it in milestone 3, so F5 stays *Planned*.

## What Changes

- A **second port, `8081`**, open to the local network, that speaks the terminal's protocol and answers only `/iclock/*`.
- **Terminals**: a new one appears as *Pendiente*, and someone approves it with a name or blocks it. The app shows whether each one is connected.
- **Punches**: saved once even if they arrive twice, and never changed or deleted. The database itself refuses it.
- **Two sections in the app**, *Marcaciones* and *Terminales*, and a navigation to reach them. *Estado del sistema* becomes a section too, and is no longer the first thing the app shows.
- **Date and time formats** in Bolivian Spanish.
- A **terminal simulator** for development, because there is no real terminal yet.

### Screens

They are designed in the project in Claude, canvas [Asistencia screens](https://claude.ai/artifact/CsFEZ1Xa13eBkF5vBZVETb), page **Milestone 1**. It has a section for each screen and a note for each state, with these same names. The user draws them after this proposal.

| Screen | On screen | States | Drawn |
|---|---|---|---|
| **Navigation** | | normal, one pending, smallest window | Both options, in the page *Layout* |
| **Punches** | *Marcaciones* | normal, earlier days, terminal disconnected, none today, no terminal yet, waiting for approval, loading, could not load, out of date | Only normal |
| **Terminals** | *Terminales* | list (pending, approved and connected, approved and disconnected, blocked), empty, loading, could not load | No |
| **Approve terminal** (dialog) | *Aprobar terminal* | normal, name missing, name already used, could not save | No |
| **Block terminal** (dialog) | *Bloquear terminal* | normal, could not save | No |
| **System status** | *Estado del sistema* | everything works, database problem, server stopped | No, but it is already built. Only its place in the navigation changes |

Whether the navigation is a side menu or a top bar is decided there. This change only says that it exists.

### Additions to docs/design.md

1. **A terminal that isn't approved is refused from its first message**, before it gets its options. It then has no reason to start sending punches that would be refused.
2. **The terminal is asked only for punches**, never for fingerprints, faces or photos. If it sends them anyway, they are discarded, as §9.1 says.
3. **A line that can't be read doesn't stop the others.** It is kept apart, so that nothing is lost and the terminal doesn't send the same upload forever.
4. **At most 20 terminals can be waiting for approval.** Any device on the network can present itself, and this keeps one from filling the list.

### Out of scope

- Login and roles (`users-and-access`). Until then, anyone at this PC can approve or block a terminal, and **no real employee data goes in**.
- Employee names and *Sin asignar* (`employees-and-terminals`). A punch shows its number.
- The Ministry authorisation, renaming an approved terminal, setting its clock, and asking it to send a range of dates again (`employees-and-terminals`, with the real terminal).
- A screen for the lines that could not be read. They are in the database and counted in the server's log.
- Looking for a punch by date or by employee. The list goes back one day at a time.
- Opening port `8081` in the firewall, and running the server as a service (`install-and-backups`).
- HTTPS for the terminal. §8 lists it as something to test.

### Open questions this depends on

None of docs/design.md §12.1 has to be answered first. Those of §12.2, for the terminal's seller, are still open. They don't block this change, but **nothing here is proven with a real terminal**: that happens before milestone 3, with the list in §8.

## Capabilities

### New Capabilities

- `terminal-connection`: how a ZKTeco terminal talks to the server: its port, its messages, when it gets its OK, and what is discarded.
- `terminals`: the terminals the company knows: approving, naming and blocking them, and whether each one is connected.
- `punches`: saving every punch once, keeping it unaltered, and showing it live.

### Modified Capabilities

- `server-api`: the settings file also has the address of the terminals' port.
- `live-events`: two new events, for new punches and for a change in a terminal.
- `desktop-shell`: the window has sections. The system's status is one of them, and the state of the server is visible in all.
- `localization`: how dates and times are written.
- `development-setup`: the terminal simulator.

## Impact

- **Database:** migration `0002`, with the first tables. Nothing existing changes.
- **Server:** new modules for the receiver, the terminals and the punches, two groups of API endpoints, and a second listener.
- **Settings:** `server.toml` needs a new `[terminals]` section. `npm run db:start` adds it to a development file that doesn't have it. No installation exists yet.
- **UI:** navigation, two screens and two dialogs, and the first requests that change something.
- **New folder:** `simulator/`, a Node program without dependencies.
- **New dependencies:** `chrono` in the server, through `sqlx`, and the dialog of shadcn/ui, which uses Radix.
- **Network:** port `8081` accepts connections from other devices on the local network. The API stays on this PC.
- **User data:** punches have employee numbers and times. In this milestone they are invented.

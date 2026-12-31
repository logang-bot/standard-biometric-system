# live-events Specification

## Purpose

The channel through which the server tells every open application that something changed, so screens update by themselves and none keeps showing old data after missing a message.

## Requirements

### Requirement: Event channel
The server SHALL offer a live channel at `/api/events`, which can be opened without a session and under the same rules about origins as the rest of the API. The first message SHALL be `hello`, with the server's version and the database's state.

#### Scenario: Connecting
- **WHEN** the application opens the channel
- **THEN** the first message it receives is `hello`, with the server's version and the database's state

#### Scenario: Another web page
- **WHEN** a web page from an origin that isn't allowed opens the channel
- **THEN** the connection is refused and it receives nothing

### Requirement: Message format
Every message SHALL be a JSON object with `seq`, `type` and `data`. `seq` SHALL grow by one with each event while the server runs. A client that isn't sent every event sees gaps in it.

#### Scenario: Two events
- **WHEN** the server publishes two events, one after the other
- **THEN** a connected client that may see both receives them in that order, and the second `seq` is one more than the first

### Requirement: Sent to every client
Each event SHALL reach every client connected at that moment that may see it. Without a session, or while its password is temporary, a client SHALL receive only `hello`, `database.changed`, `resync` and what is about its own session. A client that connects later SHALL NOT receive earlier events.

#### Scenario: Several clients
- **GIVEN** two clients are connected, each one with a session
- **WHEN** the server publishes an event that both may see
- **THEN** both receive it

#### Scenario: Late client
- **WHEN** a client connects after an event was published
- **THEN** its first message is `hello`, and it doesn't receive that event

#### Scenario: No session
- **GIVEN** a client is connected without a session
- **WHEN** a terminal sends a punch and then the database stops
- **THEN** it receives `database.changed`, and nothing about the punch or the terminal

### Requirement: Database state changes
The server SHALL publish `database.changed` with the new state each time the database's state changes.

#### Scenario: Database stops
- **GIVEN** a client is connected to the channel
- **WHEN** the server notices that the database stopped
- **THEN** the client receives `database.changed` with the state `unavailable`

### Requirement: Missed events
A client that falls behind SHALL receive `resync` in place of the events it missed. After a `resync`, and after every reconnection, the application SHALL load what it shows again.

#### Scenario: Slow client
- **GIVEN** a client stopped reading while more events were published than the server keeps for it
- **WHEN** it reads again
- **THEN** it receives `resync`, followed only by later events

#### Scenario: After a reconnection
- **WHEN** the application reconnects to the channel
- **THEN** it loads the system's status again from the API

### Requirement: Automatic reconnection
When the channel closes, the application SHALL try to connect again for as long as it is open, waiting longer after each failure up to 10 seconds.

#### Scenario: Server restarts
- **GIVEN** the application is connected
- **WHEN** the server stops and starts again
- **THEN** the application reconnects without the user doing anything

#### Scenario: Several failures in a row
- **WHEN** several attempts fail one after the other
- **THEN** the wait between them grows and is never longer than 10 seconds

### Requirement: New punches
The server SHALL publish `punches.added` once for each upload that saved at least one new punch, after saving it, to every client with a session. Its data SHALL be the days that have new punches, without employee numbers.

#### Scenario: New punch
- **GIVEN** a client is connected to the channel with a session
- **WHEN** an upload with one new punch of 28 December 2026 is saved
- **THEN** the client receives one `punches.added` with the day `2026-12-28`

#### Scenario: Only repeated punches
- **WHEN** every punch of an upload had already been saved
- **THEN** no `punches.added` is published

#### Scenario: Large upload
- **WHEN** an upload saves 2,000 new punches of 40 days
- **THEN** one `punches.added` is published, with the 40 days

### Requirement: Terminal changes
The server SHALL publish `terminal.changed`, with the terminal as the API gives it, to every client with a session when one appears, is approved or blocked, contacts the server, or becomes disconnected.

#### Scenario: New terminal
- **GIVEN** a client is connected to the channel with a session
- **WHEN** an unknown terminal contacts the server
- **THEN** the client receives `terminal.changed` with its serial number and the state `pending`

#### Scenario: Becomes disconnected
- **GIVEN** an approved terminal is connected
- **WHEN** 5 minutes pass without a message from it
- **THEN** within 30 seconds the clients with a session receive one `terminal.changed` that says it is disconnected

### Requirement: Session in the channel
A client SHALL say which session it has by sending its key as a message. The server SHALL answer `session.started`, with the user's name, username, role and whether their password is temporary, or `session.ended` if the key isn't of an open session. The key SHALL NOT be part of the channel's address.

#### Scenario: Logged in
- **GIVEN** a client is connected to the channel without a session
- **WHEN** it sends the key of an open session
- **THEN** it receives `session.started` with that user, and from then on the events that they may see

#### Scenario: Key that isn't valid
- **WHEN** a client sends a key of a session that has ended, or that never existed
- **THEN** it receives `session.ended`, and keeps receiving only what needs no session

#### Scenario: Server restarts
- **GIVEN** a user has the application open
- **WHEN** the server stops and starts again
- **THEN** the application reconnects, sends its key again, and loads what it shows after `session.started`

#### Scenario: Database unavailable
- **WHEN** a client sends its key while the database is stopped
- **THEN** it doesn't receive `session.ended`, and its session starts in the channel once the database returns

### Requirement: Changes in the client's own session
When the session of a client ends, whatever the reason, the server SHALL send it `session.ended` and stop sending it what needs a session. When its user's name, username or role changes, or they choose their own password, it SHALL send `session.changed` with the user as they are now.

#### Scenario: Deactivated
- **GIVEN** a client is connected with a session
- **WHEN** an admin deactivates that user, and then a punch is saved
- **THEN** the client receives `session.ended` and doesn't receive that `punches.added`

#### Scenario: Role changed
- **WHEN** the role of a user changes from admin to HR
- **THEN** their clients receive `session.changed` with the new role, and no more events for admins

#### Scenario: Fell behind meanwhile
- **GIVEN** a client stopped reading for so long that it missed the end of its session
- **WHEN** it reads again
- **THEN** it receives `session.ended`, and nothing that needs a session after it

#### Scenario: Twelve hours
- **WHEN** the longest time of a session passes while its client is connected
- **THEN** the client receives `session.ended` without having to ask for anything

### Requirement: Changes to users
The server SHALL publish `users.changed`, without data, to the clients of admins when a user is created or changes.

#### Scenario: New user
- **GIVEN** an admin and a user of HR are connected
- **WHEN** a user is created
- **THEN** the admin's client receives `users.changed`, and the other one receives nothing

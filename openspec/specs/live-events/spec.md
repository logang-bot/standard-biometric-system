# live-events Specification

## Purpose

The channel through which the server tells every open application that something changed, so screens update by themselves and none keeps showing old data after missing a message.

## Requirements

### Requirement: Event channel
The server SHALL offer a live channel at `/api/events`, under the same access rules as the rest of the API. The first message SHALL be `hello`, with the server's version and the database's state.

#### Scenario: Connecting
- **WHEN** the application opens the channel
- **THEN** the first message it receives is `hello`, with the server's version and the database's state

#### Scenario: Another web page
- **WHEN** a web page from an origin that isn't allowed opens the channel
- **THEN** the connection is refused and it receives nothing

### Requirement: Message format
Every message SHALL be a JSON object with `seq`, `type` and `data`. `seq` SHALL grow by one with each event while the server runs.

#### Scenario: Two events
- **WHEN** the server publishes two events, one after the other
- **THEN** a connected client receives both in that order, and the second `seq` is one more than the first

### Requirement: Sent to every client
Each event SHALL reach every client connected at that moment. A client that connects later SHALL NOT receive earlier events.

#### Scenario: Several clients
- **GIVEN** two clients are connected
- **WHEN** the server publishes an event
- **THEN** both receive it

#### Scenario: Late client
- **WHEN** a client connects after an event was published
- **THEN** its first message is `hello`, and it doesn't receive that event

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
The server SHALL publish `punches.added` once for each upload that saved at least one new punch, after saving it. Its data SHALL be the days that have new punches, without employee numbers.

#### Scenario: New punch
- **GIVEN** a client is connected to the channel
- **WHEN** an upload with one new punch of 28 December 2026 is saved
- **THEN** the client receives one `punches.added` with the day `2026-12-28`

#### Scenario: Only repeated punches
- **WHEN** every punch of an upload had already been saved
- **THEN** no `punches.added` is published

#### Scenario: Large upload
- **WHEN** an upload saves 2,000 new punches of 40 days
- **THEN** one `punches.added` is published, with the 40 days

### Requirement: Terminal changes
The server SHALL publish `terminal.changed`, with the terminal as the API gives it, when one appears, is approved or blocked, contacts the server, or becomes disconnected.

#### Scenario: New terminal
- **GIVEN** a client is connected to the channel
- **WHEN** an unknown terminal contacts the server
- **THEN** the client receives `terminal.changed` with its serial number and the state `pending`

#### Scenario: Becomes disconnected
- **GIVEN** an approved terminal is connected
- **WHEN** 5 minutes pass without a message from it
- **THEN** within 30 seconds the clients receive one `terminal.changed` that says it is disconnected

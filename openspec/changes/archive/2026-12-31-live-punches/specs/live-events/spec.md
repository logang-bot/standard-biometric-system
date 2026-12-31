# Spec Delta

## ADDED Requirements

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

# terminal-connection Specification

## Purpose

How a ZKTeco terminal and the server talk to each other, so that every punch made on an approved terminal is saved and nothing else gets in or out. It follows two open-source servers and is not verified with a real terminal yet.

## Requirements

### Requirement: Separate port for terminals
The server SHALL listen for terminals on a port of its own, which other devices on the local network can reach. That port SHALL answer only the terminal's paths, under `/iclock/`, with and without `.aspx`. Its answers SHALL be plain text and SHALL NOT have data of punches, employees or other terminals.

#### Scenario: Terminal on the network
- **GIVEN** the settings have the terminals' address `0.0.0.0:8081`
- **WHEN** a terminal on the local network calls `/iclock/cdata`
- **THEN** the server answers it

#### Scenario: Path with .aspx
- **WHEN** a terminal calls `/iclock/cdata.aspx`
- **THEN** the answer is the same as for `/iclock/cdata`

#### Scenario: The API on the terminals' port
- **WHEN** a device calls `/api/punches` on the terminals' port
- **THEN** the answer is 404, with no data

#### Scenario: The terminal's paths on the API's port
- **WHEN** a program calls `/iclock/cdata` on the API's port
- **THEN** the answer is 404

### Requirement: Works without the application
The server SHALL receive punches whether or not the desktop application is open.

#### Scenario: Application closed
- **GIVEN** the application is closed and an approved terminal is connected
- **WHEN** the terminal sends a punch
- **THEN** it is saved, and it is in the list when the application opens

### Requirement: Identified by serial number
Every message SHALL be identified by the terminal's serial number. A message without one, or with one that isn't 1 to 32 letters, digits, hyphens or underscores, SHALL be refused with status 400 and SHALL NOT create a terminal.

#### Scenario: No serial number
- **WHEN** a device calls `/iclock/cdata` without `SN`
- **THEN** the answer is 400, and the list of terminals doesn't change

#### Scenario: Serial number that isn't valid
- **WHEN** a device sends a serial number with spaces or markup
- **THEN** the answer is 400, and the list of terminals doesn't change

### Requirement: Only approved terminals
A terminal that is pending or blocked SHALL be refused with status 403 in every message, including the first one, and nothing it sends SHALL be saved as a punch.

#### Scenario: Pending terminal introduces itself
- **GIVEN** a terminal is pending
- **WHEN** it asks for its options
- **THEN** the answer is 403 and has no options

#### Scenario: Blocked terminal sends punches
- **GIVEN** a terminal is blocked
- **WHEN** it sends two punches
- **THEN** the answer is 403 and neither is saved

#### Scenario: Approved while it keeps trying
- **GIVEN** a pending terminal has been refused
- **WHEN** it is approved and contacts the server again
- **THEN** it gets its options, and the punches it sends are saved

### Requirement: Options for the terminal
When an approved terminal introduces itself, the server SHALL answer with its options. They SHALL ask it to send each punch as it happens, and SHALL ask only for punches: not for fingerprints, faces, photos or users.

#### Scenario: Approved terminal introduces itself
- **GIVEN** a terminal is approved
- **WHEN** it calls `GET /iclock/cdata` with its serial number
- **THEN** the answer is 200 and starts with `GET OPTION FROM:` and that serial number, and attendance is the only kind of data it asks for

### Requirement: OK only after saving
The server SHALL answer `OK` to an upload of punches only after all of it is saved. If it can't be saved, the answer SHALL be an error and none of that upload SHALL be saved, so that the terminal can send it again whole.

#### Scenario: Upload saved
- **WHEN** an approved terminal sends an upload with three punches
- **THEN** the three are saved, and then the answer is 200 with `OK: 3`

#### Scenario: Database not available
- **GIVEN** the database is stopped
- **WHEN** an approved terminal sends a punch
- **THEN** the answer is 503 without `OK`, and nothing is saved

#### Scenario: Failure in the middle
- **WHEN** saving an upload of ten punches fails after the first ones
- **THEN** the answer is an error and none of the ten is saved

#### Scenario: Sent again after an outage
- **GIVEN** a terminal got an error because the database was stopped
- **WHEN** the database returns and the terminal sends the same upload again
- **THEN** its punches are saved, each one once

### Requirement: Lines that can't be read
A line of an upload that isn't a valid punch SHALL NOT stop the others from being saved, and SHALL be counted in the `OK`. The line SHALL be kept apart with its terminal and the time it arrived. One of over 200 characters SHALL be discarded instead, because it isn't a punch.

#### Scenario: One damaged line
- **WHEN** a terminal sends three lines and the second has the date `2026-13-45`
- **THEN** the first and the third are saved as punches, the second is kept apart, and the answer is `OK: 3`

#### Scenario: Line that is too long
- **WHEN** a line of the upload has 2,000 characters
- **THEN** it isn't stored anywhere, and the log says that one line was discarded, without its content

### Requirement: No biometric data
The server SHALL discard anything a terminal sends that isn't a punch, SHALL answer `OK` so that it isn't sent again, and SHALL NOT store its content or write it to a log.

#### Scenario: Fingerprint received
- **WHEN** an approved terminal sends a message with fingerprints
- **THEN** the answer is `OK`, and neither the database nor the log has its content

#### Scenario: Terminal's own log
- **WHEN** an approved terminal sends its `OPERLOG`
- **THEN** the answer is `OK`, and its content isn't stored

### Requirement: Personal data stays out of the log
The server SHALL NOT write employee numbers or the times of the punches to its log. For each upload it SHALL write the terminal's serial number and how many lines were new, repeated and not readable.

#### Scenario: Upload with a repeated punch
- **WHEN** a terminal sends two punches and one had already been saved
- **THEN** the log says one new and one repeated for that terminal, with no employee number and no time of a punch

### Requirement: Requests without a command
The server SHALL answer `OK` when an approved terminal asks for commands, reports the result of one, or only says that it is still there. In this version it SHALL NOT send any command.

#### Scenario: Asking for commands
- **WHEN** an approved terminal calls `/iclock/getrequest`
- **THEN** the answer is 200 with `OK`

### Requirement: Limited uploads
The server SHALL refuse an upload of punches larger than 5 MB with status 413, and SHALL give up on a message that takes over 30 seconds to arrive.

#### Scenario: Upload that is too large
- **WHEN** a device sends an upload of punches of 6 MB
- **THEN** the answer is 413, nothing is saved, and the server keeps answering other terminals

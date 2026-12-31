# Spec Delta

## ADDED Requirements

### Requirement: Terminal simulator
One command SHALL start a program that behaves like a ZKTeco terminal: it introduces itself, waits to be approved, and then sends invented punches. It SHALL work the same on Windows and Linux, and SHALL be usable with several copies at once, each with its own serial number.

#### Scenario: From new to sending
- **GIVEN** the server is running and doesn't know the simulator
- **WHEN** the developer starts it and approves it in the application
- **THEN** it was *Pendiente* before the approval, and its punches appear in *Marcaciones* afterwards

#### Scenario: Server stopped
- **GIVEN** the simulator is sending punches
- **WHEN** the server stops for a while and returns
- **THEN** the simulator keeps the punches of that time and sends them when it can, and each one is in the list once

#### Scenario: Stopping it
- **WHEN** the developer stops the simulator
- **THEN** after 5 minutes the application shows that terminal as disconnected

### Requirement: Simulated situations
The simulator SHALL be able to send punches of earlier days, and to send every upload twice, so that both cases can be seen without a real terminal.

#### Scenario: Earlier days
- **WHEN** the developer starts it asking for 3 earlier days
- **THEN** it sends punches of those 3 days before the ones of today

#### Scenario: Repeated uploads
- **WHEN** the developer starts it asking for repeated uploads
- **THEN** it sends each upload twice, and the application shows each punch once

### Requirement: Terminals' port in development
The development settings SHALL have a terminals' address that only this PC can reach. A settings file from before this change SHALL get it without losing what it already has.

#### Scenario: Existing settings
- **GIVEN** a development settings file without the terminals' address
- **WHEN** the developer runs the start command of the database
- **THEN** the address is added, and the rest of the file stays the same

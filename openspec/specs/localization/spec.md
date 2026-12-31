# localization Specification

## Purpose

How the application speaks to its users: everything in Bolivian Spanish, kept in one place where it can be reviewed.

## Requirements

### Requirement: Spanish text in one file
Every text shown to users SHALL be in Spanish and SHALL come from one strings file, the only one that components use. That file MAY join parts, one for each area of the application. The project's checks SHALL fail when a component contains its own visible text.

#### Scenario: Status screen
- **WHEN** the status screen is shown
- **THEN** all its words come from the strings file

#### Scenario: Text of an area with its own part
- **WHEN** the login is shown
- **THEN** all its words come from the strings file, although they are written in the part for the access

#### Scenario: Text written in a component
- **WHEN** a developer writes visible text directly in a component
- **THEN** the checks fail and name the file

#### Scenario: Language of the window
- **WHEN** the window loads
- **THEN** its language is declared as `es-BO`

### Requirement: Error texts
The application SHALL choose the text of an error from its code, and SHALL NOT show the server's own message. A code without a text SHALL show a general Spanish message.

#### Scenario: Known code
- **WHEN** the server answers with the code `database_unavailable`
- **THEN** the application shows the Spanish text for that code

#### Scenario: Unknown code
- **WHEN** the server answers with a code that the application doesn't know
- **THEN** it shows the general Spanish message

### Requirement: Dates and times
Times SHALL have 24 hours and two digits. Dates SHALL be written out in Spanish, with the year only when it isn't the current one. Both SHALL be the ones of Bolivia, whatever the time zone of the PC.

#### Scenario: Time of a punch
- **WHEN** a punch made at `08:05:42` is shown
- **THEN** its time is *08:05*

#### Scenario: Date of this year
- **GIVEN** the current year is 2026
- **WHEN** the day `2026-12-28` is shown
- **THEN** it is written *lunes 28 de diciembre*

#### Scenario: Date of another year
- **GIVEN** the current year is 2027
- **WHEN** the day `2026-12-28` is shown
- **THEN** it is written *lunes 28 de diciembre de 2026*

#### Scenario: PC in another time zone
- **GIVEN** the PC's time zone is UTC
- **WHEN** a punch made at `21:30` in Bolivia is shown
- **THEN** its time is *21:30* and its day doesn't change

### Requirement: Time since something happened
A recent moment SHALL be shown as the time since it, such as *hace 12 s* or *hace 4 min*, and SHALL stay correct while it is on screen. When a terminal is disconnected, the moment SHALL be shown as a time, with the date if it wasn't today.

#### Scenario: Last contact
- **GIVEN** a terminal contacted the server 12 seconds ago
- **WHEN** another minute passes with no contact
- **THEN** what was *hace 12 s* is now *hace 1 min*

#### Scenario: Disconnected today
- **WHEN** a terminal has been disconnected since `14:05` of today
- **THEN** it says *Sin conexión desde las 14:05*

#### Scenario: Disconnected on another day
- **GIVEN** today is Monday 28 December
- **WHEN** a terminal has been disconnected since Sunday at `18:40`
- **THEN** it says *Sin conexión desde el domingo 27 de diciembre a las 18:40*

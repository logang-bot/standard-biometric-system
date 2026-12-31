# activity-history Specification

## Purpose

The record of who changed what and when, with the values before and after, so that any change can be explained later and nobody can hide one.

## Requirements

### Requirement: What is recorded
Each of these changes SHALL be recorded with who made it, when, on what, and the values before and after: the setup; creating, editing, deactivating and reactivating a user; a temporary, changed or recovered password; another recovery code; approving and blocking a terminal; and the company's name.

#### Scenario: Terminal approved
- **WHEN** *Ana* approves the terminal `CQZ7224560183` as *Entrada principal*
- **THEN** the history says that *Ana* approved it, at what time, that it was *Pendiente* and is now *Aprobado*, and its new name

#### Scenario: Role changed
- **WHEN** an admin changes a user from HR to read-only
- **THEN** the history has both roles, before and after, and nothing about what didn't change

#### Scenario: Recovery code used
- **WHEN** an admin recovers their password with the code
- **THEN** the history says that their password was recovered with the code, and when

#### Scenario: Nobody did it
- **WHEN** a new terminal contacts the server and becomes pending
- **THEN** nothing is recorded, because no user did it

### Requirement: Saved with the change
A change and its record SHALL be saved together. If one of them can't be saved, neither SHALL be.

#### Scenario: The record fails
- **WHEN** a terminal is approved and its record can't be saved
- **THEN** the terminal stays pending, and the user is told that it couldn't be saved

### Requirement: Only real changes
A request that changes nothing SHALL NOT be recorded.

#### Scenario: Saved without changes
- **WHEN** an admin opens *Editar usuario* and saves without changing anything
- **THEN** the form closes and the history has nothing new

#### Scenario: Refused
- **WHEN** a change is refused, such as deactivating the last admin
- **THEN** the history has nothing new

### Requirement: Records are never altered
The database SHALL refuse to change or delete a record of the history, whoever asks for it.

#### Scenario: Attempt to change one
- **WHEN** a statement tries to change who made a recorded change
- **THEN** the database refuses it and the record stays the same

#### Scenario: Attempt to delete them
- **WHEN** a statement tries to delete one record, or to empty the whole table
- **THEN** the database refuses it and every record is still there

### Requirement: No secrets in the history
The history SHALL say that a password or a recovery code changed, and SHALL NOT have the password, the code or anything calculated from them.

#### Scenario: Temporary password
- **WHEN** an admin gives a user a temporary password
- **THEN** the history says who gave it and to whom, without values before and after

### Requirement: History section
*Historial* SHALL show the changes in words, with the newest first and 50 at a time, and SHALL let the admin bring earlier ones. Opening it SHALL load the newest. Dates and times SHALL be the ones of Bolivia.

#### Scenario: Open the section
- **GIVEN** a terminal was approved at `14:36` of today
- **WHEN** an admin opens *Historial*
- **THEN** its first row says who approved it, which terminal, and *14:36* with its date

#### Scenario: Earlier ones
- **GIVEN** there are 120 changes
- **WHEN** the admin asks for earlier ones twice
- **THEN** the 120 are shown, each one once, and the section says that there are no more

#### Scenario: Something changes meanwhile
- **GIVEN** the first 50 are on screen
- **WHEN** another admin changes something and this one asks for earlier ones
- **THEN** none is repeated or missing among the earlier ones

#### Scenario: Can't be loaded
- **WHEN** the history can't be loaded
- **THEN** the section says so in Spanish, keeps what was already shown, and lets the admin try again

### Requirement: Names in the history
Each record SHALL show the name that whoever made the change has now, with their username, and the name that the changed thing had at that moment.

#### Scenario: Renamed afterwards
- **GIVEN** *Ana Roja* blocked the terminal *Entrada*, her name was later corrected to *Ana Rojas*, and the terminal was approved again as *Puerta norte*
- **WHEN** an admin looks at that change
- **THEN** it says that *Ana Rojas* blocked *Entrada*

#### Scenario: Deactivated afterwards
- **GIVEN** a user approved a terminal and was deactivated later
- **WHEN** an admin looks at that change
- **THEN** it still has their name

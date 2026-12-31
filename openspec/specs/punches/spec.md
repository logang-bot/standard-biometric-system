# punches Specification

## Purpose

The record of when each person clocked in and out, exactly as the terminal reported it: every punch once, never altered, and visible as soon as it happens.

## Requirements

### Requirement: What a punch keeps
A punch SHALL keep the terminal that sent it, the employee number, the local time, the kind and the method as the terminal sent them, and the time the server received it. It SHALL also keep the exact instant, reading the local time in the time zone of Bolivia.

#### Scenario: Normal punch
- **WHEN** a terminal sends number `17`, time `2026-12-28 08:33:10`, status 0 and method 1
- **THEN** the punch keeps those values, and its instant is `2026-12-28T12:33:10Z`

#### Scenario: Number with zeros
- **WHEN** a terminal sends the number `0017`
- **THEN** it is kept as `0017`, not as `17`

#### Scenario: Codes that aren't known
- **WHEN** a terminal sends a punch with status 9 and method 25
- **THEN** it is saved with those codes, and both are shown as *Otro*

### Requirement: Numbers nobody has
A punch SHALL be saved and shown whatever its employee number is, even if nobody has it.

#### Scenario: Unknown number
- **WHEN** an approved terminal sends a punch with a number that was never seen before
- **THEN** it is saved and shown with that number

### Requirement: Each punch once
Two punches with the same terminal, employee number, local time and status SHALL be the same punch, and SHALL be saved once. Receiving one again SHALL NOT be an error.

#### Scenario: Sent twice
- **GIVEN** a punch was saved but the terminal didn't get the answer
- **WHEN** it sends the same punch again
- **THEN** the answer is `OK`, and the punch is in the list once

#### Scenario: Twice in one upload
- **WHEN** an upload has the same line twice
- **THEN** the punch is saved once

#### Scenario: Two seconds apart
- **WHEN** the same number sends a punch at `08:33:10` and another at `08:33:12`
- **THEN** both are saved, because they are different punches

#### Scenario: Same time on two terminals
- **WHEN** two terminals send the same number with the same time
- **THEN** both are saved

### Requirement: Punches are never altered
The database SHALL refuse to change or delete a punch, whoever asks for it.

#### Scenario: Attempt to change one
- **WHEN** a statement tries to change the time of a saved punch
- **THEN** the database refuses it and the punch stays the same

#### Scenario: Attempt to delete them
- **WHEN** a statement tries to delete one punch, or to empty the whole table
- **THEN** the database refuses it and every punch is still there

### Requirement: Punches of the day
The *Marcaciones* section SHALL show today's punches with the newest first, and how many there are. Each one SHALL show its time, employee number, kind, method and terminal. A punch belongs to the day of its local time.

#### Scenario: Open the section
- **GIVEN** today has 18 punches
- **WHEN** the user opens *Marcaciones*
- **THEN** it shows today's date, that there are 18, and the 18 from the newest to the oldest

#### Scenario: Around midnight
- **GIVEN** there is a punch at `23:58` and another at `00:03` of the next day
- **WHEN** the user looks at them
- **THEN** each one is under its own day

#### Scenario: The day changes with the section open
- **GIVEN** a user has the section open and is using it shortly before midnight
- **WHEN** midnight passes
- **THEN** within a minute *today* is the new day, and the earlier punches are under the previous one

#### Scenario: Late punch
- **GIVEN** today has punches at `08:30` and `08:40`
- **WHEN** one made at `08:35` arrives after an outage
- **THEN** it appears between the two

### Requirement: Shown as they arrive
A new punch SHALL appear in the section by itself within 2 seconds of being saved, and SHALL be marked as new for a few seconds, in words and not only with colour.

#### Scenario: Punch with the section open
- **GIVEN** *Marcaciones* is open
- **WHEN** someone clocks in
- **THEN** the punch appears in the list marked *Nueva*, the count goes up by one, and the mark goes away by itself

#### Scenario: Repeated punch
- **GIVEN** *Marcaciones* is open
- **WHEN** the terminal sends a punch that was already saved
- **THEN** the list doesn't change and nothing is marked

#### Scenario: Opening the section
- **WHEN** the user opens *Marcaciones* with punches already saved
- **THEN** none is marked as new

#### Scenario: Many at once
- **GIVEN** *Marcaciones* is open
- **WHEN** a terminal sends 2,000 punches of past days in one upload
- **THEN** the section keeps responding, and today's list is correct

### Requirement: Earlier punches
The user SHALL be able to bring earlier punches, one day at a time. Days without punches SHALL be skipped.

#### Scenario: Previous day with punches
- **GIVEN** today is Monday and the last punches before it are of Friday
- **WHEN** the user asks for earlier punches
- **THEN** Friday's appear below today's, with their date

#### Scenario: No more
- **WHEN** there are no punches before the last day shown
- **THEN** the section says that there are no earlier ones

### Requirement: State of the terminals in the section
*Marcaciones* SHALL show the name of each approved terminal and whether it is connected, because an empty list means something different when a terminal is disconnected.

#### Scenario: Terminal disconnected
- **GIVEN** the only approved terminal is disconnected
- **WHEN** the user looks at *Marcaciones*
- **THEN** it says since when, and that its punches will be missing until it connects

#### Scenario: Two terminals
- **GIVEN** two terminals are approved and one is disconnected
- **WHEN** the user looks at *Marcaciones*
- **THEN** both are shown, each with its own state

### Requirement: Nothing to show
When there are no punches today, *Marcaciones* SHALL say why, as far as it is known: no terminal has contacted the server, one is waiting for approval, or nobody has clocked in yet.

#### Scenario: No terminal yet
- **GIVEN** no terminal has ever contacted the server
- **WHEN** the user opens *Marcaciones*
- **THEN** it says that no terminal is connected yet, and how to connect one

#### Scenario: Waiting for approval
- **GIVEN** the only terminal is pending
- **WHEN** an admin opens *Marcaciones*
- **THEN** it says that a terminal is waiting for approval, and takes the admin to *Terminales*

#### Scenario: Waiting for someone else's approval
- **GIVEN** the only terminal is pending
- **WHEN** a user of HR or read-only opens *Marcaciones*
- **THEN** it says that an admin has to approve the terminal, without a button to do it

#### Scenario: Nobody yet
- **GIVEN** an approved terminal is connected and today has no punches
- **WHEN** the user opens *Marcaciones*
- **THEN** it says that there are no punches today yet, and earlier ones can still be brought

### Requirement: Problems loading punches
When the punches can't be loaded or kept up to date, *Marcaciones* SHALL say so in Spanish. What was already loaded SHALL stay visible, with a warning that it may not be current.

#### Scenario: First load fails
- **WHEN** the punches can't be loaded the first time
- **THEN** the section says that they couldn't be loaded and that none was lost, and lets the user try again

#### Scenario: Server stops
- **GIVEN** today's punches are on screen
- **WHEN** the server stops answering
- **THEN** they stay on screen, with a warning that newer ones may be missing

#### Scenario: Server returns
- **GIVEN** the server was stopped and two punches were saved after it returned
- **WHEN** the application reconnects
- **THEN** the two appear and the warning goes away, without the user doing anything

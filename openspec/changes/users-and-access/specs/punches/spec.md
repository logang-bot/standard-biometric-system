# Spec Delta

## MODIFIED Requirements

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

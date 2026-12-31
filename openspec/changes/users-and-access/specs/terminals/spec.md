# Spec Delta

## MODIFIED Requirements

### Requirement: Approving a terminal
An admin SHALL be able to approve a pending or blocked terminal by giving it a name. Before confirming, the admin SHALL see its serial number, to compare it with the label on the device.

#### Scenario: Approve
- **GIVEN** a terminal is pending
- **WHEN** the admin compares its serial number, writes *Entrada principal* and confirms
- **THEN** it is shown as *Aprobado* with that name, and its punches are accepted from then on

#### Scenario: Approve a blocked one
- **GIVEN** a terminal is blocked
- **WHEN** the admin approves it with a name
- **THEN** its punches are accepted again

#### Scenario: Already approved
- **GIVEN** another window has approved the terminal
- **WHEN** the admin confirms its approval in this one
- **THEN** nothing changes, and the admin is told that its state had already changed and sees the current one

### Requirement: Blocking a terminal
An admin SHALL be able to block a pending or approved terminal, after confirming it. Blocking SHALL NOT change or hide the punches it already sent.

#### Scenario: Block an approved terminal
- **GIVEN** an approved terminal has sent punches
- **WHEN** the admin blocks it and confirms
- **THEN** it is shown as *Bloqueado*, its new messages are refused, and its earlier punches are still in the list

#### Scenario: Change of mind
- **WHEN** the admin opens the confirmation and cancels
- **THEN** the terminal keeps its state

### Requirement: Terminals section
The *Terminales* section SHALL show every terminal with its serial number, its name if it has one, its state in words and its last contact. Pending ones SHALL come first. A new terminal SHALL appear by itself. Only an admin SHALL see the buttons to approve and block.

#### Scenario: No terminals
- **GIVEN** no terminal has ever contacted the server
- **WHEN** the user opens *Terminales*
- **THEN** it says that there are none yet, and how to connect one

#### Scenario: New one while it is open
- **GIVEN** the section is open
- **WHEN** an unknown terminal contacts the server
- **THEN** it appears first as *Pendiente*, without reloading

#### Scenario: Can't be loaded
- **WHEN** the list of terminals can't be loaded
- **THEN** the section says so in Spanish and lets the user try again

#### Scenario: Without permission to approve
- **GIVEN** a terminal is pending
- **WHEN** a user of HR or read-only opens *Terminales*
- **THEN** they see it as *Pendiente*, without buttons, and the section says that an admin has to approve it

### Requirement: Pending terminals are noticed
While a terminal is pending, the navigation of an admin SHALL show how many there are next to *Terminales*, wherever they are. Other users SHALL NOT see the number, because they can't approve them.

#### Scenario: One pending
- **GIVEN** an admin is in *Marcaciones*
- **WHEN** a new terminal appears
- **THEN** the navigation shows a 1 next to *Terminales*

#### Scenario: None left
- **WHEN** the only pending terminal is approved or blocked
- **THEN** the number is no longer there

#### Scenario: Not an admin
- **GIVEN** a terminal is pending
- **WHEN** a user of HR looks at the navigation
- **THEN** there is no number next to *Terminales*

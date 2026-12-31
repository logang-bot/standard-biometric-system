# terminals Specification

## Purpose

The terminals the company knows: which ones may add punches, what each one is called, and whether it is connected, so that nobody trusts an unknown device or misses that one stopped sending.

## Requirements

### Requirement: New terminals wait for approval
The first message of an unknown serial number SHALL add that terminal as pending. A pending terminal SHALL stay in the list until someone approves or blocks it. Terminals SHALL NOT be deleted.

#### Scenario: First contact
- **WHEN** a terminal with an unknown serial number contacts the server
- **THEN** it is in the list as *Pendiente*, with its serial number

#### Scenario: Contacts again
- **GIVEN** a terminal is already pending
- **WHEN** it contacts the server again
- **THEN** the list still has it once

### Requirement: Limit of pending terminals
At most 20 terminals SHALL be pending at the same time. While there are 20, another unknown terminal SHALL be refused with status 403 and SHALL NOT be added.

#### Scenario: One too many
- **GIVEN** 20 terminals are pending
- **WHEN** another unknown one contacts the server
- **THEN** it is refused, the list still has 20, and the log has its serial number

#### Scenario: Room again
- **GIVEN** 20 terminals are pending and another one was refused
- **WHEN** one of the 20 is blocked and the refused one contacts the server again
- **THEN** it is added as pending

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

### Requirement: Names of terminals
A name SHALL have 1 to 60 characters, without counting spaces at its ends, and SHALL be different from the names of the other approved terminals, whether in capitals or not.

#### Scenario: No name
- **WHEN** the user confirms an approval with an empty name or only spaces
- **THEN** the terminal isn't approved, and the field says that a name is needed

#### Scenario: Name already used
- **GIVEN** an approved terminal is called *Entrada principal*
- **WHEN** the user approves another one as *entrada principal*
- **THEN** it isn't approved, and the field says that the name is already used

#### Scenario: Name of a blocked terminal
- **GIVEN** a blocked terminal is called *Entrada principal*
- **WHEN** the user approves its replacement with the same name
- **THEN** it is approved

### Requirement: Blocking a terminal
An admin SHALL be able to block a pending or approved terminal, after confirming it. Blocking SHALL NOT change or hide the punches it already sent.

#### Scenario: Block an approved terminal
- **GIVEN** an approved terminal has sent punches
- **WHEN** the admin blocks it and confirms
- **THEN** it is shown as *Bloqueado*, its new messages are refused, and its earlier punches are still in the list

#### Scenario: Change of mind
- **WHEN** the admin opens the confirmation and cancels
- **THEN** the terminal keeps its state

### Requirement: Last contact
The server SHALL save when each terminal last contacted it, whatever the message and whatever the terminal's state.

#### Scenario: Message without punches
- **WHEN** an approved terminal asks for commands
- **THEN** its last contact is that moment

#### Scenario: Blocked terminal
- **WHEN** a blocked terminal is refused
- **THEN** its last contact is that moment

### Requirement: Connected or disconnected
An approved terminal SHALL be connected while its last contact is less than 5 minutes old, and disconnected after that. The application SHALL show each change by itself, within 30 seconds.

#### Scenario: Stops contacting
- **GIVEN** an approved terminal is shown as *Conectado*
- **WHEN** 5 minutes pass without a message from it
- **THEN** within 30 seconds the application shows *Sin conexión desde* and the time of its last contact, without the user doing anything

#### Scenario: Contacts again
- **GIVEN** a terminal is shown as disconnected
- **WHEN** it contacts the server
- **THEN** the application shows it as *Conectado* by itself

#### Scenario: Server was off
- **GIVEN** the server was off for an hour
- **WHEN** it starts and a terminal hasn't contacted it yet
- **THEN** that terminal is shown as disconnected since its last contact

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

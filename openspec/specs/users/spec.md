# users Specification

## Purpose

The people who can log in: who they are, which role each one has, and how an admin adds, changes or removes their access without losing what they did. Users aren't employees, who only clock in on the terminal.

## Requirements

### Requirement: What a user has
A user SHALL have a name of 1 to 60 characters, a username, one role, and be active or not. A username SHALL have from 3 to 30 characters: letters from `a` to `z`, digits, dots, hyphens and underscores.

#### Scenario: Name missing
- **WHEN** an admin saves a user whose name is empty or only spaces
- **THEN** it is refused with code `invalid_name`, and the field says that a name is needed

#### Scenario: Username that isn't valid
- **WHEN** an admin writes `ana rojas`, `ñato` or `ab` as the username
- **THEN** it is refused with code `invalid_username`, and the field says what is allowed

### Requirement: One username for each person
Two users SHALL NOT have the same username, whether in capitals or not, even if one of them is deactivated.

#### Scenario: Already used
- **GIVEN** there is a user `ana.rojas`
- **WHEN** an admin creates another one as `Ana.Rojas`
- **THEN** it is refused with status 409 and code `username_taken`, and what was written stays

#### Scenario: Of a deactivated user
- **GIVEN** `ana.rojas` is deactivated
- **WHEN** an admin creates a user with that username
- **THEN** it is refused with code `username_taken`

### Requirement: Users section
*Usuarios* SHALL show every user with their name, username, role and whether they are active, in words. Active ones SHALL come first, in order of name. It SHALL mark which one is using this window, and SHALL follow the changes made in other windows by itself.

#### Scenario: Active and deactivated
- **GIVEN** there are three active users and a deactivated one
- **WHEN** an admin opens *Usuarios*
- **THEN** the four are shown, the deactivated one at the end as *Desactivado*, and the admin's own row says *Tú*

#### Scenario: Changed in another window
- **GIVEN** two admins have *Usuarios* open
- **WHEN** one of them creates a user
- **THEN** within 2 seconds the other one sees the new user

#### Scenario: Can't be loaded
- **WHEN** the list can't be loaded
- **THEN** the section says so in Spanish and lets the admin try again

### Requirement: Creating a user
An admin SHALL be able to create a user with a name, a username, a role and a temporary password. The role SHALL have to be chosen, and each one SHALL say what it allows.

#### Scenario: New user of HR
- **WHEN** an admin creates a user of HR with a temporary password
- **THEN** they are in the list as active, and can log in with that password to choose their own

#### Scenario: No role
- **WHEN** the admin saves without choosing a role
- **THEN** nothing is sent, and the form says that a role has to be chosen

#### Scenario: Could not save
- **WHEN** the server or the database doesn't answer
- **THEN** the form stays open and says so, with everything that was written

### Requirement: Editing a user
An admin SHALL be able to change the name, username and role of any user, their own included.

#### Scenario: Username with a mistake
- **WHEN** an admin changes `ana.roja` to `ana.rojas`
- **THEN** the user logs in with the new one from then on, and their open sessions go on

#### Scenario: Own role
- **GIVEN** there are two active admins
- **WHEN** one of them changes their own role to HR
- **THEN** their window no longer has the sections for admins

### Requirement: Temporary password for a user
An admin SHALL be able to give another user a temporary password, writing it twice. The earlier password SHALL stop working. For their own password, an admin SHALL use *Cambiar contraseña*, as everyone does.

#### Scenario: Forgotten password
- **GIVEN** a user forgot their password
- **WHEN** an admin gives them a temporary one
- **THEN** the user logs in with it and chooses their own, and the earlier one no longer works

#### Scenario: Own row
- **WHEN** an admin looks at their own row in *Usuarios*
- **THEN** it doesn't offer a temporary password, and a request for it gets 400 with code `bad_request`

### Requirement: Deactivating and reactivating
An admin SHALL be able to deactivate a user, after confirming it, and to reactivate them. A deactivated user SHALL NOT be able to log in. When reactivated, they SHALL have the role and the password from before. Users SHALL NOT be deleted.

#### Scenario: Leaves the company
- **WHEN** an admin deactivates a user and confirms
- **THEN** they are shown as *Desactivado*, their sessions end, and what they did is still in the history with their name

#### Scenario: Comes back
- **GIVEN** a user is deactivated
- **WHEN** an admin reactivates them
- **THEN** they can log in with the password they had

#### Scenario: Change of mind
- **WHEN** the admin opens the confirmation and cancels
- **THEN** the user stays active

### Requirement: Last active admin
There SHALL always be an active admin: deactivating the last one, or changing their role, SHALL be refused with status 409 and code `last_admin`.

#### Scenario: Only one admin
- **GIVEN** there is only one active admin
- **WHEN** they try to deactivate themselves or to change their role
- **THEN** it is refused, and the application says that there must be another active admin first

#### Scenario: Another admin, but deactivated
- **GIVEN** there are two admins and one is deactivated
- **WHEN** the active one tries to change their own role
- **THEN** it is refused

#### Scenario: Each one removes the other
- **GIVEN** there are two active admins
- **WHEN** each one deactivates the other at the same moment
- **THEN** only one of the two is deactivated

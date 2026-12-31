# first-time-setup Specification

## Purpose

How the application goes from a new database to one that somebody administers, so that nobody can use it before there is an admin and nobody can take that place afterwards.

## Requirements

### Requirement: Setup while there is no admin
While there is no active admin, the application SHALL show the setup instead of the login, and nothing else SHALL be reachable. Once there is one, the setup SHALL NOT appear again.

#### Scenario: New installation
- **GIVEN** the database is new
- **WHEN** the application is opened
- **THEN** it shows *Configuración inicial*

#### Scenario: Already done
- **GIVEN** there is an active admin
- **WHEN** the application is opened
- **THEN** it shows the login

#### Scenario: Terminals from before this version
- **GIVEN** a database with approved terminals and punches, and no users
- **WHEN** the setup is completed
- **THEN** the terminals and every punch are still there, and punches that arrived meanwhile were saved

### Requirement: Company and first admin together
The setup SHALL ask for the company's name, and for the name, username and password of the first admin. Everything SHALL be saved at once or not at all. The admin SHALL have a session afterwards, without writing the password again.

#### Scenario: Completed
- **WHEN** someone fills in the setup and confirms
- **THEN** the company's name and the admin are saved, and the recovery code is shown

#### Scenario: Fields missing
- **WHEN** they confirm with the company's name empty and a password of 5 characters
- **THEN** nothing is saved, both fields say what is wrong, and what was written stays

#### Scenario: Confirmed again with something still wrong
- **GIVEN** two fields say what is wrong
- **WHEN** someone corrects one and confirms again
- **THEN** nothing is saved, and the focus goes to the other one

#### Scenario: Writing while it is being saved
- **GIVEN** the setup was confirmed and the server hasn't answered yet
- **WHEN** someone goes on writing in a field and confirms again
- **THEN** it isn't sent a second time

#### Scenario: Connection lost while writing
- **GIVEN** someone is writing the password
- **WHEN** the server or the database stops, and returns
- **THEN** what was written is still there and the focus is on the password, so that the rest of it isn't written in another field

#### Scenario: Fails halfway
- **WHEN** the database fails while the setup is being saved
- **THEN** there is neither a company's name nor an admin, the application says that it couldn't be saved, and what was written stays

### Requirement: Recovery code at the end
The setup SHALL end by showing the first recovery code. The application SHALL open only after someone confirms having written it down.

#### Scenario: Written down
- **GIVEN** the setup was saved and the code is on screen
- **WHEN** the admin presses *Ya lo anoté*
- **THEN** the application opens in *Marcaciones*

### Requirement: Only one first admin
Once there is an active admin, the server SHALL refuse the setup with status 409 and code `setup_done`, and change nothing.

#### Scenario: Two windows at once
- **GIVEN** the setup is open in two windows
- **WHEN** both are confirmed at the same moment
- **THEN** only one admin is created, and the other window says that the setup was already done and shows the login

#### Scenario: Attempt to get in
- **GIVEN** the company has an admin
- **WHEN** a program of this PC sends a setup of its own
- **THEN** the response is 409 with code `setup_done`

### Requirement: Setup after losing every admin
When someone with access to the database leaves the system without an active admin, the setup SHALL appear again, and SHALL keep the users and the history that already exist.

#### Scenario: Password and code lost
- **GIVEN** the only admin was deactivated in the database, following the guide for a lost password
- **WHEN** the application is opened and the setup is completed with a new username
- **THEN** the new admin can log in, sees the earlier users and history, and the earlier recovery code no longer works

#### Scenario: Username of an earlier user
- **WHEN** the setup is confirmed with a username that already exists
- **THEN** it is refused with code `username_taken`, and the field says so

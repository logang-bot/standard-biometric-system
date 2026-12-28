# database-connection Specification

## Purpose

How the server connects to PostgreSQL, keeps working when the database goes away and returns, and upgrades its structure from one version to the next without losing data.

## Requirements

### Requirement: Only the server uses the database
The server SHALL be the only part of the system that connects to the database. The desktop application SHALL NOT have the database's address or password.

#### Scenario: Application needs data
- **WHEN** the desktop application needs any stored data
- **THEN** it asks the server through its API

### Requirement: Starting without the database
The server SHALL start and answer requests even if the database can't be reached, and SHALL keep trying to connect, waiting at most 10 seconds between attempts.

#### Scenario: Database starts later
- **GIVEN** the PC has just booted and PostgreSQL isn't ready
- **WHEN** the server starts, and PostgreSQL is ready one minute later
- **THEN** the server reports `unavailable` at first, and `connected` within 10 seconds of PostgreSQL being ready, without being restarted

#### Scenario: Wrong user or password
- **GIVEN** the settings have a user or password that the database refuses
- **WHEN** the server starts
- **THEN** it reports `unavailable`, and its log says that the database refused the user

### Requirement: Losing the database
While running, the server SHALL notice within 10 seconds that the database stopped answering, and SHALL connect again by itself when it returns.

#### Scenario: PostgreSQL restarts
- **GIVEN** the server is connected
- **WHEN** PostgreSQL stops, and starts again later
- **THEN** the server reports `unavailable` and then `connected`, without being restarted

### Requirement: Migrations at connection
The database's structure SHALL be defined by numbered migrations included in the server. When it connects, the server SHALL apply the missing ones in order, each completely or not at all, before it reports `connected`. This change includes one baseline migration without tables.

#### Scenario: New database
- **WHEN** the server connects to an empty database
- **THEN** every migration is applied, and the schema version is the last migration's number

#### Scenario: Up to date
- **WHEN** the server connects to a database that has every migration
- **THEN** nothing is applied and the data doesn't change

#### Scenario: After an update
- **GIVEN** a database with migrations up to N, and a server with migrations up to N+2
- **WHEN** the server connects
- **THEN** N+1 and N+2 are applied in that order, and the existing data is kept

#### Scenario: Two servers at once
- **WHEN** two servers connect to the same new database at the same moment
- **THEN** each migration is applied once, and both report `connected`

### Requirement: Failed migration
If a migration fails, the server SHALL undo it, SHALL keep the ones applied before it, and SHALL report `migration_failed` until it is restarted. It SHALL NOT serve data in that state.

#### Scenario: Second of two migrations fails
- **GIVEN** a database at version N, and a server whose migration N+1 is correct and N+2 fails halfway
- **WHEN** the server connects
- **THEN** the database is at N+1 with nothing from N+2, and the server reports `migration_failed`

#### Scenario: Migration changed after being applied
- **GIVEN** a migration that was already applied has a different content in this server
- **WHEN** the server connects
- **THEN** it changes nothing and reports `migration_failed`

### Requirement: Database from a newer version
If the database has a migration that the server doesn't know, the server SHALL change nothing in it and SHALL report `too_new`.

#### Scenario: Older server
- **GIVEN** a database upgraded by a newer server
- **WHEN** an older server connects to it
- **THEN** the database is not changed, and the server reports `too_new`

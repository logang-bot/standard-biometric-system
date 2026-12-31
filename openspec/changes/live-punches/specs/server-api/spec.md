# Spec Delta

## MODIFIED Requirements

### Requirement: Settings file
The server SHALL read its settings from a file: the database connection, the API's address and port, the terminals' address and port, and the log folder. If the file is missing or a value isn't valid, the server SHALL NOT start, and SHALL name the file and the setting that is wrong.

#### Scenario: Valid settings
- **WHEN** the server starts with a valid settings file
- **THEN** it listens on the addresses and ports in the file

#### Scenario: Missing file
- **WHEN** the server starts and the settings file doesn't exist
- **THEN** it exits with an error that gives the path it looked for

#### Scenario: Invalid value
- **GIVEN** the settings file has a port of `99999`
- **WHEN** the server starts
- **THEN** it exits with an error that names that setting

#### Scenario: Port in use
- **GIVEN** another program is using the API's port or the terminals' port
- **WHEN** the server starts
- **THEN** it exits with an error that gives the address and port

#### Scenario: Settings from before the terminals
- **GIVEN** the settings file doesn't have the terminals' address
- **WHEN** the server starts
- **THEN** it exits with an error that names the missing setting

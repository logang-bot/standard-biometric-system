# localization Specification

## Purpose

How the application speaks to its users: everything in Bolivian Spanish, kept in one place where it can be reviewed.

## Requirements

### Requirement: Spanish text in one file
Every text shown to users SHALL be in Spanish and SHALL come from one strings file. The project's checks SHALL fail when a component contains its own visible text.

#### Scenario: Status screen
- **WHEN** the status screen is shown
- **THEN** all its words come from the strings file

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

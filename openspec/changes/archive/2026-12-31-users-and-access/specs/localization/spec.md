# Spec Delta

## MODIFIED Requirements

### Requirement: Spanish text in one file
Every text shown to users SHALL be in Spanish and SHALL come from one strings file, the only one that components use. That file MAY join parts, one for each area of the application. The project's checks SHALL fail when a component contains its own visible text.

#### Scenario: Status screen
- **WHEN** the status screen is shown
- **THEN** all its words come from the strings file

#### Scenario: Text of an area with its own part
- **WHEN** the login is shown
- **THEN** all its words come from the strings file, although they are written in the part for the access

#### Scenario: Text written in a component
- **WHEN** a developer writes visible text directly in a component
- **THEN** the checks fail and name the file

#### Scenario: Language of the window
- **WHEN** the window loads
- **THEN** its language is declared as `es-BO`

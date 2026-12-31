# company-settings Specification

## Purpose

What an admin decides once for the whole company, in one section of the application. It starts with the company's name, which the reports will show.

## Requirements

### Requirement: Settings section
*Ajustes* SHALL show the company's name, and SHALL let an admin create another recovery code. Each part SHALL be saved on its own.

#### Scenario: Open the section
- **WHEN** an admin opens *Ajustes*
- **THEN** it shows the company's name as it was saved, and the button to create another recovery code, without the current code

#### Scenario: Can't be loaded
- **WHEN** the settings can't be loaded
- **THEN** the section says so in Spanish and lets the admin try again

### Requirement: Company's name
The company's name SHALL have from 1 to 100 characters, without counting spaces at its ends. An admin SHALL be able to change it, and SHALL be told when it is saved.

#### Scenario: Changed
- **WHEN** an admin corrects the name and saves
- **THEN** the section says that it was saved, and shows the new name when it is opened again

#### Scenario: Empty
- **WHEN** the admin saves with the field empty or only with spaces
- **THEN** it is refused with code `invalid_name`, the field says that a name is needed, and the earlier name stays

#### Scenario: Could not save
- **WHEN** the server or the database doesn't answer
- **THEN** the section says so, and what was written stays

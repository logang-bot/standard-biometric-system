const LONGEST: usize = 60;

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
#[error("a name must have 1 to 60 characters")]
pub struct InvalidName;

/// The name of an approved terminal, without spaces at its ends.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TerminalName(String);

impl TerminalName {
    pub fn parse(text: &str) -> Result<Self, InvalidName> {
        let name = text.trim();
        let has_valid_length = (1..=LONGEST).contains(&name.chars().count());
        if has_valid_length && !name.contains(char::is_control) { Ok(Self(name.to_owned())) } else { Err(InvalidName) }
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

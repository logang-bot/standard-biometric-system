#[derive(Debug, PartialEq, Eq, thiserror::Error)]
#[error("the name is empty or too long")]
pub struct InvalidName;

/// What someone calls a terminal, a person or the company, without spaces at
/// its ends.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Name<const LONGEST: usize>(String);

impl<const LONGEST: usize> Name<LONGEST> {
    pub fn parse(text: &str) -> Result<Self, InvalidName> {
        let name = text.trim();
        let has_valid_length = (1..=LONGEST).contains(&name.chars().count());
        if has_valid_length && !name.contains(char::is_control) { Ok(Self(name.to_owned())) } else { Err(InvalidName) }
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

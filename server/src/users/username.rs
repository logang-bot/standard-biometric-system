const VALID_LENGTHS: std::ops::RangeInclusive<usize> = 3..=30;

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
#[error("a username must have 3 to 30 letters from a to z, digits, dots, hyphens or underscores")]
pub struct InvalidUsername;

/// What a person writes to log in, always in lower case.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Username(String);

impl Username {
    pub fn parse(text: &str) -> Result<Self, InvalidUsername> {
        let username = text.trim().to_lowercase();
        let is_valid = VALID_LENGTHS.contains(&username.len()) && username.bytes().all(is_allowed);
        if is_valid { Ok(Self(username)) } else { Err(InvalidUsername) }
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

fn is_allowed(letter: u8) -> bool {
    letter.is_ascii_lowercase() || letter.is_ascii_digit() || matches!(letter, b'.' | b'-' | b'_')
}

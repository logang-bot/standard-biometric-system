use std::fmt;

use serde::{Deserialize, Deserializer};

use super::secret_text::secret_text;

const VALID_LENGTHS: std::ops::RangeInclusive<usize> = 8..=128;

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
#[error("a password must have 8 to 128 characters")]
pub struct InvalidPassword;

/// A password exactly as someone wrote it, right or wrong.
pub struct Password(String);

impl Password {
    /// The same password, if it can be someone's from now on.
    pub fn chosen(self) -> Result<ChosenPassword, InvalidPassword> {
        if VALID_LENGTHS.contains(&self.0.chars().count()) { Ok(ChosenPassword(self.0)) } else { Err(InvalidPassword) }
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl<'de> Deserialize<'de> for Password {
    fn deserialize<D: Deserializer<'de>>(input: D) -> Result<Self, D::Error> {
        secret_text(input).map(Self)
    }
}

impl fmt::Debug for Password {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("Password(***)")
    }
}

/// A password with a valid length, which is the only kind that is saved.
pub struct ChosenPassword(String);

impl ChosenPassword {
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl fmt::Debug for ChosenPassword {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("ChosenPassword(***)")
    }
}

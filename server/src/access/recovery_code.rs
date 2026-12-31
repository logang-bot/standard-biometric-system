use std::fmt;

use serde::{Deserialize, Deserializer};

use super::secret_text::secret_text;

/// Without the ones that people confuse: 0 and O, 1, I and L, U and V.
const ALPHABET: &[u8] = b"23456789ABCDEFGHJKMNPQRSTWXYZ";
const LENGTH: usize = 12;
const GROUP: usize = 4;

/// Resets the password of an admin once. It is kept in upper case and without
/// dashes, however it was written.
pub struct RecoveryCode(String);

impl RecoveryCode {
    pub fn create() -> Self {
        let letters = std::iter::repeat_with(random_letters).flatten();
        Self(letters.take(LENGTH).collect())
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }

    /// As it is shown: `K7QF-9XHM-2RTW`.
    pub fn grouped(&self) -> String {
        let letters: Vec<char> = self.0.chars().collect();
        letters.chunks(GROUP).map(String::from_iter).collect::<Vec<_>>().join("-")
    }
}

/// Leaves out the bytes after the last whole repetition of the alphabet, so
/// that every letter is equally likely.
fn random_letters() -> impl Iterator<Item = char> {
    let whole_repetitions = 256 - 256 % ALPHABET.len();
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).expect("the system gives random numbers");
    let usable = bytes.into_iter().map(usize::from).filter(move |byte| *byte < whole_repetitions);
    usable.map(|byte| char::from(ALPHABET[byte % ALPHABET.len()]))
}

impl<'de> Deserialize<'de> for RecoveryCode {
    fn deserialize<D: Deserializer<'de>>(input: D) -> Result<Self, D::Error> {
        let written = secret_text(input)?;
        Ok(Self(written.chars().filter(|letter| letter.is_alphanumeric()).collect::<String>().to_uppercase()))
    }
}

impl fmt::Debug for RecoveryCode {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("RecoveryCode(***)")
    }
}

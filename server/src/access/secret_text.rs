use serde::de::Error;
use serde::{Deserialize, Deserializer};
use serde_json::Value;

/// Reads a secret from JSON. The error that serde has for a wrong type quotes
/// the value, and it would end in an answer or in the log.
pub(super) fn secret_text<'de, D: Deserializer<'de>>(input: D) -> Result<String, D::Error> {
    match Value::deserialize(input)? {
        Value::String(text) => Ok(text),
        _ => Err(D::Error::custom("a secret must be a text")),
    }
}

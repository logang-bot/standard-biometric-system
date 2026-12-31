use serde::Serialize;
use serde_json::Value;

use super::Audience;

/// One message of the channel: `{"seq": 7, "type": "hello", "data": {}}`.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Event {
    pub seq: u64,
    #[serde(rename = "type")]
    pub kind: &'static str,
    pub data: Value,
    /// Never sent.
    #[serde(skip)]
    pub audience: Audience,
}

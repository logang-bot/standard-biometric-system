use std::net::SocketAddr;

use serde::{Deserialize, Deserializer, de::Error};

const EXPECTED: &str = "must be an IP address and a port, such as 0.0.0.0:8081";

/// Where the terminals connect. Unlike the API, it may be reachable from the
/// local network, because it answers nothing but terminals.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TerminalsAddress(SocketAddr);

impl TerminalsAddress {
    pub fn parse(text: &str) -> Result<Self, &'static str> {
        text.parse().map(Self).map_err(|_| EXPECTED)
    }

    pub fn socket_address(self) -> SocketAddr {
        self.0
    }
}

impl<'de> Deserialize<'de> for TerminalsAddress {
    fn deserialize<D: Deserializer<'de>>(input: D) -> Result<Self, D::Error> {
        Self::parse(&String::deserialize(input)?).map_err(D::Error::custom)
    }
}

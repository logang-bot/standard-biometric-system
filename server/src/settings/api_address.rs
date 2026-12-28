use std::net::SocketAddr;

use serde::{Deserialize, Deserializer, de::Error};

const EXPECTED: &str = "must be an IP address and a port, such as 127.0.0.1:8080";
const ONLY_THIS_PC: &str = "this version only accepts an address of the same PC, such as 127.0.0.1:8080";

/// Where the API listens. It can't be reachable from other PCs until there is
/// a login and HTTPS.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ApiAddress(SocketAddr);

impl ApiAddress {
    pub fn parse(text: &str) -> Result<Self, &'static str> {
        let address: SocketAddr = text.parse().map_err(|_| EXPECTED)?;
        if address.ip().is_loopback() { Ok(Self(address)) } else { Err(ONLY_THIS_PC) }
    }

    pub fn socket_address(self) -> SocketAddr {
        self.0
    }
}

impl<'de> Deserialize<'de> for ApiAddress {
    fn deserialize<D: Deserializer<'de>>(input: D) -> Result<Self, D::Error> {
        Self::parse(&String::deserialize(input)?).map_err(D::Error::custom)
    }
}

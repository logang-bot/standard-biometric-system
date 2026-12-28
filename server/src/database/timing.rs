use std::time::Duration;

#[derive(Debug, Clone, Copy)]
pub struct Timing {
    /// Doubles after each failure, up to `longest_wait`.
    pub first_wait: Duration,
    pub longest_wait: Duration,
    pub check_every: Duration,
    pub answer_within: Duration,
}

impl Default for Timing {
    fn default() -> Self {
        Self {
            first_wait: Duration::from_secs(1),
            longest_wait: Duration::from_secs(10),
            check_every: Duration::from_secs(5),
            answer_within: Duration::from_secs(3),
        }
    }
}

impl Timing {
    pub fn wait_after(&self, failures: u32) -> Duration {
        self.first_wait.saturating_mul(2_u32.saturating_pow(failures)).min(self.longest_wait)
    }
}

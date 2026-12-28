use std::cell::RefCell;
use std::io::{self, Write};
use std::sync::Once;

thread_local! {
    static WRITTEN_BY_THIS_THREAD: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

/// What this test writes to the log. Each test runs in its own thread, and the
/// log itself is shared, because `tracing` misses lines when each test has one.
pub struct CapturedLog;

impl CapturedLog {
    pub fn start() -> Self {
        static SHARED: Once = Once::new();
        SHARED.call_once(|| {
            let log = tracing_subscriber::fmt().with_max_level(tracing::Level::TRACE).with_ansi(false);
            log.with_writer(|| ThreadWriter).init();
        });
        WRITTEN_BY_THIS_THREAD.take();
        Self
    }

    pub fn text(&self) -> String {
        String::from_utf8(WRITTEN_BY_THIS_THREAD.with_borrow(Clone::clone)).unwrap()
    }
}

struct ThreadWriter;

impl Write for ThreadWriter {
    fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        WRITTEN_BY_THIS_THREAD.with_borrow_mut(|written| written.write(bytes))
    }

    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

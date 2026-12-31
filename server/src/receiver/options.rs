//! What a terminal is told when it introduces itself.

use axum::Extension;

use crate::terminals::Terminal;

/// The options that the server of Vibhav-Aggarwal gives, which was tested with
/// several models, with three changes: `TransFlag` asks only for attendance,
/// `ATTPHOTOStamp` says that no photo is missing, and the time zone is
/// Bolivia's.
const OPTIONS: &str = "\
ATTLOGStamp=None
OPERLOGStamp=9999
ATTPHOTOStamp=9999
ErrorDelay=30
Delay=10
TransTimes=00:00;14:05
TransInterval=1
TransFlag=TransData AttLog
TimeZone=-4
Realtime=1
Encrypt=None
ServerVer=2.2.14
TableNameStamp=None
";

pub(super) async fn introduce(Extension(terminal): Extension<Terminal>) -> String {
    format!("GET OPTION FROM: {}\n{OPTIONS}", terminal.serial_number)
}

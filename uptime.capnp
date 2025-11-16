@0xaabbccddeeff0011;

struct MinuteLog {
  status @0 :Text;
  ping @1 :Int32;
  timestamp @2 :Int64;
}

struct DailySummary {
  avgPing @0 :Float32;
  uptimePercent @1 :Float32;
  okCount @2 :UInt32;
  errorCount @3 :UInt32;
  totalRequests @4 :UInt32;
  status @5 :Text;
  date @6 :Text;
}

struct SmartUptimeData {
  minuteLogs @0 :List(MinuteLog);
  dailySummaries @1 :List(DailySummary);
}

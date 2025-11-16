/**
 * Smart logging system that tracks minute-by-minute uptime.
 * Aggregates daily statistics and automatically rolls over at midnight.
 */

let stats = {
  ok: 0,
  errors: 0,
  total: 0,
  pingSum: 0,
  day: new Date().toISOString().slice(0, 10),
};

function resetStats() {
  stats = {
    ok: 0,
    errors: 0,
    total: 0,
    pingSum: 0,
    day: new Date().toISOString().slice(0, 10),
  };
}

/**
 * Save the current day's summary to storage and reset counters.
 * @param {SmartStorage} storage
 */
function saveDailySummary(storage) {
  const avgPing = stats.total ? stats.pingSum / stats.total : 0;
  const uptime = stats.total ? (stats.ok / stats.total) * 100 : 0;

  storage.saveDaily({
    avgPing,
    uptime,
    ok: stats.ok,
    errors: stats.errors,
    total: stats.total,
    status: uptime === 100 ? "ok" : uptime >= 95 ? "unstable" : "error",
    date: stats.day,
  });

  console.log(
    `[apiupbot] Daily summary saved for ${stats.day}: ${uptime.toFixed(2)}% uptime, ${avgPing.toFixed(0)}ms avg ping`
  );
  resetStats();
}

/**
 * Log a minute-level check and persist anomalies.
 * @param {number} ping
 * @param {number} code
 * @param {SmartStorage} storage
 */
function logMinute(ping, code, storage) {
  stats.total += 1;
  stats.pingSum += ping;

  if (code === 200) {
    stats.ok += 1;
  } else {
    stats.errors += 1;
  }

  if (code !== 200 || ping > 1000) {
    storage.saveMinute({
      status: code === 200 ? "slow" : "error",
      ping,
      timestamp: Date.now(),
    });
    console.log(
      `[apiupbot] Anomaly logged: ${code === 200 ? "Slow response" : "Error"} - ${ping}ms`
    );
  }
}

/**
 * Check if the day has changed and persist the summary if needed.
 * @param {SmartStorage} storage
 */
function checkDayChange(storage) {
  const today = new Date().toISOString().slice(0, 10);
  if (stats.day && today !== stats.day) {
    console.log("[apiupbot] Day changed, saving summary...");
    saveDailySummary(storage);
  }
}

/**
 * Get the current in-memory statistics.
 */
function getCurrentStats() {
  const avgPing = stats.total ? stats.pingSum / stats.total : 0;
  const uptime = stats.total ? (stats.ok / stats.total) * 100 : 0;

  return {
    ...stats,
    avgPing,
    uptime,
  };
}

module.exports = {
  saveDailySummary,
  logMinute,
  checkDayChange,
  getCurrentStats,
};

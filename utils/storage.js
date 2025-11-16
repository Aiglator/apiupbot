const fs = require("fs");
const path = require("path");
const capnp = require("capnp-ts");

const HISTORY_LENGTH = 30;
const STATUS_CLASSES = {
  ok: "text-status-success bg-status-success/10 glow-green",
  unstable: "text-status-warning bg-status-warning/10 glow-yellow",
  error: "text-status-error bg-status-error/10 glow-red",
};

const DEFAULT_SERVICES = [
  { id: "primary", name: "Primary API", defaultStatus: "ok", defaultPing: 42, defaultUptime: 100 },
  { id: "workers", name: "Background Workers", defaultStatus: "unstable", defaultPing: 120, defaultUptime: 96.5 },
  { id: "webhooks", name: "Webhook Dispatcher", defaultStatus: "ok", defaultPing: 65, defaultUptime: 99.1 },
];

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function normalizeStatus(status) {
  return ["ok", "unstable", "error"].includes(status) ? status : "ok";
}

function normalizeServices(services) {
  const source = Array.isArray(services) && services.length ? services : DEFAULT_SERVICES;

  return source.map((service, index) => ({
    id: service.id || `service-${index + 1}`,
    name: service.name || `Service ${index + 1}`,
    defaultStatus: normalizeStatus(service.defaultStatus || "ok"),
    defaultPing: typeof service.defaultPing === "number" ? service.defaultPing : 50,
    defaultUptime: typeof service.defaultUptime === "number" ? service.defaultUptime : 99.99,
  }));
}

function fallbackHistory(status = "ok") {
  return Array(HISTORY_LENGTH)
    .fill()
    .map((_, i) => ({
      status,
      avgPing: 50,
      uptime: 99.99,
      date: new Date(Date.now() - (HISTORY_LENGTH - 1 - i) * 86400000)
        .toISOString()
        .slice(0, 10),
    }));
}

class SmartStorage {
  constructor(dir = "./logs", services = null) {
    this.dir = dir;
    ensureDir(dir);
    this.services = normalizeServices(services);
    this.defaultServiceId = this.services[0]?.id || "primary";
  }

  minuteFile(id) {
    return path.join(this.dir, `minute-${id}.bin`);
  }

  dailyFile(id) {
    return path.join(this.dir, `daily-${id}.bin`);
  }

  resolveServiceParams(serviceId, entry) {
    if (typeof serviceId === "string") {
      return { serviceId, entry };
    }
    return { serviceId: this.defaultServiceId, entry: serviceId };
  }

  saveMinute(serviceId, entry) {
    const params = this.resolveServiceParams(serviceId, entry);
    const targetFile = this.minuteFile(params.serviceId);

    try {
      const msg = new capnp.Message();
      const root = msg.initRoot(capnp.Struct);
      root.setText(0, params.entry.status);
      root.setUint32(1, params.entry.ping);
      root.setUint64(2, BigInt(params.entry.timestamp));
      fs.appendFileSync(targetFile, Buffer.from(msg.toArrayBuffer()));
    } catch (error) {
      console.error("Error saving minute log:", error.message);
    }
  }

  saveDaily(serviceId, summary) {
    const params = this.resolveServiceParams(serviceId, summary);
    const targetFile = this.dailyFile(params.serviceId);

    try {
      const msg = new capnp.Message();
      const root = msg.initRoot(capnp.Struct);
      root.setFloat32(0, params.entry.avgPing);
      root.setFloat32(1, params.entry.uptime);
      root.setUint32(2, params.entry.ok);
      root.setUint32(3, params.entry.errors);
      root.setUint32(4, params.entry.total);
      root.setText(5, params.entry.status);
      root.setText(6, params.entry.date);
      fs.appendFileSync(targetFile, Buffer.from(msg.toArrayBuffer()));
    } catch (error) {
      console.error("Error saving daily summary:", error.message);
    }
  }

  getLatestStats(serviceConfig) {
    const file = this.dailyFile(serviceConfig.id);
    if (!fs.existsSync(file) || fs.statSync(file).size === 0) {
      return {
        globalStatus: serviceConfig.defaultStatus,
        avgPing: serviceConfig.defaultPing,
        uptime: serviceConfig.defaultUptime,
      };
    }

    try {
      const buffer = fs.readFileSync(file);
      const msg = new capnp.Message(buffer, false);
      const root = msg.getRoot(capnp.Struct);

      return {
        globalStatus: normalizeStatus(root.getText(5)),
        avgPing: Math.round(root.getFloat32(0)),
        uptime: Number(root.getFloat32(1).toFixed(2)),
      };
    } catch (error) {
      console.error("Error reading latest stats:", error.message);
      return {
        globalStatus: "error",
        avgPing: serviceConfig.defaultPing,
        uptime: serviceConfig.defaultUptime,
      };
    }
  }

  getLast30Days(serviceConfig) {
    const file = this.dailyFile(serviceConfig.id);
    if (!fs.existsSync(file) || fs.statSync(file).size === 0) {
      return fallbackHistory(serviceConfig.defaultStatus);
    }

    try {
      const buffer = fs.readFileSync(file);
      const history = [];
      let offset = 0;

      while (offset < buffer.length) {
        try {
          const msg = new capnp.Message(buffer.slice(offset), false);
          const root = msg.getRoot(capnp.Struct);

          history.push({
            avgPing: root.getFloat32(0),
            uptime: root.getFloat32(1),
            ok: root.getUint32(2),
            errors: root.getUint32(3),
            total: root.getUint32(4),
            status: normalizeStatus(root.getText(5)),
            date: root.getText(6),
          });

          offset += 128;
        } catch (error) {
          break;
        }
      }

      return history.slice(-HISTORY_LENGTH);
    } catch (error) {
      console.error("Error reading history:", error.message);
      return fallbackHistory(serviceConfig.defaultStatus);
    }
  }

  getAllServices() {
    const services = this.services.map((service) => {
      const stats = this.getLatestStats(service);
      const history = this.getLast30Days(service);
      const status = normalizeStatus(stats.globalStatus);

      return {
        name: service.name,
        status,
        ping: stats.avgPing,
        uptime: stats.uptime,
        history,
        statusClass: STATUS_CLASSES[status],
      };
    });

    return { services };
  }
}

module.exports = { SmartStorage };

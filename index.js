/**
 * APIUpBot - Smart uptime monitoring (Distributed Ready)
 * ------------------------------------------------------
 * Compatible CommonJS + ESM sans redirection infinie
 * + Distribution Hub/Agent chiffrée post-quantique
 */

const express = require("express");
const fs = require("fs");
const path = require("path");

const { SmartStorage } = require("./utils/storage");
const { getCurrentStats } = require("./utils/logger");
const {
  detectAllEndpoints,
  generateServicesFromEndpoints,
  displayEndpoints
} = require("./utils/detector");

const { scanExpressEndpoints, formatRoutesForDisplay } = require("./utils/scanner");

// ====== COMMUNICATION DISTRIBUÉE OPTIMISÉE ======
const communication = require(".utils/communicate");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// ===========================
// AUTO-DETECT ENDPOINTS
// ===========================
function autoDetectServices() {
  try {
    console.log("\n🔍 Détection automatique des endpoints...");
    const detection = detectAllEndpoints({ scanAll: false });

    if (detection.count > 0) {
      displayEndpoints(detection);
      const baseUrl = `http://localhost:${PORT}`;
      const services = generateServicesFromEndpoints(detection.endpoints, baseUrl);
      console.log(`✅ ${services.length} service(s) configuré(s) pour le monitoring\n`);
      return services;
    }

    console.log("⚠️  Aucun endpoint détecté, configuration par défaut");
    return undefined;
  } catch (error) {
    console.error("[apiupbot] Erreur lors de la détection:", error.message);
    return undefined;
  }
}

// STORAGE + SERVICES AUTOGÉNÉRÉS
const storage = new SmartStorage("./logs", autoDetectServices());

/* ===========================
   API ENDPOINTS LOCAUX
=========================== */

app.get("/api/stats", (_req, res) => {
  const stats = getCurrentStats();
  res.json({ success: true, data: stats });
});

app.get("/api/services", (_req, res) => {
  const services = storage.getAllServices();
  res.json({ success: true, data: services });
});

// PAGE FRONT
function renderStatusPage(res) {
  try {
    const templatePath = path.join(__dirname, "template.html");
    if (!fs.existsSync(templatePath)) {
      return res.status(404).send("Status page template not found.");
    }

    const template = fs.readFileSync(templatePath, "utf-8");
    const { services } = storage.getAllServices() || {};

    const serviceList = Array.isArray(services) && services.length
      ? services
      : [
          {
            name: "Primary API",
            status: "ok",
            ping: 42,
            uptime: 100,
            history: [],
            statusClass: "text-status-success bg-status-success/10 glow-green",
          },
        ];

    const hasWarnings = serviceList.some((s) => s.status === "unstable");
    const hasErrors = serviceList.some((s) => s.status === "error");
    let globalStatusText = "All systems operational";

    if (hasErrors) globalStatusText = "Experiencing issues";
    else if (hasWarnings) globalStatusText = "Some systems degraded";

    const lastUpdate = new Date().toLocaleTimeString();

    const serviceRows = serviceList
      .map((service) => {
        const statusText =
          service.status === "ok"
            ? "Operational"
            : service.status === "unstable"
            ? "Degraded"
            : "Major Outage";

        const statusClass =
          service.statusClass || "text-status-success bg-status-success/10 glow-green";
        const history = Array.isArray(service.history) ? service.history : [];
        const pingText = Number(service.ping) || 0;
        const uptimeText = Number(service.uptime)?.toFixed(2) || "0.00";

        const historyDots = Array(30)
          .fill()
          .map((_, i) => {
            const day = history[i] || { status: "ok" };
            const color =
              day.status === "ok"
                ? "status-success"
                : day.status === "unstable"
                ? "status-warning"
                : "status-error";
            return `<div class="size-1.5 rounded-full bg-${color}"></div>`;
          })
          .join("");

        return `
        <tr class="hover:bg-white/5 transition-colors">
          <td class="h-[72px] px-4 py-2 text-white text-sm font-normal">${service.name}</td>
          <td class="h-[72px] px-4 py-2">
            <div class="inline-flex items-center gap-2 rounded-full ${statusClass} px-3 py-1.5 text-sm font-normal">
              <span>${statusText}</span>
            </div>
          </td>
          <td class="h-[72px] px-4 py-2 text-[#9aa7bc]">${pingText}</td>
          <td class="h-[72px] px-4 py-2 text-[#9aa7bc]">${uptimeText}%</td>
          <td class="h-[72px] px-4 py-2">
            <div class="flex gap-1">${historyDots}</div>
          </td>
        </tr>`;
      })
      .join("");

    const html = template
      .replace(/{{GLOBAL_STATUS_TEXT}}/g, globalStatusText)
      .replace(/{{LAST_UPDATE}}/g, lastUpdate)
      .replace(/{{TOTAL_SERVICES}}/g, serviceList.length.toString())
      .replace(/{{SERVICES_ROWS}}/g, serviceRows);

    res.send(html);
  } catch (error) {
    console.error("Rendering error:", error);
    res.status(500).send("Error loading status page");
  }
}

app.get("/status", (_req, res) => renderStatusPage(res));
app.get("/", (_req, res) => renderStatusPage(res));


/* ===========================
   COMMUNICATION DISTRIBUÉE
=========================== */

(async () => {
  try {
    await communication.initialize(storage, {
      mode: process.env.NODE_MODE || "agent"
    });
    console.log("🔗 Distributed communication layer active.");
  } catch (err) {
    console.error("❌ Distributed initialization failed:", err);
  }
})();

// Recevoir batch chiffré
app.post("/api/ingest", async (req, res) => {
  try {
    const decrypted = await communication.decryptFromNode(req.body);
    storage.saveBatch(decrypted.batch || []);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Heartbeat
app.post("/heartbeat", (_req, res) => {
  res.status(200).json({
    status: "ok",
    timestamp: Date.now(),
    version: "1.0.0",
  });
});

// Register node
app.post("/register-node", async (req, res) => {
  try {
    const node = communication.addNode({
      id: req.body.id,
      url: req.body.url,
      publicKey: Buffer.from(req.body.publicKey, "base64"),
      metadata: req.body.metadata,
    });
    res.json({ success: true, node });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Liste des noeuds
app.get("/api/nodes", (_req, res) =>
  res.json({ success: true, nodes: communication.getKnownNodes() })
);


/* ===========================
   SERVEUR / SHUTDOWN
=========================== */
function isPortInUse(port) {
  return new Promise((resolve) => {
    const net = require("net");
    const tester = net
      .createServer()
      .once("error", (err) => resolve(err.code === "EADDRINUSE"))
      .once("listening", () => tester.close(() => resolve(false)))
      .listen(port, "0.0.0.0");
  });
}

if (require.main === module) {
  isPortInUse(PORT).then((inUse) => {
    if (inUse) {
      console.error(`❌ Port ${PORT} déjà utilisé !`);
      process.exit(1);
    }

    const server = app.listen(PORT, () => {
      console.log(`\n🚀 APIUpBot running on http://localhost:${PORT}`);
      console.log(`📊 Dashboard ➜ http://localhost:${PORT}/status`);
    });

    process.on("SIGINT", async () => {
      console.log("\n🛑 Shutdown...");
      await communication.shutdown();
      server.close(() => process.exit(0));
    });
  });
}

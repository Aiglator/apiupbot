/**
 * APIUpBot Endpoint Detector
 * Détecte automatiquement les endpoints depuis le fichier parent
 */

const fs = require("fs");
const path = require("path");

/**
 * Détecte les endpoints Express dans un fichier JS
 * @param {string} filePath - Chemin du fichier à analyser
 * @returns {Array} Liste des endpoints détectés
 */
function detectEndpoints(filePath) {
  try {
    const content = fs.readFileSync(filePath, "utf-8");
    const endpoints = [];

    // Patterns pour détecter les routes Express
    const patterns = [
      // app.get("/path", ...)
      /app\.(get|post|put|delete|patch|options|head)\s*\(\s*["']([^"']+)["']/g,
      // router.get("/path", ...)
      /router\.(get|post|put|delete|patch|options|head)\s*\(\s*["']([^"']+)["']/g,
      // app.use("/path", ...)
      /app\.use\s*\(\s*["']([^"']+)["']/g,
    ];

    patterns.forEach((pattern) => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const method = match[1] ? match[1].toUpperCase() : "USE";
        const route = match[2] || match[1];

        // Éviter les doublons
        if (!endpoints.find((e) => e.method === method && e.path === route)) {
          endpoints.push({
            method,
            path: route,
            fullPath: route.startsWith("/") ? route : `/${route}`,
          });
        }
      }
    });

    return endpoints;
  } catch (error) {
    console.error(`[detector] Erreur lors de la lecture de ${filePath}:`, error.message);
    return [];
  }
}

/**
 * Détecte automatiquement le fichier principal de l'application
 * @returns {string|null} Chemin du fichier principal
 */
function detectMainFile() {
  const possibleFiles = [
    "server.js",
    "app.js",
    "index.js",
    "main.js",
    "src/server.js",
    "src/app.js",
    "src/index.js",
  ];

  // Chercher dans le répertoire parent
  const parentDir = path.dirname(require.main.filename);

  for (const file of possibleFiles) {
    const fullPath = path.join(parentDir, file);
    if (fs.existsSync(fullPath)) {
      return fullPath;
    }
  }

  // Si rien trouvé, utiliser le fichier qui a lancé le script
  return require.main.filename;
}

/**
 * Scanne récursivement un répertoire pour trouver des routes
 * @param {string} dir - Répertoire à scanner
 * @param {Array} routes - Tableau pour stocker les routes
 * @returns {Array} Routes trouvées
 */
function scanDirectory(dir, routes = []) {
  try {
    const files = fs.readdirSync(dir);

    files.forEach((file) => {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory() && !file.startsWith(".") && file !== "node_modules") {
        scanDirectory(fullPath, routes);
      } else if (file.endsWith(".js")) {
        const endpoints = detectEndpoints(fullPath);
        if (endpoints.length > 0) {
          routes.push({
            file: fullPath,
            endpoints,
          });
        }
      }
    });

    return routes;
  } catch (error) {
    console.error(`[detector] Erreur lors du scan de ${dir}:`, error.message);
    return routes;
  }
}

/**
 * Détecte tous les endpoints de l'application
 * @param {Object} options - Options de détection
 * @returns {Object} Résultat de la détection
 */
function detectAllEndpoints(options = {}) {
  const { targetFile = null, scanAll = false } = options;

  let endpoints = [];

  if (targetFile) {
    // Détection dans un fichier spécifique
    endpoints = detectEndpoints(targetFile);
  } else if (scanAll) {
    // Scan complet du projet
    const projectRoot = process.cwd();
    const routes = scanDirectory(projectRoot);
    endpoints = routes.flatMap((r) => r.endpoints);
  } else {
    // Détection automatique du fichier principal
    const mainFile = detectMainFile();
    if (mainFile) {
      console.log(`[detector] Analyse de ${mainFile}`);
      endpoints = detectEndpoints(mainFile);
    }
  }

  return {
    count: endpoints.length,
    endpoints: endpoints.sort((a, b) => a.path.localeCompare(b.path)),
    timestamp: new Date().toISOString(),
  };
}

/**
 * Génère les services pour APIUpBot depuis les endpoints détectés
 * @param {Array} endpoints - Endpoints détectés
 * @param {string} baseUrl - URL de base du serveur
 * @returns {Array} Services formatés pour APIUpBot
 */
function generateServicesFromEndpoints(endpoints, baseUrl = "http://localhost:3000") {
  return endpoints
    .filter((e) => e.method === "GET") // Seulement les endpoints GET pour le monitoring
    .map((endpoint) => ({
      name: `${endpoint.method} ${endpoint.path}`,
      url: `${baseUrl}${endpoint.fullPath}`,
      method: endpoint.method,
      expectedStatus: 200,
    }));
}

/**
 * Affiche les endpoints détectés de manière formatée
 * @param {Object} detection - Résultat de detectAllEndpoints
 */
function displayEndpoints(detection) {
  console.log("\n╔════════════════════════════════════════╗");
  console.log("║   🔍 Endpoints Détectés Automatiquement ║");
  console.log("╚════════════════════════════════════════╝\n");

  if (detection.count === 0) {
    console.log("❌ Aucun endpoint détecté");
    return;
  }

  console.log(`✅ ${detection.count} endpoint(s) trouvé(s):\n`);

  detection.endpoints.forEach((endpoint, index) => {
    const methodColor = {
      GET: "\x1b[32m", // Vert
      POST: "\x1b[33m", // Jaune
      PUT: "\x1b[36m", // Cyan
      DELETE: "\x1b[31m", // Rouge
      PATCH: "\x1b[35m", // Magenta
    };

    const color = methodColor[endpoint.method] || "\x1b[37m";
    const reset = "\x1b[0m";

    console.log(
      `  ${index + 1}. ${color}${endpoint.method.padEnd(7)}${reset} ${endpoint.fullPath}`
    );
  });

  console.log("");
}

// Export
module.exports = {
  detectEndpoints,
  detectMainFile,
  scanDirectory,
  detectAllEndpoints,
  generateServicesFromEndpoints,
  displayEndpoints,
};

// Mode standalone pour tester
if (require.main === module) {
  const detection = detectAllEndpoints({ scanAll: false });
  displayEndpoints(detection);

  console.log("\n📊 Services générés pour APIUpBot:");
  const services = generateServicesFromEndpoints(detection.endpoints);
  console.log(JSON.stringify(services, null, 2));
}

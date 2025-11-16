/**
 * Express route scanner utility.
 * Automatically detects all registered routes in an Express app.
 */

function scanExpressEndpoints(app) {
  const routes = [];

  if (!app || !app._router || !app._router.stack) {
    return routes;
  }

  try {
    app._router.stack.forEach((middleware) => {
      if (middleware.route) {
        const methods = Object.keys(middleware.route.methods)
          .map((method) => method.toUpperCase())
          .join(", ");

        routes.push({
          path: middleware.route.path,
          methods,
        });
      } else if (middleware.name === "router" && middleware.handle.stack) {
        middleware.handle.stack.forEach((handler) => {
          if (handler.route) {
            const methods = Object.keys(handler.route.methods)
              .map((method) => method.toUpperCase())
              .join(", ");

            routes.push({
              path: handler.route.path,
              methods,
            });
          }
        });
      }
    });
  } catch (error) {
    console.error("Error scanning routes:", error.message);
  }

  return routes;
}

function formatRoutesForDisplay(routes) {
  if (!routes || routes.length === 0) {
    return "No routes found";
  }

  const divider = `${"=".repeat(50)}\n`;
  let output = "\nRegistered API Endpoints:\n";
  output += divider;

  routes.forEach((route, index) => {
    output += `${index + 1}. [${route.methods}] ${route.path}\n`;
  });

  output += divider;
  return output;
}

module.exports = {
  scanExpressEndpoints,
  formatRoutesForDisplay,
};

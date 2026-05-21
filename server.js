/**
 * server.js — Backend Node.js + Express
 * Práctica Unidad 4: El Servidor como Orquestador de IA
 *
 * Subtemas aplicados:
 *  4.1 — Estructuras de control en el servidor (if/else, switch)
 *  4.2 — Objetos del servidor (req, res, process)
 *  4.3 — Manejo de formularios POST
 *  4.4 — Respuesta del servidor (JSON)
 *  4.5 — Programación Orientada a Objetos (AIRequestHandler)
 */

const express    = require("express");
const cors       = require("cors");
const path       = require("path");
const AIRequestHandler = require("./AIRequestHandler");

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// ── Objeto de servidor (4.2) ─────────────────────────────────────────────────
const serverInfo = {
  name:      "AI Proposal Validator",
  version:   "1.0.0",
  node:      process.version,
  env:       process.env.NODE_ENV || "development",
  startedAt: new Date().toISOString(),
};

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/server-info", (req, res) => {
  res.json({ success: true, server: serverInfo });
});

// ── POST /validate — núcleo de la práctica ────────────────────────────────────
app.post("/validate", (req, res) => {
  const { proposal, projectName, category } = req.body;

  // 4.1 — if/else: validar presencia de datos
  if (!proposal || typeof proposal !== "string") {
    return res.status(400).json({
      success: false,
      stage:   "input_check",
      error:   "El campo 'proposal' es obligatorio y debe ser texto.",
    });
  }

  // 4.5 — Instanciar clase y sanitizar
  const handler = new AIRequestHandler(
    proposal,
    projectName || "Proyecto sin nombre",
    category    || "General"
  );
  handler.sanitize();

  // 4.1 — if/else: validar mínimo de palabras
  const validation = handler.validate(10);
  if (!validation.valid) {
    return res.status(422).json({
      success:   false,
      stage:     "validation",
      error:     validation.message,
      wordCount: validation.wordCount,
      hint:      "Describe tu propuesta con mayor detalle (mínimo 10 palabras).",
    });
  }

  // 4.1 — switch: clasificar nivel de la propuesta
  const wc = validation.wordCount;
  let proposalLevel;
  switch (true) {
    case wc < 30:
      proposalLevel = { label: "Básica",       score: 1, tip: "Agrega más detalles técnicos." };
      break;
    case wc < 70:
      proposalLevel = { label: "Intermedia",   score: 2, tip: "Buena descripción. Añade casos de uso." };
      break;
    case wc < 150:
      proposalLevel = { label: "Detallada",    score: 3, tip: "Excelente nivel de detalle." };
      break;
    default:
      proposalLevel = { label: "Muy completa", score: 4, tip: "Lista para evaluación completa." };
  }

  // 4.5 — buildPayload encapsula el objeto listo para Gemini
  const payload = handler.buildPayload();

  // 4.4 — Respuesta del servidor
  return res.status(200).json({
    success: true,
    message: "Datos Listos para Gemini API",
    validation: {
      wordCount:     wc,
      message:       validation.message,
      proposalLevel: proposalLevel.label,
      levelScore:    proposalLevel.score,
      tip:           proposalLevel.tip,
    },
    sanitizedPreview: handler.cleanText.slice(0, 200) +
                      (handler.cleanText.length > 200 ? "…" : ""),
    readyPayload: {
      model:    payload.model,
      metadata: payload.metadata,
      apiKeyNote: "API Key protegida en variables de entorno del servidor (process.env.GEMINI_API_KEY)",
    },
    server: serverInfo,
  });
});

app.use((req, res) => {
  res.status(404).json({ success: false, error: "Ruta no encontrada." });
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});

module.exports = app;

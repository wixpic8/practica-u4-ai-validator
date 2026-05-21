/**
 * AIRequestHandler — Clase encargada de recibir, sanitizar y encapsular
 * propuestas de proyectos de IA antes de enviarlas a un modelo de lenguaje.
 *
 * Subtema 4.5: Programación Orientada a Objetos en el servidor.
 */
class AIRequestHandler {
  /**
   * @param {string} rawText - Texto crudo ingresado por el usuario
   * @param {string} projectName - Nombre del proyecto (opcional)
   * @param {string} category - Categoría del proyecto
   */
  constructor(rawText, projectName = "Sin nombre", category = "General") {
    this.rawText    = rawText;
    this.projectName = projectName;
    this.category   = category;
    this.timestamp  = new Date().toISOString();
    this.sanitized  = false;

    // Resultado final listo para la API
    this.payload    = null;
  }

  /**
   * Sanitiza el texto: elimina caracteres especiales peligrosos,
   * normaliza espacios y recorta extremos.
   * @returns {AIRequestHandler} this — permite encadenamiento
   */
  sanitize() {
    let text = this.rawText;

    // 1. Eliminar etiquetas HTML/script (prevención XSS básica)
    text = text.replace(/<[^>]*>/g, "");

    // 2. Eliminar caracteres de control y nulos
    text = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");

    // 3. Eliminar caracteres que podrían causar prompt injection
    //    (comillas triples, secuencias de escape de prompts conocidas)
    text = text.replace(/```/g, "");
    text = text.replace(/\{\{.*?\}\}/g, "");   // template injection
    text = text.replace(/\[INST\]|\[\/INST\]/gi, "");

    // 4. Normalizar espacios múltiples y saltos de línea excesivos
    text = text.replace(/[ \t]+/g, " ");
    text = text.replace(/\n{3,}/g, "\n\n");
    text = text.trim();

    this.cleanText = text;
    this.sanitized = true;
    return this;
  }

  /**
   * Cuenta las palabras del texto limpio.
   * @returns {number} cantidad de palabras
   */
  countWords() {
    if (!this.sanitized) this.sanitize();
    return this.cleanText
      .split(/\s+/)
      .filter(w => w.length > 0).length;
  }

  /**
   * Valida que el texto tenga al menos `minWords` palabras.
   * @param {number} minWords
   * @returns {{ valid: boolean, wordCount: number, message: string }}
   */
  validate(minWords = 10) {
    const wordCount = this.countWords();
    if (wordCount < minWords) {
      return {
        valid: false,
        wordCount,
        message: `El texto tiene ${wordCount} palabra(s). Se requieren al menos ${minWords}.`,
      };
    }
    return {
      valid: true,
      wordCount,
      message: `Validación correcta: ${wordCount} palabras detectadas.`,
    };
  }

  /**
   * Construye el payload final listo para enviarse a Gemini API.
   * @param {string} systemInstruction - Instrucción de sistema adicional
   * @returns {object} payload JSON
   */
  buildPayload(systemInstruction = "") {
    if (!this.sanitized) this.sanitize();

    const prompt = [
      `Proyecto: ${this.projectName}`,
      `Categoría: ${this.category}`,
      ``,
      `Propuesta del usuario:`,
      this.cleanText,
    ].join("\n");

    this.payload = {
      model: "gemini-1.5-flash",    // modelo destino
      systemInstruction: systemInstruction ||
        "Eres un evaluador experto de proyectos de Inteligencia Artificial. " +
        "Analiza la propuesta recibida y proporciona retroalimentación constructiva " +
        "sobre su viabilidad técnica, impacto potencial y áreas de mejora.",
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 1024,
      },
      metadata: {
        projectName:  this.projectName,
        category:     this.category,
        wordCount:    this.countWords(),
        processedAt:  this.timestamp,
        sanitized:    true,
      },
    };

    return this.payload;
  }

  /**
   * Representación en texto del objeto (útil para logging).
   * @returns {string}
   */
  toString() {
    return `[AIRequestHandler] project="${this.projectName}" ` +
           `words=${this.countWords()} sanitized=${this.sanitized}`;
  }
}

module.exports = AIRequestHandler;

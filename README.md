# 🤖 Práctica U4 — El Servidor como Orquestador de IA

**ITCM × Google Build with AI 2025 · Lenguajes y Autómatas II**

Aplicación web que recibe propuestas de proyectos de IA, las valida,
sanitiza y las encapsula listas para ser enviadas a **Gemini API**.

---

## 🚀 Demo en vivo

> [Enlace a Vercel — completar tras despliegue]

---

## 📦 Instalación local

```bash
git clone https://github.com/TU_USUARIO/practica-u4-ai-validator.git
cd practica-u4-ai-validator
npm install
npm start
# Abrir http://localhost:3000
```

---

## 📋 Estructura del proyecto

```
practica-u4-ai-validator/
├── server.js            # Backend Express (4.1, 4.2, 4.3, 4.4)
├── AIRequestHandler.js  # Clase OOP (4.5)
├── public/
│   └── index.html       # Frontend con formulario (4.3)
├── vercel.json          # Config de despliegue
├── package.json
└── README.md
```

---

## 📚 Parte 1 — Investigación Teórica

### 1. ¿Cómo cambia la lógica del servidor al consumir una API de base de datos vs. una API de IA (como Gemini)?

Aunque ambas son APIs HTTP, la **naturaleza de los datos y el flujo de control** cambia radicalmente:

| Aspecto | API de Base de Datos (ej. PostgreSQL REST, Firebase) | API de IA (ej. Gemini, OpenAI) |
|---|---|---|
| **Tipo de consulta** | Estructurada: `SELECT`, `INSERT`, filtros exactos | No estructurada: texto libre, intención, contexto |
| **Respuesta** | Determinista — el mismo query siempre devuelve lo mismo | No determinista — la misma entrada puede producir distintas salidas |
| **Latencia** | Baja (ms) con índices correctos | Alta (1-30 s) según modelo y longitud |
| **Formato de entrada** | SQL / JSON con esquema fijo | Prompt de texto + parámetros de generación |
| **Formato de respuesta** | Rows / documentos JSON predecibles | Texto generado + metadatos de tokens |
| **Gestión de estado** | El servidor controla transacciones ACID | El servidor debe construir el historial de conversación manualmente |
| **Manejo de errores** | Errores deterministas (clave duplicada, timeout) | Errores de contenido (safety filter, max tokens, rate limit) |
| **Costo por llamada** | Fijo (infraestructura propia) | Variable según tokens consumidos |

**Implicación práctica para el servidor:** con una API de BD, el backend actúa como *traductor* (petición HTTP → SQL → JSON). Con una API de IA, actúa como *orquestador*: debe limpiar la entrada del usuario, construir un prompt estructurado, enviar la llamada de forma asíncrona, gestionar la espera, interpretar la respuesta en texto libre y transformarla en algo útil para el frontend. La complejidad del servidor aumenta considerablemente.

---

### 2. ¿Por qué es una vulnerabilidad grave exponer una API Key en el frontend y cómo ayuda el backend a protegerla?

**El problema:** Una API Key es una credencial de autenticación. Si se incluye directamente en el código JavaScript del navegador (en el HTML, en un archivo `.js` o incluso ofuscada), **cualquier persona puede extraerla** usando las herramientas de desarrollo del navegador (DevTools → Network / Sources). Una vez expuesta:

- Cualquiera puede realizar llamadas a la API en nombre tuyo, generando costos económicos directos (las APIs de IA cobran por token).
- Un atacante puede agotar tu cuota o alcanzar el límite de facturación.
- Dependiendo de los permisos de la key, podría acceder a datos privados, modificar modelos o eliminar recursos.
- No hay forma de saber quién usó la clave o cuándo — el log de auditoría queda comprometido.

**Por qué el frontend nunca puede ocultar un secreto:**  
El código JavaScript que corre en el navegador es completamente público. No existe ofuscación que sea verdaderamente segura; cualquier desarrollador puede inspeccionarlo, depurarlo o hacer ingeniería inversa.

**Cómo protege el backend:**  
El servidor actúa como un *proxy seguro*:

```
Usuario → [Navegador] → POST /validate (texto) → [Servidor Node.js]
                                                        ↓
                                              Lee process.env.GEMINI_API_KEY
                                                        ↓
                                              → Gemini API (con API Key en header)
                                                        ↓
                              [Servidor] ← Respuesta de Gemini
                                  ↓
                         Respuesta JSON al usuario (sin exponer la key)
```

La API Key vive únicamente en las **variables de entorno del servidor** (`process.env.GEMINI_API_KEY`). El cliente nunca la ve, nunca la recibe, nunca la toca. En Vercel se configura en el dashboard bajo "Environment Variables" — están cifradas en reposo y solo son accesibles en tiempo de ejecución del servidor.

---

### 3. ¿Qué es Google AI Studio y para qué sirve en el flujo de desarrollo?

**Google AI Studio** ([aistudio.google.com](https://aistudio.google.com)) es la plataforma web oficial de Google para prototipado rápido con modelos de IA generativa de la familia Gemini. Es gratuita para experimentación.

**Funciones principales:**

| Función | Descripción |
|---|---|
| **Prompt Playground** | Interfaz visual para probar prompts de forma interactiva sin escribir código |
| **Ajuste de parámetros** | Control visual de `temperature`, `topP`, `maxOutputTokens` en tiempo real |
| **Historial de chats** | Prueba conversaciones multi-turno para ver cómo se comporta el modelo |
| **Obtención de API Key** | Genera y gestiona las API Keys de Gemini de forma segura |
| **"Get code"** | Exporta el prompt actual como código en Python, JavaScript o curl, listo para copiar |
| **Tuning (fine-tuning)** | Permite entrenar versiones especializadas del modelo con tus propios datos |
| **Comparación de modelos** | Prueba Gemini 1.5 Flash, Pro y Ultra side-by-side |

**Posición en el flujo de desarrollo:**

```
1. Google AI Studio (diseñar y probar el prompt)
       ↓
2. Copiar código generado → integrar en el backend (server.js)
       ↓
3. API Key del Studio → variable de entorno del servidor
       ↓
4. Usuario → Frontend → Servidor → Gemini API → Respuesta
```

En resumen, AI Studio reduce el tiempo de prototipado de horas a minutos: el desarrollador experimenta visualmente, refina el prompt, y cuando está satisfecho, exporta el código listo para integrarse en el servidor.

---

## 🏗️ Parte 2 — Desarrollo Técnico

### Subtemas aplicados

| Subtema | Archivo | Implementación |
|---|---|---|
| **4.1** Estructuras de control | `server.js` | `if/else` para validar entrada y mínimo de palabras; `switch` para clasificar nivel de propuesta |
| **4.2** Objetos del servidor | `server.js` | Objeto `serverInfo` con `process.version`, `process.env`; uso de `req` y `res` de Express |
| **4.3** Formularios POST | `public/index.html` + `server.js` | Formulario HTML → `fetch` POST → `express.json()` + `express.urlencoded()` |
| **4.4** Respuesta del servidor | `server.js` | `res.json()` con mensaje "Datos Listos para Gemini API" y payload estructurado |
| **4.5** POO | `AIRequestHandler.js` | Clase con constructor, métodos `sanitize()`, `validate()`, `buildPayload()`, `toString()` |

### Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/` | Sirve el frontend HTML |
| `GET` | `/server-info` | Info del entorno de servidor |
| `POST` | `/validate` | Núcleo: valida, sanitiza y empaqueta la propuesta |

### Ejemplo de petición POST

```bash
curl -X POST http://localhost:3000/validate \
  -H "Content-Type: application/json" \
  -d '{
    "projectName": "MediAssist AI",
    "category": "Salud",
    "proposal": "Sistema de IA que analiza síntomas descritos por el paciente y sugiere posibles diagnósticos preliminares, ayudando a los médicos rurales con acceso limitado a especialistas."
  }'
```

### Ejemplo de respuesta exitosa

```json
{
  "success": true,
  "message": "Datos Listos para Gemini API",
  "validation": {
    "wordCount": 32,
    "message": "Validación correcta: 32 palabras detectadas.",
    "proposalLevel": "Intermedia",
    "levelScore": 2,
    "tip": "Buena descripción. Añade casos de uso."
  },
  "sanitizedPreview": "Sistema de IA que analiza síntomas descritos por...",
  "readyPayload": {
    "model": "gemini-1.5-flash",
    "metadata": {
      "projectName": "MediAssist AI",
      "category": "Salud",
      "wordCount": 32,
      "processedAt": "2025-05-13T...",
      "sanitized": true
    },
    "apiKeyNote": "API Key protegida en variables de entorno del servidor"
  }
}
```

---

## ☁️ Parte 3 — Despliegue en Vercel

```bash
# 1. Instalar Vercel CLI
npm install -g vercel

# 2. Desde la carpeta del proyecto
vercel

# 3. Seguir el wizard:
#    - Link to existing project? No
#    - Project name: practica-u4-ai-validator
#    - Framework: Other
#    - Build command: (dejar vacío)
#    - Output directory: public

# 4. Agregar variable de entorno (cuando tengas la API Key):
vercel env add GEMINI_API_KEY
```

---

## 📝 Commits sugeridos (mínimo 3)

```
git init
git add .gitignore package.json
git commit -m "feat: estructura inicial del proyecto"

git add AIRequestHandler.js
git commit -m "feat(oop): clase AIRequestHandler con sanitize, validate y buildPayload"

git add server.js public/index.html
git commit -m "feat: servidor Express con POST /validate y formulario HTML"

git add vercel.json README.md
git commit -m "docs: README con teoría, configuración y vercel.json para despliegue"
```

---

## 👥 Autores

- Estudiante: _(tu nombre)_
- Matrícula: _(tu matrícula)_
- Docente: _(nombre del profesor)_
- Asignatura: Lenguajes y Autómatas II — ITCM

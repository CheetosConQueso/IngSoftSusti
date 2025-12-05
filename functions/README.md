# ☁️ Firebase Cloud Functions para JobMatch

Este directorio contiene las Cloud Functions automatizadas que ejecutan tareas periódicas en el backend.

## 📋 Funciones Disponibles

### 1. **dailyJobSearch** (Diariamente a las 00:00 UTC)

- **Propósito**: Busca nuevas ofertas de empleo automáticamente
- **Frecuencia**: Cada día a medianoche
- **Acción**:
  - Consulta preferencias de todos los usuarios
  - Busca empleos en JSearch API basado en cada usuario
  - Almacena nuevas ofertas en Firestore
  - Registra búsquedas realizadas

### 2. **dailyNotifications** (Diariamente a las 08:00 UTC)

- **Propósito**: Envía notificaciones por email con ofertas personalizadas
- **Frecuencia**: Cada día a las 8:00 AM
- **Acción**:
  - Obtiene empleos de las últimas 24 horas
  - Filtra por preferencias del usuario
  - Aplica algoritmo de matching
  - Envía email con Resend
  - Registra envíos en emailLogs

### 3. **weeklyMarketReport** (Semanalmente, Lunes 10:00 UTC)

- **Propósito**: Genera reportes semanales del mercado
- **Frecuencia**: Cada lunes a las 10:00 AM
- **Acción**:
  - Analiza datos de los últimos 7 días
  - Calcula top skills, salarios, empresas
  - Envía reporte a usuarios premium
  - Incluye trends y recomendaciones

### 4. **cleanupOldJobs** (Semanalmente, Domingo 03:00 UTC)

- **Propósito**: Elimina ofertas antiguas (>30 días)
- **Frecuencia**: Cada domingo a las 3:00 AM
- **Acción**:
  - Busca empleos con más de 30 días
  - Los elimina de Firestore
  - Mantiene la base de datos limpia

### 5. **manualJobSearch** (HTTP Endpoint)

- **Propósito**: Búsqueda manual de empleos
- **Método**: POST
- **Endpoint**: `/manualJobSearch`
- **Body**:
  ```json
  {
    "keywords": "React",
    "location": "Madrid",
    "limit": 10
  }
  ```

## 🚀 Instalación y Configuración

### 1. Instalar Firebase CLI

```bash
npm install -g firebase-tools
```

### 2. Instalar dependencias de Functions

```bash
cd functions
npm install
```

### 3. Configurar Firebase

```bash
firebase login
firebase init functions
```

### 4. Compilar TypeScript

```bash
cd functions
npm run build
```

## 🧪 Testing Local

```bash
# Terminal 1: Emulador de Cloud Functions
npm run serve

# Terminal 2: Ver logs en tiempo real
npm run logs

# Terminal 3: Probar manualmente
curl -X POST http://localhost:5001/YOUR-PROJECT/us-central1/manualJobSearch \
  -H "Content-Type: application/json" \
  -d '{"keywords":"React","location":"Remote"}'
```

## 🌐 Desplegar a Producción

```bash
firebase deploy --only functions
```

### Monitorear despliegue

```bash
firebase functions:log
```

## 📊 Estructura de Datos

### Colecciones utilizadas:

**users** - Información de usuarios y preferencias

```json
{
  "uid": "user123",
  "name": "Juan García",
  "email": "juan@example.com",
  "preferences": {
    "keywords": ["React", "TypeScript"],
    "locations": ["Madrid", "Remoto"],
    "minSalary": 40000,
    "maxSalary": 80000,
    "enableNotifications": true,
    "emailFrequency": "daily"
  }
}
```

**jobs** - Ofertas de empleo

```json
{
  "id": "job123",
  "title": "Senior React Developer",
  "company": "Tech Corp",
  "location": "Madrid",
  "salary": { "min": 50000, "max": 70000, "currency": "EUR" },
  "postedDate": "2024-01-15",
  "source": "jsearch",
  "addedAt": "2024-01-15T00:00:00Z"
}
```

**emailLogs** - Registro de emails enviados

```json
{
  "userId": "user123",
  "userEmail": "juan@example.com",
  "sentAt": "2024-01-15T08:00:00Z",
  "jobsCount": 5,
  "status": "sent"
}
```

**jobSearches** - Historial de búsquedas

```json
{
  "userId": "user123",
  "searchDate": "2024-01-15T00:00:00Z",
  "keywords": ["React"],
  "jobsFound": 12
}
```

## 🔧 Variables de Entorno

Crear archivo `.env` en `functions/`:

```
JSEARCH_API_KEY=your_api_key
RESEND_API_KEY=your_resend_key
FIREBASE_PROJECT_ID=your_project_id
```

Acceder en funciones:

```typescript
const apiKey = process.env.JSEARCH_API_KEY;
```

## 📈 Integración con JSearch API

```typescript
import axios from 'axios';

async function searchJobs(keyword: string) {
  const options = {
    method: 'GET',
    url: 'https://jsearch.p.rapidapi.com/search',
    params: {
      query: keyword,
      page: '1',
      num_pages: '1',
    },
    headers: {
      'X-RapidAPI-Key': process.env.JSEARCH_API_KEY,
      'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
    },
  };

  const response = await axios.request(options);
  return response.data.data;
}
```

## 📧 Integración con Resend

```typescript
import axios from 'axios';

async function sendEmail(to: string, subject: string, html: string) {
  const response = await axios.post(
    'https://api.resend.com/emails',
    {
      from: 'noreply@jobmatch.app',
      to: to,
      subject: subject,
      html: html,
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
    }
  );

  return response.data;
}
```

## 🔐 Seguridad

- ✅ Usa Firebase Authentication para autorización
- ✅ Valida permisos en Firestore rules
- ✅ Almacena API keys en variables de entorno
- ✅ Limita rate limits en endpoints HTTP
- ✅ Registra todas las operaciones

## 📝 Próximas Mejoras

- [ ] Integración real con JSearch API
- [ ] Envío real de emails con Resend
- [ ] Implementar algoritmo ML para scoring
- [ ] Soporte para múltiples idiomas
- [ ] Estadísticas avanzadas y reportes PDF
- [ ] Webhooks para integraciones externas

## 🆘 Troubleshooting

**Error: "Cannot find module 'firebase-admin'"**

```bash
npm install firebase-admin firebase-functions
```

**Error: "Emulator not found"**

```bash
firebase emulators:start --import=./seed_data
```

**Functions no se deplegan**

```bash
firebase deploy --only functions --debug
```

## 📚 Referencias

- [Firebase Cloud Functions Docs](https://firebase.google.com/docs/functions)
- [Pub/Sub Scheduling](https://firebase.google.com/docs/functions/schedule-functions)
- [Firestore Best Practices](https://firebase.google.com/docs/firestore/best-practices)
- [JSearch API](https://rapidapi.com/letscrape-6bvm/api/jsearch)

# 🚀 Configuración de Cloud Functions - ChapaTuChamba

## Descripción General

Este proyecto implementa un sistema completo de procesamiento de ofertas de empleo:

1. **Búsqueda**: Google Cloud Talent Solution API
2. **Validación**: Filtrado por expiración, disponibilidad de sitio web
3. **Personalización**: Matching según preferencias del usuario
4. **Notificación**: Envío de emails con Resend API

## 📋 Pasos de Configuración

### 1. Configurar Variables de Entorno en Firebase

```bash
cd functions

# Establece la API key de Resend
firebase functions:config:set resend.api_key="re_ABZCSZ5w_EQ2shfJ7h8Vpvt64Sja6wQma"

# O crea un archivo .env.local
cp .env .env.local
```

### 2. Instalar Dependencias

```bash
cd functions
npm install

# O si usas yarn
yarn install
```

### 3. Compilar TypeScript

```bash
npm run build
```

### 4. Probar Localmente

```bash
# Inicia el emulador de funciones
npm run serve

# O usa el shell interactivo
npm run shell
```

### 5. Desplegar a Firebase

```bash
# Desde la raíz del proyecto
firebase deploy --only functions

# O solo las nuevas funciones
firebase deploy --only functions:syncJobsFromTalentSolution
```

## 🔧 Servicios Implementados

### `talentSolutionService.ts`

- Búsqueda de empleos desde Google Cloud Talent Solution API
- Métodos:
  - `searchJobs()` - Búsqueda con parámetros
  - `getJobDetails()` - Detalles de un trabajo específico
  - `listAllJobs()` - Listar todos los empleos

### `jobValidationService.ts`

- Validación y filtrado de empleos
- Verificación de:
  - Expiración del puesto
  - Disponibilidad del sitio web
  - Campos requeridos
  - Calidad de datos

### `resendService.ts`

- Envío de emails con Resend API
- Métodos:
  - `sendJobNotification()` - Notificación con ofertas
  - `sendJobReport()` - Reporte semanal/mensual
  - HTML templating con estilos responsivos

### `jobMatchingService.ts`

- Matching entre empleos y preferencias del usuario
- Cálculo de puntuación (0-100):
  - Ubicación: 20 puntos
  - Tipo de empleo: 15 puntos
  - Palabras clave: 25 puntos
  - Habilidades: 20 puntos
  - Salario: 20 puntos

### `firestoreService.ts`

- Almacenamiento en Firestore
- Colecciones:
  - `jobs_raw` - Empleos sin procesar
  - `jobs_clean` - Empleos validados
  - `jobs_matched` - Empleos personalizados por usuario
  - `user_preferences` - Preferencias de búsqueda
  - `notification_logs` - Historial de notificaciones

## 📊 Estructura de Datos

### RawJob

```typescript
{
  id: string;
  sourceId: string;
  externalId: string;
  title: string;
  company: string;
  location: string;
  description: string;
  salaryMin?: number;
  salaryMax?: number;
  employmentType: 'full-time' | 'part-time' | 'contract' | ...;
  skills?: string[];
  jobUrl: string;
  postedDate: Date;
  expiryDate?: Date;
  rawData: any; // Datos originales de la fuente
  fetchedAt: Date;
}
```

### CleanJob (extends RawJob)

```typescript
{
  // + campos de RawJob
  isValid: boolean;
  validatedAt: Date;
  isExpired: boolean;
  isWebsiteAvailable: boolean;
  websiteCheckDate: Date;
}
```

### MatchedJob (extends CleanJob)

```typescript
{
  // + campos de CleanJob
  userId: string;
  matchScore: number; // 0-100
  matchReasons: string[];
}
```

## 🔄 Flujo de Procesamiento

```
┌─────────────────────────────┐
│ Google Talent Solution API  │
└──────────────┬──────────────┘
               │ searchJobs()
               ▼
┌─────────────────────────────┐
│  jobs_raw Collection        │◄────── saveRawJobs()
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│ Job Validation Service      │
│ - Expiración                │
│ - Website disponible        │
│ - Validación de campos      │
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│  jobs_clean Collection      │◄────── saveCleanJobs()
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│ Job Matching Service        │
│ - Score por preferencias    │
│ - Ranking relevancia        │
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│  jobs_matched Collection    │◄────── saveMatchedJobs()
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│ Email Notification Service  │
│ - Resend API                │
│ - HTML templating           │
└──────────────┬──────────────┘
               │
               ▼
┌─────────────────────────────┐
│ Usuario recibe email ✉️     │
└─────────────────────────────┘
```

## ⏰ Funciones Programadas

### `sendJobNotifications` - Cada 6 horas

Envía notificaciones personalizadas según:

- Frecuencia de email del usuario (daily/weekly/monthly)
- Máximo de ofertas por notificación
- Formato preferido (summary/detailed)

### `sendWeeklyJobReport` - Cada lunes a las 9 AM

Reporte semanal con:

- Total de ofertas encontradas
- Salario promedio
- Top skills demandados
- Top 10 ofertas destacadas

### `sendMonthlyJobReport` - 1° de cada mes a las 9 AM

Reporte mensual con estadísticas completas del mes

## 🧪 Testing

### Test de sincronización

```bash
curl -X POST http://localhost:5001/chapatuchamba-cdd3a/us-central1/syncJobsFromTalentSolution \
  -H "Content-Type: application/json" \
  -d '{
    "query": "software engineer",
    "location": "San Francisco",
    "pageSize": 50
  }'
```

### Test de status

```bash
curl http://localhost:5001/chapatuchamba-cdd3a/us-central1/getSyncStatus
```

## 📁 Estructura de Carpetas

```
functions/
├── src/
│   ├── core/
│   │   └── firebase.ts          # Inicialización de Admin SDK
│   ├── services/
│   │   ├── talentSolutionService.ts
│   │   ├── jobValidationService.ts
│   │   ├── jobMatchingService.ts
│   │   ├── resendService.ts
│   │   └── firestoreService.ts
│   ├── api/
│   │   ├── syncApi.ts           # APIs HTTP
│   │   └── index.ts
│   ├── notifications/
│   │   ├── email.ts             # Funciones programadas
│   │   └── index.ts
│   ├── workers/                 # Funciones de background
│   ├── utils/
│   │   └── types.ts             # Tipos compartidos
│   └── index.ts                 # Punto de entrada
├── package.json
├── tsconfig.json
├── .env                         # Variables de entorno
└── lib/                         # Código compilado

```

## 🔐 Seguridad

- ✅ Service accounts separados para cada función
- ✅ Credenciales en variables de entorno
- ✅ Validación de entrada en APIs
- ✅ Logging detallado de errores
- ✅ Firestore Security Rules configuradas

## 📝 Logs

Ver logs en tiempo real:

```bash
firebase functions:log
```

## 🚨 Troubleshooting

### Error: "Service account file not found"

- Verifica que `chapatuchamba-cdd3a-545236e49c03.json` esté en `functions/`

### Error: "API not enabled"

- Habilita Google Cloud Talent Solution API en Google Cloud Console

### Error: "Permission denied"

- Verifica que el service account tenga roles:
  - `roles/cloudfunctions.developer`
  - `roles/iam.serviceAccountUser`
  - `roles/firestore.editor`

## 📚 Referencias

- [Firebase Functions Documentation](https://firebase.google.com/docs/functions)
- [Google Cloud Talent Solution API](https://cloud.google.com/talent-solution/docs/api)
- [Resend Documentation](https://resend.com/docs)
- [Firestore Security Rules](https://firebase.google.com/docs/firestore/security/start)

## 📧 Contacto y Soporte

Para reportar problemas o sugerencias, contacta a: soporte@chapatuchamba.com

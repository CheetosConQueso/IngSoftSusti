# ChapaTuChamba - Plataforma Inteligente de Empleos

Una plataforma moderna **con scraping y notificaciones automatizadas** que busca ofertas reales desde múltiples fuentes, las almacena en Firebase, y envía notificaciones personalizadas por email a los usuarios.

## ✨ Características Principales

### Para Estudiantes/Candidatos

- 🔍 **Búsqueda Avanzada**: Busca empleos desde API reales (JSearch, LinkedIn, Indeed)
- 💾 **Guardados Personalizados**: Guarda ofertas favoritas en Firebase
- 📧 **Notificaciones Automáticas**: Recibe ofertas que coinciden con tus preferencias
- 📊 **Reportes Inteligentes**: Análisis de mercado laboral semanal/mensual
- 🎯 **Matching Inteligente**: Recomendaciones basadas en tus habilidades

### Para Reclutadores/Empresas

- 📢 **Publicar Ofertas**: Publica directamente en la plataforma
- 👥 **Revisar Candidatos**: Accede a CVs y perfiles de candidatos
- 📈 **Analítica**: Trackea aplicaciones y engagement

### Para Administradores

- 🛡️ **Control Total**: Gestiona usuarios, reportes y contenido
- 📊 **Estadísticas**: Métricas de la plataforma
- ⚙️ **Configuración**: Parámetros globales

## 🚀 Tecnologías Utilizadas

- **Frontend**: React 19, TypeScript, Tailwind CSS
- **Build Tool**: Vite
- **Backend**: Firebase (Firestore, Auth, Storage)
- **APIs de Empleo**:
  - JSearch API (RapidAPI) - Real job listings
  - LinkedIn Jobs API (opcional)
  - Indeed API (opcional)
- **Email**: Resend.com - Notificaciones transaccionales
- **Utilidades**: Axios, date-fns

## 📋 Requisitos Previos

- Node.js 16+
- npm o yarn
- Cuenta Firebase (gratuita)
- API Keys opcionales:
  - JSearch API (RapidAPI): Para scraping de empleos
  - Resend: Para envío de emails

## ⚡ Instalación Rápida

### 1. Clonar y preparar el proyecto

```powershell
cd c:\Users\tu-usuario\Downloads\proyecto
npm install
```

> Nota: este repositorio está organizado en dos partes:
- La aplicación web en la raíz (`src/`) (Vite + React)
- Las Cloud Functions en `functions/` (TypeScript)

Para instalar dependencias y compilar ambos paquetes usa:

```powershell
# Instala dependencias raíz (frontend + herramientas)
npm install

# Instala dependencias de Cloud Functions y compila
cd functions
npm install
npm run build

# Volver al root
cd ..
```

### 2. Configurar Variables de Entorno

Crea un archivo `.env.local` en la raíz:

```env
# Firebase (Obligatorio)
VITE_FIREBASE_API_KEY=tu_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=tu_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=tu_project_id
VITE_FIREBASE_STORAGE_BUCKET=tu_bucket.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=tu_sender_id
VITE_FIREBASE_APP_ID=tu_app_id

# APIs de Empleo (Opcional - usa datos simulados sin estas)
VITE_JSEARCH_API_KEY=tu_jsearch_api_key  # De RapidAPI

# Email (Opcional - modo simulación sin esto)
VITE_RESEND_API_KEY=tu_resend_api_key
```

### 3. Obtener API Keys

#### JSearch API (RapidAPI) - RECOMENDADO

```
1. Ir a https://rapidapi.com/letscrape-6bvm/api/jsearch
2. Subscribirse al plan FREE
3. Copiar la API Key
4. Pegarla en VITE_JSEARCH_API_KEY
```

#### Resend (Email)

```
1. Ir a https://resend.com
2. Crear cuenta gratuita
3. Crear API Key
4. Pegarla en VITE_RESEND_API_KEY
```

#### Firebase

```
1. Ir a https://firebase.google.com
2. Crear un nuevo proyecto
3. Habilitar: Authentication (Anonymous), Firestore, Storage
4. Copiar las credenciales a .env.local
```

### 4. Ejecutar en Desarrollo

```powershell
npm run dev
```

La app se abrirá en **http://localhost:3000/**

### 5. Compilar para Producción

```powershell
npm run build
npm run preview
```

## 🎯 Guía de Uso

### Iniciar Sesión (Simulación)

Ingresa en el campo de email:

- `student` → Acceso como Estudiante
- `recruiter` → Acceso como Reclutador
- `admin` → Acceso como Administrador

(La contraseña se ignora)

### Flujo de Estudiante

1. **Buscar** (Pestaña "Buscar Empleos")

   - Ingresa puesto: "Frontend Developer"
   - Ingresa ubicación: "remote" o "New York"
   - Selecciona ofertas que te interesen
   - Envía por email para guardarlas

2. **Guardar** (Pestaña "Guardados")

   - Accede a tus ofertas guardadas
   - Marca como "Applied" cuando te postules
   - Agrega notas sobre cada oferta

3. **Reportes** (Pestaña "Reportes")

   - Ve análisis del mercado laboral
   - Habilidades en demanda
   - Sueldos promedio
   - Nuevas oportunidades

4. **Preferencias** (Pestaña "Preferencias")
   - Configura palabras clave
   - Rango salarial deseado
   - Ubicaciones
   - Frecuencia de notificaciones (Daily/Weekly/Monthly)

## 📡 Servicios & APIs

### JobSearchService (`src/services/jobSearchService.ts`)

Busca empleos desde múltiples fuentes:

```typescript
import jobSearchService from '@/services/jobSearchService';

// Búsqueda simple
const jobs = await jobSearchService.searchJobs('React Developer', 'remote', 20);

// Búsqueda avanzada
const jobs = await jobSearchService.advancedSearch({
  keywords: 'TypeScript',
  location: 'New York',
  minSalary: 80000,
  datePosted: 'week',
});
```

### EmailNotificationService (`src/services/emailNotificationService.ts`)

Envía emails con ofertas:

```typescript
import emailNotificationService from '@/services/emailNotificationService';

// Notificación simple
const result = await emailNotificationService.sendJobNotification(
  'user@example.com',
  [job1, job2, job3],
  'Juan'
);

// Reporte semanal
const result = await emailNotificationService.sendJobReport(
  'user@example.com',
  jobs,
  'Juan',
  'weekly'
);
```

### JobStorageService (`src/services/jobStorageService.ts`)

Gestiona ofertas en Firestore:

```typescript
import jobStorageService from '@/services/jobStorageService';

// Guardar oferta
await jobStorageService.saveJob(job, userId);

// Obtener guardadas
const saved = await jobStorageService.getSavedJobs(userId);

// Actualizar preferencias
await jobStorageService.saveUserPreferences(userId, preferences);
```

## 🗂️ Estructura de Base de Datos (Firestore)

```
/users/{uid}
  - email: string
  - role: 'student' | 'recruiter' | 'admin'
  - preferences: {keywords, locations, minSalary, emailFrequency}
  - createdAt: timestamp

/jobs/{jobId}
  - title, company, location, salary
  - description, skills, jobUrl
  - source, postedDate
  - sourceId: unique external ID

/savedJobs/{id}
  - userId, jobId
  - savedAt: timestamp
  - applied: boolean
  - notes: string

/emailLogs/{id}
  - userId, jobIds[]
  - status: 'sent' | 'failed'
  - sentAt: timestamp
  - messageId: string
```

## 🔄 Automatización (Cloud Functions - Próximo)

Está planeado agregar Firebase Cloud Functions para:

1. **Búsqueda Periódica**: Buscar empleos cada día/semana
2. **Matching**: Comparar ofertas con preferencias de usuarios
3. **Envío Automático**: Notificar a usuarios de ofertas relevantes
4. **Limpieza**: Borrar datos antiguos

Ejemplo (Node.js):

```typescript
exports.dailyJobSearch = functions.pubsub.schedule('every 24 hours').onRun(async (context) => {
  // Buscar empleos
  // Matchear con preferencias
  // Enviar emails
});
```

## 🎨 Componentes Disponibles

- `Button`: Botón personalizado con loading
- `Input`: Input mejorado con validación
- `JobCard`: Tarjeta de oferta laboral
- `Modal`: Modal reutilizable
- `StatsCard`: Tarjeta de estadísticas
- `Toggle`: Switch on/off

## 🐛 Troubleshooting

**"API Key no configurada"**

- La app usa datos **simulados** sin API Keys
- Para datos reales, configura las keys en `.env.local`

**"Email no enviado"**

- Sin VITE_RESEND_API_KEY, los emails se simulan en la consola
- Verifica la key en https://resend.com

**"Firebase connection error"**

- Verifica credenciales en `.env.local`
- Asegúrate que Firestore esté habilitado

**"Puerto 3000 ocupado"**

```powershell
netstat -ano | findstr :3000
taskkill /PID <PID> /F
npm run dev
```

## 📚 Documentación APIs

- **JSearch**: https://rapidapi.com/letscrape-6bvm/api/jsearch
- **Resend**: https://resend.com/docs
- **Firebase**: https://firebase.google.com/docs
- **Vite**: https://vitejs.dev

## 🤝 Contribuir

Las contribuciones son bienvenidas. Por favor:

1. Fork el proyecto
2. Crea una rama para tu feature
3. Commit tus cambios
4. Push a la rama
5. Abre un Pull Request

## 📄 Licencia

Proyecto privado © 2025 ChapaTuChamba

## 📞 Soporte

Para reportar issues o sugerencias: support@chapatuchamba.local

---

**¡Listo para convertir oportunidades en carreras!** 🚀

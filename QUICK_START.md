# 🚀 Quick Start - Despliegue en 5 Minutos

## Prerequisitos

- ✅ Node.js 18+ instalado
- ✅ Firebase CLI instalado (`npm install -g firebase-tools`)
- ✅ Logueado en Firebase (`firebase login`)
- ✅ El proyecto está en `chapatuchamba-cdd3a`

## Pasos

### 1️⃣ Instalar Dependencias (1 min)

```powershell
cd functions
npm install
```

### 2️⃣ Compilar TypeScript (30 seg)

```powershell
npm run build
```

### 3️⃣ Establecer Variables de Entorno (1 min)

```powershell
firebase functions:config:set resend.api_key="re_ABZCSZ5w_EQ2shfJ7h8Vpvt64Sja6wQma"
```

### 4️⃣ Desplegar Functions (2 min)

```powershell
# Desde la raíz del proyecto
firebase deploy --only functions
```

### 5️⃣ Verificar (30 seg)

```powershell
firebase functions:log
```

## ✅ ¡Listo!

Tu proyecto ahora tiene:

- 📊 API de sincronización de empleos
- 🔄 Validación automática de ofertas
- 🎯 Matching personalizado por usuario
- 📧 Notificaciones por email automáticas
- 📈 Reportes semanales/mensuales

## 🔗 Endpoints Disponibles

Después de desplegar, accede a:

**Sincronizar empleos:**

```
POST https://us-central1-chapatuchamba-cdd3a.cloudfunctions.net/syncJobsFromTalentSolution
Body: {"query":"engineer","location":"USA","pageSize":50}
```

**Ver status:**

```
GET https://us-central1-chapatuchamba-cdd3a.cloudfunctions.net/getSyncStatus
```

## 📚 Documentación Completa

Ver: `functions/SETUP.md` para detalles exhaustivos

## 🆘 Problemas?

1. **Error de compilación**:

   ```powershell
   npm run build
   ```

2. **Error de permisos**:

   ```powershell
   firebase login
   ```

3. **Ver logs**:
   ```powershell
   firebase functions:log --lines 50
   ```

---

**¡Felicidades! 🎉 Tu sistema está en vivo**

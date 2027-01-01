# Red-Obscura

RPG de hackers con progresión, nodos, clanes, misiones y chat en tiempo real. La interfaz web usa Next.js y React; Firebase Authentication identifica a los jugadores, Firestore conserva el estado y Cloud Functions valida las acciones que modifican la partida.

## Funciones

- Crear el perfil de jugador, minar recursos y mejorar scripts.
- Progresar de nivel con XP del juego: cada nivel requiere `nivel × 100` XP; al subir se conserva el sobrante hacia el siguiente nivel.
- Explorar y reclamar nodos con resultados calculados en el servidor.
- Completar operaciones de infiltración en una red ficticia: asegurar tres hosts distintos, alternar exploits por servicio, cambiar de postura táctica (sigilo, equilibrada o sobrecarga), administrar rastreo y señuelo, y solicitar la conquista al servidor.
- Crear, unir y abandonar clanes; gestionar banco y defensa según permisos.
- Avanzar misiones únicamente mediante eventos verificados por el servidor.
- Usar chat global y de clan con control de identidad, membresía y frecuencia.
- Mostrar una clasificación desde `jugadores_publicos`, una proyección acotada separada del perfil privado.

## Desarrollo local

1. Usa Node.js compatible con Next.js 16 y las Cloud Functions (CI usa Node 24 para la aplicación; `functions/package.json` declara Node 22).
2. Instala dependencias con `npm install --legacy-peer-deps`.
3. Copia `.env.example` a `.env.local` y completa únicamente la configuración pública de Firebase para el proyecto de desarrollo. No guardes claves privadas, archivos de cuenta de servicio ni `.env.local` en Git.
4. Ejecuta `npm run dev` y abre `http://localhost:3000`.
5. Para compilar la interfaz, ejecuta `npm run build`. Para comprobar TypeScript de las funciones, ejecuta `npm install --prefix functions` y `npm run build --prefix functions`.

## Seguridad y pruebas

Las reglas de Firestore deniegan escrituras directas desde el navegador para el estado de juego; las mutaciones autenticadas pasan por Cloud Functions. Las funciones comprueban identidad, permisos y límites, y usan transacciones para mantener consistentes los cambios relacionados. Consulta [SECURITY_MIGRATION.md](SECURITY_MIGRATION.md) antes de migrar datos o desplegar reglas.

La CI ejecuta pruebas unitarias de simulación (ranking de exploits, combos, rastreo, señuelo, posturas y ruta inicial viable), construye la aplicación y las funciones y ejecuta pruebas de reglas e integración con los emuladores de Firebase; la suite instala Java 25 para Firebase Emulator. Esas pruebas no sustituyen una validación de extremo a extremo en un proyecto de staging. La guía de migración define el orden de despliegue; no publiques reglas restrictivas ni apliques la migración a producción sin respaldo verificado.

## Configuración de Firebase

La aplicación necesita Firebase Authentication, Firestore y las Cloud Functions descritas en `firebase.json`. Los índices y las reglas están en `firestore.indexes.json` y `firestore.rules`. La migración heredada se ejecuta en modo de simulación por defecto; solo usa `-- --apply` tras confirmar el proyecto y contar con un respaldo.

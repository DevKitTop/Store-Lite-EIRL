# SL-15 / SL-02 — Auditoría y guía de staging

Fecha: 2026-12-24
Rama: `fix/sl-15-sl-02-security`
Alcance: auditoría de los cambios SL-15 (webhook Culqi) y SL-02 (verificación de vendedor).
Estado: **sin commit, sin push, sin deploy**; guía operativa para autorizar staging.

---

## 1. Auditoría SL-15 — Webhook Culqi

### 1.1 Mecanismo de autenticación de Culqi

- **Documentado por Culqi:** el panel (CulqiPanel → Eventos → Webhooks → “Activar autenticación”) envía **HTTP Basic Auth** con usuario y contraseña definidos en el panel. El usuario está limitado a 20 caracteres. Culqi **no firma** los webhooks con HMAC de forma nativa.
- **Implementado:** `app/api/webhooks/culqi/route.ts` acepta, en este orden:
  1. `Authorization: Basic` validado en tiempo constante contra `CULQI_WEBHOOK_USER` / `CULQI_WEBHOOK_PASS`. En producción, si faltan las credenciales o no coinciden ⇒ `401`.
  2. `Culqi-Signature` / `x-culqi-signature` con HMAC-SHA256 + `timestamp` obligatorio dentro de ventana de 5 minutos, contra `CULQI_WEBHOOK_SECRET`. Esta vía HMAC es **una alternativa interna nuestra**, no un mecanismo documentado por Culqi; hoy solo tiene sentido para webhooks creados por API propia.
  3. Bypass sin autenticación solo fuera de producción (`NODE_ENV !== 'production'`).
- **Riesgo específico evitado:** el bypass de Basic Auth vacío (credenciales sin configurar) queda rechazado en producción; en desarrollo se permite únicamente fuera de producción.

### 1.2 Verificación de estado contra Culqi API

Ningún evento marca una orden/pago como pagado usando solo el payload:

- `order.status.changed` → `getCulqiOrder(culqiOrderId, secretKey)` con la llave resuelta desde el negocio en DB. Valida id exacto, estado pagado canónico, monto en céntimos contra `payment_orders.amount`, moneda y `metadata.businessId`; usa el objeto verificado.
- `charge.paid` / `charge.failed` → `getCulqiCharge(chargeId, secretKey)`, con validación de id, estado, monto/moneda, vínculo con `order_id` y comercio.
- Refunds / pagos de planes → validan el charge contra la llave correcta: llave del negocio o llave de plataforma `CULQI_SK` para `plan_payments`.
- Timeout de Culqi ⇒ `504`; fallo de transporte ⇒ `502`; llave faltante ⇒ `503`; mismatch o recurso desconocido ⇒ `200` sin cambio de estado + warning.

### 1.3 Duplicados, eventos desconocidos y fallos temporales

- Dedup fail-closed en DB (`webhook_events.event_id` PK, `claimWebhookEvent` con `INSERT ... ON CONFLICT DO NOTHING RETURNING`).
- Evento ya reclamado ⇒ `200` duplicado sin reprocesar.
- Error de DB al reclamar ⇒ `503`, no procesa y no cae a memoria.
- Fallo reintentable del handler ⇒ `releaseWebhookEventClaim` libera el claim para permitir reintento.
- Clave fallback (sin `event.id`) incluye el estado para no suprimir transiciones distintas.
- Recurso desconocido ⇒ `200` sin cambio (no se marca pagado).

### 1.4 Puntos a confirmar en staging

- Contrato real de respuestas de `getCulqiOrder` / `getCulqiCharge` en modo test (campos de estado/monto/moneda y `metadata.businessId`).
- Comportamiento de reintentos y firma del webhook configurado desde CulqiPanel.

---

## 2. Auditoría SL-02 — Verificación de vendedor

### 2.1 Rutas de verificación

- `verifyIdentityAction` exige sesión autenticada. Consulta JSON.pe server-side, exige RUC `ACTIVO` y `HABIDO`, y persiste evidencia en `kyb_identity_verifications` vinculada a `userId` + `taxId` (upsert por índice único `(user_id, tax_id)`).
- `requestOtpAction` y `verifyOtpAction` exigen sesión. Los registros en `verification_otps` se vinculan a `user_id` y `verified_at`.
- `createBusinessAction` calcula `verificationStatus` únicamente con evidencia server-side fresca:
  - `kyb_identity_verifications` vigente (24 h) para el mismo usuario y RUC, con RUC `ACTIVO`/`HABIDO` y representante compatible.
  - OTP de teléfono verificado y vigente (24 h) para el mismo usuario y número.
  - Sin prueba completa ⇒ `unverified` o `pending`; nunca `verified` automático.
  - Persiste `verificationData` con estado/condición RUC, razón social, representantes, teléfono, usuario y fechas.
- `checkTaxIdExistsAction` exige sesión y aplica rate limit por usuario.

### 2.2 Temporalidad y un solo uso del OTP

- La generación, expiración y validación de un solo uso del código las administra **Twilio Verify**; nuestro código no almacena el OTP.
- En DB solo se guarda la evidencia de verificación (`verified`, `verified_at`, `user_id`).
- Un OTP verificado nuevo invalida el registro verificado anterior del mismo identificador.
- **Resuelto en SL-02.1 (6.2):** `verifyOtpAction` aplica rate limit compartido fail-closed por teléfono (5/15 min) y por usuario (10/15 min) antes de llamar a Twilio Verify.

### 2.3 Límites de solicitudes entre instancias

- Límites OTP (3/5 min por identificador, 5/5 min por usuario) se calculan contando filas en `verification_otps`; son compartidos entre instancias.
- `checkTaxIdExistsAction` usa `checkRateLimitAsync`, respaldado por la tabla `rate_limit_windows` en Postgres; compartido entre instancias mientras la DB esté disponible.
- Si la DB falla, el limitador cae a memoria por instancia (no fail-open total, pero debilita el límite global).
- **Resuelto en SL-02.1 (6.2):** `verifyIdentityAction` aplica rate limit compartido fail-closed por usuario y por RUC (10/15 min) antes de llamar a JSON.pe. `verifyPersonalIdentityAction` (7.2) aplica el mismo esquema por usuario y por DNI.

### 2.4 Duplicidad y condiciones de carrera

- Duplicados de RUC y WhatsApp al crear negocio se rechazan a nivel aplicación.
- **Resuelto en SL-02.1 (6.2):** migración `0062_business_identity_uniqueness.sql` agrega índices únicos parciales normalizados sobre `businesses.tax_id` y `businesses.whatsapp_number`; `createBusinessAction` traduce violaciones `23505`. Debe aplicarse tras reconciliar duplicados históricos.
- `kyb_identity_verifications` sí tiene índice único `(user_id, tax_id)`.
- Verificación de teléfono se vincula al `subject` del negocio solo en la creación; el vínculo de duplicidad de WhatsApp es por chequeo de aplicación.

---

## 3. Inventario de comercios históricos `verified`

No se modificó ningún registro. Propuesta de ejecución **solo lectura** en la base objetivo (staging/producción):

```sql
SELECT
  b.id,
  b.name,
  b.owner_id,
  b.tax_id,
  b.whatsapp_number,
  b.verification_status,
  b.created_at,
  b.verification_data,
  k.id AS kyb_id,
  k.user_id AS kyb_user_id,
  k.verified_at AS kyb_verified_at,
  k.ruc_status,
  k.ruc_condition,
  (
    k.id IS NOT NULL
    AND k.user_id = b.owner_id
    AND upper(coalesce(k.ruc_status, '')) = 'ACTIVO'
    AND upper(coalesce(k.ruc_condition, '')) = 'HABIDO'
    AND k.verified_at >= now() - interval '24 hours'
    AND regexp_replace(coalesce(k.tax_id, ''), '[^0-9]', '', 'g')
        = regexp_replace(coalesce(b.tax_id, ''), '[^0-9]', '', 'g')
  ) AS has_fresh_identity_proof,
  EXISTS (
    SELECT 1
    FROM verification_otps o
    WHERE o.user_id = b.owner_id
      AND o.verified = true
      AND o.verified_at >= now() - interval '24 hours'
      AND right(regexp_replace(o.identifier, '[^0-9]', '', 'g'), 9)
          = right(regexp_replace(coalesce(b.whatsapp_number, ''), '[^0-9]', '', 'g'), 9)
  ) AS has_fresh_phone_proof
FROM businesses b
LEFT JOIN kyb_identity_verifications k
  ON k.user_id = b.owner_id
 AND regexp_replace(k.tax_id, '[^0-9]', '', 'g')
     = regexp_replace(coalesce(b.tax_id, ''), '[^0-9]', '', 'g')
WHERE b.verification_status = 'verified'
ORDER BY b.created_at;
```

Script completo (inventario + duplicados + resumen por clase): `docs/security/sl-02-1-inventory.sql` (solo `SELECT`).

Interpretación:

- `has_fresh_identity_proof = true AND has_fresh_phone_proof = true` → evidencia confiable (serían altas posteriores a 0061 con flujo completo).
- Cualquier otro caso (esperado en históricos, porque `kyb_identity_verifications` es nueva y la tabla no re-clasifica) → **requiere re-verificación**.

### Propuesta de migración segura (no ejecutar aún)

1. Ejecutar el inventario anterior y exportar CSV de respaldo.
2. Clasificar: A (prueba completa), B (parcial), C (sin evidencia).
3. Aplicar una migración transaccional que baje a `pending` (o `unverified`) los `verified` de clases B/C, dejando registro de auditoría (`verification_data` con motivo/fecha o tabla de auditoría).
4. Notificar a los vendedores afectados y habilitar el flujo de re-KYB; no borrar negocios ni datos.
5. Ejecutar por lotes, con respaldo previo y rollback por `id` exportado.

---

## 4. Guía de staging

### 4.1 Antes de empezar

- Confirmar rama `fix/sl-15-sl-02-security` y backup/snapshot de la DB de staging.
- Tener acceso a Vercel (variables de entorno) y a CulqiPanel en modo pruebas.

### 4.2 Aplicar migración 0061

La migración `migrations/0061_verification_security.sql` es aditiva e idempotente:

- agrega `verification_otps.user_id` y `verification_otps.verified_at`;
- crea índices `verification_otps_user_id_idx` y `verification_otps_lookup_idx`;
- crea `kyb_identity_verifications` con índice único `(user_id, tax_id)`;
- habilita RLS en `kyb_identity_verifications` (sin policies, acceso solo service role/server-side).

Verificación posterior:

```sql
\d+ verification_otps
\d+ kyb_identity_verifications
```

Antes de desplegar el código nuevo, aplicar la migración en la DB de staging. Si se usa un runner de migraciones del proyecto, respetar su orden y `migrations/ledger.json` (`node scripts/migrations-check.mjs`).

### 4.3 Variables de entorno necesarias

Webhook Culqi:

- `CULQI_WEBHOOK_USER` — requerida para Basic Auth de CulqiPanel.
- `CULQI_WEBHOOK_PASS` — requerida; debe coincidir con la configuración de CulqiPanel.
- `CULQI_WEBHOOK_SECRET` — requerida solo si se usa la vía HMAC interna.
- `CULQI_WEBHOOK_STRICT_SIGNATURE=true` — documentada; en producción la autenticación es fail-closed independientemente de este flag.

Pagos y KYB (ya existentes en el proyecto, confirmar en staging):

- `CULQI_SK`, `NEXT_PUBLIC_CULQI_PK`, `CULQI_ENFORCE_LIVE_KEYS=false`, `DATABASE_URL`, variables de Supabase, `TWILIO_*`, `JSONPE_*` / claves de Factiliza.
- `PLATFORM_ADMIN_IDS`: allowlist server-side (IDs de usuario separados por coma) habilitada para `reviewAuthorizationDocumentAction`, `getAuthorizationDocumentUrlAction` y la pantalla `/admin/kyb-documents`. Si está vacía, **ninguna** revisión administrativa de documentación es posible (fail-closed) y la pantalla responde 404.

Buenas prácticas:

- No loguear ni exponer `CULQI_WEBHOOK_PASS`, `CULQI_WEBHOOK_SECRET` ni `CULQI_SK`.
- Usuario de Basic Auth ≤ 20 caracteres (límite de CulqiPanel).

### 4.4 Configurar webhook en CulqiPanel

1. Entrar a CulqiPanel → Eventos → Webhooks → Añadir. El panel registra **un webhook por evento**: para varios eventos, repetir el alta con la misma URL y la misma autenticación.
2. URL: `https://<staging-domain>/api/webhooks/culqi`.
3. Recurso **order** (Órdenes) → evento `order.status.changed`: **obligatorio** (pagos asíncronos, vencimientos y cancelaciones; es el único evento que el flujo happy-path necesita).
4. Recurso **refund** (Devoluciones) → `refund.creation.succeeded` y `refund.creation.failed`: solo si los reembolsos se ejecutan desde CulqiPanel (el handler acepta además el alias legado `refund.created`).
5. Recurso **charge** (Cargos): el route conmuta `charge.paid` y `charge.failed`, pero el catálogo documentado de Culqi emite `charge.creation.succeeded` / `charge.creation.failed` (gap latente anotado en `docs/order-access-hardening-handoff.md`). Si el panel ofrece `charge.paid`/`charge.failed`, agregarlos; si solo ofrece `charge.creation.*`, no aportan: caen a `default:` con warning y respuesta 200.
6. Marcar “Activar autenticación” y cargar usuario/contraseña iguales a `CULQI_WEBHOOK_USER` / `CULQI_WEBHOOK_PASS`.
7. Guardar y enviar un evento de prueba desde el panel o con una compra test.

### 4.5 Pruebas de integración en staging

1. `POST /api/webhooks/culqi` sin `Authorization` ⇒ `401` (producción) y sin cambios.
2. Basic Auth inválida o usuario/contraseña ausentes en entorno ⇒ `401`.
3. Evento firmado/autenticado con payload válido y recurso real en Culqi test ⇒ procesa y actualiza estado una sola vez.
4. Reenvío del mismo evento ⇒ `200` duplicado, sin reprocesar.
5. Evento con monto/moneda/comercio que no coinciden ⇒ `200` sin cambio.
6. Simular fallo externo de Culqi ⇒ `5xx` y orden no marcada pagada; reintento posterior funciona.
7. Simular fallo de DB en dedup ⇒ `503`, sin procesar.
8. KYB: acción sin sesión ⇒ no autorizado; con sesión, RUC activo habilita verificación y persiste evidencia.
9. Alta directa con RUC/teléfono arbitrarios sin evidencia ⇒ no crea negocio `verified`.
10. Alta con evidencia completa (RUC activo/habido + identidad personal DNI + autorización `holder`/`representative` o documento aprobado + OTP del mismo usuario, todo vigente) ⇒ `verified` y `verificationData` con `commercialData`/`personalIdentity`/`businessAuthorization` persistido.
11. Revisar logs: sin secretos, credenciales ni datos sensibles.
12. Administración KYB: usuario fuera de `PLATFORM_ADMIN_IDS` ⇒ `/admin/kyb-documents` responde 404 sin datos; admin ve pendientes, "Ver documento" abre URL firmada de 60 s, Aprobar/Rechazar actualiza la evidencia y la lista se recarga.

### 4.6 Reversión

- **Aplicación:** volver al deployment anterior en Vercel y restaurar variables de entorno previas. El webhook seguirá rechazando peticiones sin autenticación válida (fail-closed).
- **Migración 0061:** es aditiva; no es necesario revertirla para operar. Si se requiere limpieza total (solo con respaldo confirmado):
  - `DROP TABLE IF EXISTS public.kyb_identity_verifications;`
  - `DROP INDEX IF EXISTS verification_otps_user_id_idx;`
  - `DROP INDEX IF EXISTS verification_otps_lookup_idx;`
  - `ALTER TABLE verification_otps DROP COLUMN IF EXISTS verified_at;`
  - `ALTER TABLE verification_otps DROP COLUMN IF EXISTS user_id;`
- **Inventario histórico:** conservar el CSV exportado antes de cualquier cambio.

---

## 5. Checklist para autorizar staging

- [ ] Migración 0061 aplicada en staging y verificada.
- [ ] Variables `CULQI_WEBHOOK_USER`, `CULQI_WEBHOOK_PASS` y `CULQI_SK` configuradas en Vercel staging.
- [ ] Webhook creado en CulqiPanel con autenticación activa.
- [ ] Pruebas de integración 1–12 ejecutadas con resultados registrados.
- [x] Gap rate limit `verifyIdentityAction` cerrado (compartido + fail-closed).
- [x] Gap límite de intentos OTP cerrado (compartido por teléfono/usuario + fail-closed).
- [x] Gap índices únicos de RUC/WhatsApp cerrado en código/migración 0062 (aplicar tras inventario).
- [ ] Inventario de comercios `verified` ejecutado en staging y decisión de re-verificación tomada.
- [ ] Duplicados históricos normalizados reconciliados antes de crear los índices de 0062.
- [ ] Migración 0062 aplicada en staging y verificada.
- [ ] Migración 0063 aplicada en staging (bucket privado `kyb-documents`) y verificada.
- [ ] `PLATFORM_ADMIN_IDS` configurado en staging para la revisión administrativa.
- [ ] Pruebas de integración SL-02.1 (sección 6.5) ejecutadas en staging.

---

## 6. SL-02.1 — Endurecimiento posterior (implementado, sin commit/deploy)

Fecha: 2026-12-24. Rama: `fix/sl-15-sl-02-security`. No se modificaron registros históricos.

### 6.1 Evidencia que prueba cada paso (y qué NO prueba)

| Paso                                                           | Qué prueba realmente                                                                                                                                                                                                                                                                             | Qué NO prueba                                                                                                                                                                                                    |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sesión Supabase autenticada                                    | Control de una cuenta (`auth.users.id`). Todo lo que sigue queda vinculado a ese `user_id`.                                                                                                                                                                                                      | Que el usuario sea titular del RUC/negocio ni representante legal.                                                                                                                                               |
| `verifyIdentityAction` → JSON.pe RUC                           | Que el RUC consultado existe y figura `ACTIVO`/`HABIDO`; guarda razón social y representantes en `kyb_identity_verifications` para ese usuario y RUC.                                                                                                                                            | Que quien consulta sea dueño del RUC o representante. El usuario puede consultar cualquier RUC.                                                                                                                  |
| `legalRepName` + `kybNameMatches` / `matchesAnyRepresentative` | Coincidencia textual tolerante entre el nombre declarado en el alta y la razón social (persona natural) o un representante devuelto por SUNAT (jurídica).                                                                                                                                        | Identidad personal del usuario autenticado. No se consulta DNI del usuario ni se contrasta el DNI del representante (el wizard lo pide en cliente, pero `createBusinessAction` no lo recibe/valida server-side). |
| `requestOtpAction` / `verifyOtpAction`                         | Posesión/control del teléfono en ese momento: Twilio Verify aprobó el código; la fila verificada queda ligada al `user_id` y al número normalizado.                                                                                                                                              | Titularidad del RUC, relación del teléfono con SUNAT ni autorización para actuar por el negocio.                                                                                                                 |
| `createBusinessAction`                                         | Que el usuario autenticado tiene evidencia fresca (24 h) de RUC activo/habido + nombre coincidente + OTP fresco para ese RUC/teléfono y esos datos se persisten en `verificationData`.                                                                                                           | Autorización legal plena del representante. Es prueba de esfuerzo razonable, no de representación legal.                                                                                                         |
| Intento de verificar un negocio ajeno                          | No existe acción que cambie el `verificationStatus` de un negocio existente: el alta siempre crea con `ownerId = user.id`. Reutilizar evidencia de otro usuario no verifica: `resolveServerVerification` exige `identityRow.userId === userId` y `otpRow.userId === userId` (cubierto por test). | No hay endpoint de re-verificación de negocios existentes; si se agrega, deberá autorizar ownership explícitamente.                                                                                              |

**Conclusión honesta:** el flujo actual reduce fraude y datos inventados, pero **no demuestra** que el usuario autenticado sea el representante legal autorizado. Para cerrar esa brecha se requiere, como mínimo:

1. Validar el DNI del representante contra SUNAT y que corresponda al titular autenticado (sesión/identidad personal), y
2. Un paso de autorización/representación (poder vigente, correo/OTP del titular registrado en SUNAT o revisión KYB documental).

> **Actualizado por SL-02.2 (sección 7):** ambos puntos se implementaron — DNI personal vía `getDniInfo` (`personalIdentity`), correspondencia con titular/representante (`businessAuthorization` `holder`/`representative`) y autorización documentada con carga + revisión administrativa (`documentation_required` → `submitted` → `approved`/`rejected`). El wizard pide DNI en creación y `createBusinessAction` exige la evidencia completa fresca.

### 6.2 Cambios implementados

- **Rate limits compartidos + fail-closed** (`src/lib/rateLimit.ts` → `checkRateLimitFailClosed`): usa Postgres (`rate_limit_windows`); si la DB falla devuelve `allowed:false, unavailable:true`, sin caer a memoria por instancia.
  - `verifyIdentityAction`: límite por usuario y por documento/RUC antes de llamar a JSON.pe (10/15 min c/u).
  - `verifyOtpAction`: límite por teléfono (5/15 min) y por usuario (10/15 min) antes de llamar a Twilio Verify.
  - `checkTaxIdExistsAction`: límite por usuario fail-closed. _(SL-02.2 corrige el resultado): si el limitador o PostgreSQL no están disponibles devuelve `{ status: 'unavailable', exists: null, reason }` en lugar de `exists:false` (ver sección 7)._
  - `requestOtpAction` ya limita contra la DB (3/5 min por número, 5/5 min por usuario); si la DB no responde la acción falla (no usa memoria).
- **Unicidad en DB** (`migrations/0062_business_identity_uniqueness.sql`, registrada en `migrations/ledger.json`):
  - `businesses_tax_id_normalized_uidx`: único parcial sobre `regexp_replace(tax_id, '[^0-9]', '', 'g')` (no nulo/no vacío).
  - `businesses_whatsapp_normalized_uidx`: único parcial sobre `right(regexp_replace(whatsapp_number, '[^0-9]', '', 'g'), 9)` (≥9 dígitos).
  - `createBusinessAction` normaliza las comprobaciones de duplicado y traduce violaciones `23505` de esos índices a los mismos mensajes de RUC/WhatsApp duplicado.
  - Regla de negocio confirmada: el alta ya rechazaba un WhatsApp compartido entre negocios (SL-02), por lo que un dueño **no** puede tener dos negocios con el mismo teléfono. Si producto quiere permitirlo, debe cambiar la regla y el índice en lugar de solo la app.
  - La migración aborta con excepción si existen duplicados normalizados; aplicar solo tras ejecutar `docs/security/sl-02-1-inventory.sql` y reconciliar.
- **Normalización de evidencia**: la búsqueda de identidad en `resolveServerVerification` compara el RUC normalizado con `kyb_identity_verifications.tax_id`.

### 6.3 Orden de staging actualizado

1. Backup/snapshot de la DB staging.
2. Aplicar 0061 y verificar `verification_otps.user_id`/`kyb_identity_verifications`.
3. Ejecutar `docs/security/sl-02-1-inventory.sql` (solo lectura):
   - duplicados normalizados de RUC y WhatsApp (sección 1-2 del script);
   - negocios `verified` por clase de evidencia: `reliable`, `partial`, `insufficient` (sección 3-4).
4. Reconciliar duplicados (fuera del alcance automático) o detener.
5. Aplicar `0062_business_identity_uniqueness.sql` (aditiva; falla si quedan duplicados) y `0063_kyb_documents_bucket.sql` (bucket privado `kyb-documents`).
6. Desplegar código y ejecutar pruebas 6.5.

Reversión 0062 (aditiva): `DROP INDEX IF EXISTS businesses_tax_id_normalized_uidx; DROP INDEX IF EXISTS businesses_whatsapp_normalized_uidx;`

### 6.4 Tests automáticos agregados/actualizados

- `src/features/business/actions/__tests__/kybActions.test.ts`: límite por usuario/RUC en `verifyIdentityAction`, límite por teléfono/usuario en `verifyOtpAction`, fail-closed ante store compartido caído, sin llamadas a JSON.pe/Twilio/DB.
- `app/create-business/__tests__/actions.test.ts`: alta concurrente con violación única de RUC y de WhatsApp; evidencia de otro usuario no verifica; `checkTaxIdExistsAction` fail-closed por límite excedido y store caído.
- `tests/unit/rateLimitFailClosed.test.ts`: el helper usa el store compartido, deniega cuando falla y no cae a memoria.

### 6.5 Pruebas de integración en staging (SL-02.1)

1. Dos altas concurrentes con el mismo RUC (distinto formato, ej. `20-12345678-9` vs `20123456789`) ⇒ solo una crea; la otra recibe error de RUC duplicado.
2. Dos altas concurrentes con el mismo WhatsApp (`+51999888777` vs `999888777`) ⇒ solo una crea.
3. Abuso de `verifyIdentityAction` desde una cuenta ⇒ corta por límite compartido antes de JSON.pe; reiniciar instancia no evade el límite.
4. Intentos repetidos de `verifyOtpAction` ⇒ corta por límite compartido antes de Twilio.
5. DB caída o `rate_limit_windows` inaccesible durante verificación/alta ⇒ `verifyIdentityAction`/`verifyOtpAction` devuelven servicio no disponible y `checkTaxIdExistsAction` devuelve `{ status: 'unavailable', exists: null, reason: 'store_unavailable' }` (nunca `exists:false`), sin llamadas externas.
6. Usuario B intenta usar evidencia de usuario A (RUC/OTP) ⇒ alta queda `unverified`/`pending`, nunca `verified`.
7. Usuario intenta verificar un negocio de otro ⇒ no hay acción que cambie `verification_status` de negocios existentes; confirmar 404/no autorizado en cualquier endpoint de settings.

### 6.6 Riesgos residuales

- Representación legal no demostrada (ver 6.1): se requiere validación DNI/identidad personal + autorización para cerrar el gap funcional. _(Actualizado por SL-02.2, secciones 7.1–7.3: implementado DNI personal + autorización `holder`/`representative`/`documentation_required` + revisión administrativa; ver riesgos vigentes en 7.9.)_
- Duplicados históricos pueden bloquear 0062; deben reconciliarse tras inventario.
- Negocios históricos `verified` sin evidencia siguen `verified` hasta decisión de re-KYB (no se modificaron).
- `requestOtpAction` devuelve el mensaje de error de excepciones inesperadas (no secretos, pero podría exponer detalle interno de DB); no se cambió en este alcance.
- `checkRateLimitFailClosed` no tiene atajo de entorno de test (a diferencia de `checkRateLimitAsync`): los tests unitarios mockean el módulo. Cualquier test nuevo que llame acciones KYB debe mockear `@/lib/rateLimit` o el store compartido.

---

## 7. SL-02.2 — Identidad personal (DNI), autorización empresarial y acceso a ID ajeno (2026-12-25)

Fecha: 2026-12-25. Rama: `fix/sl-15-sl-02-security`. **Sin commit, sin push, sin deploy y sin modificar registros históricos.** Implementado sobre la evidencia JSONB existente (`kyb_identity_verifications.evidence`); migraciones pendientes de aplicar en staging: `0061`, `0062` y `0063` (esta última solo crea el bucket privado `kyb-documents` para la carga documental).

### 7.1 Estados separados: qué prueba cada dimensión

`verificationData` (y la evidencia KYB) separa tres dimensiones independientes; ninguna coincidencia textual ni OTP aislado habilita `verified`:

| Dimensión               | Estado                                                                                                              | Qué prueba                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Qué NO prueba                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `commercialData`        | `verified` / `unverified` (+ `fresh`)                                                                               | RUC consultado en JSON.pe, `ACTIVO` + `HABIDO`, razón social/representantes guardados en `kyb_identity_verifications` (vigencia 24 h).                                                                                                                                                                                                                                                                                                                                                                                                                          | Quién es el usuario autenticado ni que sea titular/representante.                                                                                     |
| `personalIdentity`      | `verified` / `unverified` (+ `fresh`, `dni`, `nombreCompleto`)                                                      | `getDniInfo` validó el DNI contra JSON.pe y el nombre completo ingresado coincide con el devuelto por el DNI; persistido en `evidence.personalIdentity` (vigencia 24 h).                                                                                                                                                                                                                                                                                                                                                                                        | Que sea representante legal ni que esté autorizado a operar el negocio.                                                                               |
| `businessAuthorization` | `holder` / `representative` / `documentation_required` / `unverified` (+ `basis`, `matchedBy`, `documentationPath`) | `holder`: DNI verificado coincide con el titular/razón social del RUC (persona natural). `representative`: DNI verificado coincide con un representante registrado devuelto por SUNAT (por número de documento o por nombre; persona jurídica). `documentation_required`: el DNI no coincide ⇒ se exige documentación de autorización; el vendedor puede subirla (queda `submitted` pendiente) y un admin la aprueba o rechaza (ver 7.3). `representative` con `basis: 'documented_power'` solo existe tras aprobación administrativa ligada al DNI verificado. | El estado `documentation_required` (y un envío `submitted`) NO verifica: bloquea el `verified` hasta aprobación administrativa + revalidación fresca. |
| Teléfono (OTP)          | `verified` / `unverified` (+ `fresh`)                                                                               | Posesión del número por el mismo usuario autenticado, vigencia 24 h.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Titularidad del RUC ni autorización.                                                                                                                  |

Regla general: `verificationStatus: 'verified'` exige **todas** las dimensiones anteriores frescas y compatibles (RUC activo/habido + DNI verificado + autorización `holder`/`representative` + vínculo de nombre / representante + OTP del mismo usuario). Si falta cualquier dimensión ⇒ `pending` (si hay al menos una prueba) o `unverified`.

### 7.2 Flujo DNI (`verifyPersonalIdentityAction`)

- Acción server-side (`src/features/business/actions/kybActions.ts`, re-exportada en `app/actions/kyb.ts`):
  1. Exige sesión autenticada.
  2. Rate limit fail-closed compartido por usuario (`kyb-personal-identity:user:<id>`) y por DNI (`kyb-personal-identity:dni:<dni>`) antes de llamar a JSON.pe; si el store no está disponible ⇒ error sin llamadas externas.
  3. Requiere una fila previa `kyb_identity_verifications` para ese usuario y RUC (primero `verifyIdentityAction`).
  4. Consulta `getDniInfo(dni)` (JSON.pe). Si no hay datos ⇒ error. El nombre ingresado debe coincidir (`nameMatchesEitherWay`) con el `nombreCompleto` del DNI; si no ⇒ error.
  5. Calcula `personalIdentity` (`verified`, `dni`, `nombreCompleto`, `verifiedAt`) y `businessAuthorization` (`evaluateBusinessAuthorization`) y actualiza `evidence` con merge sobre `representatives` y demás campos existentes.
- Wizard: modal de persona natural pide DNI (8 dígitos) + nombre; modal de persona jurídica restringe el DNI del representante a 8 dígitos. El botón Confirmar llama `verifyPersonalIdentityAction`; si la autorización es `documentation_required` muestra error y no marca el paso como verificado. `onVerificationChange(true)` solo tras éxito real del servidor.
- `verifyIdentityAction` preserva `personalIdentity`/`authorization` existentes al re-ejecutarse (merge con la fila previa), de modo que revalidar el RUC no borra la identidad personal ya probada.

### 7.3 Autorización documentada (carga + revisión administrativa)

`documentation_required` deja explícito que falta prueba documental. Implementado en `src/features/business/actions/kybActions.ts` (re-exportado en `app/actions/kyb.ts`):

- **Bucket privado** `kyb-documents` (`migrations/0063_kyb_documents_bucket.sql`, aditiva e idempotente): `public = false`; sin policies anónimas/públicas sobre `storage.objects` (la lectura pública solo cubre buckets con `public = true`). La escritura/lectura de servicio ocurre con service role desde el servidor.
- **Evidencia** `evidence.documentedAuthorization`: `{ status: 'submitted' | 'approved' | 'rejected', path, dni, submittedAt, reviewedAt, reviewedBy }`. Queda ligada al DNI de la identidad personal verificada al momento del envío.
- **`uploadAuthorizationDocumentAction(formData)`** (vendedor autenticado):
  1. sesión obligatoria; rate limit compartido fail-closed por usuario y por RUC (`kyb-auth-document:*`, 10/15 min); si el store no está disponible ⇒ error sin subir nada;
  2. requiere fila `kyb_identity_verifications` del usuario para ese RUC, identidad personal verificada (`personalIdentity.status === 'verified'`) y autorización actual `documentation_required` (si ya es titular/representante aprobado, rechaza el envío);
  3. valida archivo: no vacío, ≤ 5 MB, MIME y extensión en `{application/pdf, image/png, image/jpeg, image/webp}` / `{pdf, png, jpg, jpeg, webp}`; la ruta es `authorizations/<userId>/<taxId>/<timestamp>-<uuid>.<ext>`;
  4. guarda la evidencia con `documentedAuthorization.status = 'submitted'` y **nunca** pasa la autorización a aprobada: `businessAuthorization` sigue en `documentation_required` (con `documentationPath` informado para seguimiento);
  5. si falla la persistencia, borra el objeto nuevo; si persiste, limpia el archivo anterior en best-effort.
- **`reviewAuthorizationDocumentAction(formData)`** (revisión administrativa):
  1. exige sesión y pertenencia del usuario al allowlist server-side `PLATFORM_ADMIN_IDS` (fail-closed si está vacío);
  2. requiere `documentedAuthorization.status === 'submitted'` pendiente; si ya fue aprobado/rechazado, rechaza;
  3. para `decision: 'approved'` exige que el `pending.dni` coincida con el DNI de la `personalIdentity` actualmente verificada (si el DNI cambió, exige nuevo envío);
  4. registra `status` (`approved`/`rejected`), `reviewedAt` y `reviewedBy`;
  5. solo con `approved` y DNI coincidente, `evaluateBusinessAuthorization` devuelve `status: 'representative'`, `basis: 'documented_power'`, `documentationPath`; un rechazo deja `documentation_required`;
  6. aprobar no crea negocios ni asigna `verified` por sí mismo: `createBusinessAction` sigue exigiendo frescura de RUC + DNI + autorización + OTP. Una aprobación deja de valer si cambia la `personalIdentity` (otro DNI) o si vence la vigencia de 24 h.
- **Pantalla administrativa (`/admin/kyb-documents`)**: página server-side (`app/admin/kyb-documents/page.tsx`) que exige sesión + `PLATFORM_ADMIN_IDS` (sin sesión o fuera del allowlist ⇒ `404`, sin consultar datos) y lista hasta 100 envíos `documentedAuthorization.status = 'submitted'` ordenados por `submittedAt`. El cliente (`AuthorizationReviewClient.tsx`) permite:
  - **Ver documento** vía `getAuthorizationDocumentUrlAction(formData: verificationId)`: misma allowlist; lee el `path` de la evidencia persistida (nunca de input del cliente), exige prefijo `authorizations/` y genera una URL firmada de **60 segundos** contra el bucket privado `kyb-documents` (service role). El bucket sigue sin acceso público.
  - **Aprobar / Rechazar** vía `reviewAuthorizationDocumentAction`; tras éxito recarga pendientes (`router.refresh()`).
  - `/admin` se agregó a `PLATFORM_ONLY_PREFIXES` (`src/lib/middleware/proxyPipeline.ts`): en subdominios de tenant redirige al dominio plataforma; visitantes sin sesión son enviados a login por el proxy.
- **Límites de la pantalla**: sin paginación (tope 100 pendientes), sin auditoría separada (solo `reviewedBy`/`reviewedAt` en `evidence.documentedAuthorization`) y sin verificación en vivo en staging todavía.
- Aplicar `0063_kyb_documents_bucket.sql` en staging antes de usar cargas (ver 6.3). Reversión segura: vaciar/eliminar el bucket solo tras exportar archivos y evidencia; no toca tablas.

### 7.4 `checkTaxIdExistsAction`: resultado explícito de indisponibilidad

Nuevo contrato de retorno:

```ts
type CheckTaxIdExistsResult =
  | { status: 'checked'; exists: boolean }
  | {
      status: 'unavailable';
      exists: null;
      reason: 'invalid_tax_id' | 'unauthenticated' | 'rate_limited' | 'store_unavailable';
    };
```

- RUC vacío/inválido ⇒ `unavailable/invalid_tax_id` (nunca `exists:false`).
- Sin sesión ⇒ `unavailable/unauthenticated` (sin tocar DB).
- Límite compartido excedido ⇒ `unavailable/rate_limited`.
- Store del limitador caído, excepción del limitador o fallo de PostgreSQL en la consulta ⇒ `unavailable/store_unavailable` (nunca `exists:false`).
- Solo una consulta exitosa devuelve `checked` con `exists: true/false`.
- Cliente (`useRucVerification`): `unavailable` se trata como error/estado no verificado; nunca habilita el paso ni asume que el RUC está disponible. Mensajes: rate limit → `Demasiadas consultas. Intenta nuevamente en unos minutos.`; sesión vencida → mensaje de sesión; resto → indisponibilidad genérica.

### 7.5 Guards de negocio por ID ajeno

`requireAccessOnId(businessId, permission)` (sesión + ownership/membership, `public.is_business_owner`, permisos efectivos) aplicado al inicio de:

| Acción                                                                    | Permiso          |
| ------------------------------------------------------------------------- | ---------------- |
| `getProductStats`                                                         | `products.view`  |
| `getBusinessResults`                                                      | `dashboard.view` |
| `getBusinessTeam`                                                         | `team.manage`    |
| `getProductsForExport`                                                    | `products.view`  |
| `getBusinessLockState` (`app/actions/business.ts`)                        | `dashboard.view` |
| `getFeedbackPriority` (`src/features/feedback/actions.ts`)                | `feedback.view`  |
| `checkCulqiReadiness` (`src/features/settings/actions/culqiReadiness.ts`) | `plan.view`      |

`getFeedbackPriority` delega en un helper privado `fetchFeedbackPriority` para que la llamada interna desde `submitFeedback` (ya autorizada por el flujo de feedback) no aplique el guard dos veces. `removeTeamMemberAction`/`deleteBusinessAction` conservan sus chequeos de owner.

### 7.6 Normalización de teléfonos: últimos 9 dígitos

- **Regla actual (`toPhoneIdentifier`)**: quita no-dígitos; si quedan 11 y empiezan con `51` quita el prefijo; si superan 9 dígitos toma los últimos 9. El índice único `businesses_whatsapp_normalized_uidx` usa `right(regexp_replace(whatsapp_number, '[^0-9]', '', 'g'), 9)` para números con ≥ 9 dígitos.
- **¿Es seguro con la política actual de Perú?** Sí, dentro del alcance peruano: Perú usa código país `+51` y los móviles tienen exactamente 9 dígitos (empiezan con 9); no existe otro largo nacional en ese rango indexado. Dos números móviles peruanos distintos difieren en esos 9 dígitos y las variantes de formato (`+51 999 888 777`, `51999888777`, `999888777`) normalizan al mismo valor. Riesgos/limitaciones conocidos:
  - Números de otros países o con dígitos extra se truncarían a sus últimos 9 y podrían colisionar con un móvil peruano; hoy el negocio asume solo Perú.
  - Números con menos de 9 dígitos no quedan cubiertos por el índice parcial.
  - La validación de país/formato no distingue landline vs móvil; se apoya en el flujo OTP/Twilio para confirmar posesión.
- **Evolución a E.164 (multi-país)**: agregar columna normalizada `phone_e164` (y país/región del negocio), validar/normalizar con una librería E.164 (p. ej. `libphonenumber-js`), almacenar siempre `+<código país><número nacional>` en lugar de recortar a 9 dígitos; backfill inicial asumiendo `+51` tras inventario de datos; nuevo índice único parcial sobre `phone_e164` (≥ 8 dígitos); mantener el índice actual de últimos 9 solo como compatibilidad temporal durante la migración, y mover rate limits/OTP/consulta de duplicados a `phone_e164`. La validación del formulario debe pedir país explícito para números no peruanos.

### 7.7 Evidencia por nivel de verificación (local, 2026-12-25)

- **Tests foco**: `src/features/business/actions/__tests__/kybActions.test.ts`, `tests/unit/adminAuthorizationReviewClient.test.tsx`, `tests/unit/routeProtection.test.ts`: 3 archivos / 140 tests pass. Suites relacionadas: `src/features/business/__tests__/kybVerification.test.ts` (10) y `app/create-business/__tests__/actions.test.ts` (30) incluidas en la suite completa.
- **Suite completa**: `pnpm vitest run` → **435 archivos / 4236 tests passed**.
- **Tipos**: `pnpm type-check` → pass.
- **Lint**: `npx eslint <archivos SL tocados> --quiet` → 0 errores.
- **Migraciones**: `node scripts/migrations-check.mjs --update` y check → OK (91 SQL, 24 journaled, 67 manual-only, 21 grandfathered collisions); `migrations/0063_kyb_documents_bucket.sql` agregada al ledger.
- **No ejecutado** (bloqueado por entorno): staging PostgreSQL, JSON.pe, Twilio Verify, Culqi real, almacenamiento Supabase real, pantalla `/admin/kyb-documents` con sesión real y re-verificación de comercios históricos.

### 7.8 Casos negativos cubiertos por tests

- `checkTaxIdExistsAction`: RUC vacío (`invalid_tax_id`), sin sesión (`unauthenticated`), límite excedido (`rate_limited`), store del límite caído (`store_unavailable`), límite que lanza excepción (`store_unavailable`), PostgreSQL que lanza excepción (`store_unavailable`) — nunca `exists:false` cuando no pudo comprobar; únicos `checked` con DB consultada exitosamente.
- `verifyPersonalIdentityAction`: sin sesión, sin fila RUC previa, DNI inexistente en JSON.pe, nombre que no coincide con el DNI, rate-limit store caído (sin llamar a JSON.pe ni escribir), `documentation_required` en persona jurídica sin representante coincidente, representante coincidente por número de documento.
- `createBusinessAction` / `resolveServerVerification`: falta de `personalIdentity`, `personalIdentity` vencida (48 h), PJ con DNI que no coincide con representante ⇒ `pending`, nunca `verified`; DNI que coincide con representante registrado ⇒ `verified`; evidencia de otro usuario sigue sin verificar; representante que no coincide con titular ⇒ `documentation_required`.
- `uploadAuthorizationDocumentAction`: sin sesión no sube ni escribe; formato no admitido se rechaza antes de tocar storage/DB; identidad ya autorizada (`holder`/`representative`) rechaza el envío; envío válido persiste `documentedAuthorization.status = 'submitted'` ligado al DNI verificado y deja `businessAuthorization` en `documentation_required` (nunca autoriza ni inserta negocio); store del rate limit caído ⇒ error sin subir.
- `reviewAuthorizationDocumentAction`: sin sesión rechazado sin escribir; usuario autenticado fuera de `PLATFORM_ADMIN_IDS` rechazado sin consultar ni escribir; sin envío pendiente (`approved`/`rejected`) rechazado; aprobación con DNI cambiado desde el envío rechazada; aprobación con DNI coincidente registra `reviewedBy`/`reviewedAt` y `evaluateBusinessAuthorization` pasa a `representative`/`documented_power` con `documentationPath`; rechazo deja `documentation_required`.
- `evaluateBusinessAuthorization` (`kybVerification.test.ts`): identidad no verificada ⇒ `unverified`; titular persona natural ⇒ `holder`/`ruc_holder`; representante registrado ⇒ `representative`/`registered_representative`; sin coincidencia sin documento ⇒ `documentation_required`; `submitted` expone `documentationPath` sin autorizar; `rejected` no autoriza; `approved` con DNI coincidente y path ⇒ `representative`/`documented_power`; `approved` con DNI cambiado, sin path o ausente ⇒ `documentation_required`; titular ya coincidente ignora documento aprobado.
- `createBusinessAction` con `documentation_required` + envío `submitted` ⇒ `pending` (no `verified`); con documento `approved` ligado al DNI ⇒ `verified`; con documento `approved` y DNI personal cambiado ⇒ `pending`.
- `getAuthorizationDocumentUrlAction`: sin sesión rechazado sin consultar ni firmar; usuario autenticado fuera de `PLATFORM_ADMIN_IDS` rechazado; verificación inexistente/sin path rechazada; path almacenado fuera de `authorizations/` rechazado; admin recibe URL firmada y `createSignedUrl(path, 60)` con el path de la evidencia; fallo de storage devuelve error.
- `AuthorizationReviewClient` (`tests/unit/adminAuthorizationReviewClient.test.tsx`): estado vacío sin pendientes; "Ver documento" llama la acción y abre la URL firmada con `noopener,noreferrer`; Aprobar/Rechazar envían `FormData` (`verificationId`, `decision`) y refrescan; error del servidor se muestra sin refrescar.
- `routeProtection`: `/admin/kyb-documents` no es ruta pública de storefront (queda sujeta a sesión y allowlist).
- Guards de ID ajeno (`tests/unit/server-actions/foreignBusinessAccess.test.ts`): usuario autenticado no-miembro en `getProductStats`, `getBusinessResults`, `getBusinessTeam`, `getProductsForExport`, `getBusinessLockState`, `getFeedbackPriority`, `checkCulqiReadiness` ⇒ error de permiso y **ninguna** consulta a datos del negocio ajeno; miembro sin `team.manage`/`plan.view` rechazado; sin sesión rechazado; owner legítimo sigue pudiendo exportar.

### 7.9 Riesgos residuales

- **Pantalla administrativa con límites acotados**: `/admin/kyb-documents` exige sesión + `PLATFORM_ADMIN_IDS`, lista hasta 100 pendientes sin paginación y genera URLs firmadas de 60 s; no hay auditoría separada más allá de `reviewedBy`/`reviewedAt` persistidos. No se probó en vivo con sesión de administrador real en staging.
- **Carga documental no verificada en vivo**: bucket `kyb-documents`, subida/limpieza, URLs firmadas y MIME reales dependen de Supabase Storage y `0063` aplicada; los tests mockean el cliente admin.
- **DNI de representante limitado a 8 dígitos**: no se soportan carnés de extranjería (CE) para representantes; documentado como limitación.
- **Históricos sin `personalIdentity`**: las filas `kyb_identity_verifications` previas y negocios `verified` antiguos no tienen `personalIdentity`/`authorization`; el cálculo actual los tratará como no verificados si se recalcula, pero no se modificaron.
- **Dependencia de providers externos** (JSON.pe `getDniInfo`, Twilio, Culqi) no verificada en vivo.
- **Truncado a últimos 9 dígitos** no apto para multi-país hasta migrar a E.164 (sección 7.6).
- **Migraciones 0061/0062/0063** aún pendientes de aplicar en el entorno objetivo; 0062 falla si existen duplicados normalizados.

### 7.10 Estrategia de re-verificación de comercios históricos (sin tocar registros ahora)

1. Ejecutar inventario read-only `docs/security/sl-02-1-inventory.sql` y exportar CSV de respaldo. Secciones 1–4: duplicados normalizados de RUC/WhatsApp y clase de evidencia original; secciones 5–6 (SL-02.2): dimensiones `personalIdentity`/`authorization` en `kyb_identity_verifications.evidence` y conteos por `sl_02_2_full` / `commercial_personal_no_authorization` / `partial` / `legacy_no_sl_02_2_proof`.
2. Clasificar `verified` históricos: (A) evidencia completa nueva (RUC activo/habido + DNI verificado + autorización `holder`/`representative` + OTP fresco), (B) parcial (solo RUC/OTP sin DNI/autorización), (C) sin evidencia.
3. Decidir en producto/staging: mantener `verified` con etiqueta de "legado" o degradar a `pending`/`documentation_required` para exigir re-KYB (DNI + autorización documental cuando aplique).
4. Re-verificación por lotes solo con respaldo previo, registro de auditoría y rollback por `id` exportado; nunca borrar negocios ni datos.
5. Comunicar a los vendedores afectados y habilitar el flujo DNI/documentación antes de cualquier degradación.

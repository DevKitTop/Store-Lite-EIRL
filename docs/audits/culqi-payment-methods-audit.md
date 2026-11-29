# Auditoría de métodos de pago Culqi

**Diagnóstico:** el checkout ya crea una orden antes de abrir Culqi Checkout v4 y habilita todos los métodos publicados; Culqi decide cuáles ofrece según su form, el monto y la configuración de la cuenta. La creación de la orden envía `confirm:false` para que el propio Checkout la confirme; los métodos asíncronos dependen del webhook y de la habilitación comercial por comercio.

**Recomendación:** no reemplazar Culqi ni instalar una librería todavía. Mantener `confirm:false` en la creación de órdenes, verificar el flujo en sandbox y confirmar la habilitación comercial por cuenta; además, hacer cumplir la autenticación estricta de webhooks. Mantener el cargo directo para tarjeta y Yape tradicional junto al camino de órdenes para QR/CIP/Cuotéalo.

> Auditoría base actualizada con las correcciones posteriores del flujo de órdenes. No se consultó la base de datos de producción. La habilitación real de cada método por comercio debe confirmarse en CulqiPanel o con Culqi.

## 1. Flujo resultante tras las correcciones

1. El sitio carga `https://checkout.culqi.com/js/v4` desde [culqiScript.ts](../../src/shared/payments/culqiScript.ts).
2. [useCheckoutPayment.ts](<../../app/[slug]/(app)/components/hooks/useCheckoutPayment.ts#L151>) crea una orden para todo checkout y envía `amount` y `order` juntos a `Culqi.settings`.
3. La configuración de Checkout habilita tarjeta, Yape, billetera, banca móvil, agente y `cuotealo`, sin un selector propio de modo de pago.
4. [create-order/route.ts](../../app/api/payment/create-order/route.ts#L41) admite compradores invitados mediante el slug público, valida importe y carrito en el servidor, usa la llave privada del negocio, crea la orden con expiración y `confirm:false`, y persiste una fila en `payment_orders`.
5. [useCulqiCallback.ts](../../src/features/payment/hooks/useCulqiCallback.ts#L148) envía las órdenes ya pagadas a la API de cargo para su verificación del lado servidor. Para órdenes pendientes muestra las instrucciones de CIP/QR y espera la notificación de Culqi.
6. [webhooks/culqi/route.ts](../../app/api/webhooks/culqi/route.ts#L296) actualiza las órdenes y procesa fulfillment cuando Culqi acredita el pago. La ruta de cargo consulta la orden en Culqi y valida su estado, importe y moneda antes de registrar el pago; la rama del webhook tampoco acepta como prueba suficiente el antiguo campo `status: "paid"`.

### Por qué antes aparecían principalmente tarjeta y Yape tradicional

- Antes el Checkout recibía `amount` sin `order` en la mayoría de compras; ese era el camino del cargo directo y del Yape tradicional con número y código de aprobación.
- Las billeteras QR, PagoEfectivo y Cuotéalo requieren una orden. Sin una orden válida, Culqi no podía ofrecer ese recorrido.
- El antiguo umbral local de S/950 y el rechazo de invitados empujaban el checkout al modo directo.
- Existía una incompatibilidad de rangos: billeteras QR publican S/6–S/500 mientras el código solo creaba órdenes por encima de S/950.
- `cuotealo` no estaba en `paymentMethods`, aunque el esquema de órdenes y la vista de instrucciones ya lo contemplaban.

## 2. Métodos y estado de implementación

| Método             | Flujo Culqi                                                                                                  | Estado en Store Lite                                                                                                                                                           | Límites/requisitos publicados                                                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Tarjetas           | Cargo directo mediante Checkout/token; también aparecen en el Checkout multipago con orden.                  | Implementado. El backend procesa el token y valida el resultado de Culqi.                                                                                                      | PEN para el checkout actual. Consultar con Culqi los límites y comisiones aplicables a cada cuenta.                                           |
| Yape tradicional   | Cargo directo: el comprador ingresa su teléfono y código de aprobación de Yape; se usa token Yape.           | Implementado en el camino `amount`. El límite local es S/950, más estricto que el máximo de S/2,000 publicado por Culqi.                                                       | Solo soles; código de aprobación válido hasta 2 minutos; máximo publicado S/2,000.                                                            |
| Yape QR dinámico   | Orden de pago, método “billeteras móviles”; Culqi devuelve un QR para escanear.                              | Parcial: Checkout procesa `billetera_movil`, muestra el QR y crea la orden antes de abrir Culqi; la disponibilidad real depende del form de Culqi y de la cuenta del comercio. | S/6–S/500, solo PEN; vigencia del QR configurable.                                                                                            |
| Plin QR            | El mismo flujo de billeteras móviles/orden que Culqi describe para Yape, Plin y otras billeteras.            | Parcial: la app trata la respuesta como `billetera_movil`; no hay distinción de proveedor para etiquetado o conciliación.                                                      | S/6–S/500, solo PEN; vigencia del QR configurable. Confirmar que Plin está activo para cada cuenta.                                           |
| PagoEfectivo (CIP) | Orden de pago; el comprador paga el código CIP en canales autorizados; Culqi notifica el estado por webhook. | Parcial: la API crea órdenes con `confirm:false`, la vista presenta CIP y el webhook es autoritativo; depende de la habilitación comercial por cuenta.                         | Vigencia configurable. La página específica consultada no publica un rango de importe; confirmar los topes de cuenta/API antes de producción. |
| Cuotéalo BCP       | Orden de pago y redirección al flujo de evaluación de BCP; confirmación por webhook.                         | Parcial: Checkout habilita `cuotealo` en `paymentMethods` y la UI de instrucciones y el esquema lo contemplan; la elegibilidad la decide Culqi.                                | S/100–S/50,000, PEN; solo clientes elegibles con cuenta corriente o de ahorros BCP. Devoluciones requieren coordinación con Culqi y BCP.      |

El límite de S/950 de Store Lite debe distinguirse del tope publicado de S/2,000 para Yape tradicional: el primero es una decisión local del código, no el límite general documentado por Culqi.

## 3. Causas y cambios necesarios

### Bloqueantes funcionales

1. **Checkout de invitados y creación de órdenes.** No basta con quitar la autenticación: debe diseñarse un endpoint de órdenes seguro para checkout público. Debe mantener la validación server-side de negocio/producto/precio, usar la llave del negocio autorizado y protegerse con idempotencia y límites de abuso. La sesión de Supabase no puede ser requisito para un comprador invitado.
2. **Orden antes de Culqi y selección en su form.** Las guías oficiales muestran `Culqi.settings({ amount, order, ... })`: ambos parámetros se envían juntos. Store Lite crea la orden antes de abrir Checkout y no mantiene un selector propio de modo de pago; Culqi muestra los medios disponibles y decide la elegibilidad según monto y configuración del comercio.
3. **Yape/Plin QR y métodos por orden.** La orden se crea para todo checkout, no solo cuando una UI propia eligió QR. Culqi decide si ofrece billeteras, CIP o Cuotéalo dentro de su form; los rangos publicados (S/6–S/500 para billeteras) y la habilitación comercial deben verificarse en sandbox antes de activar tráfico real.
4. **Cuotéalo.** Habilitar `cuotealo` en Checkout y validar importe, moneda, elegibilidad/cuenta y la redirección y retorno antes de anunciarlo como disponible.
5. **Confirmación de la orden — resuelta para Checkout v4.** La [documentación de resumen de órdenes](https://docs.culqi.com/es/documentacion/pagos-online/ordenes-de-pago/resumen) indica: "Recuerda que la orden debe ser creada usando el parámetro Confirm con el valor 'false'." Store Lite envía `confirm:false` en `POST /v2/orders` y el propio Checkout realiza la confirmación. Un retry en vivo mostró `400 / CNP0183` cuando el payload anterior no respetaba ese contrato. No contactar a Culqi salvo que el error persista con el payload corregido.

### Integridad, estado e interfaz

- La vista [PaymentInstructionsView.tsx](<../../app/[slug]/(app)/components/PaymentInstructionsView.tsx#L370>) ya consulta el estado desde el servidor con “Verificar Pago”. Esa lectura no confirma el pago: solo informa; el webhook confirmado por Culqi sigue siendo la autoridad de fulfillment.
- El método canónico persistido proviene de la orden/callback/webhook de Culqi, no de un fallback local. La vista solo añade una etiqueta de presentación para `Banca móvil o internet` y `Agentes y bodegas` sin cambiar el valor persistido.
- La ruta del webhook aplica el cambio de estado con la evidencia canónica `state === "paid"` o `paid_at`, y la ruta de cargo consulta Culqi antes de registrar pago. Mantener estas barreras: nunca marcar una venta pagada solo porque el navegador recibió un callback.
- La actualización del webhook intenta ser idempotente y el fulfillment usa una transacción y una reclamación durable de venta/stock. No obstante, la protección de autenticación del webhook debe cerrarse antes de ampliar métodos (ver sección 6).

## 4. Checkout actual y convivencia de flujos

La integración carga el Checkout clásico v4. La documentación oficial vigente describe **Custom Checkout multipago 1.0**, su script `https://js.culqi.com/checkout-js`, opciones de medios de pago y el uso de `order` para los métodos de órdenes. También muestra “Checkout clásico v4” como una de las presentaciones. Por tanto, la documentación no obliga a reemplazar el checkout inmediatamente; sí conviene comparar el script/SDK activo con la guía vigente y validar compatibilidad de opciones, callbacks y retorno de Cuotéalo en sandbox. No migrar como parte de una primera corrección funcional.

La guía de Checkout indica que sin `order` se mostrarían solo tarjetas. El checkout ya envía `amount` y `order` juntos y habilita todos los métodos publicados; queda pendiente la prueba sandbox de compatibilidad de la versión cargada con tarjeta, Yape tradicional, billeteras, CIP y Cuotéalo.

**Modelo progresivo recomendado:**

1. Enviar `amount` y `order` juntos a `Culqi.settings`, con todos los métodos publicados habilitados en `paymentMethods`.
2. Crear la orden antes de abrir Culqi para todo checkout y dejar que su form ofrezca CIP, QR de billeteras y Cuotéalo según corresponda; permitir invitado con controles server-side.
3. Recibir el `order.status.changed` y tratarlo como fuente autoritativa para métodos asíncronos. Mantener la consulta server-side a Culqi como verificación adicional cuando el comprador vuelve a la tienda.
4. Evaluar usar el Checkout multipago más reciente solo tras pruebas de paridad con tarjetas, Yape tradicional, órdenes, callbacks, dispositivos móviles y conciliación.

La documentación de Culqi presenta Yape QR bajo “billeteras móviles” y Yape tradicional como cargo/token directo: son recorridos distintos, aunque ambos se llamen Yape en la interfaz.

## 5. Requisitos comerciales y configuración por comercio

- Culqi requiere llaves de integración (pública en el frontend y privada para las APIs del servidor) y configuración del webhook para `order.status.changed`.
- Store Lite obtiene la llave privada cifrada desde la configuración del negocio para crear órdenes. El acceso a métodos de pago es, por tanto, dependiente de la cuenta Culqi asociada a cada negocio, no una capacidad que el código pueda garantizar globalmente.
- Las páginas oficiales consultadas describen los productos y flujos, pero no documentan claramente el procedimiento comercial para habilitar cada método en todas las cuentas. Antes de anunciar disponibilidad, confirmar en CulqiPanel o con soporte/Cuenta Culqi: habilitación de PagoEfectivo, billeteras (incluyendo Plin), Cuotéalo y uso de órdenes con las llaves live de cada comercio.
- No inferir elegibilidad de un vendedor a partir de que haya guardado llaves, ni mostrar el método a compradores si la cuenta no está aprobada/activada.
- Confirmar vigencias permitidas por API y compatibilidad del plazo actual de tres días con cada método; la documentación general indica 24 horas por defecto y que la orden puede durar horas o días, pero no publica en las páginas consultadas un máximo común a todos los métodos.

## 6. Seguridad y riesgos

| Área                 | Evaluación                                                                                                                                                                                                                                                                                                                                |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Confirmación de pago | Bien encaminada: la ruta de cargo consulta a Culqi para órdenes, valida que estén pagadas y comprueba importe/moneda. El webhook requiere prueba de pago canónica y no acepta solo un estado legacy. Conservar ambos controles.                                                                                                           |
| Webhook              | Riesgo alto: en producción, si la petición llega sin Basic Auth ni firma, el código solo rechaza cuando `CULQI_WEBHOOK_STRICT_SIGNATURE=true`; de lo contrario registra un warning y continúa. Configurar modo estricto, verificar que Culqi envía la credencial/formato esperado y probar que solicitudes sin autenticación reciben 401. |
| Idempotencia y stock | Hay claves de idempotencia, actualización transaccional y protección de fulfillment para impedir duplicar stock. Probar reintentos, eventos repetidos, eventos fuera de orden y fallo de base de datos con los nuevos métodos.                                                                                                            |
| Multi-tenant/precio  | La ruta de órdenes valida precios contra datos server-side y carga la llave del negocio. Al habilitar invitados debe mantenerse ese límite de confianza: nunca usar una llave o un identificador de negocio/producto suministrado por el cliente sin volver a comprobar pertenencia, estado y precio en el servidor.                      |
| Estado visual        | Corregido: el botón “Verificar Pago” consulta el estado desde el servidor. Sigue sin ser autoridad de fulfillment; solo el webhook confirmado por Culqi cierra la venta.                                                                                                                                                                  |
| Método/conciliación  | Corregido: cargos y webhook persisten el método autoritativo de la orden en lugar de fijar `paymentMethod: 'card'`. Conservar la distinción entre Yape directo y métodos de orden.                                                                                                                                                        |

## 7. Plan de implementación por etapas

1. **Verificación sandbox del payload corregido:** mantener `confirm:false` en la creación, comprobar que Checkout confirma la orden, y validar habilitación comercial por comercio, eventos de webhook y vigencias de órdenes.
2. **Pruebas sandbox del flujo existente:** cubrir comprador invitado, importe/precio, callback, expiración, rechazo, reintento y conciliación antes de ampliar el checkout.
3. **Cerrar riesgos de backend:** conservar el acceso seguro de checkout invitado, aplicar autenticación estricta al webhook y mantener validaciones de precio/tenant, idempotencia y confirmación server-side.
4. **Habilitar progresivamente métodos de orden:** empezar con billeteras QR dentro de S/6–S/500 y CIP; probar Cuotéalo separadamente por su redirección, elegibilidad y tratamiento especial de devoluciones.
5. **Conservar UX y registro corregidos:** no inventar una distinción propia entre Yape directo y Yape/Plin QR; mantener el método autoritativo devuelto por Culqi, la expiración real, la consulta de estado del botón y el método realmente seleccionado.
6. **Despliegue controlado:** validar en sandbox por método, habilitar en una cuenta live autorizada con importe bajo, confirmar notificación/webhook y conciliación en CulqiPanel, y ampliar solo tras comparar el pago confirmado, la venta y el stock.

## 8. Matriz de pruebas previa a producción

| Caso                       | Verificación requerida                                                                                                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tarjeta y Yape tradicional | Pago aprobado/rechazado, callback y server-side charge; Yape con OTP vencido y montos en límites local/Culqi.                                                                      |
| Yape/Plin QR               | Crear una orden válida entre S/6 y S/500; verificar QR y expiración, pago completado, webhook y un solo fulfillment. Rechazar fuera de PEN/rango.                                  |
| PagoEfectivo               | Obtener CIP, comprobar expiración, pago y orden expirada; el comprador no autenticado debe poder iniciar el flujo sin relajar validación de producto/precio.                       |
| Cuotéalo                   | Monto mínimo/máximo, comprador elegible/no elegible, redirección y retorno; verificar webhook, conciliación y ruta de devolución especial.                                         |
| Estado de órdenes          | Probar orden pendiente, pagada, expirada, cancelada, evento duplicado/fuera de orden y callback falsificado; solo el estado confirmado por Culqi puede cerrar venta o mover stock. |
| Seguridad                  | Webhook sin credenciales/firma, firma incorrecta, comercio/orden ajenos, importe/moneda alterados, llaves test en producción e indisponibilidad de DB/Culqi.                       |
| Experiencia y operación    | Móvil/escritorio; QR visible y legible; CIP copiable; botón de verificación con resultado real; correo de confirmación, pedido visible y stock actualizado una sola vez.           |

## 9. Referencias

### Código revisado

- [useCheckoutPayment.ts](<../../app/[slug]/(app)/components/hooks/useCheckoutPayment.ts#L151>) — decisión entre `amount` y `order`, umbral y opciones de Checkout.
- [create-order/route.ts](../../app/api/payment/create-order/route.ts#L41) — autenticación, llave del negocio, creación y persistencia de órdenes.
- [useCulqiCallback.ts](../../src/features/payment/hooks/useCulqiCallback.ts#L148) — callback de orden pagada y presentación de instrucciones asíncronas.
- [PaymentInstructionsView.tsx](<../../app/[slug]/(app)/components/PaymentInstructionsView.tsx#L370>) — CIP/QR y acción “Verificar Pago”.
- [charge/route.ts](../../app/api/payment/charge/route.ts) — verificación server-side de cargos/órdenes y registro de pagos.
- [webhooks/culqi/route.ts](../../app/api/webhooks/culqi/route.ts#L296) — estado, autenticación del evento y fulfillment.
- [orders.ts](../../src/core/database/schema/orders.ts#L327) — esquema de `payment_orders` y métodos admitidos.
- [culqiScript.ts](../../src/shared/payments/culqiScript.ts) — versión del script de Checkout.

### Documentación oficial de Culqi

- [Checkout Custom multipago](https://docs.culqi.com/es/documentacion/checkout/checkout-custom)
- [Resumen de órdenes de pago](https://docs.culqi.com/es/documentacion/pagos-online/ordenes-de-pago/resumen)
- [Órdenes](https://docs.culqi.com/es/documentacion/pagos-online/ordenes-de-pago/ordenes)
- [PagoEfectivo](https://docs.culqi.com/es/documentacion/pagos-online/ordenes-de-pago/pago-efectivo)
- [Billeteras móviles: Yape, Plin y QR](https://docs.culqi.com/es/documentacion/pagos-online/ordenes-de-pago/billetera-moviles)
- [Cuotéalo](https://docs.culqi.com/es/documentacion/pagos-online/ordenes-de-pago/cuotealo)
- [Yape por token/cargo único](https://docs.culqi.com/es/documentacion/pagos-online/cargo-unico/tokens-yape)
- [Webhooks](https://docs.culqi.com/es/documentacion/pagos-online/webhooks)
- [Límites de transacción](https://docs.culqi.com/es/documentacion/pagos-online/limites-transaccion)

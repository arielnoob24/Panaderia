// Antes de las pruebas: jsdom no trae IndexedDB. fake-indexeddb la pone en
// memoria, con el mismo clon estructurado (guarda la CryptoKey tal cual).
import 'fake-indexeddb/auto';

// jsdom tampoco sabe desplazar la ventana: las vistas suben arriba del todo
// al llegar (VistaService, CabezaPedido). En las pruebas no hace nada.
window.scrollTo = () => undefined;

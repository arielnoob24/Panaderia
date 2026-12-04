// Antes de las pruebas: jsdom no trae IndexedDB. fake-indexeddb la pone en
// memoria, con el mismo clon estructurado (guarda la CryptoKey tal cual).
import 'fake-indexeddb/auto';

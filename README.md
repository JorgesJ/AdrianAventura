# 🎢 Adrian en PortAventura

Juego HTML5 para móvil (iOS y Android) y ordenador. Adrian pasea por el parque con Papá y Mamá,
hace cola, sube a las atracciones, come y va al baño cuando le toca.

## Jugar ya (sin instalar nada)

1. En esta carpeta: `npx http-server www -p 8080` (o `npm start`).
2. En el móvil, conectado a la misma wifi, abre `http://IP-DE-TU-PC:8080`.
3. **iPhone (Safari):** Compartir → *Añadir a pantalla de inicio*.
   **Android (Chrome):** menú ⋮ → *Instalar app*.
   Se abre a pantalla completa y funciona sin conexión.

También puedes abrir `www/index.html` directamente en el navegador del ordenador (flechas / WASD para andar, E para entrar).

## App nativa (App Store / Google Play) con Capacitor

```bash
npm install
npx cap add android      # necesita Android Studio
npx cap add ios          # necesita un Mac con Xcode
npm run android          # o: npm run ios
```

Desde Android Studio / Xcode se compila e instala en el móvil.

## Contenido

- **6 zonas:** Mediterrània, Polynesia, China, SésamoAventura, Far West y México, alrededor del lago.
- **20 atracciones:** Shambhala, Dragon Khan, Furius Baco, Hurakan Condor, Stampida, Tutuki Splash,
  Silver River Flume, Grand Canyon Rapids, El Diablo – Tren de la Mina, Serpiente Emplumada, Kontiki,
  Angkor, Fumanchú, Sea Odyssey, Waikiki, Tami-Tami, Coco Piloto, Street Mission, Tomahawk y Los Potrillos.
  Cada tipo tiene su propia animación al montar.
- **Colas:** a veces sin cola y a veces con unos segundos de espera, con la gente delante.
- **Altura mínima:** cada atracción pide una altura y con Papá o Mamá se puede subir con menos.
  Las alturas son aproximadas.
- **Comida:** Racó de Mar, Hacienda El Charro, La Cantina, Reggae Café, Long Branch Saloon y kioscos.
- **Servicios:** la barra 🚽 va subiendo, más deprisa si bebes. Si está muy alta, Adrian no puede subir a nada.
- **Pasaporte de sellos** que se guarda entre partidas. El parque cierra a las 20:00 y sale un resumen del día.

Juego no oficial hecho por fans, para uso familiar. PortAventura y los nombres de las atracciones son
marcas de sus propietarios. Para publicarlo en las tiendas hace falta su permiso o cambiar los nombres.

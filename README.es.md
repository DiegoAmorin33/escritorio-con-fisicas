# Escritorio con físicas

[English](README.md)

Convierte el escritorio de Windows en un lugar donde los iconos caen, se lanzan y se apilan.

**[Pruébalo en el navegador](https://diegoamorin33.github.io/escritorio-con-fisicas/)** · [Descargar para Windows](../../releases/latest)

![Iconos lanzados por el escritorio](screenshots/throwing-icons.gif)

*Grabado en la demo del navegador. En tu PC se ven tus iconos y tu propio fondo de pantalla.*

## Qué hace

- Los iconos tienen peso: se agarran, se lanzan, rebotan y se quedan donde caen.
- Las carpetas son cajas, y también pueden ser tier lists o máquinas gacha con probabilidades.
- Puedes dibujar estanterías, formas y agua, colgar cosas y elegir a qué profundidad está cada una.
- No dibuja nada mientras hay una ventana o un juego encima, ni cuando todo está quieto ([cómo se mide](docs/PERFORMANCE.md), en inglés).
- Guarda una copia al día de cómo tienes todo colocado.
- Comparte el aspecto de tu escritorio en un archivo, sin tus iconos ni nombres: mira los [temas](themes/README.md) (en inglés).
- Está en español, inglés, portugués, francés, alemán e italiano.
- Tus archivos no se mueven ni se borran, salvo que actives «Mover archivos» o uses las opciones de Windows.

![El escritorio con estanterías, una tier list y una papelera](capturas/escritorio.png)

![Un premio del gacha y las letras para elegir](capturas/gacha.png)

## Descargar

1. Entra en [Releases](../../releases/latest) y baja `EscritorioFisico-….zip`.
2. Clic derecho en el ZIP > **Extraer todo**.
3. Abre `EscritorioFisico.exe`. No tiene instalador.

![Abrir EscritorioFisico.exe desde la carpeta extraída](screenshots/opening.gif)

Windows puede avisar de «editor desconocido» porque el programa no está firmado. Para seguir: **Más información > Ejecutar de todas formas**.

Necesita Windows 11 de 64 bits con WebView2, que normalmente ya viene instalado. En Windows 10 no se ha probado.

## Actualizaciones

Una vez al día pregunta a GitHub si hay una versión nueva y la deja puesta para la próxima vez que lo abras. No envía datos tuyos. Se apaga en el icono junto al reloj > **Actualizar solo**.

## Volver al escritorio normal

Clic derecho en el icono junto al reloj > **Ver mi escritorio normal** o **Salir**.

## Cómo funciona

El programa tiene dos mitades que hablan con mensajes JSON:

- Un programa en **C#** pone una ventana detrás de tus iconos reales y hace todo lo que necesita Windows: leer archivos e iconos, moverlos, copias de seguridad y actualizaciones.
- Una **página web** dentro de esa ventana, en JavaScript sin frameworks, simula la física y lo dibuja todo en un canvas.

```mermaid
flowchart LR
    cs["Programa en C#<br/>archivos, ventana, copias"] <-->|"WebView2, mensajes JSON"| js["Página en JavaScript<br/>física, dibujo, menús"]
    js --- matter["Matter.js<br/>choques"]
    demo["Windows simulado<br/>para la demo"] <-.->|"los mismos mensajes"| js
```

El [README en inglés](README.md#how-it-works) tiene el diagrama completo, qué hay en cada carpeta y cómo compilar y pasar las pruebas. El código y sus comentarios están en inglés.

## Licencia

El código tiene [licencia MIT](LICENSE). Las piezas que utiliza conservan la suya, en [LICENCIAS.txt](app/LICENCIAS.txt).

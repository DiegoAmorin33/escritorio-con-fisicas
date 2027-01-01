/**
 * The files that the browser demo starts with. The first text of each one is the English name used
 * in its path, and the second is the Spanish key of the name that is shown.
 */

const file = (name, key, icon, ext = '.lnk') => ({ name, key, icon, ext });

const folder = (name, key, children) => ({ name, key, icon: 'folder', ext: '', children });

const photo = (name, key, scene) => file(name, key, `photo-${scene}`, '.jpg');

/** What comes out of the ZIP. */
export function zipContents() {
  return [
    photo('Beach', 'Playa', 'beach'),
    photo('Island', 'Isla', 'island'),
    photo('Sunset', 'Atardecer', 'sunset'),
    file('Packing list', 'Lista del equipaje', 'text', '.txt')
  ];
}

/** Everything on the desktop the first time, in the order in which it falls. */
export function sampleDesktop() {
  return [
    folder('Games', 'Juegos', [
      file('Chess', 'Ajedrez', 'chess'),
      file('Dice', 'Dados', 'dice'),
      file('Cards', 'Cartas', 'cards'),
      file('Space', 'Espacio', 'rocket'),
      file('Puzzle', 'Puzle', 'puzzle'),
      file('Racing', 'Carreras', 'flag'),
      file('Treasure', 'Tesoro', 'gem'),
      file('Arrows', 'Diana', 'target')
    ]),
    file('Browser', 'Navegador', 'globe'),
    file('Music', 'Música', 'music'),
    file('Notes', 'Notas', 'text', '.txt'),
    file('Game', 'Juego', 'gamepad'),
    file('Mail', 'Correo', 'mail'),
    file('Vacation', 'Vacaciones', 'zip', '.zip'),
    file('Camera', 'Cámara', 'camera'),
    file('Calendar', 'Calendario', 'calendar'),
    folder('Photos', 'Fotos', [
      photo('Mountain', 'Montaña', 'mountain'),
      photo('Forest', 'Bosque', 'forest'),
      photo('City', 'Ciudad', 'city'),
      photo('Desert', 'Desierto', 'desert'),
      photo('Night', 'Noche', 'night'),
      folder('Travel', 'Viajes', [
        photo('Lighthouse', 'Faro', 'island'),
        photo('Harbour', 'Puerto', 'beach')
      ])
    ]),
    file('Chat', 'Chat', 'chat'),
    file('Paint', 'Dibujo', 'palette'),
    file('Map', 'Mapa', 'map'),
    file('Calculator', 'Calculadora', 'calculator'),
    file('Video', 'Vídeo', 'video'),
    file('Clock', 'Reloj', 'clock')
  ];
}

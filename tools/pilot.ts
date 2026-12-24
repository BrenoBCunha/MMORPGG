// Recorte experimental em coordenadas de imagem (coluna, linha).
export function drawPilot(paint: (kind: 'grass'|'woods'|'road'|'water'|'limit'|'house'|'ruin'|'spawn'|'exit',
  x: number, y: number, width: number, depth: number) => void) {
  paint('grass', 0, 0, 64, 64);
  paint('woods', 3, 16, 58, 21);
  paint('road', 30, 1, 4, 53);
  paint('road', 12, 45, 22, 4);
  paint('road', 31, 10, 20, 3);
  paint('water', 0, 33, 30, 3);
  paint('water', 34, 33, 30, 3);
  paint('limit', 22, 23, 7, 3);
  paint('limit', 35, 27, 5, 3);
  paint('house', 12, 39, 6, 5);
  paint('house', 21, 50, 6, 5);
  paint('house', 35, 41, 6, 5);
  paint('ruin', 45, 5, 12, 2);
  paint('ruin', 55, 8, 2, 9);
  paint('ruin', 45, 15, 9, 2);
  paint('exit', 30, 0, 4, 1);
  paint('spawn', 20, 46, 1, 1);
}

export function orderRadarPoints<Point>(points: readonly Point[], strength: (point: Point) => number): Point[] {
  const ranked = points.map(point => ({ point, strength: strength(point) }))
    .sort((a, b) => b.strength - a.strength);
  const clockwise: Point[] = [];
  const counterclockwise: Point[] = [];

  // Alternate sides so both sides descend from the strongest axis
  // and the two weakest axes meet instead of forming isolated dips.
  ranked.forEach(({ point }, index) => {
    (index % 2 === 0 ? clockwise : counterclockwise).push(point);
  });
  return [...clockwise, ...counterclockwise.reverse()];
}

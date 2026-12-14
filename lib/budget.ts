export function estimateTrip(
  samplePrice: number,
  travellers: number,
  nights: number,
  stay: string,
  originFactor = 1,
) {
  const flights = Math.round(samplePrice * 0.45 * travellers * originFactor);
  const lodging = Math.round(
    samplePrice *
      0.3 *
      (nights / 4) *
      Math.ceil(travellers / 2) *
      (stay === 'Premium' ? 1.55 : stay === 'Economy' ? 0.75 : 1),
  );
  const food = Math.round(samplePrice * 0.1 * (nights / 4) * travellers);
  const activities = Math.round(samplePrice * 0.1 * (nights / 4) * travellers);
  const transport = Math.round(samplePrice * 0.05 * (nights / 4) * travellers);
  return {
    flights,
    lodging,
    food,
    activities,
    transport,
    total: flights + lodging + food + activities + transport,
  };
}

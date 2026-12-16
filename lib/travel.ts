export const services = [
  'Flights',
  'Hotels',
  'Holidays',
  'Trains',
  'Buses',
  'Cabs',
  'Visa',
] as const;
export const categories = ['Home', ...services] as const;
export type Category = (typeof categories)[number];
export const cities = [
  [
    'Mumbai',
    'India',
    'BOM',
    'mumbai-waterfront',
    'Gateway of India & Taj Mahal Palace',
    19.076,
    72.8777,
    'Lonavala|Alibaug|Mahabaleshwar|Nashik|Matheran|Goa',
  ],
  [
    'Delhi',
    'India',
    'DEL',
    'delhi',
    'India Gate',
    28.61,
    77.21,
    'Agra|Jaipur|Neemrana',
  ],
  [
    'Agra',
    'India',
    'AGR',
    'agra',
    'Taj Mahal',
    27.17,
    78.04,
    'Fatehpur Sikri|Mathura|Jaipur',
  ],
  [
    'Jaipur',
    'India',
    'JAI',
    'jaipur',
    'The Pink City',
    26.91,
    75.78,
    'Pushkar|Ajmer|Ranthambore',
  ],
  [
    'Bengaluru',
    'India',
    'BLR',
    'bengaluru',
    'Bengaluru',
    12.97,
    77.59,
    'Mysuru|Coorg|Hampi',
  ],
  [
    'Hyderabad',
    'India',
    'HYD',
    'hyderabad',
    'Charminar',
    17.38,
    78.47,
    'Warangal|Bidar|Srisailam',
  ],
  [
    'Kolkata',
    'India',
    'CCU',
    'kolkata',
    'Kolkata',
    22.57,
    88.36,
    'Shantiniketan|Digha|Sundarbans',
  ],
  [
    'Goa',
    'India',
    'GOI',
    'goa',
    'Goa coast',
    15.49,
    73.82,
    'Gokarna|Dudhsagar|Karwar',
  ],
  [
    'Dubai',
    'United Arab Emirates',
    'DXB',
    'dubai',
    'Downtown Dubai',
    25.2,
    55.27,
    'Abu Dhabi|Hatta|Sharjah',
  ],
  [
    'Paris',
    'France',
    'CDG',
    'paris',
    'Eiffel Tower',
    48.86,
    2.35,
    'Versailles|Giverny|Reims',
  ],
  [
    'London',
    'United Kingdom',
    'LHR',
    'london',
    'London skyline',
    51.51,
    -0.13,
    'Bath|Oxford|Brighton',
  ],
  [
    'Singapore',
    'Singapore',
    'SIN',
    'singapore',
    'Singapore waterfront',
    1.35,
    103.82,
    'Sentosa|Pulau Ubin|Johor Bahru',
  ],
  [
    'New York',
    'United States',
    'JFK',
    'new-york',
    'Manhattan skyline',
    40.71,
    -74.01,
    'Hudson Valley|The Hamptons|Beacon',
  ],
  [
    'Tokyo',
    'Japan',
    'HND',
    'tokyo',
    'Tokyo skyline',
    35.68,
    139.69,
    'Hakone|Nikko|Kamakura',
  ],
].map(([name, country, code, image, landmark, lat, lng, nearby]) => ({
  name: String(name),
  country: String(country),
  code: String(code),
  image: String(image),
  landmark: String(landmark),
  lat: Number(lat),
  lng: Number(lng),
  nearby: String(nearby).split('|'),
}));
export const airports = cities.map((c) => `${c.name} (${c.code})`);
export const countries = [
  'Switzerland',
  'Japan',
  'France',
  'Thailand',
  'Maldives',
  'Italy',
  'United Arab Emirates',
  'Indonesia',
  'Australia',
  'India',
  'United Kingdom',
  'United States',
];
export const scenes: Record<
  Exclude<Category, 'Home'>,
  {
    headline: string;
    accent: string;
    description: string;
    image: string;
    caption: string;
  }
> = {
  Flights: {
    headline: 'The sky is just',
    accent: 'the beginning.',
    description: 'Find a flight that takes you a little further.',
    image: 'flights',
    caption: 'Above the clouds',
  },
  Hotels: {
    headline: 'Stay somewhere',
    accent: 'extraordinary.',
    description: 'Make the place you stay a part of the story.',
    image: 'resort',
    caption: 'Poolside stays',
  },
  Holidays: {
    headline: 'One world.',
    accent: 'Endless adventures.',
    description: 'Spin the globe and see where it takes you.',
    image: 'earth',
    caption: 'Explore the globe',
  },
  Trains: {
    headline: 'Enjoy the journey,',
    accent: 'not just the destination.',
    description: 'Watch the world change from your window.',
    image: 'trains',
    caption: 'Journeys by rail',
  },
  Buses: {
    headline: 'Discover more',
    accent: 'along the way.',
    description: 'Take the scenic route to your next stop.',
    image: 'buses',
    caption: 'On the road',
  },
  Cabs: {
    headline: 'Your ride.',
    accent: 'Your way.',
    description: 'Get from pick-up to drop-off on your schedule.',
    image: 'cabs',
    caption: 'City transfers',
  },
  Visa: {
    headline: 'Your passport to',
    accent: 'new possibilities.',
    description: 'Start planning the paperwork for your next trip.',
    image: 'visa',
    caption: 'Travel documents',
  },
};
export const destinations = [
  {
    name: 'Bali',
    country: 'Indonesia',
    tag: 'Island escape',
    image: 'bali',
    price: 32900,
    description:
      'Temple courtyards, rice terraces and long afternoons by the sea.',
    lat: -8.4,
    lng: 115.2,
  },
  {
    name: 'Switzerland',
    country: 'Europe',
    tag: 'Mountain escape',
    image: 'switzerland',
    price: 84900,
    description:
      'Alpine villages, still lakes and some of the world’s most scenic railways.',
    lat: 46.8,
    lng: 8.2,
  },
  {
    name: 'Maldives',
    country: 'Indian Ocean',
    tag: 'Beach escape',
    image: 'maldives',
    price: 45900,
    description:
      'Turquoise lagoons and overwater villas made for slow mornings.',
    lat: 3.2,
    lng: 73.2,
  },
  {
    name: 'Paris',
    country: 'France',
    tag: 'City break',
    image: 'paris',
    price: 63900,
    description:
      'Explore the Seine, neighborhood cafés and the grand boulevards.',
    lat: 48.86,
    lng: 2.35,
  },
  {
    name: 'Dubai',
    country: 'United Arab Emirates',
    tag: 'City break',
    image: 'dubai',
    price: 38900,
    description:
      'Discover the waterfront, old souks and the dunes beyond the city.',
    lat: 25.2,
    lng: 55.27,
  },
  {
    name: 'Tokyo',
    country: 'Japan',
    tag: 'City break',
    image: 'tokyo',
    price: 71900,
    description:
      'Find quiet shrines between lively streets and neighborhood restaurants.',
    lat: 35.68,
    lng: 139.69,
  },
  {
    name: 'Thailand',
    country: 'Southeast Asia',
    tag: 'Beach escape',
    image: 'thailand',
    price: 35900,
    description: 'Limestone cliffs, island harbors and night markets.',
    lat: 15.8,
    lng: 101,
  },
  {
    name: 'Italy',
    country: 'Europe',
    tag: 'City break',
    image: 'italy',
    price: 69900,
    description: 'Historic squares, coastal towns and regional cooking.',
    lat: 42,
    lng: 12.6,
  },
  {
    name: 'Sydney',
    country: 'Australia',
    tag: 'City break',
    image: 'sydney',
    price: 86900,
    description: 'Harbour walks, surf beaches and a ferry ride across the bay.',
    lat: -33.86,
    lng: 151.2,
  },
];
export const offers = [
  {
    category: 'Flights',
    title: 'Your next takeoff',
    copy: 'Sample savings of up to ₹2,500 on domestic flights.',
    code: 'TAKEOFF',
    image: 'flights',
  },
  {
    category: 'Hotels',
    title: 'A little longer',
    copy: 'Sample 15% off selected resort stays.',
    code: 'STAY15',
    image: 'resort',
  },
  {
    category: 'Holidays',
    title: 'Island time',
    copy: 'Sample savings on Maldives holiday packages.',
    code: 'ISLAND',
    image: 'maldives',
  },
  {
    category: 'Weekends',
    title: 'Out of office',
    copy: 'Sample rates for a quick trip to Goa.',
    code: 'WEEKEND',
    image: 'goa',
  },
  {
    category: 'Bank',
    title: 'Travel card offer',
    copy: 'Sample cardholder savings on select flights.',
    code: 'TRAVELCARD',
    image: 'dubai',
  },
  {
    category: 'Seasonal',
    title: 'Alpine season',
    copy: 'Sample fares for a Swiss summer trip.',
    code: 'ALPINE',
    image: 'switzerland',
  },
];
export const moods = [
  ['Beach escapes', 'maldives', 'Maldives'],
  ['Mountain adventures', 'switzerland', 'Switzerland'],
  ['Romantic getaways', 'paris', 'Paris'],
  ['Family vacations', 'dubai', 'Dubai'],
  ['Luxury travel', 'resort', 'Maldives'],
  ['Wildlife experiences', 'wildlife', 'Kenya'],
  ['Spiritual journeys', 'bali', 'Bali'],
  ['Solo travel', 'tokyo', 'Tokyo'],
  ['Adventure holidays', 'thailand', 'Thailand'],
];
export function publicFile(file: string) {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/${file}`;
}
export function destinationGuidePath(name: string) {
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `/destination/?${new URLSearchParams({ slug })}`;
}
export function mediaFile(file: string) {
  return publicFile(`media/${file}`);
}
export function media(image: string) {
  return mediaFile(`${image}.${image === 'earth' ? 'jpg' : 'webp'}`);
}
export function localDate(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}
export function dateIn(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localDate(date);
}
export const actions: Record<Exclude<Category, 'Home'>, string> = {
  Flights: 'Search Flights',
  Hotels: 'Search Hotels',
  Holidays: 'Explore Packages',
  Trains: 'Search Trains',
  Buses: 'Search Buses',
  Cabs: 'Search Cabs',
  Visa: 'Explore Visa Options',
};
export type Service = Exclude<Category, 'Home'>;
export type Booking = Record<string, string>;
export type SearchRequest = { service: Service; fields: Booking };

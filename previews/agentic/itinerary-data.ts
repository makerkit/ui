import { quoteSource, type ResearchSource } from '@kit/agentic';

export const slots = ['morning', 'afternoon'] as const;
type Slot = (typeof slots)[number];

export type Preferences = {
  scope: Slot | 'both';
  priority: 'craft' | 'walk';
  budget: string;
};

export interface Stop {
  name: string;
  district: string;
  // Ticket total for both travelers, in whole euros.
  price: number;
  walk: number;
  kind: 'outside' | 'workshop' | 'visit';
}

export type Day = Record<Slot, Stop>;

export interface Trip {
  revision: number;
  day: Day;
}

export const times = { morning: '10:30', afternoon: '14:30' };

export const initial: Trip = {
  revision: 1,
  day: {
    morning: {
      name: 'Cathedral viewpoint',
      district: 'Sé',
      price: 0,
      walk: 15,
      kind: 'outside',
    },
    afternoon: {
      name: 'Douro river walk',
      district: 'Ribeira',
      price: 0,
      walk: 25,
      kind: 'outside',
    },
  },
};

const venues: Record<Slot, Array<Stop>> = {
  morning: [
    {
      name: 'Tile painting',
      district: 'Sé',
      price: 28,
      walk: 9,
      kind: 'workshop',
    },
    {
      name: 'Ceramics museum',
      district: 'Batalha',
      price: 10,
      walk: 3,
      kind: 'visit',
    },
    {
      name: 'Covered market',
      district: 'Bolhão',
      price: 0,
      walk: 11,
      kind: 'visit',
    },
  ],
  afternoon: [
    {
      name: 'Print workshop',
      district: 'Ribeira',
      price: 26,
      walk: 12,
      kind: 'workshop',
    },
    {
      name: 'River gallery',
      district: 'Infante',
      price: 8,
      walk: 4,
      kind: 'visit',
    },
    {
      name: 'Book arcade',
      district: 'São Nicolau',
      price: 0,
      walk: 8,
      kind: 'visit',
    },
  ],
};

export const defaults: Preferences = {
  scope: 'both',
  priority: 'craft',
  budget: '40',
};

export function tickets(day: Day) {
  return day.morning.price + day.afternoon.price;
}

export function walking(day: Day) {
  return day.morning.walk + day.afternoon.walk;
}

function workshops(day: Day) {
  return slots.filter((slot) => day[slot].kind === 'workshop').length;
}

export function changes(before: Day, after: Day) {
  return slots.filter((slot) => before[slot].name !== after[slot].name);
}

// This sample catalog only contains venues that fit the two open windows.
// Price the whole pair together so a costly morning never overruns the budget.
export function suggest(
  day: Day,
  preferences: Preferences,
  soldOut: Array<string>,
) {
  const { scope, budget, priority } = preferences;

  function candidates(slot: Slot) {
    if (scope !== 'both' && scope !== slot) {
      return [day[slot]];
    }

    return venues[slot].filter((stop) => !soldOut.includes(stop.name));
  }

  const choices: Array<Day> = [];

  for (const morning of candidates('morning')) {
    for (const afternoon of candidates('afternoon')) {
      const choice = { morning, afternoon };

      if (tickets(choice) <= Number(budget)) {
        choices.push(choice);
      }
    }
  }

  return choices.sort((a, b) => {
    const benefit = priority === 'craft' ? workshops(b) - workshops(a) : 0;
    return benefit || walking(a) - walking(b) || tickets(a) - tickets(b);
  })[0];
}

export function validate(
  day: Day,
  preferences: Preferences,
  soldOut: Array<string>,
) {
  const { budget } = preferences;

  if (!/^\d+$/.test(budget) || !Number.isSafeInteger(Number(budget))) {
    return 'Enter a whole number of euros, starting at €0.';
  }

  const suggestion = suggest(day, preferences, soldOut);

  if (!suggestion) {
    return 'No pair fits this budget. Raise the limit or change both stops.';
  }

  if (!changes(day, suggestion).length) {
    return 'Your day already matches. Change the time, priority or budget to try another route.';
  }

  return undefined;
}

export const forecast: ResearchSource = {
  id: 'porto-weather',
  title: 'Porto weather bulletin',
  origin: 'Sample forecast',
  revision: '16 May · 08:00',
  text: 'Clear skies early. Heavy showers from 10:00 to 16:00 across the city centre. A dry evening is expected by the river.',
};

export function availability(day: Day, slot: Slot, soldOut: Array<string>) {
  const { name, price, walk, district } = day[slot];
  const passage = times[slot] + ' entry for two · €' + price + ' total.';

  const source: ResearchSource = {
    id: slot + '-' + name,
    title: name,
    origin: 'Sample venue listing',
    revision: '16 May · 08:00',
    text:
      district +
      ' · Indoors\n' +
      passage +
      '\nAllow ' +
      walk +
      ' minutes on foot from the previous stop. Visits end within 90 minutes.',
  };

  const quote = quoteSource(source, passage);

  if (soldOut.includes(name)) {
    return {
      source: {
        ...source,
        revision: '16 May · 08:15',
        text: 'All places for today have sold out. No more entries are available.',
      },
      quote,
    };
  }

  return { source, quote };
}

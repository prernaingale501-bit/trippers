'use client';
import {
  ArrowLeftRight,
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Compass,
  Globe2,
  MapPin,
  Plane,
  Search,
  Users,
} from 'lucide-react';
import { useId } from 'react';
import {
  actions,
  airports,
  cities,
  countries,
  type Booking,
  type Service,
} from '../../lib/travel';

const fares = ['Regular', 'Student', 'Senior citizen', 'Armed forces'];
type Props = {
  service: Service;
  data: Booking;
  set: (fields: Booking) => void;
  submit: () => void;
  error: string;
  searching?: boolean;
  today: string;
};
export function LocationInput({
  label,
  value,
  options,
  onChange,
  icon: Icon = MapPin,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  icon?: typeof MapPin;
}) {
  const id = useId();
  return (
    <label className="field">
      <Icon size={19} />
      <span>
        <small>{label}</small>
        <input
          aria-label={label}
          list={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          autoComplete="off"
          placeholder="Search destinations"
        />
        <datalist id={id}>
          {options.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
      </span>
    </label>
  );
}
export function BookingPanel({
  service,
  data,
  set,
  submit,
  error,
  searching,
  today,
}: Props) {
  const flight = service === 'Flights';
  const transport =
    flight || service === 'Trains' || service === 'Buses' || service === 'Cabs';
  const type = data.type || 'One way';
  const select = (label: string, key: string, options: string[]) => (
    <label className="field compact">
      <span>
        <small>{label}</small>
        <select
          aria-label={label}
          value={data[key] || options[0]}
          onChange={(e) => set({ [key]: e.target.value })}
        >
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </span>
      <ChevronDown size={13} />
    </label>
  );
  const date = (label: string, key: string, start?: string) => (
    <label className="field date">
      <CalendarDays size={18} />
      <span>
        <small>{label}</small>
        <input
          aria-label={label}
          type="date"
          value={data[key] || ''}
          min={start || today || undefined}
          required
          onChange={(e) => set({ [key]: e.target.value })}
        />
      </span>
    </label>
  );
  const guests = (
    label = 'Travellers',
    key = 'travellers',
    max = 9,
    min = 1,
  ) => (
    <label className="field compact">
      <Users size={17} />
      <span>
        <small>{label}</small>
        <select
          aria-label={label}
          value={data[key] || String(min)}
          onChange={(e) => set({ [key]: e.target.value })}
        >
          {Array.from({ length: max - min + 1 }, (_, i) => (
            <option value={i + min} key={i}>
              {i + min}
              {key === 'travellers'
                ? ' Traveller' + (i + min === 1 ? '' : 's')
                : ''}
            </option>
          ))}
        </select>
      </span>
      <ChevronDown size={13} />
    </label>
  );
  const locations = flight ? airports : cities.map((c) => c.name);
  const input = (
    label: string,
    key: string,
    options: string[],
    icon?: typeof MapPin,
  ) => (
    <LocationInput
      label={label}
      value={data[key] || ''}
      options={options}
      onChange={(value) => set({ [key]: value })}
      icon={icon}
    />
  );
  return (
    <div className="booking" id="booking">
      <form
        className="booking-form"
        aria-label={`${service} booking`}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {flight && (
          <div className="triptypes" role="group" aria-label="Trip type">
            {['One way', 'Round trip', 'Multi-city'].map((t) => (
              <button
                type="button"
                key={t}
                aria-pressed={t === type}
                onClick={() => set({ type: t })}
              >
                <i />
                {t}
              </button>
            ))}
          </div>
        )}
        <div className="fields">
          {transport && (
            <>
              <div className="route-fields">
                {input(
                  service === 'Cabs'
                    ? 'Pick-up'
                    : service === 'Trains'
                      ? 'Departure station'
                      : 'From',
                  'from',
                  locations,
                  flight ? Plane : MapPin,
                )}
                <button
                  className="swap"
                  type="button"
                  aria-label="Swap destinations"
                  onClick={() =>
                    set({ from: data.to || '', to: data.from || '' })
                  }
                >
                  <ArrowLeftRight size={15} />
                </button>
                {input(
                  service === 'Cabs'
                    ? 'Drop-off'
                    : service === 'Trains'
                      ? 'Arrival station'
                      : 'To',
                  'to',
                  locations,
                  flight ? Plane : MapPin,
                )}
              </div>
              {date(
                service === 'Cabs'
                  ? 'Pick-up date'
                  : flight
                    ? 'Departure'
                    : 'Travel date',
                'departure',
              )}
            </>
          )}
          {flight &&
            type === 'Round trip' &&
            date('Return', 'return', data.departure)}
          {flight && (
            <>
              {guests()}
              {select('Cabin class', 'cabin', [
                'Economy',
                'Premium economy',
                'Business',
                'First',
              ])}
            </>
          )}
          {service === 'Trains' && (
            <>
              {select('Travel class', 'trainClass', [
                'AC Chair Car',
                'Sleeper',
                'AC 3 Tier',
                'AC 2 Tier',
                'First AC',
              ])}
              {guests('Passengers')}
            </>
          )}
          {service === 'Buses' && guests('Passengers')}
          {service === 'Cabs' && (
            <>
              <label className="field">
                <span>
                  <small>Pick-up time</small>
                  <input
                    aria-label="Pick-up time"
                    type="time"
                    required
                    value={data.time || '09:00'}
                    onChange={(e) => set({ time: e.target.value })}
                  />
                </span>
              </label>
              {select('Trip type', 'cabType', [
                'One way',
                'Round trip',
                'Airport transfer',
              ])}
              {select('Vehicle', 'vehicle', ['Sedan', 'SUV', 'Premium'])}
            </>
          )}
          {service === 'Hotels' && (
            <>
              {input('Destination or hotel', 'destination', [
                ...cities.map((c) => c.name),
                'Maldives',
                'Bali',
                'Manali',
                'Switzerland',
              ])}
              {date('Check-in', 'departure')}
              {date('Check-out', 'return', data.departure)}
              {guests('Rooms', 'rooms', 6)}
              {guests('Adults', 'adults', 12)}
              {guests('Children', 'children', 6, 0)}
            </>
          )}
          {service === 'Holidays' && (
            <>
              {input(
                'Departure city',
                'from',
                cities.map((c) => c.name),
              )}
              {input('Destination country', 'country', countries, Globe2)}
              {date('Travel date', 'departure')}
              {guests()}
              {select('Duration', 'duration', [
                '3–5 days',
                '6–8 days',
                '9–14 days',
                '15+ days',
              ])}
            </>
          )}
          {service === 'Visa' && (
            <>
              {input('Nationality', 'nationality', countries, Globe2)}
              {input('Destination country', 'country', countries, Compass)}
              {select('Travel purpose', 'purpose', [
                'Tourism',
                'Business',
                'Study',
                'Transit',
              ])}
              {date('Travel date', 'departure')}
              {date('Return date', 'return', data.departure)}
            </>
          )}
          <button className="primary search" type="submit" disabled={searching}>
            <Search size={18} />
            {searching ? 'Searching…' : actions[service]}
            <ArrowRight size={17} className="search-arrow" />
          </button>
        </div>
        {flight && type === 'Multi-city' && (
          <div className="fields extra">
            {input('Second departure', 'from2', airports)}
            {input('Second arrival', 'to2', airports)}
            {date('Second departure date', 'departure2', data.departure)}
          </div>
        )}
        {flight && (
          <div className="fare">
            <span>Special fares</span>
            {fares.map((fare) => (
              <button
                key={fare}
                type="button"
                aria-pressed={(data.fare || 'Regular') === fare}
                onClick={() => set({ fare })}
              >
                {fare}
              </button>
            ))}
          </div>
        )}
        {service === 'Hotels' && (
          <div className="fields extra">
            {select('Room type', 'roomType', [
              'Any room',
              'Standard room',
              'Deluxe room',
              'Suite',
            ])}
            {select('Price range', 'range', [
              'Any price',
              'Under ₹5,000',
              '₹5,000–₹15,000',
              '₹15,000+',
            ])}
            {select('Property type', 'property', [
              'Any property',
              'Hotel',
              'Resort',
              'Villa',
              'Guesthouse',
            ])}
          </div>
        )}
        {service === 'Holidays' && (
          <div className="fields extra">
            {date('End date', 'return', data.departure)}
            {select('Budget', 'budget', [
              'Any budget',
              'Under ₹50,000',
              '₹50,000–₹1,00,000',
              '₹1,00,000+',
            ])}
            {select('Holiday type', 'mood', [
              'Any style',
              'Beach',
              'Adventure',
              'Romantic',
              'Family',
              'Culture',
            ])}
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
export function initialBooking(service: Service): Booking {
  return {
    from: service === 'Flights' ? airports[0] : 'Mumbai',
    to: service === 'Flights' ? 'Delhi (DEL)' : 'Delhi',
    departure: '',
    return: '',
    destination: 'Mumbai',
    country: 'Switzerland',
    nationality: 'India',
    from2: 'Delhi (DEL)',
    to2: 'Goa (GOI)',
    departure2: '',
  };
}
